import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Play, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { ConsentPayload, QuestionBankResponse, SessionMode } from '../api/types';
import { ConsentDialog } from '../components/ConsentDialog';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { playPop } from '../lib/sound';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

export function Practice() {
  const navigate = useNavigate();
  const roundIndex = useStage((s) => s.roundIndex);
  const mode = useStage((s) => s.mode);
  const questionCount = useStage((s) => s.questionCount);
  const setRoundIndex = useStage((s) => s.setRoundIndex);
  const setMode = useStage((s) => s.setMode);
  const setQuestionCount = useStage((s) => s.setQuestionCount);
  const setScene = useStage((s) => s.setScene);

  const user = useProgress((s) => s.user);
  const setActiveSession = useProgress((s) => s.setActiveSession);
  const setPendingConsentAfterLogin = useProgress((s) => s.setPendingConsentAfterLogin);

  const [bank, setBank] = useState<QuestionBankResponse | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    setScene('studio');
    stageMotion.main.visible = false;
    stageMotion.sidekick.visible = false;
    stageMotion.desk.visible = false;
    requestStageRender();

    void api.getQuestionBank().then(setBank).catch(() => {});
  }, [setScene]);

  const selectedToy = TOYS[roundIndex] ?? TOYS[0];
  useEffect(() => {
    document.documentElement.style.setProperty('--bg', selectedToy.pageColor);
  }, [selectedToy.pageColor]);

  const questions = bank?.roles[selectedToy.roundKey]?.questions ?? [];
  const maxQ = Math.min(15, questions.length || 8);

  const handleSelectRound = (idx: number) => {
    playPop(460);
    setRoundIndex(idx);
  };

  const handleLaunch = () => {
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
      const targetMode: SessionMode =
        roundIndex === 3 ? 'communication' : mode === 'communication' ? 'practice' : mode;
      const session = await api.createSession({
        user_id: user.id,
        mode: targetMode,
        target_role: selectedToy.roundKey,
        question_count: Math.min(maxQ, questionCount),
        consent,
      });
      setActiveSession(session);
      setConsentOpen(false);
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-[100dvh] w-full px-4 pb-20 pt-28">
      <Nav />

      <div className="relative z-10 mx-auto max-w-[1160px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="glass-contrast inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5 text-[#FFD66B]" aria-hidden="true" />
              <span>Practice Studio</span>
            </span>
            <h1 className="mt-2 text-3xl font-medium tracking-tight">Choose your interview round</h1>
            <p className="mt-1 text-sm text-white/80">
              Preview real placement questions, pick Practice (hints) or Mock (timed realism), and jump straight in.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/communication')}
            className="spring-btn glass-contrast flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium text-white"
          >
            <span>Open Communication Drill</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Round Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOYS.map((toy, idx) => {
            const active = idx === roundIndex;
            const roundCount = bank?.roles[toy.roundKey]?.questions.length ?? 8;
            return (
              <button
                key={toy.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectRound(idx)}
                className="spring-btn flex flex-col items-start rounded-[26px] p-5 text-left transition-all"
                style={{
                  backgroundColor: active ? '#FFFFFF' : 'rgba(40, 10, 25, 0.30)',
                  color: active ? '#3A1830' : '#FFFFFF',
                  border: active ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.2)',
                }}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: active ? toy.pageColor : 'rgba(255,255,255,0.16)',
                      color: '#FFFFFF',
                    }}
                  >
                    Round {idx + 1}
                  </span>
                  {active && <CheckCircle2 className="h-4 w-4 text-[#3A1830]" aria-hidden="true" />}
                </div>

                <div className="mt-3 flex w-full items-center justify-center py-2">
                  <img
                    src={toy.figure.path}
                    alt={toy.name}
                    className="h-28 w-auto object-contain drop-shadow-md"
                  />
                  <img
                    src={toy.sidekick.figure.path}
                    alt={toy.sidekick.name}
                    className="-ml-4 mt-8 h-16 w-auto -rotate-12 object-contain drop-shadow"
                  />
                </div>

                <div className="mt-2 text-lg font-medium leading-tight">{toy.roundLabel}</div>
                <div className="text-xs opacity-75">
                  {toy.name} &amp; {toy.sidekick.name} · {roundCount} prompts
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Round Settings + Question Preview */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="glass-contrast flex flex-col justify-between rounded-[26px] p-6">
            <div>
              <h2 className="text-xl font-medium">{selectedToy.roundLabel}</h2>
              <p className="mt-1 text-xs text-white/80">{selectedToy.specLine}</p>

              <div className="mt-5">
                <div className="text-xs font-medium text-white/80">Session mode</div>
                {roundIndex === 3 ? (
                  <div className="mt-2 inline-block rounded-full bg-white px-4 py-2 text-xs font-medium text-[#3A1830]">
                    Communication (Guided Spoken English)
                  </div>
                ) : (
                  <div className="mt-2 inline-flex rounded-full bg-black/25 p-1">
                    {(['practice', 'mock'] as const).map((m) => {
                      const active = mode === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMode(m)}
                          className="rounded-full px-4 py-1.5 text-xs font-medium capitalize"
                          style={{
                            backgroundColor: active ? '#FFFFFF' : 'transparent',
                            color: active ? '#3A1830' : '#FFFFFF',
                          }}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-5">
                <div className="text-xs font-medium text-white/80">
                  Question count ({questionCount} · ~{questionCount * 2} min)
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease question count"
                    disabled={questionCount <= 1}
                    onClick={() => setQuestionCount(Math.max(1, questionCount - 1))}
                    className="glass-contrast flex h-9 w-9 items-center justify-center rounded-full text-base disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="min-w-[2ch] text-center text-lg font-medium tabular-nums">
                    {questionCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase question count"
                    disabled={questionCount >= maxQ}
                    onClick={() => setQuestionCount(Math.min(maxQ, questionCount + 1))}
                    className="glass-contrast flex h-9 w-9 items-center justify-center rounded-full text-base disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunch}
              className="spring-btn mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-medium text-[#3A1830] shadow"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Start {selectedToy.roundLabel}</span>
            </button>
          </section>

          <section className="glass-contrast rounded-[26px] p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Question bank preview</h2>
              <span className="text-xs text-white/75">
                First {Math.min(questionCount, questions.length)} selected
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {questions.map((q, idx) => {
                const included = idx < questionCount;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl p-3.5 transition-opacity"
                    style={{
                      backgroundColor: included ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)',
                      opacity: included ? 1 : 0.65,
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium uppercase tracking-wider">
                        Q{idx + 1} · {q.type.replace('_', ' ')}
                      </span>
                      <span className="rounded-full bg-black/25 px-2 py-0.5 capitalize">
                        {q.difficulty}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/95">{q.prompt}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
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
