import { useEffect, useState } from 'react';

export interface FrameMetrics {
  u: number;
  vw: number;
  vh: number;
  frameWidth: number;
  frameHeight: number;
  frameLeft: number; // in u units relative to viewport left
  frameTop: number; // in u units relative to viewport top
  isPortrait: boolean;
  isShortLandscape: boolean;
}

function computeMetrics(): FrameMetrics {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const isPortrait = vh > vw && vw <= 1100;
  const isShortLandscape = vw > vh && vh <= 500;
  const frameWidth = isPortrait ? 390 : 1440;
  const frameHeight = isPortrait ? 844 : 900;
  const u = Math.min(vw / frameWidth, vh / frameHeight);

  const vwUnits = vw / u;
  const vhUnits = vh / u;
  const frameLeft = (vwUnits - frameWidth) / 2;
  const frameTop = isPortrait ? 0 : (vhUnits - frameHeight) / 2;

  return {
    u,
    vw,
    vh,
    frameWidth,
    frameHeight,
    frameLeft,
    frameTop,
    isPortrait,
    isShortLandscape,
  };
}

let currentMetrics: FrameMetrics = computeMetrics();
const listeners = new Set<() => void>();

function syncRootCss(m: FrameMetrics): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--u', `${m.u}px`);
  root.style.setProperty('--frame-w', `${m.frameWidth}`);
  root.style.setProperty('--frame-h', `${m.frameHeight}`);
}

let initialized = false;
function ensureListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  syncRootCss(currentMetrics);
  const update = () => {
    currentMetrics = computeMetrics();
    syncRootCss(currentMetrics);
    for (const fn of listeners) fn();
  };
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}

export function getFrameMetrics(): FrameMetrics {
  ensureListener();
  return currentMetrics;
}

export function useU(): FrameMetrics {
  ensureListener();
  const [metrics, setMetrics] = useState<FrameMetrics>(() => currentMetrics);

  useEffect(() => {
    const onResize = () => setMetrics(currentMetrics);
    listeners.add(onResize);
    syncRootCss(currentMetrics);
    return () => {
      listeners.delete(onResize);
    };
  }, []);

  return metrics;
}

/**
 * Convert frame-local coordinates (fx, fy) measured from the frame's top-left
 * into Three.js orthographic world units (origin at frame center, +X right, +Y up).
 */
export function toWorld(
  fx: number,
  fy: number,
  metrics: Pick<FrameMetrics, 'frameWidth' | 'frameHeight'> = currentMetrics,
): { x: number; y: number } {
  return {
    x: fx - metrics.frameWidth / 2,
    y: metrics.frameHeight / 2 - fy,
  };
}
