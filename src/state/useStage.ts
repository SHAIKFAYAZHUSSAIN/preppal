import { create } from 'zustand';
import type { SessionMode } from '../api/types';

export type SceneKind = 'hero' | 'room' | 'report' | 'progress' | 'shelf' | 'studio';

export type ToyReaction =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'slowdown'
  | 'fillers'
  | 'eyecontact'
  | 'thinking'
  | 'proud'
  | 'celebrate';

const LITE_STORAGE_KEY = 'pp.lite';

function detectDefaultLite(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LITE_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    }
    if (typeof navigator !== 'undefined') {
      const cores = navigator.hardwareConcurrency;
      if (typeof cores === 'number' && cores <= 4) return true;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
      if (typeof mem === 'number' && mem <= 4) return true;
    }
  } catch {
    // ignore storage/navigator issues
  }
  return false;
}

export interface StageStore {
  scene: SceneKind;
  previousScene: SceneKind;
  roundIndex: number;
  mode: SessionMode;
  questionCount: number;
  reaction: ToyReaction;
  reactionStartedAt: number;
  lite: boolean;
  isSwitching: boolean;
  consentOpen: boolean;
  practicePulseTick: number;
  heroClickTick: number;
  setScene: (scene: SceneKind) => void;
  openShelf: () => void;
  closeShelf: () => void;
  setRoundIndex: (index: number) => void;
  setMode: (mode: SessionMode) => void;
  setQuestionCount: (count: number) => void;
  setReaction: (reaction: ToyReaction, force?: boolean) => void;
  setLite: (lite: boolean, persist?: boolean) => void;
  toggleLite: () => void;
  setIsSwitching: (switching: boolean) => void;
  setConsentOpen: (open: boolean) => void;
  triggerPracticePulse: () => void;
  triggerHeroClick: () => void;
}

export const useStage = create<StageStore>((set, get) => ({
  scene: 'hero',
  previousScene: 'hero',
  roundIndex: 0,
  mode: 'practice',
  questionCount: 3,
  reaction: 'idle',
  reactionStartedAt: 0,
  lite: detectDefaultLite(),
  isSwitching: false,
  consentOpen: false,
  practicePulseTick: 0,
  heroClickTick: 0,

  setScene: (scene) =>
    set((s) => ({
      previousScene: s.scene === 'shelf' ? s.previousScene : s.scene,
      scene,
    })),

  openShelf: () =>
    set((s) => ({
      previousScene: s.scene === 'shelf' ? s.previousScene : s.scene,
      scene: 'shelf',
    })),

  closeShelf: () =>
    set((s) => ({
      scene: s.previousScene === 'shelf' ? 'hero' : s.previousScene,
    })),

  setRoundIndex: (roundIndex) => {
    const normalized = ((roundIndex % 4) + 4) % 4;
    set((s) => {
      let nextMode = s.mode;
      if (normalized === 3) {
        nextMode = 'communication';
      } else if (s.mode === 'communication') {
        nextMode = 'practice';
      }
      return { roundIndex: normalized, mode: nextMode };
    });
  },

  setMode: (mode) => set({ mode }),
  setQuestionCount: (questionCount) => set({ questionCount }),

  setReaction: (reaction, force = false) => {
    const now = Date.now();
    const state = get();
    if (
      !force &&
      state.reaction !== 'idle' &&
      reaction !== 'idle' &&
      reaction !== state.reaction &&
      now - state.reactionStartedAt < 1200
    ) {
      return;
    }
    set({ reaction, reactionStartedAt: now });
  },

  setLite: (lite, persist = true) => {
    if (persist) {
      try {
        localStorage.setItem(LITE_STORAGE_KEY, String(lite));
      } catch {
        // ignore
      }
    }
    set({ lite });
  },

  toggleLite: () => {
    const next = !get().lite;
    get().setLite(next, true);
  },

  setIsSwitching: (isSwitching) => set({ isSwitching }),
  setConsentOpen: (consentOpen) => set({ consentOpen }),
  triggerPracticePulse: () => set((s) => ({ practicePulseTick: s.practicePulseTick + 1 })),
  triggerHeroClick: () => set((s) => ({ heroClickTick: s.heroClickTick + 1 })),
}));
