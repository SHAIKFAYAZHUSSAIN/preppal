export type EasingFn = (t: number) => number;

export const easings = {
  linear: (t: number): number => t,
  out3: (t: number): number => 1 - Math.pow(1 - t, 3),
  out4: (t: number): number => 1 - Math.pow(1 - t, 4),
  in2: (t: number): number => t * t,
  io3: (t: number): number =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  land: (t: number): number =>
    0.55 * Math.sin((t * Math.PI) / 2) + 0.45 * (1 - Math.pow(1 - t, 3)),
  io2: (t: number): number =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  in3s: (t: number): number =>
    1.6 * t * t * t - 0.6 * t * t * t * t,
} as const;

export type EasingName = keyof typeof easings;
