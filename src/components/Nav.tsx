import { useEffect, useRef, useState } from 'react';
import { Flame, Zap } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useU } from '../motion/useU';
import { useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';
import { ProfilePopover } from './ProfilePopover';

function ToyHeadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 6.2 7 3.5" />
      <path d="M15.5 6.2 17 3.5" />
      <rect x="4.5" y="6" width="15" height="13" rx="6.5" />
      <circle cx="9.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.5 15c1.5 1.2 3.5 1.2 5 0" />
    </svg>
  );
}

export function Nav({
  riseClass = '',
  rightExtra,
}: {
  riseClass?: string;
  rightExtra?: React.ReactNode;
}) {
  const { isPortrait, isShortLandscape } = useU();
  const location = useLocation();
  const user = useProgress((s) => s.user);
  const lite = useStage((s) => s.lite);
  const toggleLite = useStage((s) => s.toggleLite);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isHome = location.pathname === '/';
  const isPractice = location.pathname === '/practice';
  const isCommunication = location.pathname === '/communication';
  const isProgress = location.pathname === '/progress';
  const isFaculty = location.pathname === '/faculty';
  const showFaculty = user?.role === 'faculty' || user?.role === 'admin';

  const circleSize = isPortrait ? 'max(28px, calc(42 * var(--u)))' : 'max(36px, calc(53 * var(--u)))';

  const scrolledBg: React.CSSProperties = scrolled
    ? {
        backgroundColor: 'rgba(40, 10, 25, 0.45)',
        backdropFilter: 'blur(12px)',
      }
    : {};

  const navStyle: React.CSSProperties = isPortrait
    ? {
        position: 'fixed',
        top: 0,
        left: 'calc(50% - 195 * var(--u))',
        width: 'calc(390 * var(--u))',
        padding: 'calc(22 * var(--u)) calc(20 * var(--u)) calc(8 * var(--u))',
        zIndex: 20,
        ...scrolledBg,
      }
    : {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: isShortLandscape ? 'max(52px, calc(96 * var(--u)))' : 'calc(96 * var(--u))',
        padding: '0 calc(50 * var(--u))',
        zIndex: 20,
        ...scrolledBg,
      };

  const linksRow = (
    <div
      className={`flex items-center ${riseClass}`}
      style={
        isPortrait
          ? {
              width: '100%',
              marginTop: 'calc(12 * var(--u))',
              marginLeft: 'calc(-10 * var(--u))',
              gap: 'calc(4 * var(--u))',
              fontSize: 'max(11px, calc(14 * var(--u)))',
              fontWeight: 300,
            }
          : {
              marginLeft: 'calc(48 * var(--u))',
              gap: 'calc(46 * var(--u))',
              fontSize: 'max(12px, calc(17 * var(--u)))',
              fontWeight: 300,
            }
      }
    >
      <Link
        to="/"
        className={`nav-link relative whitespace-nowrap ${isHome ? 'active' : ''}`}
        style={{
          padding: isPortrait
            ? 'calc(6 * var(--u)) calc(10 * var(--u))'
            : 'calc(8 * var(--u)) calc(12 * var(--u))',
        }}
      >
        Home
        {isHome && (
          <span
            aria-hidden="true"
            className="absolute left-3 right-3 bg-white"
            style={{
              height: '1.5px',
              bottom: isPortrait ? 'calc(-2 * var(--u))' : 'calc(-6 * var(--u))',
            }}
          />
        )}
      </Link>

      <Link
        to="/practice"
        className={`nav-link relative whitespace-nowrap ${isPractice ? 'active' : ''}`}
        style={{
          padding: isPortrait
            ? 'calc(6 * var(--u)) calc(10 * var(--u))'
            : 'calc(8 * var(--u)) calc(12 * var(--u))',
        }}
      >
        Practice
        {isPractice && (
          <span
            aria-hidden="true"
            className="absolute left-3 right-3 bg-white"
            style={{
              height: '1.5px',
              bottom: isPortrait ? 'calc(-2 * var(--u))' : 'calc(-6 * var(--u))',
            }}
          />
        )}
      </Link>

      <Link
        to="/communication"
        className={`nav-link relative whitespace-nowrap ${isCommunication ? 'active' : ''}`}
        style={{
          padding: isPortrait
            ? 'calc(6 * var(--u)) calc(10 * var(--u))'
            : 'calc(8 * var(--u)) calc(12 * var(--u))',
        }}
      >
        Communication
        {isCommunication && (
          <span
            aria-hidden="true"
            className="absolute left-3 right-3 bg-white"
            style={{
              height: '1.5px',
              bottom: isPortrait ? 'calc(-2 * var(--u))' : 'calc(-6 * var(--u))',
            }}
          />
        )}
      </Link>

      <Link
        to="/progress"
        className={`nav-link relative whitespace-nowrap ${isProgress ? 'active' : ''}`}
        style={{
          padding: isPortrait
            ? 'calc(6 * var(--u)) calc(10 * var(--u))'
            : 'calc(8 * var(--u)) calc(12 * var(--u))',
        }}
      >
        Progress
        {isProgress && (
          <span
            aria-hidden="true"
            className="absolute left-3 right-3 bg-white"
            style={{
              height: '1.5px',
              bottom: isPortrait ? 'calc(-2 * var(--u))' : 'calc(-6 * var(--u))',
            }}
          />
        )}
      </Link>

      {showFaculty && (
        <Link
          to="/faculty"
          className={`nav-link relative whitespace-nowrap ${isFaculty ? 'active' : ''}`}
          style={{
            padding: isPortrait
              ? 'calc(6 * var(--u)) calc(10 * var(--u))'
              : 'calc(8 * var(--u)) calc(12 * var(--u))',
          }}
        >
          Faculty
          {isFaculty && (
            <span
              aria-hidden="true"
              className="absolute left-3 right-3 bg-white"
              style={{
                height: '1.5px',
                bottom: isPortrait ? 'calc(-2 * var(--u))' : 'calc(-6 * var(--u))',
              }}
            />
          )}
        </Link>
      )}
    </div>
  );

  return (
    <>
      <nav aria-label="Primary navigation" style={navStyle} className={isPortrait ? 'flex flex-wrap items-center' : 'flex items-center'}>
        <Link
          to="/"
          className="whitespace-nowrap"
          style={{
            fontSize: isPortrait ? 'max(15px, calc(24 * var(--u)))' : 'max(15px, calc(30 * var(--u)))',
            fontWeight: 300,
            letterSpacing: '-0.02em',
          }}
        >
          PrepPal
        </Link>

        {!isPortrait && linksRow}

        <div
          className="ml-auto flex items-center"
          style={{ gap: isPortrait ? 'calc(10 * var(--u))' : 'calc(15 * var(--u))' }}
        >
          {rightExtra}
          <button
            type="button"
            aria-pressed={lite}
            aria-label={lite ? 'Disable Lite mode' : 'Enable Lite mode'}
            title={lite ? 'Lite mode on' : 'Lite mode off'}
            onClick={toggleLite}
            className="spring-btn flex items-center justify-center rounded-full"
            style={{
              width: circleSize,
              height: circleSize,
              border: '1.3px solid rgba(255,255,255,0.85)',
              backgroundColor: lite ? 'rgba(255,255,255,0.28)' : 'transparent',
            }}
          >
            <Zap
              style={{ width: '42%', height: '42%' }}
              fill={lite ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>

          <button
            ref={profileBtnRef}
            type="button"
            aria-expanded={popoverOpen}
            aria-label="Open profile and toy shelf"
            onClick={() => setPopoverOpen((v) => !v)}
            className="spring-btn relative flex items-center justify-center rounded-full bg-white text-[#4a1d33]"
            style={{
              width: circleSize,
              height: circleSize,
            }}
          >
            <ToyHeadIcon className="h-[42%] w-[42%]" />
            {user && user.streak_days > 0 && (
              <span
                className="absolute -bottom-1 -right-1 flex items-center gap-0.5 rounded-full bg-[#3A1830] px-1.5 py-0.5 text-[11px] font-medium leading-none text-white shadow"
                aria-label={`${user.streak_days} day streak`}
              >
                <Flame className="h-2.5 w-2.5 text-[#FFD66B]" fill="#FFD66B" aria-hidden="true" />
                <span>{user.streak_days}</span>
              </span>
            )}
          </button>
        </div>

        {isPortrait && linksRow}
      </nav>

      <ProfilePopover
        open={popoverOpen}
        onClose={() => setPopoverOpen(false)}
        anchorRef={profileBtnRef}
      />
    </>
  );
}
