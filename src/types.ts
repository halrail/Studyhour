export type SubjectKey = 'math' | 'japanese_bio' | 'english' | 'other';

export type SlotStatus = 'pending' | 'in_progress' | 'completed' | 'missed';

export type AssignmentStatus = 'not_started' | 'in_progress' | 'completed';

export type TimerMode = 'countdown' | 'pomodoro' | 'stopwatch';

export type NavTab = 'home' | 'schedule' | 'timer' | 'assignments' | 'analytics';

export interface StudySlot {
  id: string;
  summary: string;
  description: string;
  start: string; // RFC3339 e.g. 2026-12-26T08:30:00+09:00
  end: string;
  dateKey: string; // YYYY-MM-DD
  plannedMinutes: number;
  colorId: string;
  subject: SubjectKey;
  status: SlotStatus;
  actualMinutes: number;
  note: string;
  linkedAssignmentIds: string[];
  htmlLink?: string;
  updatedAt?: string;
}

export interface Assignment {
  id: string;
  title: string;
  subject: SubjectKey;
  targetMinutes: number;
  manualMinutes: number; // extra minutes outside slots or direct adjustments
  progressOverride: number | null; // 0-100 manual slider override if user prefers
  status: AssignmentStatus;
  unitLabel: string; // e.g. "14ページ"
  unitProgress: string; // e.g. "6/14ページ"
  dueDate: string; // YYYY-MM-DD
  memo: string;
  keywords: string[];
}

export interface StudyLog {
  id: string;
  dateKey: string; // YYYY-MM-DD
  slotId?: string;
  assignmentId?: string;
  subject: SubjectKey;
  title: string;
  minutes: number;
  startedAt: string;
  endedAt: string;
  mode: TimerMode | 'manual';
}

export type SyncMode = 'gas' | 'google_oauth';

export interface AppSettings {
  syncMode: SyncMode;
  gasUrl: string;
  gasToken: string;
  googleClientId: string;
  calendarId: string;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  syncTitleEmoji: boolean;
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  soundEnabled: boolean;
}

export interface TimerState {
  mode: TimerMode;
  isRunning: boolean;
  phase: 'focus' | 'break';
  targetSeconds: number;
  accumulatedSeconds: number;
  startedAtMs: number | null;
  selectedSlotId: string | null;
  selectedAssignmentId: string | null;
  pomodoroCount: number;
}

export interface CloudMetadataPayload {
  version: number;
  updatedAt: string;
  assignments: Assignment[];
  logs: StudyLog[];
}

export interface GoogleCalendarEventRaw {
  id: string;
  summary?: string;
  description?: string;
  colorId?: string;
  htmlLink?: string;
  updated?: string;
  status?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  extendedProperties?: {
    private?: Record<string, string>;
    shared?: Record<string, string>;
  };
}
