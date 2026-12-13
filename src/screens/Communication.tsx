import { useEffect, useRef, useState } from 'react';
import { Mic, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { ConsentPayload, QuestionItem } from '../api/types';
import { ConsentDialog } from '../components/ConsentDialog';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { computeWpm, countFillers, countWords } from '../lib/speechMetrics';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

const WARMUP_SCRIPTS = [
  {
    title: '60s Self-Introduction',
    text: 'I am a final-year engineering student focused on building reliable web and backend systems. In my recent team project, I cut page load time by 40 percent and coordinated testing across four classmates.',
  },
  {
    title: 'Clear Tech Explanation',
    text: 'An API cache works like a sticky note on your desk. Instead of walking to the archive every time someone asks for the same record, you check the sticky note first and reply in milliseconds.',
  },
  {
    title: 'Calm Delay Update',
    text: 'We hit an unexpected integration issue with the payment sandbox today, so the build will be ready on Wednesday morning instead of Monday. Everything else is tested and on track.',
  },
];

export function Communication() {
  const navigate = useNavigate();
  const setScene = useStage((s) => s.setScene);
  const setRoundIndex = useStage((s) => s.setRoundIndex);

  const user = useProgress((s) => s.user);
  const setActiveSession = useProgress((s) => s.setActiveSession);
  const setPendingConsentAfterLogin = useProgress((s) => s.setPendingConsentAfterLogin);

  const speech = useSpeechRecognition();
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [scriptIdx, setScriptIdx] = useState(0);
  const [drilling, setDrilling] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [consentOpen, setConsentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startMsRef = useRef(0);

  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    setScene('studio');
    setRoundIndex(3);
    document.documentElement.style.setProperty('--bg', TOYS[3].pageColor);
    stageMotion.main.visible = false;
    stageMotion.sidekick.visible = false;
    stageMotion.desk.visible = false;
    requestStageRender();

    void api
      .getQuestionBank()
      .then((b) => setQuestions(b.roles.communication_round?.questions ?? []))
      .catch(() => {});
  }, [setScene, setRoundIndex]);

  useEffect(() => {
    if (!drilling) return;
    const t = window.setInterval(() => {
      setSeconds((Date.now() - startMsRef.current) / 1000);
    }, 250);
    return () => window.clearInterval(t);
  }, [drilling]);

  const combinedText = speech.interim
    ? `${speech.transcript.trim()} ${speech.interim.trim()}`.trim()
    : speech.transcript;
  const words = countWords(combinedText);
  const wpm = computeWpm(combinedText, Math.max(1, seconds));
  const fillers = countFillers(combinedText);

  const toggleDrill = () => {
    if (drilling) {
      setDrilling(false);
      speech.stop();
    } else {
      startMsRef.current = Date.now();
      setSeconds(0);
      setDrilling(true);
      speech.start();
    }
  };

  const speakPrompt = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const handleStartFullRound = () => {
    if (!user) {
      setPendingConsentAfterLogin(true);
      navigate('/login');
      return;
    }
    setError(null);
    setConsentOpen(true);
  };

  const handleConsentConfirm = async (consent: ConsentPayload) => {
    if (!user) return;
    setSubmitting(true);
    setError(null);
    try {
      const session = await api.createSession({
        user_id: user.id,
        mode: 'communication',
        target_role: 'communication_round',
        question_count: 3,
        consent,
      });
      setActiveSession(session);
      setConsentOpen(false);
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start communication session.');
    } finally {
      setSubmitting(false);
    }
  };

  const paceZone =
    wpm === 0 ? 'Waiting' : wpm < 110 ? 'Too slow' : wpm <= 150 ? 'Ideal 110–150' : 'Slightly fast';
  const activeScript = WARMUP_SCRIPTS[scriptIdx];

  return (
    <main className="relative min-h-[100dvh] w-full px-4 pb-20 pt-28">
      <Nav />

      <div className="relative z-10 mx-auto max-w-[1160px] space-y-6">
        {/* Hero Banner */}
        <div className="glass-contrast flex flex-wrap items-center justify-between gap-6 rounded-[28px] p-6">
          <div className="flex items-center gap-5">
            <img src={TOYS[3].figure.path} alt="Echo" className="h-24 w-auto object-contain" />
            <div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#3A1830]">
                Communication Studio · Echo &amp; Bolt
              </span>
              <h1 className="mt-2 text-2xl font-medium sm:text-3xl">
                Spoken English, Pace &amp; Clarity Warm-up
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Practise pacing at 110–150 WPM and cutting filler words — zero accent judgement.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartFullRound}
            className="spring-btn flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-[#3A1830] shadow"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Start 3-Question Communication Round</span>
          </button>
        </div>

        {/* Interactive Warmup Lab */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="glass-contrast flex flex-col justify-between rounded-[26px] p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-medium">1. Read-aloud cadence script</h2>
                <button
                  type="button"
                  onClick={() => speakPrompt(activeScript.text)}
                  className="spring-btn flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hear model pace</span>
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {WARMUP_SCRIPTS.map((s, idx) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setScriptIdx(idx)}
                    className="rounded-full px-3 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: idx === scriptIdx ? '#FFFFFF' : 'rgba(255,255,255,0.14)',
                      color: idx === scriptIdx ? '#3A1830' : '#FFFFFF',
                    }}
                  >
                    {s.title}
                  </button>
                ))}
              </div>

              <blockquote className="mt-4 rounded-2xl bg-white/10 p-4 text-base leading-relaxed text-white">
                {activeScript.text}
              </blockquote>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-xs opacity-75">Pace</div>
                <div className="mt-0.5 text-xl font-medium tabular-nums">{wpm} WPM</div>
                <div className="text-[11px] text-[#8CF0B4]">{paceZone}</div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-xs opacity-75">Fillers</div>
                <div className="mt-0.5 text-xl font-medium tabular-nums">{fillers.total}</div>
                <div className="text-[11px] opacity-75">um / uh / like</div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-xs opacity-75">Words</div>
                <div className="mt-0.5 text-xl font-medium tabular-nums">{words}</div>
                <div className="text-[11px] opacity-75">{Math.round(seconds)}s</div>
              </div>
            </div>
          </section>

          <section className="glass-contrast flex flex-col justify-between rounded-[26px] p-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium">2. Speak or type to test</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      speech.reset();
                      setSeconds(0);
                    }}
                    className="rounded-full bg-white/15 px-3 py-1.5 text-xs hover:bg-white/25"
                  >
                    <RotateCcw className="inline h-3 w-3 mr-1" aria-hidden="true" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={toggleDrill}
                    className="spring-btn flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: drilling ? '#FF4D6D' : '#FFFFFF',
                      color: drilling ? '#FFFFFF' : '#3A1830',
                    }}
                  >
                    {drilling ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{drilling ? 'Stop drill' : 'Record drill'}</span>
                  </button>
                </div>
              </div>

              <textarea
                aria-label="Communication warm-up transcript"
                value={combinedText}
                onChange={(e) => speech.setTranscript(e.target.value)}
                placeholder="Click Record drill and read the script aloud, or type here to test filler & pace checks."
                rows={6}
                className="transcript-area mt-4 w-full resize-none rounded-2xl bg-white/10 p-4 text-sm text-white placeholder-white/55 focus:outline-none"
              />
            </div>

            {Object.keys(fillers.breakdown).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {Object.entries(fillers.breakdown).map(([word, count]) => (
                  <span key={word} className="rounded-full bg-[#FFD66B] px-3 py-1 font-medium text-[#3A1830]">
                    &ldquo;{word}&rdquo; × {count}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Communication Round Question Bank */}
        <section className="glass-contrast rounded-[26px] p-6">
          <h2 className="text-lg font-medium">Communication round prompts ({questions.length})</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {questions.map((q, i) => (
              <div key={q.id} className="rounded-2xl bg-white/10 p-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium uppercase">Prompt {i + 1}</span>
                  <span className="rounded-full bg-black/25 px-2 py-0.5 capitalize">
                    {q.difficulty}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-white/95">{q.prompt}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ConsentDialog
        open={consentOpen}
        submitting={submitting}
        error={error}
        onCancel={() => setConsentOpen(false)}
        onConfirm={(c) => void handleConsentConfirm(c)}
      />

      <FooterBadge />
    </main>
  );
}
