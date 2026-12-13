import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API_MODE, api } from '../api/client';
import type { RoundKey, UserRole } from '../api/types';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';

export function Login() {
  const navigate = useNavigate();
  const setUser = useProgress((s) => s.setUser);
  const existingUser = useProgress((s) => s.user);
  const pendingConsent = useProgress((s) => s.pendingConsentAfterLogin);

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(existingUser?.email ?? '');
  const [name, setName] = useState(existingUser?.name ?? '');
  const [role, setRole] = useState<UserRole>(existingUser?.role ?? 'student');

  const [course, setCourse] = useState(existingUser?.course ?? 'B.Tech');
  const [department, setDepartment] = useState(existingUser?.department ?? 'Computer Science');
  const [batch, setBatch] = useState(existingUser?.batch ?? '2027');
  const [targetRole, setTargetRole] = useState<RoundKey>(existingUser?.target_role ?? 'hr_round');
  const [languageComfort, setLanguageComfort] = useState(existingUser?.language_comfort ?? 'Comfortable');

  const [userId, setUserId] = useState<string | null>(existingUser?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    stageMotion.main.visible = false;
    stageMotion.sidekick.visible = false;
    requestStageRender();
  }, []);

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Please enter a valid email address with @.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const profile = await api.login({
        email: email.trim(),
        name: name.trim() || undefined,
        role: API_MODE === 'mock' ? role : 'student',
      });
      setUser(profile);
      setUserId(profile.id);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await api.onboarding(userId, {
        course: course.trim() || 'B.Tech',
        department: department.trim() || 'General',
        batch: batch.trim() || '2027',
        target_role: targetRole,
        language_comfort: languageComfort,
      });
      setUser(updated);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save details.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoStudent = async () => {
    setLoading(true);
    setError(null);
    try {
      const profile = await api.login({
        email: 'aarav.sharma@college.edu',
        name: 'Aarav Sharma',
        role: 'student',
        course: 'B.Tech',
        department: 'Computer Science',
        batch: '2027',
        target_role: 'software',
        language_comfort: 'Comfortable',
      });
      setUser(profile);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center px-4 py-24">
      <Nav />

      <div
        className="relative z-10 w-full max-w-[460px] rounded-[28px] p-7 shadow-2xl"
        style={{
          backgroundColor: 'rgba(40, 10, 25, 0.34)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.24)',
        }}
      >
        <div className="mb-1 flex items-center justify-between">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            Step {step} of 2
          </span>
          {pendingConsent && (
            <span className="text-xs text-white/80">Sign in to start your session</span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-medium tracking-tight text-white">
          {step === 1 ? 'Welcome to PrepPal' : 'Your placement profile'}
        </h1>
        <p className="mt-1 text-sm text-white/80">
          {step === 1
            ? 'Sign in with your campus or personal email to keep your coaching history.'
            : 'Helps tailor practice rounds and track progress over the semester.'}
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl bg-[#FF8F8F]/25 px-3.5 py-2 text-xs font-medium text-white">
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={(e) => void handleStep1(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-white/90">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="mt-1.5 w-full rounded-xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-sm text-white placeholder-white/55"
              />
            </div>

            <div>
              <label htmlFor="login-name" className="block text-xs font-medium text-white/90">
                Full name
              </label>
              <input
                id="login-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1.5 w-full rounded-xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-sm text-white placeholder-white/55"
              />
            </div>

            {API_MODE === 'mock' && (
              <div>
                <span className="block text-xs font-medium text-white/90">Role (demo mode)</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-full bg-black/20 p-1">
                  {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => {
                    const active = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className="rounded-full py-1.5 text-xs font-medium capitalize transition-colors"
                        style={{
                          backgroundColor: active ? '#FFFFFF' : 'transparent',
                          color: active ? '#3A1830' : '#FFFFFF',
                        }}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="spring-btn flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-medium text-[#3A1830]"
            >
              <span>{loading ? 'Continuing…' : 'Continue'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {API_MODE === 'mock' && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleDemoStudent()}
                className="spring-btn flex w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 py-2.5 text-sm font-normal text-white hover:bg-white/20"
              >
                <Sparkles className="h-4 w-4" />
                <span>Try as demo student</span>
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={(e) => void handleStep2(e)} className="mt-5 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="onb-course" className="block text-xs font-medium text-white/90">
                  Course
                </label>
                <input
                  id="onb-course"
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="onb-batch" className="block text-xs font-medium text-white/90">
                  Batch
                </label>
                <input
                  id="onb-batch"
                  type="text"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onb-dept" className="block text-xs font-medium text-white/90">
                Department
              </label>
              <input
                id="onb-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="onb-round" className="block text-xs font-medium text-white/90">
                Primary target round
              </label>
              <select
                id="onb-round"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as RoundKey)}
                className="mt-1 w-full rounded-xl border border-white/25 bg-[#3A1830] px-3 py-2 text-sm text-white"
              >
                {TOYS.map((t) => (
                  <option key={t.roundKey} value={t.roundKey}>
                    {t.roundLabel} ({t.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="onb-lang" className="block text-xs font-medium text-white/90">
                English speaking comfort
              </label>
              <select
                id="onb-lang"
                value={languageComfort}
                onChange={(e) => setLanguageComfort(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/25 bg-[#3A1830] px-3 py-2 text-sm text-white"
              >
                <option value="Building confidence">Building confidence</option>
                <option value="Comfortable">Comfortable</option>
                <option value="Fluent">Fluent</option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-full px-4 py-2.5 text-sm text-white/80 hover:bg-white/15"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="spring-btn flex-1 rounded-full bg-white py-3 text-sm font-medium text-[#3A1830]"
              >
                {loading ? 'Saving…' : 'Save & continue'}
              </button>
            </div>
          </form>
        )}
      </div>

      <FooterBadge />
    </main>
  );
}
