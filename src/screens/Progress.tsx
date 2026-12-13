import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Calendar, Flame, TrendingUp } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import type { CoachReport, RoundKey } from '../api/types';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { levelColor } from '../lib/levels';
import { isReducedMotion, tween } from '../motion/tween';
import { useU } from '../motion/useU';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { getToyByRoundKey, TOYS } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

type FilterKey = 'all' | RoundKey;

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'hr_round', label: 'HR' },
  { key: 'software', label: 'Software' },
  { key: 'core_engineering', label: 'Core' },
  { key: 'communication_round', label: 'Communication' },
];

export function Progress() {
  const navigate = useNavigate();
  const metrics = useU();
  const reduceMotion = isReducedMotion();

  const user = useProgress((s) => s.user);
  const reports = useProgress((s) => s.reports);
  const setReports = useProgress((s) => s.setReports);
  const lite = useStage((s) => s.lite);
  const setScene = useStage((s) => s.setScene);

  const [filter, setFilter] = useState<FilterKey>('all');
  const [loading, setLoading] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [azimuthDeg, setAzimuthDeg] = useState(0);

  const dragRef = useRef<{ active: boolean; startX: number; startAz: number }>({
    active: false,
    startX: 0,
    startAz: 0,
  });

  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    setScene('progress');
    stageMotion.main.visible = false;
    stageMotion.sidekick.visible = false;
    stageMotion.desk.visible = false;
    stageMotion.reportColumns.visible = false;
    requestStageRender();

    return () => {
      stageMotion.progressBars.visible = false;
      requestStageRender();
    };
  }, [setScene]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    void api
      .getUserReports(user.id)
      .then((list) => setReports(list))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, setReports]);

  const filtered = useMemo(() => {
    const sorted = [...reports].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
    return filter === 'all' ? sorted : sorted.filter((r) => r.target_role === filter);
  }, [reports, filter]);

  const stats = useMemo(() => {
    const best = filtered.reduce((m, r) => Math.max(m, r.overall_score), 0);
    const lastFive = filtered.slice(-5);
    const avgLastFive = lastFive.length
      ? lastFive.reduce((sum, r) => sum + r.overall_score, 0) / lastFive.length
      : 0;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = filtered.filter((r) => new Date(r.created_at).getTime() >= weekAgo).length;
    return {
      best: best ? best.toFixed(1) : '—',
      avgLastFive: lastFive.length ? avgLastFive.toFixed(1) : '—',
      thisWeek,
      streak: user?.streak_days ?? 0,
    };
  }, [filtered, user?.streak_days]);

  const useChartFallback = lite || reduceMotion;

  // Drive 3D Bar Run when not in lite / reduced motion
  useEffect(() => {
    const pb = stageMotion.progressBars;
    if (useChartFallback || filtered.length === 0) {
      pb.visible = false;
      requestStageRender();
      return;
    }

    const visibleSlice = filtered.slice(-10); // fit cleanly on stage
    pb.visible = true;
    pb.scores = visibleSlice.map((r) => r.overall_score);
    pb.colors = visibleSlice.map((r) => levelColor(r.overall_level));
    pb.width = metrics.isPortrait ? 26 : 70;
    pb.gap = metrics.isPortrait ? 10 : 24;
    pb.baseY = metrics.isPortrait ? 520 : 540;
    pb.maxHeight = metrics.isPortrait ? 180 : 280;
    pb.progress = visibleSlice.map(() => 0);
    pb.azimuthDeg = azimuthDeg;
    pb.hoverIndex = hoveredIdx ?? -1;

    const ac = new AbortController();
    visibleSlice.forEach((_, idx) => {
      void tween(
        650,
        (e) => {
          pb.progress[idx] = e;
          requestStageRender();
        },
        'out4',
        ac.signal,
      );
    });

    return () => {
      ac.abort();
    };
  }, [filtered, useChartFallback, metrics.isPortrait]);

  useEffect(() => {
    stageMotion.progressBars.azimuthDeg = azimuthDeg;
    stageMotion.progressBars.hoverIndex = hoveredIdx ?? -1;
    requestStageRender();
  }, [azimuthDeg, hoveredIdx]);

  const chartData = useMemo(() => {
    return filtered.map((r, i) => ({
      index: i + 1,
      id: r.id,
      label: `#${i + 1}`,
      date: new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      round: getToyByRoundKey(r.target_role).toy.roundLabel,
      score: Number(r.overall_score.toFixed(1)),
      level: r.overall_level,
    }));
  }, [filtered]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (useChartFallback || filtered.length === 0) return;
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragRef.current = { active: true, startX: e.clientX, startAz: azimuthDeg };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const next = Math.max(-20, Math.min(20, dragRef.current.startAz + dx * 0.12));
    setAzimuthDeg(next);
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const visibleReports = filtered.slice(-10);

  return (
    <main className="relative min-h-[100dvh] w-full px-4 pb-20 pt-28">
      <Nav />

      <div className="relative z-10 mx-auto max-w-[1100px] space-y-6">
        {/* Header + Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight">Your Progress</h1>
            <p className="mt-1 text-sm text-white/80">
              Track every practice and mock round over time.
            </p>
          </div>

          <div role="tablist" aria-label="Filter progress by round" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.key)}
                  className="spring-btn rounded-full px-4 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: active ? '#FFFFFF' : 'rgba(40, 10, 25, 0.28)',
                    color: active ? '#3A1830' : '#FFFFFF',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Stat Chips */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="glass-contrast rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-white/75">
              <Award className="h-4 w-4 text-[#8CF0B4]" aria-hidden="true" />
              <span>Best score</span>
            </div>
            <div className="mt-1.5 font-display text-3xl font-black">{stats.best}</div>
          </div>

          <div className="glass-contrast rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-white/75">
              <TrendingUp className="h-4 w-4 text-[#C9F27A]" aria-hidden="true" />
              <span>Avg of last 5</span>
            </div>
            <div className="mt-1.5 font-display text-3xl font-black">{stats.avgLastFive}</div>
          </div>

          <div className="glass-contrast rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-white/75">
              <Calendar className="h-4 w-4 text-[#9ED8EE]" aria-hidden="true" />
              <span>Sessions this week</span>
            </div>
            <div className="mt-1.5 font-display text-3xl font-black">{stats.thisWeek}</div>
          </div>

          <div className="glass-contrast rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-white/75">
              <Flame className="h-4 w-4 text-[#FFD66B]" aria-hidden="true" />
              <span>Streak</span>
            </div>
            <div className="mt-1.5 font-display text-3xl font-black">{stats.streak}d</div>
          </div>
        </div>

        {/* Empty / Loading / Chart or 3D Bar Run */}
        {!user ? (
          <div className="glass-contrast rounded-[28px] p-10 text-center">
            <h2 className="text-xl font-medium">Sign in to view your progress</h2>
            <p className="mt-2 text-sm text-white/80">
              Complete an interview round to build your 3D progress run and unlock toys.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/login"
                className="spring-btn rounded-full bg-white px-6 py-2.5 text-sm font-medium text-[#3A1830]"
              >
                Sign in
              </Link>
              <Link
                to="/"
                className="spring-btn glass-contrast rounded-full px-6 py-2.5 text-sm font-medium text-white"
              >
                Explore rounds
              </Link>
            </div>
          </div>
        ) : loading ? (
          <div className="glass-contrast rounded-[28px] p-12 text-center text-sm">
            Loading your reports…
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-contrast rounded-[28px] p-10 text-center">
            <h2 className="text-xl font-medium">No sessions yet in this filter</h2>
            <p className="mt-2 text-sm text-white/80">
              Finish a quick practice or mock interview and your score columns will appear here.
            </p>
            <Link
              to="/"
              className="spring-btn mt-5 inline-block rounded-full bg-white px-6 py-2.5 text-sm font-medium text-[#3A1830]"
            >
              Start a session
            </Link>
          </div>
        ) : useChartFallback ? (
          <div className="glass-contrast rounded-[28px] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium">Score trend</h2>
              <span className="text-xs text-white/75">
                {lite ? 'Lite mode chart' : 'Reduced motion chart'}
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#FFFFFF" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#FFFFFF" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      color: '#3A1830',
                      borderRadius: 14,
                      border: 'none',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#8CF0B4"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#FFFFFF', stroke: '#3A1830', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative flex flex-col justify-between rounded-[28px] border border-white/20 bg-black/10 p-5"
            style={{ height: metrics.isPortrait ? '320px' : '380px', cursor: 'grab', touchAction: 'pan-y' }}
          >
            <div className="flex items-center justify-between text-xs text-white/80">
              <span>3D Progress Bar Run (oldest on left · drag horizontally to rotate ±20°)</span>
              <span className="tabular-nums">{Math.round(azimuthDeg)}°</span>
            </div>

            {hoveredIdx !== null && visibleReports[hoveredIdx] && (
              <div className="mx-auto rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#3A1830] shadow-lg">
                {getToyByRoundKey(visibleReports[hoveredIdx].target_role).toy.roundLabel}:{' '}
                {visibleReports[hoveredIdx].overall_score.toFixed(1)} (
                {visibleReports[hoveredIdx].overall_level})
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {visibleReports.map((r: CoachReport, idx) => (
                <button
                  key={r.id}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  onClick={() => navigate(`/report/${r.id}`)}
                  className="spring-btn rounded-full px-3 py-1.5 text-xs font-medium text-[#3A1830]"
                  style={{ backgroundColor: levelColor(r.overall_level) }}
                >
                  #{idx + 1} · {r.overall_score.toFixed(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Session History List */}
        {filtered.length > 0 && (
          <section aria-label="Session history" className="glass-contrast rounded-[28px] p-6">
            <h2 className="text-lg font-medium">Completed sessions ({filtered.length})</h2>
            <div className="mt-4 divide-y divide-white/10">
              {[...filtered].reverse().map((r) => {
                const { toy } = getToyByRoundKey(r.target_role);
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{toy.roundLabel}</span>
                        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] capitalize">
                          {r.mode}
                        </span>
                      </div>
                      <div className="text-xs text-white/75">
                        {new Date(r.created_at).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className="rounded-full px-3 py-1 text-xs font-semibold text-[#3A1830]"
                        style={{ backgroundColor: levelColor(r.overall_level) }}
                      >
                        {r.overall_score.toFixed(1)} · {r.overall_level}
                      </span>
                      <Link
                        to={`/report/${r.id}`}
                        className="spring-btn rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#3A1830]"
                      >
                        Open report
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <FooterBadge />
    </main>
  );
}

// Re-export TOYS count usage check cleanly
export const PROGRESS_ROUNDS = TOYS.length;
