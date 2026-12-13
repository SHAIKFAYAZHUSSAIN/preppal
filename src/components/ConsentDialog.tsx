import { useEffect, useRef, useState } from 'react';
import type { ConsentPayload } from '../api/types';
import { isReducedMotion } from '../motion/tween';
import { useU } from '../motion/useU';

interface ConsentDialogProps {
  open: boolean;
  defaultAudioOnly?: boolean;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (consent: ConsentPayload) => void;
}

interface SwitchRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  inputRef?: React.RefObject<HTMLButtonElement>;
}

function SwitchRow({ id, label, checked, onChange, inputRef }: SwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <label htmlFor={id} className="cursor-pointer text-[15px] font-normal leading-snug text-[#3A1830]">
        {label}
      </label>
      <button
        ref={inputRef}
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors"
        style={{
          backgroundColor: checked ? '#3A1830' : 'rgba(58, 24, 48, 0.22)',
          minWidth: 48,
          minHeight: 28,
        }}
      >
        <span
          className="inline-block h-6 w-6 rounded-full bg-white shadow transition-transform"
          style={{
            transform: checked ? 'translateX(20px)' : 'translateX(0px)',
          }}
        />
      </button>
    </div>
  );
}

export function ConsentDialog({
  open,
  defaultAudioOnly = false,
  submitting,
  error,
  onCancel,
  onConfirm,
}: ConsentDialogProps) {
  const { isPortrait } = useU();
  const [acceptedNotice, setAcceptedNotice] = useState(false);
  const [audioOnly, setAudioOnly] = useState(defaultAudioOnly);
  const [shareFaculty, setShareFaculty] = useState(true);
  const [allowReplay, setAllowReplay] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);

  const firstSwitchRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setSheetVisible(false);
      return;
    }
    setAcceptedNotice(false);
    setAudioOnly(defaultAudioOnly);
    setShareFaculty(true);
    setAllowReplay(false);

    if (isPortrait && !isReducedMotion()) {
      requestAnimationFrame(() => setSheetVisible(true));
    } else {
      setSheetVisible(true);
    }

    const focusTimer = window.setTimeout(() => {
      firstSwitchRef.current?.focus();
    }, 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }
      if (e.key === 'Tab' && cardRef.current) {
        const focusables = Array.from(
          cardRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, defaultAudioOnly, isPortrait, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center"
      style={{
        backgroundColor: 'rgba(40, 0, 30, 0.35)',
        alignItems: isPortrait ? 'flex-end' : 'center',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-heading"
        style={
          isPortrait
            ? {
                width: '100%',
                maxWidth: 'calc(390 * var(--u))',
                padding: 'calc(24 * var(--u))',
                borderRadius: 'calc(28 * var(--u)) calc(28 * var(--u)) 0 0',
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#3A1830',
                backdropFilter: 'blur(12px)',
                transform: sheetVisible ? 'translateY(0)' : 'translateY(100%)',
                transition: isReducedMotion()
                  ? 'none'
                  : 'transform 400ms cubic-bezier(0.215, 0.61, 0.355, 1)',
              }
            : {
                width: 'min(92vw, calc(560 * var(--u)))',
                padding: 'calc(36 * var(--u))',
                borderRadius: 'calc(28 * var(--u))',
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#3A1830',
                backdropFilter: 'blur(12px)',
              }
        }
      >
        <h2 id="consent-heading" className="text-2xl font-medium tracking-tight text-[#3A1830]">
          Before we start
        </h2>

        <div className="mt-3 space-y-1.5 text-[14px] leading-relaxed text-[#3A1830]/85">
          <p>1. Your spoken answers and pacing metrics are used to build your coaching report.</p>
          <p>2. Raw video never leaves your device — body language runs locally in your browser.</p>
          <p>3. You can switch to audio-only or delete everything anytime from your profile.</p>
        </div>

        <div className="mt-5 divide-y divide-[#3A1830]/10">
          <SwitchRow
            id="consent-agree"
            label="I understand and agree"
            checked={acceptedNotice}
            onChange={setAcceptedNotice}
            inputRef={firstSwitchRef}
          />
          <SwitchRow
            id="consent-audio-only"
            label="Audio-only practice"
            checked={audioOnly}
            onChange={setAudioOnly}
          />
          <SwitchRow
            id="consent-faculty"
            label="Share my reports with faculty"
            checked={shareFaculty}
            onChange={setShareFaculty}
          />
          <SwitchRow
            id="consent-replay"
            label="Allow a short audio replay"
            checked={allowReplay}
            onChange={setAllowReplay}
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-[#FF4D6D]/15 px-3 py-2 text-xs font-medium text-[#8C1432]">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="spring-btn rounded-full px-5 py-2.5 text-sm font-medium text-[#3A1830]/80 hover:bg-[#3A1830]/10"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!acceptedNotice || submitting}
            onClick={() =>
              onConfirm({
                accepted_notice: acceptedNotice,
                audio_only_mode: audioOnly,
                share_with_faculty: shareFaculty,
                allow_short_audio_replay: allowReplay,
              })
            }
            className="spring-btn rounded-full bg-[#3A1830] px-7 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Starting…' : 'Begin'}
          </button>
        </div>
      </div>
    </div>
  );
}
