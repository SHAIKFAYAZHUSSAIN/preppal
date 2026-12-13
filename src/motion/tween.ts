import { easings, type EasingFn, type EasingName } from './easings';

interface ActiveTween {
  id: number;
  start: number;
  duration: number;
  easing: EasingFn;
  onUpdate: (eased: number, raw: number) => void;
  resolve: () => void;
  signal?: AbortSignal;
}

let nextId = 1;
const activeTweens = new Map<number, ActiveTween>();
let rafHandle: number | null = null;

function step(now: number): void {
  const completed: ActiveTween[] = [];
  for (const tw of activeTweens.values()) {
    if (tw.signal?.aborted) {
      completed.push(tw);
      continue;
    }
    const raw = tw.duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - tw.start) / tw.duration));
    const eased = tw.easing(raw);
    tw.onUpdate(eased, raw);
    if (raw >= 1) {
      completed.push(tw);
    }
  }
  for (const tw of completed) {
    activeTweens.delete(tw.id);
    tw.resolve();
  }
  if (activeTweens.size > 0) {
    rafHandle = requestAnimationFrame(step);
  } else {
    rafHandle = null;
  }
}

export function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function tween(
  duration: number,
  onUpdate: (eased: number, raw: number) => void,
  easing: EasingName | EasingFn = 'out3',
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    return Promise.resolve();
  }
  const fn = typeof easing === 'function' ? easing : easings[easing];
  if (duration <= 0) {
    onUpdate(fn(1), 1);
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const id = nextId++;
    const tw: ActiveTween = {
      id,
      start: performance.now(),
      duration,
      easing: fn,
      onUpdate,
      resolve,
      signal,
    };
    activeTweens.set(id, tw);
    if (rafHandle === null) {
      rafHandle = requestAnimationFrame(step);
    }
  });
}

export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const t = window.setTimeout(() => {
      resolve();
    }, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
}
