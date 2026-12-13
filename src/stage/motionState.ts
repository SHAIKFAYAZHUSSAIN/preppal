/**
 * Mutable animation state written by the tween engine and read every frame
 * inside R3F useFrame without triggering React re-renders.
 */
export interface ToyMotionSlot {
  visible: boolean;
  roundIndex: number;
  // Position in frame units relative to baseline/center target
  fx: number;
  fy: number;
  // Additional offsets (drop-in, fall-out, hop, drag, head-shake) in frame units
  offsetX: number;
  offsetY: number;
  scale: number; // pixel-unit height (e.g. 550)
  rotZ: number; // radians
  squash: number; // -0.12 .. 0.12
  opacity: number;
  blur: number; // vertical blur in frame units
}

export interface SidekickMotionSlot {
  visible: boolean;
  roundIndex: number;
  fx: number;
  fy: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  rotZ: number; // radians
  squash: number;
  opacity: number;
}

export interface DeskMotionSlot {
  visible: boolean;
  fx: number;
  fy: number;
  width: number;
  height: number;
  offsetY: number;
  color: string;
}

export interface ReportColumnsMotionSlot {
  visible: boolean;
  scores: number[]; // 0..100
  colors: string[];
  progress: number[]; // 0..1 per column
  hoverIndex: number;
  baseY: number;
  centersX: number[];
  width: number;
  maxHeight: number;
}

export interface ProgressBarsMotionSlot {
  visible: boolean;
  scores: number[];
  colors: string[];
  progress: number[];
  azimuthDeg: number; // -20 .. +20
  hoverIndex: number;
  baseY: number;
  width: number;
  gap: number;
  maxHeight: number;
}

export interface ShelfMotionSlot {
  hopSlotKey: string | null; // e.g. 'main-0', 'sidekick-2', 'gold-1'
  hopOffsetY: number;
}

export const stageMotion = {
  main: {
    visible: false,
    roundIndex: 0,
    fx: 737,
    fy: 680,
    offsetX: 0,
    offsetY: 0,
    scale: 550,
    rotZ: 0,
    squash: 0,
    opacity: 1,
    blur: 0,
  } as ToyMotionSlot,

  outgoing: {
    visible: false,
    roundIndex: 0,
    fx: 737,
    fy: 680,
    offsetX: 0,
    offsetY: 0,
    scale: 550,
    rotZ: 0,
    squash: 0,
    opacity: 1,
    blur: 0,
  } as ToyMotionSlot,

  sidekick: {
    visible: false,
    roundIndex: 0,
    fx: 478,
    fy: 578,
    offsetX: 0,
    offsetY: 0,
    scale: 330,
    rotZ: (-12 * Math.PI) / 180,
    squash: 0,
    opacity: 1,
  } as SidekickMotionSlot,

  desk: {
    visible: false,
    fx: 1010,
    fy: 740,
    width: 760,
    height: 90,
    offsetY: 0,
    color: '#A35068',
  } as DeskMotionSlot,

  reportColumns: {
    visible: false,
    scores: [0, 0, 0, 0, 0],
    colors: ['#8CF0B4', '#8CF0B4', '#8CF0B4', '#8CF0B4', '#8CF0B4'],
    progress: [0, 0, 0, 0, 0],
    hoverIndex: -1,
    baseY: 740,
    centersX: [760, 910, 1060, 1210, 1360],
    width: 90,
    maxHeight: 360,
  } as ReportColumnsMotionSlot,

  progressBars: {
    visible: false,
    scores: [],
    colors: [],
    progress: [],
    azimuthDeg: 0,
    hoverIndex: -1,
    baseY: 620,
    width: 70,
    gap: 24,
    maxHeight: 300,
  } as ProgressBarsMotionSlot,

  shelf: {
    hopSlotKey: null,
    hopOffsetY: 0,
  } as ShelfMotionSlot,

  shadowOpacity: 0,
  pointerWorld: { x: 0, y: 0 },
  canvasOpacity: 1,
  hopOffsetY: 0,
  hopSquash: 0,
  sidekickWaveRot: 0,
  reactionBurstKey: 0,
};

// Subscriber hook for contact shadow DOM element so shadow stays in lockstep with tween engine
type ShadowListener = (opacity: number, offsetX: number) => void;
const shadowListeners = new Set<ShadowListener>();

export function subscribeShadow(fn: ShadowListener): () => void {
  shadowListeners.add(fn);
  return () => {
    shadowListeners.delete(fn);
  };
}

export function emitShadow(opacity: number, offsetX = 0): void {
  stageMotion.shadowOpacity = opacity;
  for (const fn of shadowListeners) {
    fn(opacity, offsetX);
  }
}

type OpacityListener = (opacity: number) => void;
const opacityListeners = new Set<OpacityListener>();

export function subscribeCanvasOpacity(fn: OpacityListener): () => void {
  opacityListeners.add(fn);
  return () => {
    opacityListeners.delete(fn);
  };
}

export function emitCanvasOpacity(opacity: number): void {
  stageMotion.canvasOpacity = opacity;
  for (const fn of opacityListeners) {
    fn(opacity);
  }
}
