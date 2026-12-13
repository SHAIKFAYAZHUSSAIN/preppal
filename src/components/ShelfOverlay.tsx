import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Sparkles, X } from 'lucide-react';
import { api } from '../api/client';
import type { RoundKey } from '../api/types';
import { playChime, playPop } from '../lib/sound';
import { isReducedMotion, tween } from '../motion/tween';
import { useU } from '../motion/useU';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';
import { TOYS } from '../stage/toys';
import { computeUnlocks, useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

export function ShelfOverlay() {
  const metrics = useU();
  const reduceMotion = isReducedMotion();
  const scene = useStage((s) => s.scene);
  const closeShelf = useStage((s) => s.closeShelf);

  const user = useProgress((s) => s.user);
  const reports = useProgress((s) => s.reports);
  const setReports = useProgress((s) => s.setReports);
  const equippedGold = useProgress((s) => s.equippedGold);
  const toggleEquipGold = useProgress((s) => s.toggleEquipGold);

  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (scene !== 'shelf') return;
    if (user) {
      void api.getUserReports(user.id).then(setReports).catch(() => {});
    }
    const focusT = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeShelf();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusT);
      window.removeEventListener('keydown', onKey);
    };
  }, [scene, user, setReports, closeShelf]);

  const unlocks = useMemo(() => computeUnlocks(reports), [reports]);

  if (scene !== 'shelf') return null;

  const isPortrait = metrics.isPortrait;
  const toySize = isPortrait ? 80 : 168;
  const colPitch = isPortrait ? 88 : 230;
  const startX = metrics.frameWidth / 2 - 1.5 * colPitch;
  const rowYs = isPortrait ? [278, 426, 574] : [300, 525, 750];

  const handleTapUnlocked = async (slotKey: string) => {
    setSelectedSlot(slotKey);
    playPop(520);
    if (reduceMotion) return;
    stageMotion.shelf.hopSlotKey = slotKey;
    await tween(150, (e) => {
      stageMotion.shelf.hopOffsetY = 26 * e;
      requestStageRender();
    }, 'out3');
    await tween(190, (e) => {
      stageMotion.shelf.hopOffsetY = 26 * (1 - e);
      requestStageRender();
    }, 'in2');
    stageMotion.shelf.hopOffsetY = 0;
    stageMotion.shelf.hopSlotKey = null;
    requestStageRender();
  };

  const handleEquipGold = (roundKey: RoundKey, slotKey: string) => {
    toggleEquipGold(roundKey);
    setSelectedSlot(slotKey);
    playChime();
    requestStageRender();
  };

  const frameBox: React.CSSProperties = isPortrait
    ? {
        position: 'fixed',
        left: 'calc(50% - 195 * var(--u))',
        top: 0,
        width: 'calc(390 * var(--u))',
        height: 'calc(844 * var(--u))',
        pointerEvents: 'none',
        zIndex: 48,
      }
    : {
        position: 'fixed',
        left: 'calc(50% - 720 * var(--u))',
        top: 'calc(50% - 450 * var(--u))',
        width: 'calc(1440 * var(--u))',
        height: 'calc(900 * var(--u))',
        pointerEvents: 'none',
        zIndex: 48,
      };

  const rowLabels = ['Interviewers', 'Sidekicks (68+)', 'Golden skins (82+)'];

  return (
    <>
      {/* Backdrop strictly under 3D shelf canvas (zIndex 40 < Stage 45) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-40"
        style={{
          backgroundColor: 'rgba(28, 8, 22, 0.82)',
          backdropFilter: 'blur(14px)',
        }}
      />

      {/* Interactive Shelf UI strictly above 3D shelf canvas (zIndex 48 > Stage 45) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Toy collection shelf"
        style={frameBox}
      >
        {/* Header bar */}
        <div
          className="pointer-events-auto absolute flex items-center justify-between"
          style={
            isPortrait
              ? { left: 'calc(20 * var(--u))', right: 'calc(20 * var(--u))', top: 'calc(28 * var(--u))' }
              : { left: 'calc(60 * var(--u))', right: 'calc(60 * var(--u))', top: 'calc(36 * var(--u))' }
          }
        >
          <div>
            <h2
              className="font-medium text-white"
              style={{ fontSize: isPortrait ? 'max(18px, calc(22 * var(--u)))' : 'calc(30 * var(--u))' }}
            >
              Collection Shelf
            </h2>
            <p className="text-xs text-white/75">
              Complete rounds and hit 68+ / 82+ to unlock sidekicks and equippable golden variants.
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeShelf}
            className="spring-btn flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-[#3A1830] shadow"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {/* Row labels */}
        {!isPortrait &&
          rowYs.map((ry, rIdx) => (
            <div
              key={rIdx}
              className="pointer-events-none absolute text-xs font-medium uppercase tracking-wider text-white/60"
              style={{
                left: 'calc(60 * var(--u))',
                top: `calc(${ry - 90} * var(--u))`,
              }}
            >
              {rowLabels[rIdx]}
            </div>
          ))}

        {/* 12 Interactive Toy Slots aligned with 3D ShelfToys3D */}
        {TOYS.map((toy, col) => {
          const u = unlocks[toy.roundKey];
          const fx = startX + col * colPitch;
          const isEquipped = Boolean(equippedGold[toy.roundKey]);

          const slots = [
            {
              slotKey: `main-${col}`,
              title: toy.name,
              unlocked: u.main,
              unlockRule: `Complete 1 ${toy.roundLabel} round`,
              fy: rowYs[0],
              isGold: false,
            },
            {
              slotKey: `sidekick-${col}`,
              title: toy.sidekick.name,
              unlocked: u.sidekick,
              unlockRule: `Score 68+ in ${toy.roundLabel}`,
              fy: rowYs[1],
              isGold: false,
            },
            {
              slotKey: `gold-${col}`,
              title: `Golden ${toy.name}`,
              unlocked: u.gold,
              unlockRule: `Score 82+ in ${toy.roundLabel}`,
              fy: rowYs[2],
              isGold: true,
            },
          ];

          return slots.map((slot) => {
            const selected = selectedSlot === slot.slotKey;
            return (
              <div
                key={slot.slotKey}
                className="pointer-events-auto absolute flex flex-col items-center"
                style={{
                  left: `calc(${fx} * var(--u))`,
                  top: `calc(${slot.fy - toySize} * var(--u))`,
                  width: `calc(${Math.max(82, toySize)} * var(--u))`,
                  transform: 'translateX(-50%)',
                }}
              >
                <button
                  type="button"
                  aria-label={
                    slot.unlocked
                      ? slot.isGold
                        ? `${slot.title}. ${isEquipped ? 'Equipped.' : 'Double-click or press Enter to equip.'}`
                        : `${slot.title}. Unlocked.`
                      : `${slot.title} locked. ${slot.unlockRule}`
                  }
                  onClick={() => {
                    if (slot.unlocked) void handleTapUnlocked(slot.slotKey);
                  }}
                  onDoubleClick={() => {
                    if (slot.unlocked && slot.isGold) {
                      handleEquipGold(toy.roundKey, slot.slotKey);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && slot.unlocked && slot.isGold) {
                      e.preventDefault();
                      handleEquipGold(toy.roundKey, slot.slotKey);
                    }
                  }}
                  className="w-full rounded-2xl focus-visible:outline-white"
                  style={{
                    height: `calc(${toySize} * var(--u))`,
                    background: 'transparent',
                  }}
                />

                {/* Label / Padlock tag under each slot */}
                {!slot.unlocked ? (
                  <div
                    className="mt-1 flex max-w-full items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-center text-white/90"
                    style={{ fontSize: 'max(11px, calc(11 * var(--u)))' }}
                  >
                    <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{slot.unlockRule}</span>
                  </div>
                ) : (
                  <div className="mt-1 flex flex-col items-center gap-0.5">
                    {(selected || slot.isGold) && (
                      <span
                        className="rounded-full px-2.5 py-0.5 font-medium"
                        style={{
                          fontSize: 'max(11px, calc(11.5 * var(--u)))',
                          backgroundColor:
                            slot.isGold && isEquipped ? '#F4C95D' : 'rgba(255,255,255,0.9)',
                          color: '#3A1830',
                        }}
                      >
                        {slot.isGold
                          ? isEquipped
                            ? '★ Equipped'
                            : slot.title
                          : slot.title}
                      </span>
                    )}
                    {slot.isGold && selected && !isPortrait && (
                      <span className="flex items-center gap-1 text-[11px] text-white/80">
                        <Sparkles className="h-3 w-3 text-[#F4C95D]" aria-hidden="true" />
                        Double-click or press Enter to {isEquipped ? 'unequip' : 'equip'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          });
        })}
      </div>
    </>
  );
}
