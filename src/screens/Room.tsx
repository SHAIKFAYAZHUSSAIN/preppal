import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Lightbulb,
  Mic,
  MicOff,
  MoreVertical,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { API_MODE, api } from '../api/client';
import type { HealthResponse, SessionRecord } from '../api/types';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { useLiveSession } from '../hooks/useLiveSession';
import { useMediaPipeLandmarks } from '../hooks/useMediaPipeLandmarks';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { neutralBodySummary } from '../lib/bodyLanguage';
import { playChime, playPop, playShhPop } from '../lib/sound';
import {
  computeAudioVariationFromSamples,
  countWords,
  sampleAnalyserFrame,
} from '../lib/speechMetrics';
import { isReducedMotion, tween, wait } from '../motion/tween';
import { useU } from '../motion/useU';
import { stageMotion } from '../stage/motionState';
import { getReactionVisual } from '../stage/reactions';
import { requestStageRender } from '../stage/Stage';
import { getToyByRoundKey, TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage, type ToyReaction } from '../state/useStage';

const ALL_REACTIONS: ToyReaction[] = [
  'idle',
  'speaking',
  'listening',
  'slowdown',
  'fillers',
  'eyecontact',
  'thinking',
  'proud',
  'celebrate',
];

const WAVEFORM_BAR_COUNT = 24;

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function Room() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const metrics = useU();
  const reduceMotion = isReducedMotion();
  const debugMode = searchParams.get('debug') === '1';

  const activeSession = useProgress((s) => s.activeSession);
  const setActiveSession = useProgress((s) => s.setActiveSession);
  const addReport = useProgress((s) => s.addReport);

  const reaction = useStage((s) => s.reaction);
  const setScene = useStage((s) => s.setScene);
  const setRoundIndex = useStage((s) => s.setRoundIndex);
  const setReaction = useStage((s) => s.setReaction);

  const [session, setSession] = useState<SessionRecord | null>(
    activeSession?.id === sessionId ? activeSession : null,
  );
  const [loadError, setLoadError] = useState(false);
  const [loadingSession, setLoadingSession] = useState(!session);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [isFollowUp, setIsFollowUp] = useState(false);
  const [promptOverride, setPromptOverride] = useState<string | null>(null);
  const [latestHint, setLatestHint] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);

  const [audioOnly, setAudioOnly] = useState(session?.consent.audio_only_mode ?? false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [fillerBump, setFillerBump] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [turnError, setTurnError] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [simulateLiveDrop, setSimulateLiveDrop] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  // Audio-only live waveform bars [0.08..1]
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    Array.from({ length: WAVEFORM_BAR_COUNT }, (_, i) => 0.16 + ((i % 4) * 0.05)),
  );

  // Audio replay state (kept strictly in memory, discarded on session end)
  const [replayUrl, setReplayUrl] = useState<string | null>(null);
  const replayUrlRef = useRef<string | null>(null);
  replayUrlRef.current = replayUrl;
  const [replaying, setReplaying] = useState(false);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const replayChunksRef = useRef<Blob[]>([]);

  // Web Audio analyser for volume_variation, pitch_variation, and waveform bars
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserTimerRef = useRef<number | null>(null);
  const rmsSamplesRef = useRef<number[]>([]);
  const centroidSamplesRef = useRef<number[]>([]);

  // Nudge bubble throttle (changes at most once every 4s)
  const [displayedNudge, setDisplayedNudge] = useState('');
  const lastNudgeAtRef = useRef(0);
  const eyeBelowSinceRef = useRef<number | null>(null);
  const turnStartFillersRef = useRef(0);
  const lastFillerTriggerRef = useRef(0);
  const lastRecordedDurationRef = useRef(0);
  const recStartTimeRef = useRef(0);
  const prevFillerCountRef = useRef(0);

  // DOM refs for entrance & question-slide animations
  const videoPanelRef = useRef<HTMLDivElement>(null);
  const qCardRef = useRef<HTMLDivElement>(null);
  const metersRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const bottomBarRef = useRef<HTMLDivElement>(null);

  const speech = useSpeechRecognition();
  const media = useMediaPipeLandmarks();
  const live = useLiveSession(simulateLiveDrop);

  // Short landscape keeps desktop 1440x900 layout scaled by U
  const usePortraitLayout = metrics.isPortrait;

  // Fetch health for portrait 3-dot menu footer label
  useEffect(() => {
    void api.health().then(setHealth).catch(() => {});
  }, []);

  // Load or verify session on mount / reload
  useEffect(() => {
    if (!sessionId) {
      setLoadError(true);
      setLoadingSession(false);
      return;
    }
    if (activeSession?.id === sessionId) {
      setSession(activeSession);
      setQuestionIndex(activeSession.current_question_index);
      setAudioOnly(activeSession.consent.audio_only_mode);
      setLoadingSession(false);
      return;
    }
    setLoadingSession(true);
    void api
      .getSession(sessionId)
      .then((s) => {
        setSession(s);
        setActiveSession(s);
        setQuestionIndex(s.current_question_index);
        setAudioOnly(s.consent.audio_only_mode);
        setLoadError(false);
      })
      .catch(() => {
        setLoadError(true);
      })
      .finally(() => setLoadingSession(false));
  }, [sessionId, activeSession, setActiveSession]);

  // Configure persistent stage for room scene + body no-scroll
  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.add('no-scroll');
    setScene('room');
    setReaction('idle', true);
    stageMotion.desk.visible = false;

    return () => {
      document.body.classList.remove('no-scroll');
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (replayAudioRef.current) {
        replayAudioRef.current.pause();
        replayAudioRef.current = null;
      }
      if (replayUrlRef.current) {
        URL.revokeObjectURL(replayUrlRef.current);
      }
      stageMotion.desk.visible = false;
      requestStageRender();
    };
  }, [setScene, setReaction]);

  // Auto-request camera on entry when not audio-only (so preview fills left half immediately)
  const autoCamStartedRef = useRef<string | null>(null);
  const startMedia = media.start;
  useEffect(() => {
    if (!session || audioOnly) return;
    if (autoCamStartedRef.current === session.id) return;
    autoCamStartedRef.current = session.id;
    void startMedia();
  }, [session, audioOnly, startMedia]);

  // Keep toy aligned on right half with contact shadow (no desk mesh)
  useEffect(() => {
    if (!session) return;
    const { toy, index } = getToyByRoundKey(session.target_role);
    setRoundIndex(index);
    document.documentElement.style.setProperty('--bg', toy.pageColor);

    stageMotion.desk.visible = false;
    stageMotion.main.visible = true;
    stageMotion.main.roundIndex = index;
    stageMotion.main.fx = usePortraitLayout ? 314 : 1090;
    stageMotion.main.fy = usePortraitLayout ? 478 : 640;
    stageMotion.main.scale = usePortraitLayout ? 112 : 400;
    stageMotion.main.offsetX = 0;
    stageMotion.main.offsetY = 0;
    stageMotion.main.rotZ = 0;

    const showSidekick = session.mode === 'practice';
    stageMotion.sidekick.visible = showSidekick;
    stageMotion.sidekick.roundIndex = index;
    stageMotion.sidekick.fx = usePortraitLayout ? 244 : 900;
    stageMotion.sidekick.fy = usePortraitLayout ? 472 : 620;
    stageMotion.sidekick.scale = usePortraitLayout ? 68 : 190;
    stageMotion.sidekick.offsetX = 0;
    stageMotion.sidekick.offsetY = 0;
    stageMotion.sidekick.rotZ = (-12 * Math.PI) / 180;

    requestStageRender();
  }, [session, usePortraitLayout, setRoundIndex]);

  // Room entrance animation: video panel slides 30u from left (700ms out3),
  // then question card, meters, and transcript rise 16u with 100ms stagger.
  useEffect(() => {
    if (!session) return;
    if (reduceMotion) return;

    const ac = new AbortController();

    if (videoPanelRef.current) {
      const el = videoPanelRef.current;
      el.style.opacity = '0';
      el.style.transform = 'translateX(calc(-30 * var(--u)))';
      void tween(
        700,
        (e) => {
          el.style.opacity = String(e);
          el.style.transform = `translateX(calc(${-30 * (1 - e)} * var(--u)))`;
        },
        'out3',
        ac.signal,
      ).then(() => {
        el.style.transform = '';
      });
    }

    const staggered = [
      qCardRef.current,
      metersRef.current,
      transcriptRef.current,
      bottomBarRef.current,
    ];
    staggered.forEach((el, idx) => {
      if (!el) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(calc(16 * var(--u)))';
      void wait((idx + 1) * 100, ac.signal).then(() =>
        tween(
          700,
          (e) => {
            el.style.opacity = String(e);
            el.style.transform = `translateY(calc(${16 * (1 - e)} * var(--u)))`;
          },
          'out3',
          ac.signal,
        ).then(() => {
          el.style.transform = '';
        }),
      );
    });

    return () => ac.abort();
  }, [session?.id, reduceMotion]);

  // Speak helper using Web Speech Synthesis (en-IN preferred, else en-US, rate 0.95)
  const speakText = useCallback(
    (text: string) => {
      if (voiceMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
          voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (preferred) utt.voice = preferred;
        utt.lang = preferred?.lang ?? 'en-IN';
        utt.rate = 0.95;

        utt.onstart = () => setReaction('speaking', true);
        utt.onend = () => {
          if (!recording) setReaction('idle', true);
        };
        utt.onerror = () => {
          if (!recording) setReaction('idle', true);
        };
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore speech synthesis blockers
      }
    },
    [voiceMuted, recording, setReaction],
  );

  // Speak Question 1 after room entrance
  const spokenInitialRef = useRef<string | null>(null);
  useEffect(() => {
    if (!session || spokenInitialRef.current === session.id) return;
    const firstQ = session.questions[questionIndex];
    if (!firstQ) return;
    spokenInitialRef.current = session.id;
    const t = window.setTimeout(() => {
      speakText(firstQ.prompt);
    }, 600);
    return () => window.clearTimeout(t);
  }, [session, questionIndex, speakText]);

  // Stop speech synthesis immediately when muted
  useEffect(() => {
    if (voiceMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      if (!recording && reaction === 'speaking') {
        setReaction('idle', true);
      }
    }
  }, [voiceMuted, recording, reaction, setReaction]);

  // Nudge bubble throttling (at most once per 4s, immediate on paused or complete)
  useEffect(() => {
    if (reduceMotion) {
      setDisplayedNudge(getReactionVisual(reaction).label);
      return;
    }
    const candidate = live.liveNudge;
    if (!candidate) return;
    if (candidate === 'Live tips paused' || candidate.startsWith('All done')) {
      setDisplayedNudge(candidate);
      lastNudgeAtRef.current = Date.now();
      return;
    }
    const now = Date.now();
    if (!displayedNudge || now - lastNudgeAtRef.current >= 4000) {
      setDisplayedNudge(candidate);
      lastNudgeAtRef.current = now;
    }
  }, [live.liveNudge, displayedNudge, reduceMotion, reaction]);

  // Filler counter bump (scale 1.2 for 300ms on increase)
  useEffect(() => {
    if (live.fillerCount > prevFillerCountRef.current) {
      setFillerBump(true);
      const t = window.setTimeout(() => setFillerBump(false), 300);
      prevFillerCountRef.current = live.fillerCount;
      return () => window.clearTimeout(t);
    }
    prevFillerCountRef.current = live.fillerCount;
  }, [live.fillerCount]);

  // Cleanup audio capture helpers
  const stopAudioCapture = useCallback(() => {
    if (analyserTimerRef.current !== null) {
      window.clearInterval(analyserTimerRef.current);
      analyserTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveformBars(
      Array.from({ length: WAVEFORM_BAR_COUNT }, (_, i) => 0.16 + ((i % 4) * 0.05)),
    );
  }, []);

  const stopRecording = useCallback(() => {
    if (!recording) return;
    setRecording(false);
    const dur = Math.max(elapsedSec, (Date.now() - recStartTimeRef.current) / 1000);
    lastRecordedDurationRef.current = dur;

    speech.stop();
    live.disconnect();
    stopAudioCapture();

    setReaction('idle', true);
    eyeBelowSinceRef.current = null;
  }, [recording, elapsedSec, speech, live, stopAudioCapture, setReaction]);

  const startRecording = useCallback(async () => {
    if (!session || recording || submitting) return;
    setTurnError(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (replayUrl) {
      URL.revokeObjectURL(replayUrl);
      setReplayUrl(null);
    }

    recStartTimeRef.current = Date.now();
    lastRecordedDurationRef.current = 0;
    setElapsedSec(0);
    turnStartFillersRef.current = live.fillerCount;
    lastFillerTriggerRef.current = live.fillerCount;
    rmsSamplesRef.current = [];
    centroidSamplesRef.current = [];

    setRecording(true);
    setReaction('listening', true);
    live.connect(session.id);
    speech.start();

    if (!audioOnly && !media.cameraEnabled && !media.permissionDenied) {
      void media.start();
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioStreamRef.current = micStream;

        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(micStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);

          const freqData = new Uint8Array(analyser.frequencyBinCount);
          analyserTimerRef.current = window.setInterval(() => {
            const { rms, centroid } = sampleAnalyserFrame(analyser);
            rmsSamplesRef.current.push(rms);
            centroidSamplesRef.current.push(centroid);

            analyser.getByteFrequencyData(freqData);
            const bars: number[] = [];
            const stride = Math.max(1, Math.floor(freqData.length / 3 / WAVEFORM_BAR_COUNT));
            for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
              const val = freqData[Math.min(freqData.length - 1, i * stride)] ?? 0;
              bars.push(Math.max(0.12, Math.min(1, val / 210)));
            }
            setWaveformBars(bars);
          }, 90);
        }

        if (session.consent.allow_short_audio_replay && typeof MediaRecorder !== 'undefined') {
          replayChunksRef.current = [];
          const rec = new MediaRecorder(micStream);
          rec.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) replayChunksRef.current.push(e.data);
          };
          rec.onstop = () => {
            if (replayChunksRef.current.length > 0) {
              const blob = new Blob(replayChunksRef.current, { type: rec.mimeType || 'audio/webm' });
              const url = URL.createObjectURL(blob);
              setReplayUrl(url);
            }
          };
          mediaRecorderRef.current = rec;
          rec.start();
        }
      } catch {
        // Mic optional when typing fallback is active
      }
    }
  }, [
    session,
    recording,
    submitting,
    replayUrl,
    live,
    speech,
    audioOnly,
    media,
    setReaction,
  ]);

  // 500ms timer & live frame emitter while recording
  const combinedTranscript = speech.interim
    ? `${speech.transcript.trim()} ${speech.interim.trim()}`.trim()
    : speech.transcript;

  const latestFrameDataRef = useRef({
    transcript: '',
    eyeContactPct: 100,
    audioOnly: false,
  });
  latestFrameDataRef.current = {
    transcript: combinedTranscript,
    eyeContactPct: audioOnly ? 100 : media.cameraEnabled ? media.eyeContactPct : 75,
    audioOnly,
  };

  const sendLiveFrame = live.sendFrame;
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const sec = (Date.now() - recStartTimeRef.current) / 1000;
      setElapsedSec(sec);
      const data = latestFrameDataRef.current;
      sendLiveFrame({
        transcript: data.transcript,
        elapsed_seconds: sec,
        eye_contact_pct: data.eyeContactPct,
      });
    }, 500);
    return () => window.clearInterval(timer);
  }, [recording, sendLiveFrame]);

  // Live reaction triggers during recording
  useEffect(() => {
    if (!recording) return;
    const eyePct = audioOnly ? 100 : media.cameraEnabled ? media.eyeContactPct : 75;

    if (!audioOnly && eyePct < 52) {
      if (eyeBelowSinceRef.current === null) {
        eyeBelowSinceRef.current = Date.now();
      } else if (Date.now() - eyeBelowSinceRef.current >= 3000) {
        setReaction('eyecontact');
        return;
      }
    } else {
      eyeBelowSinceRef.current = null;
    }

    if (live.liveWpm > 165 && live.wordCount > 15) {
      setReaction('slowdown');
      return;
    }

    if (live.fillerCount - lastFillerTriggerRef.current >= 3) {
      lastFillerTriggerRef.current = live.fillerCount;
      playShhPop();
      setReaction('fillers');
      return;
    }

    if (reaction === 'idle') {
      setReaction('listening');
    }
  }, [
    recording,
    audioOnly,
    media.cameraEnabled,
    media.eyeContactPct,
    live.liveWpm,
    live.wordCount,
    live.fillerCount,
    reaction,
    setReaction,
  ]);

  // Spacebar toggles recording when focus is not in transcript textarea/input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'BUTTON' || tag === 'SELECT') return;
      e.preventDefault();
      if (recording) stopRecording();
      else void startRecording();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [recording, stopRecording, startRecording]);

  const currentQuestion = session?.questions[questionIndex] ?? null;
  const displayedPrompt = promptOverride ?? currentQuestion?.prompt ?? '';
  const wordCount = countWords(combinedTranscript);

  // Submit current answer
  const handleSubmitTurn = async () => {
    if (!session || !currentQuestion || submitting || wordCount === 0) return;

    const currentDuration = recording
      ? Math.max(elapsedSec, (Date.now() - recStartTimeRef.current) / 1000)
      : lastRecordedDurationRef.current > 0
        ? lastRecordedDurationRef.current
        : elapsedSec;

    if (recording) {
      stopRecording();
    }

    if (currentDuration < 0.6) {
      setTurnError('That was under 0.6 seconds — record for at least a second before submitting.');
      return;
    }

    setTurnError(null);
    setSubmitting(true);

    const wasProud =
      live.liveWpm >= 110 && live.liveWpm <= 150 && live.fillerCount <= 2;
    if (wasProud) {
      setReaction('proud', true);
      playChime();
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
      await wait(650);
    }

    setReaction('thinking', true);

    try {
      const variation = computeAudioVariationFromSamples(
        rmsSamplesRef.current,
        centroidSamplesRef.current,
      );
      const bodyMetrics = audioOnly
        ? neutralBodySummary(false)
        : media.getSummary();

      const resp = await api.submitTurn(session.id, {
        question_id: currentQuestion.id,
        question_text: displayedPrompt,
        transcript: combinedTranscript.trim(),
        duration_seconds: Number(currentDuration.toFixed(2)),
        pause_count: speech.pauseStats.pause_count,
        longest_pause_sec: speech.pauseStats.longest_pause_sec,
        volume_variation: variation.volume_variation,
        pitch_variation: variation.pitch_variation,
        low_confidence_words: speech.lowConfidenceWords,
        body_metrics: bodyMetrics,
      });

      if (resp.hint) {
        setLatestHint(resp.hint);
      }

      if (resp.action === 'follow_up') {
        setIsFollowUp(true);
        setPromptOverride(resp.message);
        speech.reset();
        live.resetMetrics();
        setElapsedSec(0);
        lastRecordedDurationRef.current = 0;

        stageMotion.main.rotZ = (8 * Math.PI) / 180;
        requestStageRender();
        window.setTimeout(() => {
          stageMotion.main.rotZ = 0;
          requestStageRender();
        }, 1200);

        speakText(resp.message);
      } else if (resp.action === 'next_question') {
        setIsFollowUp(false);
        setPromptOverride(null);
        speech.reset();
        live.resetMetrics();
        setElapsedSec(0);
        lastRecordedDurationRef.current = 0;

        if (qCardRef.current && !reduceMotion) {
          const el = qCardRef.current;
          await tween(
            240,
            (e) => {
              el.style.opacity = String(1 - e);
              el.style.transform = `translateX(calc(${-24 * e} * var(--u)))`;
            },
            'in2',
          );
          setQuestionIndex((i) => i + 1);
          await tween(
            380,
            (e) => {
              el.style.opacity = String(e);
              el.style.transform = `translateX(calc(${24 * (1 - e)} * var(--u)))`;
            },
            'out3',
          );
          el.style.transform = '';
        } else {
          setQuestionIndex((i) => i + 1);
        }

        const nextPrompt = resp.next_question?.prompt ?? resp.message;
        speakText(nextPrompt);
      } else {
        setReaction('celebrate', true);
        setDisplayedNudge('All done!');
        playChime();
        media.stop();
        if (replayUrl) {
          URL.revokeObjectURL(replayUrl);
          setReplayUrl(null);
        }
        const report = await api.finishSession(session.id);
        addReport(report);
        await wait(reduceMotion ? 100 : 1200);
        navigate(`/report/${report.id}`);
      }
    } catch (err) {
      setTurnError(err instanceof Error ? err.message : 'Failed to submit turn.');
      setReaction('idle', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndSession = async () => {
    stopRecording();
    media.stop();
    if (replayUrl) {
      URL.revokeObjectURL(replayUrl);
      setReplayUrl(null);
    }
    if (!session) {
      navigate('/');
      return;
    }
    try {
      const report = await api.finishSession(session.id);
      addReport(report);
      navigate(`/report/${report.id}`);
    } catch {
      navigate('/');
    }
  };

  const handleHintBuddyTap = async () => {
    if (session?.mode !== 'practice') return;
    playPop(540);
    setHintOpen((v) => !v);
    if (!reduceMotion) {
      await tween(140, (e) => {
        stageMotion.sidekick.offsetY = -24 * e;
        requestStageRender();
      }, 'out3');
      await tween(180, (e) => {
        stageMotion.sidekick.offsetY = -24 * (1 - e);
        requestStageRender();
      }, 'in2');
      stageMotion.sidekick.offsetY = 0;
    }
  };

  const handleReplayToggle = () => {
    if (!replayUrl) return;
    if (replaying && replayAudioRef.current) {
      replayAudioRef.current.pause();
      setReplaying(false);
      return;
    }
    const audio = new Audio(replayUrl);
    replayAudioRef.current = audio;
    audio.onended = () => setReplaying(false);
    setReplaying(true);
    void audio.play().catch(() => setReplaying(false));
  };

  const activeToy = session ? getToyByRoundKey(session.target_role).toy : TOYS[0];

  if (!loadingSession && (loadError || !session)) {
    return (
      <main className="relative flex min-h-[100dvh] w-full items-center justify-center px-4">
        <Nav />
        <div className="glass-contrast z-10 w-full max-w-[460px] rounded-[28px] p-8 text-center shadow-2xl">
          <h1 className="text-2xl font-medium">We can&apos;t find that session</h1>
          <p className="mt-2 text-sm text-white/80">
            It may have been cleared or the link might be incomplete.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/"
              className="spring-btn rounded-full bg-white px-5 py-2.5 text-sm font-medium text-[#3A1830]"
            >
              Back to Home
            </Link>
            <Link
              to="/progress"
              className="spring-btn glass-contrast rounded-full px-5 py-2.5 text-sm font-medium text-white"
            >
              View Progress
            </Link>
          </div>
        </div>
        <FooterBadge />
      </main>
    );
  }

  if (loadingSession || !session || !currentQuestion) {
    return (
      <main className="relative flex min-h-[100dvh] w-full items-center justify-center">
        <Nav />
        <div className="glass-contrast rounded-full px-5 py-2.5 text-sm">Loading room…</div>
      </main>
    );
  }

  const clampedWpm = Math.min(220, Math.max(40, live.liveWpm || 40));
  const needleDeg = -70 + ((clampedWpm - 40) / 180) * 140;
  const eyeRingPct = audioOnly ? 0 : media.cameraEnabled ? media.eyeContactPct : 75;
  const eyeCircumference = 2 * Math.PI * 14;
  const eyeDashOffset = eyeCircumference * (1 - Math.min(100, Math.max(0, eyeRingPct)) / 100);

  const frameBoxBase: React.CSSProperties = usePortraitLayout
    ? {
        position: 'fixed',
        left: 'calc(50% - 195 * var(--u))',
        top: 0,
        width: 'calc(390 * var(--u))',
        height: 'calc(844 * var(--u))',
        pointerEvents: 'none',
      }
    : {
        position: 'fixed',
        left: 'calc(50% - 720 * var(--u))',
        top: 'calc(50% - 450 * var(--u))',
        width: 'calc(1440 * var(--u))',
        height: 'calc(900 * var(--u))',
        pointerEvents: 'none',
      };

  const portraitThreeDotMenu = usePortraitLayout ? (
    <div className="relative">
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-label="Room audio and session options"
        onClick={() => setMenuOpen((v) => !v)}
        className="spring-btn flex items-center justify-center rounded-full border border-white/80 text-white"
        style={{
          width: 'max(28px, calc(42 * var(--u)))',
          height: 'max(28px, calc(42 * var(--u)))',
        }}
      >
        <MoreVertical className="h-[46%] w-[46%]" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-56 rounded-2xl bg-white/95 p-3 text-[#3A1830] shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const next = !audioOnly;
              setAudioOnly(next);
              if (next) media.stop();
              else void media.start();
              setMenuOpen(false);
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#3A1830]/10"
          >
            <span>Audio only</span>
            <span>{audioOnly ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setVoiceMuted((m) => !m);
              setMenuOpen(false);
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#3A1830]/10"
          >
            <span>Mute voice</span>
            <span>{voiceMuted ? 'On' : 'Off'}</span>
          </button>

          {replayUrl && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                handleReplayToggle();
                setMenuOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#3A1830]/10"
            >
              <span>{replaying ? 'Stop replay' : 'Replay my answer'}</span>
              <Play className="h-3.5 w-3.5" />
            </button>
          )}

          {health && (
            <div className="mt-2 border-t border-[#3A1830]/10 px-3 pt-2 text-[11px] text-[#3A1830]/65">
              {API_MODE === 'mock' ? 'Demo data · ' : ''}
              {health.llm_mode}
            </div>
          )}
        </div>
      )}
    </div>
  ) : null;

  const showLiveVideo = !audioOnly && media.cameraEnabled;

  return (
    <main className="interactive-surface relative h-[100dvh] w-full overflow-hidden">
      <Nav rightExtra={portraitThreeDotMenu} />

      {/* Back frame layer (z-index 2) for contact shadows under toys */}
      <div style={{ ...frameBoxBase, zIndex: 2 }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={
            usePortraitLayout
              ? {
                  left: 'calc(314 * var(--u))',
                  top: 'calc(470 * var(--u))',
                  width: 'calc(105 * var(--u))',
                  height: 'calc(14 * var(--u))',
                  transform: 'translateX(-50%)',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                }
              : {
                  left: 'calc(1090 * var(--u))',
                  top: 'calc(626 * var(--u))',
                  width: 'calc(280 * var(--u))',
                  height: 'calc(30 * var(--u))',
                  transform: 'translateX(-50%)',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                }
          }
        />

        {session.mode === 'practice' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={
              usePortraitLayout
                ? {
                    left: 'calc(244 * var(--u))',
                    top: 'calc(466 * var(--u))',
                    width: 'calc(64 * var(--u))',
                    height: 'calc(10 * var(--u))',
                    transform: 'translateX(-50%)',
                    background: 'radial-gradient(closest-side, rgba(60,10,40,.24), transparent)',
                  }
                : {
                    left: 'calc(900 * var(--u))',
                    top: 'calc(610 * var(--u))',
                    width: 'calc(135 * var(--u))',
                    height: 'calc(16 * var(--u))',
                    transform: 'translateX(-50%)',
                    background: 'radial-gradient(closest-side, rgba(60,10,40,.24), transparent)',
                  }
            }
          />
        )}
      </div>

      {/* Front frame layer (z-index 8) */}
      <div style={{ ...frameBoxBase, zIndex: 8 }}>
        {/* Left Half: Large Video / Audio-only / Permission Tile */}
        <div
          ref={videoPanelRef}
          className="pointer-events-auto absolute overflow-hidden bg-black/25"
          style={
            usePortraitLayout
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'calc(106 * var(--u))',
                  width: 'calc(350 * var(--u))',
                  height: 'calc(248 * var(--u))',
                  borderRadius: 'calc(22 * var(--u))',
                  border: '2px solid rgba(255, 255, 255, 0.4)',
                }
              : {
                  left: 'calc(40 * var(--u))',
                  top: 'calc(100 * var(--u))',
                  width: 'calc(700 * var(--u))',
                  height: 'calc(525 * var(--u))',
                  borderRadius: 'calc(28 * var(--u))',
                  border: '2px solid rgba(255, 255, 255, 0.4)',
                }
          }
        >
          {/* Persistent video element so MediaPipe always uses the exact same node */}
          <video
            ref={media.videoRef}
            muted
            playsInline
            aria-label="Mirrored local camera video"
            className={`h-full w-full object-cover ${showLiveVideo ? 'block' : 'hidden'}`}
            style={{ transform: 'scaleX(-1)' }}
          />

          {/* Faint dashed face-guide oval (30% opacity) fading out once face is detected */}
          {showLiveVideo && (
            <svg
              aria-hidden="true"
              viewBox="0 0 400 300"
              className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300"
              style={{ opacity: media.faceDetected ? 0 : 0.3 }}
            >
              <ellipse
                cx="200"
                cy="145"
                rx="78"
                ry="102"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeDasharray="8 6"
              />
            </svg>
          )}

          {/* Audio-only state: same-size tile with mic icon and live AnalyserNode waveform */}
          {audioOnly && (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-black/25 px-6 text-white ${
                usePortraitLayout ? 'gap-2.5 pb-6' : 'gap-5'
              }`}
            >
              <div
                className={`flex items-center justify-center rounded-full bg-white/15 ${
                  usePortraitLayout ? 'h-11 w-11' : 'h-16 w-16'
                }`}
              >
                <Mic className={usePortraitLayout ? 'h-5 w-5' : 'h-8 w-8'} aria-hidden="true" />
              </div>

              <div
                aria-label="Live microphone waveform"
                className={`flex items-end justify-center gap-1.5 ${usePortraitLayout ? 'h-12' : 'h-20'}`}
              >
                {waveformBars.map((bar, idx) => (
                  <span
                    key={idx}
                    className="w-1.5 rounded-full bg-white/85 transition-all duration-75"
                    style={{
                      height: `${Math.round(bar * 100)}%`,
                      opacity: recording ? 0.95 : 0.4,
                    }}
                  />
                ))}
              </div>

              <div className="text-center">
                <div className="text-sm font-medium">Audio-only practice</div>
                <div className="mt-0.5 text-xs text-white/75">
                  Camera off — Presence is scored neutrally without lowering your score.
                </div>
              </div>
            </div>
          )}

          {/* Camera permission pending or denied state */}
          {!audioOnly && !media.cameraEnabled && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#280A19]/65 px-6 text-center text-white">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                <Camera className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="max-w-sm">
                <div className="text-base font-medium">
                  {media.permissionDenied
                    ? 'Camera permission blocked or unavailable'
                    : 'Allow camera for local eye-contact coaching'}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-white/80">
                  Video runs locally in your browser and never leaves your device.
                </p>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void media.start()}
                  className="spring-btn rounded-full bg-white px-5 py-2 text-xs font-medium text-[#3A1830]"
                >
                  Allow camera
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudioOnly(true);
                    media.stop();
                  }}
                  className="spring-btn glass-contrast rounded-full px-5 py-2 text-xs font-medium text-white"
                >
                  Continue audio-only
                </button>
              </div>
            </div>
          )}

          {/* Top-left recording pill (red dot + mm:ss) */}
          {recording && (
            <div className="glass-contrast absolute left-4 top-4 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium tabular-nums text-white shadow">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D6D]" aria-hidden="true" />
              <span>{formatTimer(elapsedSec)}</span>
            </div>
          )}

          {/* Bottom-center live nudge glass speech pill inside video panel */}
          {(displayedNudge || live.livePaused) && (
            <div
              aria-live="polite"
              className="glass-contrast absolute bottom-4 left-1/2 max-w-[88%] -translate-x-1/2 rounded-full px-4 py-2 text-center text-white shadow-lg"
              style={{
                fontSize: usePortraitLayout ? 'max(11px, calc(12 * var(--u)))' : 'max(12px, calc(15 * var(--u)))',
                backgroundColor: 'rgba(28, 8, 20, 0.56)',
              }}
            >
              {live.livePaused ? 'Live tips paused' : displayedNudge}
            </div>
          )}
        </div>

        {/* Live meters under the video */}
        <div
          ref={metersRef}
          className="pointer-events-auto absolute flex items-center"
          style={
            usePortraitLayout
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'calc(642 * var(--u))',
                  width: 'calc(350 * var(--u))',
                  gap: 'calc(10 * var(--u))',
                }
              : {
                  left: 'calc(40 * var(--u))',
                  top: 'calc(645 * var(--u))',
                  width: 'calc(700 * var(--u))',
                  gap: 'calc(20 * var(--u))',
                }
          }
        >
          {/* Pace gauge chip */}
          <div
            className="glass-contrast flex items-center gap-2.5 rounded-2xl px-3.5"
            style={
              usePortraitLayout
                ? { width: 'calc(110 * var(--u))', height: 'calc(56 * var(--u))' }
                : { width: 'calc(220 * var(--u))', height: 'calc(64 * var(--u))' }
            }
          >
            <svg viewBox="0 0 44 28" className="h-6 w-9 shrink-0" aria-hidden="true">
              <path
                d="M6 24 A16 16 0 0 1 38 24"
                fill="none"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M15 10 A16 16 0 0 1 29 10"
                fill="none"
                stroke="#8CF0B4"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <g transform={`translate(22 24) rotate(${needleDeg})`}>
                <line x1="0" y1="0" x2="0" y2="-15" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            </svg>
            <div className="leading-tight">
              <div className="text-[11px] opacity-75">Pace</div>
              <div className="whitespace-nowrap text-xs font-medium tabular-nums sm:text-sm">
                {live.liveWpm} WPM
              </div>
            </div>
          </div>

          {/* Fillers chip */}
          <div
            className="glass-contrast flex items-center justify-between gap-2 rounded-2xl px-3.5"
            style={
              usePortraitLayout
                ? { width: 'calc(110 * var(--u))', height: 'calc(56 * var(--u))' }
                : { width: 'calc(220 * var(--u))', height: 'calc(64 * var(--u))' }
            }
          >
            <div className="leading-tight">
              <div className="text-[11px] opacity-75">Fillers</div>
              <div
                className="text-sm font-medium tabular-nums transition-transform duration-300"
                style={{ transform: fillerBump ? 'scale(1.2)' : 'scale(1)' }}
              >
                {live.fillerCount}
              </div>
            </div>
          </div>

          {/* Eye contact ring chip (hidden in audio-only mode) */}
          {!audioOnly && (
            <div
              className="glass-contrast flex items-center gap-2.5 rounded-2xl px-3.5"
              style={
                usePortraitLayout
                  ? { width: 'calc(110 * var(--u))', height: 'calc(56 * var(--u))' }
                  : { width: 'calc(220 * var(--u))', height: 'calc(64 * var(--u))' }
              }
            >
              <svg viewBox="0 0 36 36" className="h-7 w-7 shrink-0 -rotate-90" aria-hidden="true">
                <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="3.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke={eyeRingPct >= 52 ? '#8CF0B4' : '#FFD66B'}
                  strokeWidth="3.5"
                  strokeDasharray={eyeCircumference}
                  strokeDashoffset={eyeDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="leading-tight">
                <div className="text-[11px] opacity-75">Eye</div>
                <div className="text-sm font-medium tabular-nums">{eyeRingPct}%</div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop "Replay my answer" button (left 40u, top 725u when available) */}
        {!usePortraitLayout && session.consent.allow_short_audio_replay && replayUrl && (
          <button
            type="button"
            onClick={handleReplayToggle}
            className="spring-btn glass-contrast pointer-events-auto absolute flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-white"
            style={{
              left: 'calc(40 * var(--u))',
              top: 'calc(725 * var(--u))',
            }}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{replaying ? 'Stop replay' : 'Replay my answer'}</span>
          </button>
        )}

        {/* Right Half: Question card (fits above toy top ~240u on desktop) */}
        <div
          ref={qCardRef}
          className="pointer-events-auto absolute"
          style={
            usePortraitLayout
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'calc(368 * var(--u))',
                  width: session.mode === 'practice' ? 'calc(194 * var(--u))' : 'calc(230 * var(--u))',
                }
              : {
                  left: 'calc(780 * var(--u))',
                  top: 'calc(100 * var(--u))',
                  width: 'calc(620 * var(--u))',
                }
          }
        >
          <div className="flex items-center gap-2">
            {isFollowUp ? (
              <span className="rounded-full bg-white px-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#3A1830]">
                Follow-up
              </span>
            ) : (
              <span
                className="glass-contrast rounded-full px-2.5 py-0.5 uppercase text-white/90"
                style={{
                  fontSize: 'max(11px, calc(12 * var(--u)))',
                  letterSpacing: '0.08em',
                }}
              >
                Question {questionIndex + 1} of {session.questions.length}
              </span>
            )}
            <span className="glass-contrast rounded-full px-2.5 py-0.5 text-[11px] capitalize text-white">
              {currentQuestion.difficulty}
            </span>
          </div>

          <h1
            className="mt-2 font-medium text-white"
            style={{
              fontSize: usePortraitLayout
                ? 'max(13.5px, calc(15.5 * var(--u)))'
                : 'max(18px, calc(28 * var(--u)))',
              lineHeight: 1.15,
            }}
          >
            {displayedPrompt}
          </h1>

          {session.mode === 'practice' && latestHint && (
            <p
              className="glass-contrast mt-2 flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 italic text-white/90"
              style={{
                fontSize: usePortraitLayout ? 'max(11px, calc(11.5 * var(--u)))' : 'max(11px, calc(14 * var(--u)))',
              }}
            >
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFD66B]" aria-hidden="true" />
              <span>{latestHint}</span>
            </p>
          )}
        </div>

        {/* Hint buddy clickable hit area (practice mode only) */}
        {session.mode === 'practice' && (
          <>
            <button
              type="button"
              aria-label={`Ask ${activeToy.sidekick.name} for a coaching hint`}
              onClick={() => void handleHintBuddyTap()}
              className="pointer-events-auto absolute rounded-full focus-visible:outline-white"
              style={
                usePortraitLayout
                  ? {
                      left: 'calc(212 * var(--u))',
                      top: 'calc(395 * var(--u))',
                      width: 'calc(64 * var(--u))',
                      height: 'calc(72 * var(--u))',
                    }
                  : {
                      left: 'calc(815 * var(--u))',
                      top: 'calc(430 * var(--u))',
                      width: 'calc(170 * var(--u))',
                      height: 'calc(190 * var(--u))',
                    }
              }
            />
            {hintOpen && (
              <div
                role="status"
                className="pointer-events-auto absolute max-w-[260px] rounded-2xl bg-white p-3 text-xs font-medium leading-snug text-[#3A1830] shadow-xl"
                style={
                  usePortraitLayout
                    ? { left: 'calc(150 * var(--u))', top: 'calc(340 * var(--u))' }
                    : { left: 'calc(790 * var(--u))', top: 'calc(360 * var(--u))' }
                }
              >
                {latestHint ?? 'I will have a tip after your first answer.'}
              </div>
            )}
          </>
        )}

        {/* Right column: Editable Transcript box */}
        <div
          ref={transcriptRef}
          className="glass-contrast pointer-events-auto absolute flex flex-col"
          style={
            usePortraitLayout
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'calc(488 * var(--u))',
                  width: 'calc(350 * var(--u))',
                  height: 'calc(140 * var(--u))',
                  borderRadius: 'calc(20 * var(--u))',
                  padding: 'calc(12 * var(--u)) calc(14 * var(--u))',
                }
              : {
                  left: 'calc(780 * var(--u))',
                  top: 'calc(660 * var(--u))',
                  width: 'calc(620 * var(--u))',
                  height: 'calc(120 * var(--u))',
                  borderRadius: 'calc(22 * var(--u))',
                  padding: 'calc(14 * var(--u)) calc(18 * var(--u))',
                }
          }
        >
          {(!speech.supported || speech.permissionDenied) && (
            <div className="mb-1 text-[11px] text-white/80">
              {speech.errorMessage ??
                'Speech dictation unavailable — type directly below while the timer runs.'}
            </div>
          )}

          <textarea
            aria-label="Live answer transcript"
            value={combinedTranscript}
            onChange={(e) => speech.setTranscript(e.target.value)}
            placeholder="Your words will appear here as you speak."
            className="transcript-area h-full w-full flex-1 resize-none bg-transparent text-white placeholder-white/55 focus:outline-none"
            style={{
              fontSize: usePortraitLayout
                ? 'max(13px, calc(15 * var(--u)))'
                : 'max(13px, calc(17 * var(--u)))',
              fontWeight: 300,
              lineHeight: 1.32,
            }}
          />

          {speech.lowConfidenceWords.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-white/15 pt-1 text-[11px] text-white/85">
              <span className="opacity-70">Check phrasing:</span>
              {speech.lowConfidenceWords.slice(0, 6).map((w) => (
                <span key={w} className="border-b border-dotted border-white">
                  {w}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Turn error toast */}
      {turnError && (
        <div
          role="alert"
          className="fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-[#3A1830] px-5 py-2 text-xs font-medium text-white shadow-xl"
        >
          {turnError}
        </div>
      )}

      {/* Hidden ?debug=1 reaction & live-drop testing panel */}
      {debugMode && (
        <aside
          aria-label="Debug reactions panel"
          className="fixed right-4 top-24 z-50 w-56 rounded-2xl bg-[#3A1830]/92 p-3 text-xs text-white shadow-2xl backdrop-blur"
        >
          <div className="mb-2 flex items-center justify-between font-medium">
            <span>Debug Reactions</span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px]">{reaction}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {ALL_REACTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReaction(r)}
                className="rounded-lg px-1.5 py-1 text-[11px] capitalize"
                style={{
                  backgroundColor: reaction === r ? '#FFFFFF' : 'rgba(255,255,255,0.14)',
                  color: reaction === r ? '#3A1830' : '#FFFFFF',
                }}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSimulateLiveDrop((v) => !v)}
            className="mt-2 w-full rounded-lg bg-white/15 px-2 py-1.5 text-[11px] font-medium hover:bg-white/25"
          >
            {simulateLiveDrop ? 'Restore live tips' : 'Simulate live drop'}
          </button>
        </aside>
      )}

      {/* Bottom bar (fixed, z-index 20) */}
      <div
        ref={bottomBarRef}
        className="fixed z-20 flex items-center justify-between"
        style={
          usePortraitLayout
            ? {
                left: 'calc(50% - 195 * var(--u))',
                width: 'calc(390 * var(--u))',
                bottom: 'max(calc(16 * var(--u)), env(safe-area-inset-bottom))',
                padding: '0 calc(20 * var(--u))',
              }
            : {
                left: 0,
                right: 0,
                bottom: 'calc(40 * var(--u))',
                height: 'calc(56 * var(--u))',
                padding: '0 calc(50 * var(--u))',
              }
        }
      >
        {usePortraitLayout ? (
          <button
            type="button"
            onClick={() => setConfirmEnd(true)}
            className="spring-btn glass-contrast rounded-full px-3.5 py-2 text-xs font-medium text-white"
          >
            End session
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-pressed={audioOnly}
              onClick={() => {
                const next = !audioOnly;
                setAudioOnly(next);
                if (next) media.stop();
                else void media.start();
              }}
              className="spring-btn flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: audioOnly ? '#FFFFFF' : 'rgba(40, 10, 25, 0.28)',
                color: audioOnly ? '#3A1830' : '#FFFFFF',
              }}
            >
              {audioOnly ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              <span>Audio only</span>
            </button>

            <button
              type="button"
              aria-pressed={voiceMuted}
              onClick={() => setVoiceMuted((v) => !v)}
              className="spring-btn flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: voiceMuted ? '#FFFFFF' : 'rgba(40, 10, 25, 0.28)',
                color: voiceMuted ? '#3A1830' : '#FFFFFF',
              }}
            >
              {voiceMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>Mute voice</span>
            </button>
          </div>
        )}

        {/* Center Record button */}
        <div className="relative flex flex-col items-center">
          {recording && (
            <span className="glass-contrast pointer-events-none absolute bottom-full mb-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums text-white">
              {formatTimer(elapsedSec)}
            </span>
          )}
          <div className="relative flex items-center justify-center">
            {recording && (
              <span
                aria-hidden="true"
                className="rec-pulse-ring pointer-events-none absolute inset-0 rounded-full border-4 border-white"
              />
            )}
            <button
              type="button"
              aria-label={recording ? 'Stop recording' : 'Start recording'}
              onClick={() => {
                if (recording) stopRecording();
                else void startRecording();
              }}
              className="spring-btn relative flex items-center justify-center rounded-full bg-white shadow-xl"
              style={{
                width: usePortraitLayout ? 'calc(80 * var(--u))' : 'calc(88 * var(--u))',
                height: usePortraitLayout ? 'calc(80 * var(--u))' : 'calc(88 * var(--u))',
                minWidth: 56,
                minHeight: 56,
              }}
            >
              {recording ? (
                <Square className="h-7 w-7 rounded-sm fill-[#FF4D6D] text-[#FF4D6D]" />
              ) : (
                <span className="h-7 w-7 rounded-full bg-[#FF4D6D]" />
              )}
            </button>
          </div>
        </div>

        {/* Right group */}
        {usePortraitLayout ? (
          <button
            type="button"
            aria-label="Submit answer"
            disabled={wordCount === 0 || submitting}
            onClick={() => void handleSubmitTurn()}
            className="spring-btn flex items-center justify-center rounded-full bg-white text-[#3A1830] shadow-md disabled:opacity-40"
            style={{
              width: 'calc(52 * var(--u))',
              height: 'calc(52 * var(--u))',
              minWidth: 44,
              minHeight: 44,
            }}
          >
            <Check className="h-5 w-5" />
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={wordCount === 0 || submitting}
              onClick={() => void handleSubmitTurn()}
              className="spring-btn rounded-full bg-white px-6 py-3 text-sm font-medium text-[#3A1830] shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? 'Submitting…' : 'Submit answer'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              className="spring-btn glass-contrast rounded-full px-5 py-3 text-sm font-normal text-white"
            >
              End session
            </button>
          </div>
        )}
      </div>

      {/* End session confirmation */}
      {confirmEnd && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="End interview session"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#280A19]/45 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-[#3A1830] shadow-2xl">
            <h2 className="text-lg font-medium">End session early?</h2>
            <p className="mt-1.5 text-sm text-[#3A1830]/80">
              We will generate your coaching report from the answers you have submitted so far.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="rounded-full px-4 py-2 text-sm text-[#3A1830]/80 hover:bg-[#3A1830]/10"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={() => void handleEndSession()}
                className="rounded-full bg-[#3A1830] px-5 py-2 text-sm font-medium text-white"
              >
                Finish now
              </button>
            </div>
          </div>
        </div>
      )}

      <FooterBadge hidden={usePortraitLayout} />
    </main>
  );
}
