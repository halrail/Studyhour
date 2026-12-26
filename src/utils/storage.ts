import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../config';
import { INITIAL_ASSIGNMENTS, INITIAL_SLOTS } from '../data/initialWinterData';
import type {
  AppSettings,
  Assignment,
  StudyLog,
  StudySlot,
  TimerState,
} from '../types';
import type { AuthSession } from '../services/googleCalendar';

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or private mode
  }
}

export function loadSlots(): StudySlot[] {
  return safeRead<StudySlot[]>(STORAGE_KEYS.SLOTS, INITIAL_SLOTS);
}

export function saveSlots(slots: StudySlot[]): void {
  safeWrite(STORAGE_KEYS.SLOTS, slots);
}

export function loadAssignments(): Assignment[] {
  return safeRead<Assignment[]>(STORAGE_KEYS.ASSIGNMENTS, INITIAL_ASSIGNMENTS);
}

export function saveAssignments(assignments: Assignment[]): void {
  safeWrite(STORAGE_KEYS.ASSIGNMENTS, assignments);
}

export function loadLogs(): StudyLog[] {
  return safeRead<StudyLog[]>(STORAGE_KEYS.LOGS, []);
}

export function saveLogs(logs: StudyLog[]): void {
  safeWrite(STORAGE_KEYS.LOGS, logs);
}

export function loadSettings(): AppSettings {
  const saved = safeRead<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    syncMode: saved.syncMode || DEFAULT_SETTINGS.syncMode,
    gasUrl: saved.gasUrl || DEFAULT_SETTINGS.gasUrl,
    gasToken: saved.gasToken ?? DEFAULT_SETTINGS.gasToken,
    googleClientId: saved.googleClientId || DEFAULT_SETTINGS.googleClientId,
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(STORAGE_KEYS.SETTINGS, settings);
}

export const DEFAULT_TIMER_STATE: TimerState = {
  mode: 'countdown',
  isRunning: false,
  phase: 'focus',
  targetSeconds: 60 * 60,
  accumulatedSeconds: 0,
  startedAtMs: null,
  selectedSlotId: null,
  selectedAssignmentId: null,
  pomodoroCount: 0,
};

export function loadTimerState(): TimerState {
  return {
    ...DEFAULT_TIMER_STATE,
    ...safeRead<Partial<TimerState>>(STORAGE_KEYS.TIMER, {}),
  };
}

export function saveTimerState(state: TimerState): void {
  safeWrite(STORAGE_KEYS.TIMER, state);
}

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.accessToken || Date.now() >= parsed.expiresAt) {
      sessionStorage.removeItem(STORAGE_KEYS.AUTH);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(STORAGE_KEYS.AUTH);
    } else {
      sessionStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export function loadMetadataEventId(): string | null {
  return localStorage.getItem(STORAGE_KEYS.METADATA_EVENT_ID);
}

export function saveMetadataEventId(id: string | null): void {
  if (!id) {
    localStorage.removeItem(STORAGE_KEYS.METADATA_EVENT_ID);
  } else {
    localStorage.setItem(STORAGE_KEYS.METADATA_EVENT_ID, id);
  }
}
