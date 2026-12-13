import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { AreaKey, CoachReport } from '../api/types';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { categoryColor, categoryLabel, levelColor } from '../lib/levels';
import { playChime } from '../lib/sound';
import { isReducedMotion, tween, wait } from '../motion/tween';
import { useU } from '../motion/useU';
import { emitCanvasOpacity, emitShadow, stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { getToyByRoundKey } from '../stage/toys';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

const PORTRAIT_ABBR: Record<AreaKey, string> = {
  content: 'Content',
  english: 'English',
  delivery: 'Delivery',
  body: 'Presence',
  confidence: 'Confidence',
};

export function Report() {
  const { reportId } = useParams<{ reportId: string }>();
  const navigate = useNavigate();
  const metrics = useU();
  const reduceMotion = isReducedMotion();

  const user = useProgress((s) => s.user);
  const addReport = useProgress((s) => s.addReport);
  const setScene = useStage((s) => s.setScene);
  const setRoundIndex = useStage((s) => s.setRoundIndex);
  const setReaction = useStage((s) => s.setReaction);

  const [report, setReport] = useState<CoachReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayScore, setDisplayScore] = useState(0);
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [completedDays, setCompletedDays] = useState<Record<number, boolean>>({});
  const [heroScrollOpacity, setHeroScrollOpacity] = useState(1);

  // Faculty flagging state
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagError, setFlagError] = useState<string | null>(null);
  const [flagging, setFlagging] = useState(false);

  const shadowRef = useRef<HTMLDivElement>(null);
  const animatedReportIdRef = useRef<string | null>(null);

  // Load report
  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    window.scrollTo(0, 0);

    if (!reportId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    void api
      .getReport(reportId)
      .then((r) => {
        setReport(r);
        addReport(r);
        const { toy, index } = getToyByRoundKey(r.target_role);
        setRoundIndex(index);
        document.documentElement.style.setProperty('--bg', toy.pageColor);

        try {
          const savedPlan = localStorage.getItem(`pp.plan.${r.id}`);
          if (savedPlan) setCompletedDays(JSON.parse(savedPlan) as Record<number, boolean>);
        } catch {
          // ignore
        }
      })
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [reportId, addReport, setRoundIndex]);

  // Configure persistent 3D stage for report scene (toy + 5 columns)
  useEffect(() => {
    if (!report) return;
    setScene('report');
    const { index } = getToyByRoundKey(report.target_role);

    stageMotion.desk.visible = false;
    stageMotion.sidekick.visible = false;
    stageMotion.main.visible = true;
    stageMotion.main.roundIndex = index;
    stageMotion.main.offsetX = 0;
    stageMotion.main.offsetY = 0;
    stageMotion.main.rotZ = 0;

    const targetFx = 300;
    const targetFy = metrics.isPortrait ? 330 : 760;
    const targetScale = metrics.isPortrait ? 200 : 420;

    const rc = stageMotion.reportColumns;
    rc.visible = true;
    rc.scores = report.area_scores.map((a) => a.score);
    rc.colors = report.area_scores.map((a) => levelColor(a.level));
    rc.centersX = metrics.isPortrait ? [55, 130, 205, 280, 355] : [760, 910, 1060, 1210, 1360];
    rc.width = metrics.isPortrait ? 44 : 90;
    rc.baseY = metrics.isPortrait ? 600 : 740;
    rc.maxHeight = metrics.isPortrait ? 220 : 360;
    rc.hoverIndex = -1;

    emitShadow(1, 0);

    if (report.overall_level === 'Excellent') {
      setReaction('celebrate', true);
    } else if (report.overall_level === 'Good') {
      setReaction('proud', true);
    } else {
      setReaction('idle', true);
    }

    const alreadyAnimated = animatedReportIdRef.current === report.id;

    if (reduceMotion || alreadyAnimated) {
      stageMotion.main.fx = targetFx;
      stageMotion.main.fy = targetFy;
      stageMotion.main.scale = targetScale;
      rc.progress = [1, 1, 1, 1, 1];
      setDisplayScore(report.overall_score);
      requestStageRender();
      return () => {
        rc.visible = false;
        emitCanvasOpacity(1);
      };
    }

    animatedReportIdRef.current = report.id;
    const ac = new AbortController();

    // Smoothly transition toy from current position (or room) to Report hero slot (900ms io3)
    const startFx = stageMotion.main.fx || targetFx;
    const startFy = stageMotion.main.fy || targetFy;
    const startScale = stageMotion.main.scale || targetScale;
    const needMove = Math.abs(startFx - targetFx) > 4 || Math.abs(startScale - targetScale) > 4;

    if (needMove) {
      void tween(
        900,
        (e) => {
          stageMotion.main.fx = startFx + (targetFx - startFx) * e;
          stageMotion.main.fy = startFy + (targetFy - startFy) * e;
          stageMotion.main.scale = startScale + (targetScale - startScale) * e;
          requestStageRender();
        },
        'io3',
        ac.signal,
      );
    } else {
      stageMotion.main.fx = targetFx;
      stageMotion.main.fy = targetFy;
      stageMotion.main.scale = targetScale;
    }

    // Friendly wave hop for Developing / Needs work (never sad!)
    if (report.overall_level === 'Developing' || report.overall_level === 'Needs work') {
      void wait(250, ac.signal).then(async () => {
        await tween(160, (e) => {
          stageMotion.hopOffsetY = -26 * e;
          requestStageRender();
        }, 'out3', ac.signal);
        await tween(200, (e) => {
          stageMotion.hopOffsetY = -26 * (1 - e);
          requestStageRender();
        }, 'in2', ac.signal);
        stageMotion.hopOffsetY = 0;
      });
    } else {
      playChime();
    }

    // Count-up overall score (1400ms out3)
    void tween(
      1400,
      (e) => {
        setDisplayScore(Number((report.overall_score * e).toFixed(1)));
      },
      'out3',
      ac.signal,
    );

    // Staggered 5-column growth (120ms stagger, out4, 900ms)
    rc.progress = [0, 0, 0, 0, 0];
    report.area_scores.forEach((_, idx) => {
      void wait(180 + idx * 120, ac.signal).then(() =>
        tween(
          900,
          (e) => {
            rc.progress[idx] = e;
            requestStageRender();
          },
          'out4',
          ac.signal,
        ),
      );
    });

    return () => {
      ac.abort();
      rc.visible = false;
      emitCanvasOpacity(1);
      requestStageRender();
    };
  }, [report, metrics.isPortrait, reduceMotion, setScene, setReaction]);

  // Fade canvas & fixed hero scene from 1 to 0 over 0..600u scroll
  useEffect(() => {
    const onScroll = () => {
      const fadeEnd = 600 * metrics.u;
      const op = Math.max(0, Math.min(1, 1 - window.scrollY / Math.max(1, fadeEnd)));
      setHeroScrollOpacity(op);
      emitCanvasOpacity(op);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      emitCanvasOpacity(1);
    };
  }, [metrics.u]);

  const handleColumnHover = (idx: number | null) => {
    setHoveredCol(idx);
    stageMotion.reportColumns.hoverIndex = idx ?? -1;
    requestStageRender();
  };

  const scrollToAreaPanel = (key: AreaKey) => {
    const targetId = key === 'confidence' ? 'panel-delivery' : `panel-${key}`;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const handleCopyRewrite = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.rewritten_sample_answer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const toggleDayComplete = (day: number) => {
    if (!report) return;
    const next = { ...completedDays, [day]: !completedDays[day] };
    setCompletedDays(next);
    try {
      localStorage.setItem(`pp.plan.${report.id}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handlePractiseAgain = () => {
    if (!report) return;
    const { index } = getToyByRoundKey(report.target_role);
    setRoundIndex(index);
    navigate('/');
  };

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report || !user) return;
    if (flagReason.trim().length < 5) {
      setFlagError('Please enter at least 5 characters.');
      return;
    }
    setFlagging(true);
    setFlagError(null);
    try {
      const updated = await api.flagReport(report.id, flagReason, user.email);
      setReport(updated);
      setFlagOpen(false);
    } catch (err) {
      setFlagError(err instanceof Error ? err.message : 'Unable to flag report.');
    } finally {
      setFlagging(false);
    }
  };

  const fillerEntries = useMemo(() => {
    if (!report) return [];
    return Object.entries(report.speech_details.filler_breakdown).sort((a, b) => b[1] - a[1]);
  }, [report]);

  if (loading) {
    return (
      <main className="relative flex min-h-[100dvh] w-full items-center justify-center">
        <Nav />
        <div className="glass-contrast rounded-full px-5 py-2.5 text-sm">Loading report…</div>
      </main>
    );
  }

  if (!report) {
    return (
      <main className="relative flex min-h-[100dvh] w-full items-center justify-center px-4">
        <Nav />
        <div className="glass-contrast z-10 w-full max-w-[460px] rounded-[28px] p-8 text-center shadow-2xl">
          <h1 className="text-2xl font-medium">We can&apos;t find that report</h1>
          <p className="mt-2 text-sm text-white/80">
            It may have been removed or the link might be incomplete.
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

  const isFaculty = user?.role === 'faculty' || user?.role === 'admin';
  const centersX = metrics.isPortrait ? [55, 130, 205, 280, 355] : [760, 910, 1060, 1210, 1360];
  const colW = metrics.isPortrait ? 44 : 90;
  const colBaseY = metrics.isPortrait ? 600 : 740;
  const colMaxH = metrics.isPortrait ? 220 : 360;

  const frameStyle: React.CSSProperties = metrics.isPortrait
    ? {
        position: 'fixed',
        left: 'calc(50% - 195 * var(--u))',
        top: 0,
        width: 'calc(390 * var(--u))',
        height: 'calc(844 * var(--u))',
        opacity: heroScrollOpacity,
        pointerEvents: heroScrollOpacity > 0.1 ? 'auto' : 'none',
        zIndex: 8,
      }
    : {
        position: 'fixed',
        left: 'calc(50% - 720 * var(--u))',
        top: 'calc(50% - 450 * var(--u))',
        width: 'calc(1440 * var(--u))',
        height: 'calc(900 * var(--u))',
        opacity: heroScrollOpacity,
        pointerEvents: heroScrollOpacity > 0.1 ? 'auto' : 'none',
        zIndex: 8,
      };

  const wpm = report.speech_details.wpm;
  const wpmPct = Math.max(4, Math.min(96, ((wpm - 50) / 170) * 100));

  return (
    <main className="relative min-h-[100dvh] w-full pb-24">
      <Nav />

      {/* Fixed 900u Hero Scene (fades 1->0 over 0..600u scroll) */}
      <div style={frameStyle}>
        {/* Contact shadow under toy */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={
            metrics.isPortrait
              ? {
                  left: 'calc(300 * var(--u))',
                  top: 'calc(322 * var(--u))',
                  width: 'calc(150 * var(--u))',
                  height: 'calc(18 * var(--u))',
                  transform: 'translateX(-50%)',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                }
              : {
                  left: 'calc(300 * var(--u))',
                  top: 'calc(744 * var(--u))',
                  width: 'calc(290 * var(--u))',
                  height: 'calc(30 * var(--u))',
                  transform: 'translateX(-50%)',
                  background: 'radial-gradient(closest-side, rgba(60,10,40,.28), transparent)',
                }
          }
        />

        {/* Score block */}
        <div
          className="absolute"
          style={
            metrics.isPortrait
              ? { left: 'calc(20 * var(--u))', top: 'calc(100 * var(--u))', width: 'calc(210 * var(--u))' }
              : { left: 'calc(60 * var(--u))', top: 'calc(110 * var(--u))', width: 'calc(560 * var(--u))' }
          }
        >
          <div className="flex flex-wrap items-baseline gap-3">
            <div
              className="font-display font-black leading-none text-white"
              style={{
                fontSize: metrics.isPortrait ? 'calc(108 * var(--u))' : 'calc(184 * var(--u))',
                fontVariationSettings: '"wdth" 62',
              }}
            >
              {displayScore.toFixed(1)}
            </div>
            <span
              className="rounded-full px-3.5 py-1 text-xs font-semibold text-[#3A1830] shadow"
              style={{ backgroundColor: levelColor(report.overall_level) }}
            >
              {report.overall_level}
            </span>
          </div>

          <p
            className="mt-2 font-normal text-white/95"
            style={{
              fontSize: metrics.isPortrait ? 'max(13px, calc(15 * var(--u)))' : 'max(16px, calc(24 * var(--u)))',
              lineHeight: 1.25,
            }}
          >
            {report.encouraging_line}
          </p>
        </div>

        {/* Interactive Column Hit Targets, Score Labels, Bottom Labels, and Tooltips */}
        {report.area_scores.map((area, idx) => {
          const cx = centersX[idx] ?? 760;
          const barH = Math.max(8, (area.score / 100) * colMaxH);
          const isHovered = hoveredCol === idx;
          const lift = isHovered ? 14 : 0;

          return (
            <div key={area.key}>
              {/* Score above column */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 text-center font-medium tabular-nums text-white"
                style={{
                  left: `calc(${cx} * var(--u))`,
                  top: `calc(${colBaseY - barH - lift - (metrics.isPortrait ? 24 : 30)} * var(--u))`,
                  fontSize: metrics.isPortrait ? 'max(11px, calc(13 * var(--u)))' : 'max(13px, calc(18 * var(--u)))',
                }}
              >
                {area.score}
              </div>

              {/* Accessible button covering the 3D column */}
              <button
                type="button"
                aria-label={`${area.label}: ${area.score} out of 100 (${area.level}). Press Enter to jump to details.`}
                onMouseEnter={() => handleColumnHover(idx)}
                onMouseLeave={() => handleColumnHover(null)}
                onFocus={() => handleColumnHover(idx)}
                onBlur={() => handleColumnHover(null)}
                onClick={() => scrollToAreaPanel(area.key)}
                className="absolute -translate-x-1/2 rounded-xl focus-visible:outline-white"
                style={{
                  left: `calc(${cx} * var(--u))`,
                  top: `calc(${colBaseY - barH - lift} * var(--u))`,
                  width: `calc(${colW + 12} * var(--u))`,
                  height: `calc(${barH + 16} * var(--u))`,
                  background: 'transparent',
                }}
              />

              {/* Label + weight pill below column */}
              <div
                className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center gap-1 text-center"
                style={{
                  left: `calc(${cx} * var(--u))`,
                  top: `calc(${colBaseY + 12} * var(--u))`,
                  width: `calc(${metrics.isPortrait ? 72 : 125} * var(--u))`,
                }}
              >
                <span
                  className="font-normal text-white"
                  style={{
                    fontSize: metrics.isPortrait ? 'max(11px, calc(11.5 * var(--u)))' : 'max(11px, calc(15 * var(--u)))',
                  }}
                >
                  {metrics.isPortrait ? PORTRAIT_ABBR[area.key] : area.label}
                </span>
                <span className="glass-contrast rounded-full px-2 py-0.5 text-[11px] text-white/90">
                  {area.weight_pct}%
                </span>
              </div>

              {/* Hover / Focus Tooltip */}
              {isHovered && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute z-30 w-64 -translate-x-1/2 rounded-2xl bg-white p-3.5 text-left text-[#3A1830] shadow-2xl"
                  style={{
                    left: metrics.isPortrait
                      ? '50%'
                      : `calc(${Math.min(1260, Math.max(760, cx))} * var(--u))`,
                    top: `calc(${Math.max(96, colBaseY - barH - 125)} * var(--u))`,
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{area.label}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px]"
                      style={{ backgroundColor: levelColor(area.level) }}
                    >
                      {area.level}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-[#3A1830]/75">
                    Measured by: {area.measured_by}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[#3A1830]">{area.evidence_line}</p>
                </div>
              )}
            </div>
          );
        })}

        {/* Scroll prompt cue */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-4 py-1.5 text-xs text-white/90"
          style={{ bottom: metrics.isPortrait ? 'calc(24 * var(--u))' : 'calc(30 * var(--u))' }}
        >
          Scroll down for full coaching breakdown ↓
        </div>
      </div>

      {/* Scrolling Content Panels (starting below 900u hero) */}
      <div
        className="relative z-10 mx-auto flex flex-col"
        style={{
          paddingTop: metrics.isPortrait ? 'calc(844 * var(--u))' : 'calc(900 * var(--u))',
          maxWidth: 'calc(1100 * var(--u))',
          paddingLeft: metrics.isPortrait ? 'calc(20 * var(--u))' : '24px',
          paddingRight: metrics.isPortrait ? 'calc(20 * var(--u))' : '24px',
          gap: 'calc(40 * var(--u))',
        }}
      >
        {/* 1. Strengths and Fixes */}
        <section aria-label="Top strengths and fixes" className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="glass-contrast rounded-[26px] p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#8CF0B4]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Top strengths</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/95">
              {report.top_strengths.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[#8CF0B4]">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-contrast rounded-[26px] p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#FFD66B]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Priority fixes</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/95">
              {report.top_fixes.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[#FFD66B]">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 2. Timestamped Moments */}
        <section aria-label="Timestamped moments" className="glass-contrast rounded-[26px] p-6">
          <h2 className="text-lg font-medium">Moment-by-moment timeline</h2>
          <div className="mt-4 space-y-4">
            {report.timestamped_moments.map((m, i) => (
              <div key={i} className="rounded-2xl bg-white/10 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-white/80">{m.timestamp_label}</span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#3A1830]"
                    style={{ backgroundColor: categoryColor(m.category) }}
                  >
                    {categoryLabel(m.category)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-white">{m.observation}</p>
                <p className="mt-1 text-xs text-white/80">Next try: {m.suggestion}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Rewritten Sample Answer */}
        <section aria-label="Rewritten sample answer" className="glass-contrast rounded-[26px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-medium">
                <Sparkles className="h-4 w-4 text-[#FFD66B]" aria-hidden="true" />
                <span>Rewritten sample answer</span>
              </h2>
              <p className="mt-0.5 text-xs text-white/75">
                Built only from your own words. We never invent facts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyRewrite()}
              className="spring-btn flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-[#3A1830]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <blockquote className="mt-4 rounded-2xl bg-white/10 p-4 text-sm leading-relaxed text-white/95">
            {report.rewritten_sample_answer}
          </blockquote>
        </section>

        {/* 4. Seven-Day Plan */}
        <section aria-label="Seven-day practice plan" className="glass-contrast rounded-[26px] p-6">
          <h2 className="text-lg font-medium">Your 7-day practice plan</h2>
          <div className="mt-4 flex gap-3.5 overflow-x-auto pb-2">
            {report.seven_day_plan.map((item) => {
              const done = Boolean(completedDays[item.day]);
              return (
                <div
                  key={item.day}
                  className="flex shrink-0 flex-col justify-between rounded-2xl bg-white/10 p-4"
                  style={{ width: metrics.isPortrait ? 'calc(280 * var(--u))' : '250px' }}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                        Day {item.day}
                      </span>
                      <span className="opacity-75">{item.duration_min} min</span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-medium">{item.focus}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-white/80">{item.exercise}</p>
                  </div>

                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() => toggleDayComplete(item.day)}
                    className="mt-4 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: done ? '#8CF0B4' : 'rgba(255,255,255,0.14)',
                      color: done ? '#3A1830' : '#FFFFFF',
                    }}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{done ? 'Done' : 'Mark complete'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Detail Panels */}
        <section aria-label="Detailed coaching breakdown" className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Speech / Delivery */}
          <div id="panel-delivery" className="glass-contrast rounded-[26px] p-6">
            <h2 className="text-lg font-medium">Speech &amp; Delivery</h2>
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs">
                <span>Speaking pace: {wpm} WPM</span>
                <span className="text-[#8CF0B4]">Ideal: 110–150 WPM</span>
              </div>
              <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="absolute top-0 bottom-0 bg-[#8CF0B4]/45"
                  style={{ left: '35%', width: '24%' }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full bg-white"
                  style={{ left: `${wpmPct}%` }}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white/10 p-3">
                <div className="opacity-75">Pause count</div>
                <div className="mt-0.5 text-base font-medium">{report.speech_details.pause_count}</div>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <div className="opacity-75">Longest pause</div>
                <div className="mt-0.5 text-base font-medium">
                  {report.speech_details.longest_pause_sec}s
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="text-xs font-medium opacity-80">Filler breakdown</div>
              {fillerEntries.length === 0 ? (
                <p className="mt-1 text-xs text-[#8CF0B4]">No filler words detected.</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {fillerEntries.map(([word, count]) => (
                    <div key={word} className="flex items-center gap-2 text-xs">
                      <span className="w-20 shrink-0">&ldquo;{word}&rdquo;</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-[#FFD66B]"
                          style={{ width: `${Math.min(100, count * 20)}%` }}
                        />
                      </div>
                      <span className="w-5 text-right tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Language / English */}
          <div id="panel-english" className="glass-contrast rounded-[26px] p-6">
            <h2 className="text-lg font-medium">English &amp; Phrasing</h2>
            <div className="mt-2 inline-block rounded-full bg-white/15 px-3 py-1 text-xs">
              Vocabulary: {report.language_details.vocabulary_level}
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-xs font-medium opacity-80">Grammar &amp; phrasing tips</div>
              {report.language_details.grammar_corrections.length === 0 ? (
                <p className="text-xs text-[#8CF0B4]">Clean grammar across your answers.</p>
              ) : (
                report.language_details.grammar_corrections.map((g, i) => (
                  <div key={i} className="rounded-xl bg-white/10 p-3 text-xs">
                    <div>
                      <span className="line-through opacity-70">{g.original}</span>
                      <span className="mx-1.5">→</span>
                      <span className="font-medium text-[#8CF0B4]">{g.corrected}</span>
                    </div>
                    <div className="mt-1 text-white/80">{g.reason}</div>
                  </div>
                ))
              )}
            </div>

            {report.language_details.repeated_words.length > 0 && (
              <div className="mt-3 text-xs">
                <span className="opacity-75">Repeated words: </span>
                <span>{report.language_details.repeated_words.join(', ')}</span>
              </div>
            )}

            <div className="mt-3 space-y-1 text-xs text-white/85">
              <div className="font-medium opacity-80">Stronger alternatives</div>
              {report.language_details.stronger_phrases.map((p, i) => (
                <div key={i}>• {p}</div>
              ))}
            </div>
          </div>

          {/* Content */}
          <div id="panel-content" className="glass-contrast rounded-[26px] p-6">
            <h2 className="text-lg font-medium">Content &amp; STAR Structure</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ['situation', 'Situation'],
                  ['task', 'Task'],
                  ['action', 'Action'],
                  ['result', 'Result'],
                ] as const
              ).map(([k, label]) => {
                const lit = report.content_details.star_breakdown[k];
                return (
                  <span
                    key={k}
                    className="rounded-full px-3 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: lit ? '#8CF0B4' : 'rgba(255,255,255,0.14)',
                      color: lit ? '#3A1830' : '#FFFFFF',
                    }}
                  >
                    {label} {lit ? '✓' : '—'}
                  </span>
                );
              })}
            </div>

            <p className="mt-3 text-sm text-white/90">{report.content_details.length_assessment}</p>
            <p className="mt-2 text-xs text-white/80">
              Specifics &amp; numbers:{' '}
              {report.content_details.has_specifics_or_numbers
                ? 'Included measurable numbers or details.'
                : 'Try adding at least one metric or timeline next round.'}
            </p>
          </div>

          {/* Presence / Body Language */}
          <div id="panel-body" className="glass-contrast rounded-[26px] p-6">
            <h2 className="text-lg font-medium">Presence</h2>
            {!report.body_details.camera_enabled ? (
              <p className="mt-3 rounded-xl bg-white/10 p-4 text-sm text-white/90">
                Audio-only session: body language scored neutrally.
              </p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2.5 text-center text-xs">
                  <div className="rounded-xl bg-white/10 p-3">
                    <div className="text-base font-medium">{report.body_details.eye_contact_pct}%</div>
                    <div className="mt-0.5 opacity-75">Eye contact</div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3">
                    <div className="text-base font-medium">
                      {report.body_details.shoulder_alignment_pct}%
                    </div>
                    <div className="mt-0.5 opacity-75">Posture</div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3">
                    <div className="text-base font-medium">
                      {report.body_details.expression_stability_pct}%
                    </div>
                    <div className="mt-0.5 opacity-75">Stability</div>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-white/85">
                  {report.body_details.coaching_hints.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>

        {/* 6. Actions */}
        <section className="flex flex-wrap items-center justify-between gap-4 pb-8">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePractiseAgain}
              className="spring-btn flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-[#3A1830]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Practise again</span>
            </button>

            <Link
              to="/progress"
              className="spring-btn glass-contrast rounded-full px-6 py-3 text-sm font-medium text-white"
            >
              View Progress
            </Link>
          </div>

          {isFaculty && (
            <div>
              {report.flagged ? (
                <div className="rounded-full bg-[#FF8F8F]/25 px-4 py-2 text-xs font-medium text-white">
                  Flagged: {report.flagged.reason}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="spring-btn glass-contrast flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-white"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Flag this report</span>
                </button>
              )}
            </div>
          )}
        </section>

        {isFaculty && flagOpen && !report.flagged && (
          <form onSubmit={(e) => void handleFlagSubmit(e)} className="glass-contrast rounded-2xl p-5">
            <label htmlFor="flag-reason" className="block text-xs font-medium">
              Reason for flagging this report (min 5 characters)
            </label>
            <textarea
              id="flag-reason"
              rows={2}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              className="mt-2 w-full rounded-xl bg-white/15 p-3 text-sm text-white placeholder-white/55"
              placeholder="Explain what looks off…"
            />
            {flagError && <p className="mt-1.5 text-xs text-[#FF8F8F]">{flagError}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagOpen(false)}
                className="rounded-full px-4 py-1.5 text-xs text-white/80 hover:bg-white/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={flagging}
                className="rounded-full bg-white px-5 py-1.5 text-xs font-medium text-[#3A1830]"
              >
                {flagging ? 'Submitting…' : 'Submit flag'}
              </button>
            </div>
          </form>
        )}
      </div>

      <FooterBadge />
    </main>
  );
}
