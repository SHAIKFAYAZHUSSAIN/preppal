import { create } from 'zustand';
import type { CoachReport, RoundKey, SessionRecord, UserProfile } from '../api/types';

const USER_STORAGE_KEY = 'pp.user.v1';
const SHELF_STORAGE_KEY = 'pp.shelf.v1';

function readStoredUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function readStoredShelf(): Partial<Record<RoundKey, boolean>> {
  try {
    const raw = localStorage.getItem(SHELF_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<RoundKey, boolean>>) : {};
  } catch {
    return {};
  }
}

export function computeXp(reports: CoachReport[]): number {
  return reports.reduce((sum, r) => sum + Math.round(r.overall_score) + 25, 0);
}

export function computeLevel(xp: number): {
  level: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const level = Math.floor(Math.sqrt(xp / 60)) + 1;
  const currentLevelFloorXp = Math.pow(level - 1, 2) * 60;
  const nextLevelXp = Math.pow(level, 2) * 60;
  const span = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const progressPct = Math.min(100, Math.max(0, ((xp - currentLevelFloorXp) / span) * 100));
  return { level, currentLevelFloorXp, nextLevelXp, progressPct };
}

export interface ShelfUnlockState {
  main: boolean;
  sidekick: boolean;
  gold: boolean;
}

export function computeUnlocks(
  reports: CoachReport[],
): Record<RoundKey, ShelfUnlockState> {
  const keys: RoundKey[] = [
    'hr_round',
    'software',
    'core_engineering',
    'communication_round',
  ];
  const result = {} as Record<RoundKey, ShelfUnlockState>;
  for (const key of keys) {
    const roundReports = reports.filter((r) => r.target_role === key);
    const maxScore = roundReports.reduce((m, r) => Math.max(m, r.overall_score), 0);
    result[key] = {
      main: roundReports.length > 0,
      sidekick: maxScore >= 68,
      gold: maxScore >= 82,
    };
  }
  return result;
}

export interface ProgressStore {
  user: UserProfile | null;
  reports: CoachReport[];
  activeSession: SessionRecord | null;
  equippedGold: Partial<Record<RoundKey, boolean>>;
  pendingConsentAfterLogin: boolean;
  setUser: (user: UserProfile | null) => void;
  setReports: (reports: CoachReport[]) => void;
  addReport: (report: CoachReport) => void;
  setActiveSession: (session: SessionRecord | null) => void;
  setPendingConsentAfterLogin: (pending: boolean) => void;
  toggleEquipGold: (roundKey: RoundKey) => void;
  resetAll: () => void;
}

export const useProgress = create<ProgressStore>((set, get) => ({
  user: readStoredUser(),
  reports: [],
  activeSession: null,
  equippedGold: readStoredShelf(),
  pendingConsentAfterLogin: false,

  setUser: (user) => {
    try {
      if (user) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    set({ user });
  },

  setReports: (reports) => set({ reports }),

  addReport: (report) =>
    set((s) => {
      const exists = s.reports.some((r) => r.id === report.id);
      return {
        reports: exists
          ? s.reports.map((r) => (r.id === report.id ? report : r))
          : [...s.reports, report],
      };
    }),

  setActiveSession: (activeSession) => set({ activeSession }),

  setPendingConsentAfterLogin: (pendingConsentAfterLogin) =>
    set({ pendingConsentAfterLogin }),

  toggleEquipGold: (roundKey) => {
    const next = {
      ...get().equippedGold,
      [roundKey]: !get().equippedGold[roundKey],
    };
    try {
      localStorage.setItem(SHELF_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ equippedGold: next });
  },

  resetAll: () =>
    set({
      user: null,
      reports: [],
      activeSession: null,
      equippedGold: {},
      pendingConsentAfterLogin: false,
    }),
}));
