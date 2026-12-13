import { useEffect, useRef, useState } from 'react';
import { Flame, Sparkles, Trash2, LogIn, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { computeLevel, computeXp, useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';

interface ProfilePopoverProps {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLButtonElement>;
}

export function ProfilePopover({ open, onClose, anchorRef }: ProfilePopoverProps) {
  const navigate = useNavigate();
  const user = useProgress((s) => s.user);
  const reports = useProgress((s) => s.reports);
  const setReports = useProgress((s) => s.setReports);
  const resetAll = useProgress((s) => s.resetAll);
  const openShelf = useStage((s) => s.openShelf);
  const setScene = useStage((s) => s.setScene);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !user) return;
    void api.getUserReports(user.id).then(setReports).catch(() => {});
  }, [open, user, setReports]);

  useEffect(() => {
    if (!open) {
      setConfirmDelete(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        anchorRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(t) &&
        anchorRef.current &&
        !anchorRef.current.contains(t)
      ) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const xp = computeXp(reports);
  const { level, nextLevelXp, progressPct } = computeLevel(xp);

  const handleDeleteAll = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await api.deleteUserData(user.id);
      resetAll();
      setScene('hero');
      onClose();
      navigate('/');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Profile and collection shelf"
      className="fixed z-40 rounded-2xl shadow-2xl"
      style={{
        top: 'calc(max(52px, 90 * var(--u)))',
        right: 'calc(max(16px, 50 * var(--u)))',
        width: 'min(320px, calc(100vw - 32px))',
        padding: '20px',
        background: 'rgba(255, 255, 255, 0.95)',
        color: '#3A1830',
        backdropFilter: 'blur(12px)',
      }}
    >
      {user ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-base font-medium leading-tight">{user.name}</div>
              <div className="text-xs opacity-70">{user.email}</div>
              <div className="mt-1 inline-block rounded-full bg-[#3A1830]/10 px-2 py-0.5 text-[11px] font-medium capitalize">
                {user.role}
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-[#D96B8A]/15 px-2.5 py-1 text-xs font-medium text-[#3A1830]">
              <Flame className="h-3.5 w-3.5 text-[#E0527A]" />
              <span>{user.streak_days}d</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#3A1830]/5 p-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Level {level}</span>
              <span>
                {xp} / {nextLevelXp} XP
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#3A1830]/15">
              <div
                className="h-full rounded-full bg-[#6C63D9]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              openShelf();
            }}
            className="spring-btn flex w-full items-center justify-center gap-2 rounded-full bg-[#3A1830] px-4 py-2.5 text-sm font-medium text-white"
          >
            <Sparkles className="h-4 w-4" />
            <span>Open Toy Shelf</span>
          </button>

          <div className="flex items-center justify-between border-t border-[#3A1830]/10 pt-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/login');
              }}
              className="flex items-center gap-1.5 text-xs font-medium opacity-80 hover:opacity-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Switch account</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1 text-xs font-medium text-[#B8254A] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete my data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAll}
                  className="rounded-full bg-[#B8254A] px-2.5 py-1 text-[11px] font-medium text-white"
                >
                  {deleting ? 'Clearing…' : 'Confirm delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-[11px] opacity-70 hover:opacity-100"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="text-sm font-medium">Sign in to save progress</div>
          <p className="text-xs opacity-75">
            Track your scores, build a streak, and unlock all 12 vinyl toys on your shelf.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/login');
            }}
            className="spring-btn flex w-full items-center justify-center gap-2 rounded-full bg-[#3A1830] px-4 py-2.5 text-sm font-medium text-white"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign in / Demo student</span>
          </button>
        </div>
      )}
    </div>
  );
}
