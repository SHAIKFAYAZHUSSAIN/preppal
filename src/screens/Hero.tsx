import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { ConsentPayload, QuestionBankResponse, SessionMode } from '../api/types';
import { ConsentDialog } from '../components/ConsentDialog';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { playLandThump, playPop } from '../lib/sound';
import { isReducedMotion, tween, wait } from '../motion/tween';
import { getFrameMetrics, useU } from '../motion/useU';
import { emitShadow, stageMotion, subscribeShadow } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

const DESCRIPTION_TEXT =
  'Friendly little interviewers with big patience. Pick a round, answer out loud, and get honest coaching on your content, English, delivery and presence, without ever judging your accent.';

function getHoldMs(): number {
  if (typeof window === 'undefined') return 2300;
  const p = new URLSearchParams(window.location.search).get('hold');
  const parsed = p ? Number(p) : NaN;
  return Number.isFinite(parsed) && parsed >= 200 ? parsed : 2300;
}

export function Hero() {
  const navigate = useNavigate();
  const metrics = useU();
  const reduceMotion = isReducedMotion();

  const roundIndex = useStage((s) => s.roundIndex);
  const mode = useStage((s) => s.mode);
  const questionCount = useStage((s) => s.questionCount);
  const consentOpen = useStage((s) => s.consentOpen);
  const practicePulseTick = useStage((s) => s.practicePulseTick);
  const lite = useStage((s) => s.lite);
  const setScene = useStage((s) => s.setScene);
  const setRoundIndex = useStage((s) => s.setRoundIndex);
  const setMode = useStage((s) => s.setMode);
  const setQuestionCount = useStage((s) => s.setQuestionCount);
  const setConsentOpen = useStage((s) => s.setConsentOpen);
  const setIsSwitching = useStage((s) => s.setIsSwitching);
  const setReaction = useStage((s) => s.setReaction);

  const user = useProgress((s) => s.user);
  const setActiveSession = useProgress((s) => s.setActiveSession);
  const pendingConsentAfterLogin = useProgress((s) => s.pendingConsentAfterLogin);
  const setPendingConsentAfterLogin = useProgress((s) => s.setPendingConsentAfterLogin);

  const [questionBank, setQuestionBank] = useState<QuestionBankResponse | null>(null);
  const [displayRoundIndex, setDisplayRoundIndex] = useState(roundIndex);
  const [submitting, setSubmitting] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [pulseArrows, setPulseArrows] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const speakRef = useRef<HTMLDivElement>(null);
  const upRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const textSwapRef = useRef<HTMLDivElement>(null);
  const riseRefs = useRef<Array<HTMLElement | null>>([]);
  const bottomBarRef = useRef<HTMLDivElement | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const switchBusyRef = useRef(false);
  const queuedDirectionRef = useRef<number | null>(null);
  const autoplayTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef(0);
  const introDoneRef = useRef(false);
  const navigatingToRoomRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    started: boolean;
    startX: number;
    startY: number;
    dx: number;
  }>({ active: false, started: false, startX: 0, startY: 0, dx: 0 });

  const holdMs = useMemo(() => getHoldMs(), []);

  // Load question bank once
  useEffect(() => {
    void api.getQuestionBank().then(setQuestionBank).catch(() => {});
  }, []);

  // Ensure hero scene + no-scroll
  useEffect(() => {
    setScene('hero');
    setReaction('idle', true);
    document.body.classList.add('no-scroll');
    return () => {
      document.body.classList.remove('no-scroll');
    };
  }, [setScene, setReaction]);

  // Open consent automatically if returning from Start Interview -> /login
  useEffect(() => {
    if (pendingConsentAfterLogin && user) {
      setPendingConsentAfterLogin(false);
      setConsentOpen(true);
    }
  }, [pendingConsentAfterLogin, user, setPendingConsentAfterLogin, setConsentOpen]);

  // Keep toy baseline coordinates synced with viewport orientation when idle in hero
  const getMainAnchor = useCallback((m = getFrameMetrics()) => {
    return m.isPortrait
      ? { fx: 240, fy: 600, scale: 300 }
      : { fx: 737, fy: 680, scale: 550 };
  }, []);

  const getSidekickAnchor = useCallback((m = getFrameMetrics()) => {
    return m.isPortrait
      ? { fx: 112, fy: 550, scale: 180 }
      : { fx: 478, fy: 578, scale: 330 };
  }, []);

  useEffect(() => {
    const main = getMainAnchor(metrics);
    const sk = getSidekickAnchor(metrics);
    stageMotion.main.fx = main.fx;
    stageMotion.main.fy = main.fy;
    stageMotion.main.scale = main.scale;
    stageMotion.sidekick.fx = sk.fx;
    stageMotion.sidekick.fy = sk.fy;
    stageMotion.sidekick.scale = sk.scale;
    stageMotion.desk.visible = false;
    requestStageRender();
  }, [metrics, getMainAnchor, getSidekickAnchor]);

  // Contact shadow follows stageMotion shadow emitter
  useEffect(() => {
    const updateShadow = (opacity: number, offsetX = 0) => {
      const el = shadowRef.current;
      if (!el) return;
      el.style.opacity = String(opacity);
      const sx = 0.55 + 0.45 * opacity;
      el.style.transform = `translateX(calc(-50% + ${offsetX} * var(--u))) scaleX(${sx})`;
    };
    updateShadow(stageMotion.shadowOpacity, stageMotion.main.offsetX);
    return subscribeShadow(updateShadow);
  }, []);

  // Practice nav link pulse
  useEffect(() => {
    if (practicePulseTick === 0) return;
    setPulseArrows(true);
    const t = window.setTimeout(() => setPulseArrows(false), 900);
    return () => window.clearTimeout(t);
  }, [practicePulseTick]);

  // Max questions for active round
  const activeToy = TOYS[roundIndex];
  const maxQuestionsForRound = useMemo(() => {
    const bankCount = questionBank?.roles[activeToy.roundKey]?.questions.length ?? 8;
    return Math.min(15, bankCount);
  }, [questionBank, activeToy.roundKey]);

  useEffect(() => {
    if (questionCount > maxQuestionsForRound) {
      setQuestionCount(maxQuestionsForRound);
    }
  }, [maxQuestionsForRound, questionCount, setQuestionCount]);

  // Update body background color whenever round changes cleanly outside mid-switch
  useEffect(() => {
    document.documentElement.style.setProperty('--bg', TOYS[roundIndex].pageColor);
  }, [roundIndex]);

  const runSidekickOut = useCallback(async (signal?: AbortSignal) => {
    const m = getFrameMetrics();
    const main = getMainAnchor(m);
    const sk = getSidekickAnchor(m);
    const startX = main.fx - sk.fx;
    const startY = (main.fy - sk.fy) * 0.4;
    const targetRot = (-12 * Math.PI) / 180;

    stageMotion.sidekick.visible = true;
    stageMotion.sidekick.roundIndex = stageMotion.main.roundIndex;
    await tween(
      850,
      (e) => {
        stageMotion.sidekick.offsetX = startX * (1 - e);
        stageMotion.sidekick.offsetY = startY * (1 - e);
        stageMotion.sidekick.rotZ = targetRot * e;
        stageMotion.sidekick.scale = sk.scale * (0.86 + 0.14 * e);
        requestStageRender();
      },
      'out3',
      signal,
    );
  }, [getMainAnchor, getSidekickAnchor]);

  const runSidekickIn = useCallback(async (signal?: AbortSignal) => {
    if (!stageMotion.sidekick.visible) return;
    const m = getFrameMetrics();
    const main = getMainAnchor(m);
    const sk = getSidekickAnchor(m);
    const endX = main.fx - sk.fx;
    const endY = (main.fy - sk.fy) * 0.4;
    const startRot = (-12 * Math.PI) / 180;

    await tween(
      480,
      (e) => {
        stageMotion.sidekick.offsetX = endX * e;
        stageMotion.sidekick.offsetY = endY * e;
        stageMotion.sidekick.rotZ = startRot * (1 - e);
        stageMotion.sidekick.scale = sk.scale * (1 - 0.14 * e);
        requestStageRender();
      },
      'io2',
      signal,
    );
    if (!signal?.aborted) {
      stageMotion.sidekick.visible = false;
      requestStageRender();
    }
  }, [getMainAnchor, getSidekickAnchor]);

  const runDropIn = useCallback(
    async (roundIdx: number, duration: number, signal?: AbortSignal) => {
      const m = getFrameMetrics();
      const main = getMainAnchor(m);
      const startY = -(main.fy + m.frameTop + 40);
      stageMotion.main.visible = true;
      stageMotion.main.roundIndex = roundIdx;
      stageMotion.main.fx = main.fx;
      stageMotion.main.fy = main.fy;
      stageMotion.main.scale = main.scale;
      stageMotion.main.offsetX = 0;
      stageMotion.main.offsetY = startY;
      stageMotion.main.rotZ = 0;
      stageMotion.main.squash = 0;
      stageMotion.main.blur = 0;

      let prevY = startY;
      await tween(
        duration,
        (e, raw) => {
          const curY = startY * (1 - e);
          const dy = Math.abs(curY - prevY);
          prevY = curY;
          stageMotion.main.offsetY = curY;
          if (!lite && raw <= 0.6) {
            const blur = Math.min(12, dy * 0.45);
            stageMotion.main.blur = blur >= 0.4 ? blur : 0;
          } else {
            stageMotion.main.blur = 0;
          }
          const shadowRaw = Math.min(1, raw / 0.9);
          emitShadow(1 - Math.pow(1 - shadowRaw, 3), 0);
          requestStageRender();
        },
        'land',
        signal,
      );
      stageMotion.main.blur = 0;
      stageMotion.main.offsetY = 0;
      emitShadow(1, 0);

      if (signal?.aborted) return;
      playLandThump();
      await tween(
        90,
        (e) => {
          stageMotion.main.squash = 0.12 * e;
          requestStageRender();
        },
        'out3',
        signal,
      );
      await tween(
        260,
        (e) => {
          stageMotion.main.squash = 0.12 * (1 - e);
          requestStageRender();
        },
        'io2',
        signal,
      );
      stageMotion.main.squash = 0;
      requestStageRender();
    },
    [getMainAnchor, lite],
  );

  const scheduleAutoplayRef = useRef<() => void>(() => {});

  const performSwitch = useCallback(
    async (targetIdx: number) => {
      const nextIdx = ((targetIdx % TOYS.length) + TOYS.length) % TOYS.length;
      if (nextIdx === useStage.getState().roundIndex && !switchBusyRef.current) return;

      if (switchBusyRef.current) {
        queuedDirectionRef.current = nextIdx;
        return;
      }

      if (autoplayTimerRef.current) {
        window.clearTimeout(autoplayTimerRef.current);
        autoplayTimerRef.current = null;
      }

      if (reduceMotion) {
        setRoundIndex(nextIdx);
        setDisplayRoundIndex(nextIdx);
        stageMotion.main.roundIndex = nextIdx;
        stageMotion.main.visible = true;
        stageMotion.main.offsetX = 0;
        stageMotion.main.offsetY = 0;
        stageMotion.main.rotZ = 0;
        stageMotion.sidekick.roundIndex = nextIdx;
        stageMotion.sidekick.visible = true;
        stageMotion.sidekick.offsetX = 0;
        stageMotion.sidekick.offsetY = 0;
        stageMotion.sidekick.rotZ = (-12 * Math.PI) / 180;
        document.documentElement.style.setProperty('--bg', TOYS[nextIdx].pageColor);
        emitShadow(1, 0);
        requestStageRender();
        return;
      }

      switchBusyRef.current = true;
      setIsSwitching(true);
      const ac = new AbortController();
      abortRef.current = ac;

      try {
        const m = getFrameMetrics();
        const main = getMainAnchor(m);
        const fallDistance = m.frameHeight + m.frameTop - main.fy + 760;

        // 0ms: Sidekick tucks back (480ms, io2)
        const sidekickPromise = runSidekickIn(ac.signal);

        // 260ms: Outgoing toy falls out through bottom (700ms, in3s)
        const fallPromise = wait(260, ac.signal).then(async () => {
          if (ac.signal.aborted) return;
          stageMotion.outgoing.visible = true;
          stageMotion.outgoing.roundIndex = stageMotion.main.roundIndex;
          stageMotion.outgoing.fx = main.fx;
          stageMotion.outgoing.fy = main.fy;
          stageMotion.outgoing.scale = main.scale;
          stageMotion.outgoing.offsetX = stageMotion.main.offsetX;
          stageMotion.outgoing.offsetY = stageMotion.main.offsetY;
          stageMotion.outgoing.rotZ = stageMotion.main.rotZ;
          stageMotion.outgoing.blur = 0;
          stageMotion.main.visible = false;

          let prevY = stageMotion.outgoing.offsetY;
          await tween(
            700,
            (e, raw) => {
              const curY = fallDistance * e;
              const dy = Math.abs(curY - prevY);
              prevY = curY;
              stageMotion.outgoing.offsetY = curY;
              if (!lite && raw <= 0.6) {
                const blur = Math.min(12, dy * 0.45);
                stageMotion.outgoing.blur = blur >= 0.4 ? blur : 0;
              } else {
                stageMotion.outgoing.blur = 0;
              }
              const sOp = Math.max(0, 1 - raw / 0.7);
              emitShadow(sOp, 0);
              requestStageRender();
            },
            'in3s',
            ac.signal,
          );
          stageMotion.outgoing.visible = false;
          stageMotion.outgoing.blur = 0;
          stageMotion.outgoing.offsetY = 0;
          requestStageRender();
        });

        // 620ms: bg cross-fade + text swap + stepper max recalc
        const textPromise = wait(620, ac.signal).then(async () => {
          if (ac.signal.aborted) return;
          document.documentElement.style.setProperty('--bg', TOYS[nextIdx].pageColor);
          setRoundIndex(nextIdx);

          const wrap = textSwapRef.current;
          if (wrap) {
            await tween(
              320,
              (e) => {
                wrap.style.opacity = String(1 - e);
                wrap.style.transform = `translateY(calc(${-10 * e} * var(--u)))`;
              },
              'in2',
              ac.signal,
            );
          }
          setDisplayRoundIndex(nextIdx);
          if (wrap) {
            await tween(
              650,
              (e) => {
                wrap.style.opacity = String(e);
                wrap.style.transform = `translateY(calc(${12 * (1 - e)} * var(--u)))`;
              },
              'out3',
              ac.signal,
            );
            wrap.style.transform = '';
            wrap.style.opacity = '1';
          }
        });

        // 820ms: New toy glides down from above (950ms, land)
        const dropPromise = wait(820, ac.signal).then(async () => {
          if (ac.signal.aborted) return;
          await runDropIn(nextIdx, 950, ac.signal);
        });

        await Promise.all([sidekickPromise, fallPromise, textPromise, dropPromise]);
        if (ac.signal.aborted) return;

        // 1770ms: Hold 350ms
        await wait(350, ac.signal);
        if (ac.signal.aborted) return;

        // 2120ms: New sidekick slides out (850ms)
        await runSidekickOut(ac.signal);
      } finally {
        switchBusyRef.current = false;
        setIsSwitching(false);
      }

      if (queuedDirectionRef.current !== null) {
        const queued = queuedDirectionRef.current;
        queuedDirectionRef.current = null;
        void performSwitch(queued);
      } else {
        scheduleAutoplayRef.current();
      }
    },
    [
      reduceMotion,
      setRoundIndex,
      setIsSwitching,
      getMainAnchor,
      runSidekickIn,
      runDropIn,
      runSidekickOut,
      lite,
    ],
  );

  const stepRound = useCallback(
    (delta: number) => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
      const base = queuedDirectionRef.current ?? useStage.getState().roundIndex;
      const next = ((base + delta) % TOYS.length + TOYS.length) % TOYS.length;
      if (switchBusyRef.current) {
        queuedDirectionRef.current = next;
        return;
      }
      void performSwitch(next);
    },
    [performSwitch],
  );

  const jumpRound = useCallback(
    (idx: number) => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
      if (switchBusyRef.current) {
        queuedDirectionRef.current = idx;
        return;
      }
      void performSwitch(idx);
    },
    [performSwitch],
  );

  scheduleAutoplayRef.current = () => {
    if (autoplayTimerRef.current) {
      window.clearTimeout(autoplayTimerRef.current);
      autoplayTimerRef.current = null;
    }
    if (reduceMotion || consentOpen || document.hidden || !introDoneRef.current) return;
    autoplayTimerRef.current = window.setTimeout(() => {
      if (useStage.getState().consentOpen || document.hidden || switchBusyRef.current) return;
      const next = (useStage.getState().roundIndex + 1) % TOYS.length;
      void performSwitch(next);
    }, holdMs);
  };

  // Pause autoplay while consent dialog is open or tab is hidden
  useEffect(() => {
    if (consentOpen) {
      if (autoplayTimerRef.current) {
        window.clearTimeout(autoplayTimerRef.current);
        autoplayTimerRef.current = null;
      }
    } else if (introDoneRef.current && !switchBusyRef.current) {
      scheduleAutoplayRef.current();
    }
  }, [consentOpen]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (autoplayTimerRef.current) {
          window.clearTimeout(autoplayTimerRef.current);
          autoplayTimerRef.current = null;
        }
      } else if (introDoneRef.current && !switchBusyRef.current) {
        scheduleAutoplayRef.current();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Opening sequence (Section 9)
  useEffect(() => {
    const ac = new AbortController();
    abortRef.current = ac;

    const runIntro = async () => {
      // Wait for fonts with 4s failsafe
      await Promise.race([
        document.fonts?.ready ?? Promise.resolve(),
        wait(4000, ac.signal),
      ]);
      if (ac.signal.aborted) return;

      const m = getFrameMetrics();
      const main = getMainAnchor(m);
      const sk = getSidekickAnchor(m);
      const idx = useStage.getState().roundIndex;

      if (reduceMotion) {
        document.body.classList.remove('pre');
        stageMotion.main.visible = true;
        stageMotion.main.roundIndex = idx;
        stageMotion.main.fx = main.fx;
        stageMotion.main.fy = main.fy;
        stageMotion.main.scale = main.scale;
        stageMotion.main.offsetX = 0;
        stageMotion.main.offsetY = 0;
        stageMotion.sidekick.visible = true;
        stageMotion.sidekick.roundIndex = idx;
        stageMotion.sidekick.fx = sk.fx;
        stageMotion.sidekick.fy = sk.fy;
        stageMotion.sidekick.scale = sk.scale;
        stageMotion.sidekick.offsetX = 0;
        stageMotion.sidekick.offsetY = 0;
        stageMotion.sidekick.rotZ = (-12 * Math.PI) / 180;
        emitShadow(1, 0);
        if (speakRef.current) speakRef.current.style.opacity = '1';
        if (upRef.current) upRef.current.style.opacity = '0.93';
        if (descRef.current) descRef.current.style.opacity = '0.86';
        for (const el of riseRefs.current) {
          if (el) el.style.opacity = '1';
        }
        introDoneRef.current = true;
        requestStageRender();
        return;
      }

      // Prepare initial hidden positions before removing .pre
      const speakEl = speakRef.current;
      const upEl = upRef.current;
      const descEl = descRef.current;

      const speakLeft = m.isPortrait ? 18 : 117;
      const speakWidth = speakEl ? speakEl.getBoundingClientRect().width / m.u : 690;
      const speakStartX = -(speakLeft + speakWidth + 40);

      const upLeft = m.isPortrait ? m.frameWidth - 18 - (upEl ? upEl.getBoundingClientRect().width / m.u : 200) : 700;
      const viewportRightUnits = m.vw / m.u;
      const upStartX = viewportRightUnits - upLeft + 40;

      if (speakEl) {
        speakEl.style.opacity = '0';
        speakEl.style.transform = `translateX(calc(${speakStartX} * var(--u)))`;
      }
      if (upEl) {
        upEl.style.opacity = '0';
        upEl.style.transform = `translateX(calc(${upStartX} * var(--u)))`;
      }
      if (descEl) {
        descEl.style.opacity = '0';
        descEl.style.transform = 'translateY(calc(10 * var(--u)))';
      }
      for (const el of riseRefs.current) {
        if (el) {
          el.style.opacity = '0';
          el.style.transform = 'translateY(calc(16 * var(--u)))';
        }
      }
      stageMotion.main.visible = false;
      stageMotion.sidekick.visible = false;
      emitShadow(0, 0);

      document.body.classList.remove('pre');

      // 0ms: UI rise (800ms, out3)
      const pUi = tween(
        800,
        (e) => {
          for (const el of riseRefs.current) {
            if (!el) continue;
            el.style.opacity = String(e);
            el.style.transform = `translateY(calc(${16 * (1 - e)} * var(--u)))`;
          }
        },
        'out3',
        ac.signal,
      ).then(() => {
        for (const el of riseRefs.current) {
          if (el) el.style.transform = '';
        }
      });

      // 300ms: SPEAK slides in from left (950ms, out4)
      const pSpeak = wait(300, ac.signal).then(() =>
        tween(
          950,
          (e, raw) => {
            if (!speakEl) return;
            speakEl.style.transform = `translateX(calc(${speakStartX * (1 - e)} * var(--u)))`;
            speakEl.style.opacity = String(Math.min(1, (1 - Math.pow(1 - raw, 3)) * 1.15));
          },
          'out4',
          ac.signal,
        ).then(() => {
          if (speakEl) {
            speakEl.style.transform = '';
            speakEl.style.opacity = '1';
          }
        }),
      );

      // 1000ms: UP slides in from right (950ms, out4) + Toy drops in (1000ms, land)
      const pUp = wait(1000, ac.signal).then(() =>
        tween(
          950,
          (e, raw) => {
            if (!upEl) return;
            upEl.style.transform = `translateX(calc(${upStartX * (1 - e)} * var(--u)))`;
            upEl.style.opacity = String(Math.min(0.93, (1 - Math.pow(1 - raw, 3)) * 1.07));
          },
          'out4',
          ac.signal,
        ).then(() => {
          if (upEl) {
            upEl.style.transform = '';
            upEl.style.opacity = '0.93';
          }
        }),
      );

      const pToy = wait(1000, ac.signal).then(() => runDropIn(idx, 1000, ac.signal));

      // 1500ms: Description fades in (0 to 0.86) rising 10u (900ms, out3)
      const pDesc = wait(1500, ac.signal).then(() =>
        tween(
          900,
          (e) => {
            if (!descEl) return;
            descEl.style.opacity = String(0.86 * e);
            descEl.style.transform = `translateY(calc(${10 * (1 - e)} * var(--u)))`;
          },
          'out3',
          ac.signal,
        ).then(() => {
          if (descEl) descEl.style.transform = '';
        }),
      );

      // 2450ms: First sidekick slides out from behind (850ms, out3)
      const pSidekick = wait(2450, ac.signal).then(() => runSidekickOut(ac.signal));

      await Promise.all([pUi, pSpeak, pUp, pToy, pDesc, pSidekick]);
      if (ac.signal.aborted) return;

      introDoneRef.current = true;
      scheduleAutoplayRef.current();
    };

    void runIntro();

    return () => {
      ac.abort();
      if (autoplayTimerRef.current) window.clearTimeout(autoplayTimerRef.current);
      document.body.classList.remove('pre');
      if (!navigatingToRoomRef.current) {
        stageMotion.main.visible = false;
        stageMotion.sidekick.visible = false;
        emitShadow(0, 0);
        requestStageRender();
      }
    };
  }, [getMainAnchor, getSidekickAnchor, reduceMotion, runDropIn, runSidekickOut]);

  // Keyboard arrows (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (consentOpen) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepRound(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepRound(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [consentOpen, stepRound]);

  // Toy click / tap interaction (hop + squash + sidekick wave + pop, 600ms rate limit)
  const handleToyTap = async () => {
    const now = performance.now();
    if (now - lastTapRef.current < 600 || switchBusyRef.current) return;
    lastTapRef.current = now;
    playPop(460);

    if (reduceMotion) return;

    const pHop = (async () => {
      await tween(180, (e) => {
        stageMotion.hopOffsetY = -40 * e;
        requestStageRender();
      }, 'out3');
      await tween(220, (e) => {
        stageMotion.hopOffsetY = -40 * (1 - e);
        requestStageRender();
      }, 'in2');
      stageMotion.hopOffsetY = 0;
    })();

    const pSquash = (async () => {
      await tween(90, (e) => {
        stageMotion.hopSquash = 0.1 * e;
        requestStageRender();
      }, 'out3');
      await tween(260, (e) => {
        stageMotion.hopSquash = 0.1 * (1 - e);
        requestStageRender();
      }, 'io2');
      stageMotion.hopSquash = 0;
    })();

    const waveRad = (14 * Math.PI) / 180;
    const pWave = (async () => {
      await tween(180, (e) => {
        stageMotion.sidekickWaveRot = waveRad * e;
        requestStageRender();
      }, 'out3');
      await tween(260, (e) => {
        stageMotion.sidekickWaveRot = waveRad * (1 - e);
        requestStageRender();
      }, 'io2');
      stageMotion.sidekickWaveRot = 0;
    })();

    await Promise.all([pHop, pSquash, pWave]);
  };

  // Drag / swipe handling on hero surface
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="dialog"]')) return;
    if (switchBusyRef.current || consentOpen) return;
    dragStateRef.current = {
      active: true,
      started: false,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragStateRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.started) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        d.started = true;
        setIsDragging(true);
        if (autoplayTimerRef.current) {
          window.clearTimeout(autoplayTimerRef.current);
          autoplayTimerRef.current = null;
        }
      } else if (Math.abs(dy) > 12) {
        d.active = false;
        return;
      } else {
        return;
      }
    }
    d.dx = dx;
    const dxUnits = dx / Math.max(0.1, metrics.u);
    stageMotion.main.offsetX = dxUnits * 0.35;
    stageMotion.main.rotZ = (-(dxUnits * 0.012) * Math.PI) / 180;
    emitShadow(stageMotion.shadowOpacity, stageMotion.main.offsetX);
    requestStageRender();
  };

  const onPointerUp = () => {
    const d = dragStateRef.current;
    if (!d.active) return;
    d.active = false;
    const wasStarted = d.started;
    const dx = d.dx;
    d.started = false;
    setIsDragging(false);

    if (!wasStarted) return;
    if (Math.abs(dx) > 60) {
      stepRound(dx < 0 ? 1 : -1);
      return;
    }

    // Spring back to 0 (520ms, out3)
    const startOffsetX = stageMotion.main.offsetX;
    const startRotZ = stageMotion.main.rotZ;
    void tween(
      520,
      (e) => {
        stageMotion.main.offsetX = startOffsetX * (1 - e);
        stageMotion.main.rotZ = startRotZ * (1 - e);
        emitShadow(stageMotion.shadowOpacity, stageMotion.main.offsetX);
        requestStageRender();
      },
      'out3',
    ).then(() => {
      scheduleAutoplayRef.current();
    });
  };

  // Start Interview button
  const handleStartClick = () => {
    if (!user) {
      setPendingConsentAfterLogin(true);
      navigate('/login');
      return;
    }
    setConsentError(null);
    setConsentOpen(true);
  };

  // Confirm Consent -> createSession -> transition to /interview/:sessionId
  const handleConsentConfirm = async (consent: ConsentPayload) => {
    if (!user) return;
    setSubmitting(true);
    setConsentError(null);
    try {
      const targetRole = mode === 'communication' ? 'communication_round' : activeToy.roundKey;
      const session = await api.createSession({
        user_id: user.id,
        mode,
        target_role: targetRole,
        question_count: questionCount,
        consent,
      });
      setActiveSession(session);
      setConsentOpen(false);
      setSubmitting(false);

      // Start Interview transition (Section 9)
      if (!reduceMotion) {
        const m = getFrameMetrics();
        const startFx = stageMotion.main.fx;
        const startFy = stageMotion.main.fy;
        const startScale = stageMotion.main.scale;
        const targetFx = m.isPortrait ? 314 : 1090;
        const targetFy = m.isPortrait ? 478 : 640;
        const targetScale = m.isPortrait ? 112 : 400;

        // 0ms: sidekick tucks in + UI fades 0 moving 16u down + SPEAK/UP slide out
        void runSidekickIn();
        const els = [descRef.current, ...riseRefs.current];
        void tween(500, (e) => {
          for (const el of els) {
            if (!el) continue;
            el.style.opacity = String(1 - e);
            el.style.transform = `translateY(calc(${16 * e} * var(--u)))`;
          }
        }, 'in2');
        if (speakRef.current) {
          const el = speakRef.current;
          void tween(600, (e) => {
            el.style.transform = `translateX(calc(${-900 * e} * var(--u)))`;
            el.style.opacity = String(1 - e);
          }, 'io3');
        }
        if (upRef.current) {
          const el = upRef.current;
          void tween(600, (e) => {
            el.style.transform = `translateX(calc(${900 * e} * var(--u)))`;
            el.style.opacity = String(0.93 * (1 - e));
          }, 'io3');
        }

        // 200ms: toy moves & scales over 700ms io3 so it finishes cleanly at 900ms before Room mounts
        const pToyMove = wait(200).then(() =>
          tween(
            700,
            (e) => {
              stageMotion.main.fx = startFx + (targetFx - startFx) * e;
              stageMotion.main.fy = startFy + (targetFy - startFy) * e;
              stageMotion.main.scale = startScale + (targetScale - startScale) * e;
              emitShadow(1 - e, 0);
              requestStageRender();
            },
            'io3',
          ),
        );

        await Promise.all([wait(900), pToyMove]);
      } else {
        const m = getFrameMetrics();
        stageMotion.main.fx = m.isPortrait ? 314 : 1090;
        stageMotion.main.fy = m.isPortrait ? 478 : 640;
        stageMotion.main.scale = m.isPortrait ? 112 : 400;
        stageMotion.sidekick.visible = false;
      }

      navigatingToRoomRef.current = true;
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setSubmitting(false);
      const msg = err instanceof Error ? err.message : 'Could not start session. Please try again.';
      setConsentError(msg);
      setToastError(msg);
      window.setTimeout(() => setToastError(null), 4000);

      // Shake head on failure: x ± 12u, 3 times, 360ms total
      if (!reduceMotion) {
        void tween(360, (_e, raw) => {
          stageMotion.main.offsetX = Math.sin(raw * Math.PI * 6) * 12;
          requestStageRender();
        }, 'linear').then(() => {
          stageMotion.main.offsetX = 0;
          requestStageRender();
        });
      }
    }
  };

  const shownToy = TOYS[displayRoundIndex] ?? TOYS[0];
  const isCommunicationRound = roundIndex === 3;

  // Split frame into back (z-index 1, behind Stage at z-index 3) and front (z-index 6, in front of Stage)
  // because position:fixed creates its own stacking context in Chromium.
  const frameBox: React.CSSProperties = metrics.isPortrait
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

  const frameBackStyle: React.CSSProperties = { ...frameBox, zIndex: 1 };
  const frameFrontStyle: React.CSSProperties = { ...frameBox, zIndex: 6 };

  const setRiseRef = (idx: number) => (el: HTMLElement | null) => {
    riseRefs.current[idx] = el;
  };

  const renderModeControl = () => {
    if (isCommunicationRound) {
      return (
        <button
          type="button"
          onClick={() => navigate('/communication')}
          className="spring-btn flex items-center rounded-full bg-white font-medium text-[#3A1830]"
          style={{
            height: metrics.isPortrait ? 'max(30px, calc(44 * var(--u)))' : 'max(34px, calc(50 * var(--u)))',
            padding: metrics.isPortrait ? '0 calc(20 * var(--u))' : '0 calc(27 * var(--u))',
            fontSize: metrics.isPortrait ? 'max(12px, calc(15 * var(--u)))' : 'max(12px, calc(17 * var(--u)))',
          }}
        >
          Communication
        </button>
      );
    }

    const segments: Array<{ id: SessionMode; label: string }> = [
      { id: 'practice', label: 'Practice' },
      { id: 'mock', label: 'Mock' },
    ];

    return (
      <div
        role="group"
        aria-label="Interview mode"
        className="glass-contrast flex items-center rounded-full p-0.5"
        style={{
          height: metrics.isPortrait ? 'max(30px, calc(44 * var(--u)))' : 'max(34px, calc(50 * var(--u)))',
        }}
      >
        {segments.map((seg) => {
          const active = mode === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              aria-pressed={active}
              onClick={() => setMode(seg.id)}
              className="spring-btn flex h-full items-center justify-center rounded-full font-normal"
              style={{
                padding: metrics.isPortrait ? '0 max(10px, calc(16 * var(--u)))' : '0 calc(27 * var(--u))',
                fontSize: metrics.isPortrait ? 'max(12px, calc(15 * var(--u)))' : 'max(12px, calc(17 * var(--u)))',
                backgroundColor: active ? '#FFFFFF' : 'transparent',
                color: active ? '#3A1830' : '#FFFFFF',
                fontWeight: active ? 500 : 400,
              }}
            >
              {seg.label}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <main
      className={`interactive-surface relative h-[100dvh] w-full overflow-hidden ${isDragging ? 'dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <Nav riseClass="rise" />

      {/* Back frame layer (z-index 1, strictly behind Stage at z-index 3) */}
      <div style={frameBackStyle}>
        {/* SPEAK behind both toys (z-index 1) */}
        <div
          ref={speakRef}
          className="headline-word hero-word absolute"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(18 * var(--u))',
                  top: 'max(calc(224 * var(--u)), 170px)',
                  fontSize: 'calc(150 * var(--u))',
                  zIndex: 1,
                }
              : {
                  left: 'calc(117 * var(--u))',
                  top: 'calc(186 * var(--u))',
                  fontSize: 'calc(277 * var(--u))',
                  zIndex: 1,
                }
          }
        >
          SPEAK
        </div>

        {/* Contact shadow (z-index 2) */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(240 * var(--u))',
                  top: 'calc(590 * var(--u))',
                  width: 'calc(220 * var(--u))',
                  height: 'calc(24 * var(--u))',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                  zIndex: 2,
                  opacity: 0,
                  transform: 'translateX(-50%) scaleX(0.55)',
                }
              : {
                  left: 'calc(737 * var(--u))',
                  top: 'calc(662 * var(--u))',
                  width: 'calc(380 * var(--u))',
                  height: 'calc(40 * var(--u))',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                  zIndex: 2,
                  opacity: 0,
                  transform: 'translateX(-50%) scaleX(0.55)',
                }
          }
        />
      </div>

      {/* Front frame layer (z-index 6, in front of Stage at z-index 3) */}
      <div style={frameFrontStyle}>
        {/* Toy tap/click hit area (z-index 6) */}
        <button
          type="button"
          aria-label={`Tap ${activeToy.name} the ${activeToy.roundLabel} toy to wave`}
          onClick={() => void handleToyTap()}
          className="pointer-events-auto absolute rounded-full focus-visible:outline-white"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(140 * var(--u))',
                  top: 'calc(310 * var(--u))',
                  width: 'calc(200 * var(--u))',
                  height: 'calc(285 * var(--u))',
                  zIndex: 6,
                  background: 'transparent',
                }
              : {
                  left: 'calc(545 * var(--u))',
                  top: 'calc(145 * var(--u))',
                  width: 'calc(385 * var(--u))',
                  height: 'calc(520 * var(--u))',
                  zIndex: 6,
                  background: 'transparent',
                }
          }
        />

        {/* UP in front of toy lower body and feet (z-index 7) */}
        <div
          ref={upRef}
          className="headline-word hero-word absolute"
          style={
            metrics.isPortrait
              ? {
                  right: 'calc(18 * var(--u))',
                  top: 'calc(478 * var(--u))',
                  fontSize: 'calc(156 * var(--u))',
                  letterSpacing: '0.004em',
                  opacity: 0.93,
                  zIndex: 7,
                }
              : {
                  left: 'calc(700 * var(--u))',
                  top: 'calc(432 * var(--u))',
                  fontSize: 'calc(300 * var(--u))',
                  letterSpacing: '0.004em',
                  opacity: 0.93,
                  zIndex: 7,
                }
          }
        >
          UP
        </div>

        {/* Round block (z-index 8) */}
        <div
          ref={setRiseRef(0)}
          className="rise pointer-events-auto absolute"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'max(calc(112 * var(--u)), 94px)',
                  zIndex: 8,
                }
              : metrics.isShortLandscape
                ? {
                    right: 'calc(40 * var(--u))',
                    top: 'calc(108 * var(--u))',
                    maxWidth: 'calc(340 * var(--u))',
                    zIndex: 8,
                  }
                : {
                    left: 'calc(1050 * var(--u))',
                    top: 'calc(122 * var(--u))',
                    maxWidth: 'calc(340 * var(--u))',
                    zIndex: 8,
                  }
          }
        >
          <span
            className="glass-contrast inline-block rounded-full font-normal text-white"
            style={{
              fontSize: metrics.isPortrait ? 'max(11px, calc(12 * var(--u)))' : 'max(11px, calc(14 * var(--u)))',
              padding: metrics.isPortrait ? 'calc(5 * var(--u)) calc(14 * var(--u))' : 'calc(7 * var(--u)) calc(18 * var(--u))',
            }}
          >
            Round {roundIndex + 1} of 4
          </span>

          <div ref={textSwapRef}>
            <div
              style={{
                fontSize: metrics.isPortrait ? 'calc(30 * var(--u))' : 'calc(38 * var(--u))',
                fontWeight: 400,
                letterSpacing: '-0.02em',
                marginTop: 'calc(8 * var(--u))',
                lineHeight: 1.05,
              }}
            >
              {shownToy.name}
            </div>
            <div
              className="glass-contrast mt-1 inline-block rounded-xl px-2.5 py-1"
              style={{
                fontSize: metrics.isPortrait ? 'max(11px, calc(14 * var(--u)))' : 'max(11px, calc(19 * var(--u)))',
                fontWeight: 300,
                marginTop: 'calc(4 * var(--u))',
              }}
            >
              <div>{shownToy.specLine}</div>
              <div
                className="opacity-80"
                style={{
                  fontSize: metrics.isPortrait ? 'max(11px, calc(12.5 * var(--u)))' : 'max(11px, calc(17 * var(--u)))',
                  marginTop: 'calc(2 * var(--u))',
                }}
              >
                {questionCount} {questionCount === 1 ? 'question' : 'questions'} · about {questionCount * 2} min
              </div>
            </div>
          </div>
        </div>

        {/* Description paragraph (z-index 8) */}
        <p
          ref={descRef}
          className="hero-desc glass-contrast pointer-events-auto absolute rounded-2xl px-3 py-2"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(20 * var(--u))',
                  top: 'calc(648 * var(--u))',
                  width: 'calc(350 * var(--u))',
                  fontSize: 'max(11px, calc(14 * var(--u)))',
                  lineHeight: 1.2,
                  fontWeight: 300,
                  opacity: 0.86,
                  zIndex: 8,
                }
              : metrics.isShortLandscape
                ? {
                    left: 'calc(53 * var(--u))',
                    top: 'calc(500 * var(--u))',
                    width: 'calc(380 * var(--u))',
                    fontSize: 'max(11px, calc(19 * var(--u)))',
                    lineHeight: 1.22,
                    fontWeight: 300,
                    opacity: 0.86,
                    zIndex: 8,
                  }
                : {
                    left: 'calc(53 * var(--u))',
                    top: 'calc(597 * var(--u))',
                    width: 'calc(335 * var(--u))',
                    fontSize: 'max(11px, calc(19 * var(--u)))',
                    lineHeight: 1.22,
                    fontWeight: 300,
                    opacity: 0.86,
                    zIndex: 8,
                  }
          }
        >
          {DESCRIPTION_TEXT}
        </p>

        {/* Round arrows + 4 dots (z-index 8) */}
        <div
          ref={setRiseRef(1)}
          className={`rise pointer-events-auto absolute flex items-center transition-transform ${
            pulseArrows ? 'scale-110' : ''
          }`}
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(148 * var(--u))',
                  top: 'calc(608 * var(--u))',
                  gap: 'calc(8 * var(--u))',
                  zIndex: 8,
                }
              : metrics.isShortLandscape
                ? {
                    right: 'calc(40 * var(--u))',
                    top: 'calc(342 * var(--u))',
                    gap: 'calc(14 * var(--u))',
                    zIndex: 8,
                  }
                : {
                    left: 'calc(690 * var(--u))',
                    top: 'calc(728 * var(--u))',
                    gap: 'calc(14 * var(--u))',
                    zIndex: 8,
                  }
          }
        >
          <button
            type="button"
            aria-label="Previous round"
            onClick={() => stepRound(-1)}
            className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full"
            style={{
              width: metrics.isPortrait ? 'max(30px, calc(36 * var(--u)))' : 'max(32px, calc(40 * var(--u)))',
              height: metrics.isPortrait ? 'max(30px, calc(36 * var(--u)))' : 'max(32px, calc(40 * var(--u)))',
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '46%', height: '46%' }} aria-hidden="true">
              <path d="M14.5 6 l-6 6 6 6" />
            </svg>
          </button>

          <div className="flex items-center gap-0.5" role="tablist" aria-label="Select interview round">
            {TOYS.map((t, idx) => {
              const active = idx === roundIndex;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Round ${idx + 1}: ${t.name} (${t.roundLabel})`}
                  onClick={() => jumpRound(idx)}
                  className="spring-btn flex items-center justify-center"
                  style={{ minWidth: 24, minHeight: 24, padding: 0 }}
                >
                  <span
                    className="block rounded-full bg-white transition-all"
                    style={{
                      width: active ? 'calc(10 * var(--u))' : 'calc(6 * var(--u))',
                      minWidth: active ? 10 : 6,
                      height: 'calc(6 * var(--u))',
                      minHeight: 6,
                      opacity: active ? 1 : 0.45,
                    }}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Next round"
            onClick={() => stepRound(1)}
            className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full"
            style={{
              width: metrics.isPortrait ? 'max(30px, calc(36 * var(--u)))' : 'max(32px, calc(40 * var(--u)))',
              height: metrics.isPortrait ? 'max(30px, calc(36 * var(--u)))' : 'max(32px, calc(40 * var(--u)))',
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '46%', height: '46%' }} aria-hidden="true">
              <path d="M9.5 6 l6 6 -6 6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom bar (fixed, z-index 20) */}
      <div
        ref={(el) => {
          bottomBarRef.current = el;
          riseRefs.current[2] = el;
        }}
        className="rise fixed z-20 flex items-center"
        style={
          metrics.isPortrait
            ? {
                left: 'calc(50% - 195 * var(--u))',
                top: 'calc(732 * var(--u))',
                width: 'calc(390 * var(--u))',
                padding: '0 calc(20 * var(--u))',
                flexWrap: 'wrap',
                rowGap: 'calc(8 * var(--u))',
                justifyContent: 'space-between',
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
        {metrics.isPortrait ? (
          <>
            {/* Row 1: count label left + stepper right */}
            <div className="flex w-full items-center justify-between">
              <div
                style={{
                  fontSize: 'calc(32 * var(--u))',
                  fontWeight: 500,
                  letterSpacing: '-0.02em',
                  lineHeight: 1,
                }}
              >
                {questionCount} {questionCount === 1 ? 'question' : 'questions'}
              </div>

              <div className="flex items-center" style={{ gap: 'calc(12 * var(--u))' }}>
                <button
                  type="button"
                  aria-label="Decrease question count"
                  disabled={questionCount <= 1}
                  onClick={() => setQuestionCount(Math.max(1, questionCount - 1))}
                  className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full disabled:opacity-40"
                  style={{
                    width: 'max(28px, calc(40 * var(--u)))',
                    height: 'max(28px, calc(40 * var(--u)))',
                    fontSize: 'max(14px, calc(20 * var(--u)))',
                  }}
                >
                  −
                </button>
                <span
                  aria-live="polite"
                  className="min-w-[1.2ch] text-center font-normal tabular-nums"
                  style={{ fontSize: 'calc(26 * var(--u))' }}
                >
                  {questionCount}
                </span>
                <button
                  type="button"
                  aria-label="Increase question count"
                  disabled={questionCount >= maxQuestionsForRound}
                  onClick={() => setQuestionCount(Math.min(maxQuestionsForRound, questionCount + 1))}
                  className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full disabled:opacity-40"
                  style={{
                    width: 'max(28px, calc(40 * var(--u)))',
                    height: 'max(28px, calc(40 * var(--u)))',
                    fontSize: 'max(14px, calc(20 * var(--u)))',
                  }}
                >
                  +
                </button>
              </div>
            </div>

            {/* Row 2: mode control left + Start Interview right */}
            <div className="flex w-full items-center justify-between">
              {renderModeControl()}

              <button
                type="button"
                onClick={handleStartClick}
                className="spring-btn rounded-full bg-white font-medium text-[#3A1830] shadow-sm"
                style={{
                  height: 'max(30px, calc(44 * var(--u)))',
                  padding: '0 max(12px, calc(18 * var(--u)))',
                  fontSize: 'max(11.5px, calc(15 * var(--u)))',
                }}
              >
                Start Interview
              </button>
            </div>
          </>
        ) : (
          <>
            {renderModeControl()}

            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap"
              style={{
                fontSize: 'max(20px, calc(46 * var(--u)))',
                fontWeight: 500,
                letterSpacing: '-0.02em',
              }}
            >
              {questionCount} {questionCount === 1 ? 'question' : 'questions'}
            </div>

            <div
              className="ml-auto flex items-center"
              style={{
                marginRight: 'calc(150 * var(--u))',
                gap: 'calc(20 * var(--u))',
              }}
            >
              <button
                type="button"
                aria-label="Decrease question count"
                disabled={questionCount <= 1}
                onClick={() => setQuestionCount(Math.max(1, questionCount - 1))}
                className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full disabled:opacity-40"
                style={{
                  width: 'max(30px, calc(50 * var(--u)))',
                  height: 'max(30px, calc(50 * var(--u)))',
                  fontSize: 'max(14px, calc(22 * var(--u)))',
                }}
              >
                −
              </button>

              <span
                aria-live="polite"
                className="min-w-[1.5ch] text-center font-normal tabular-nums"
                style={{ fontSize: 'max(18px, calc(34 * var(--u)))' }}
              >
                {questionCount}
              </span>

              <button
                type="button"
                aria-label="Increase question count"
                disabled={questionCount >= maxQuestionsForRound}
                onClick={() => setQuestionCount(Math.min(maxQuestionsForRound, questionCount + 1))}
                className="spring-btn spring-btn-lg glass-contrast flex items-center justify-center rounded-full disabled:opacity-40"
                style={{
                  width: 'max(30px, calc(50 * var(--u)))',
                  height: 'max(30px, calc(50 * var(--u)))',
                  fontSize: 'max(14px, calc(22 * var(--u)))',
                }}
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleStartClick}
              className="spring-btn whitespace-nowrap rounded-full bg-white font-medium text-[#3A1830] shadow-sm"
              style={{
                height: 'max(36px, calc(55 * var(--u)))',
                padding: '0 calc(31 * var(--u))',
                fontSize: 'max(12px, calc(17 * var(--u)))',
              }}
            >
              Start Interview
            </button>
          </>
        )}
      </div>

      {toastError && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-[#3A1830] px-5 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toastError}
        </div>
      )}

      <ConsentDialog
        open={consentOpen}
        defaultAudioOnly={false}
        submitting={submitting}
        error={consentError}
        onCancel={() => setConsentOpen(false)}
        onConfirm={(c) => void handleConsentConfirm(c)}
      />

      <FooterBadge />
    </main>
  );
}
