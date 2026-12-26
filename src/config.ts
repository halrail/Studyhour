import type { AppSettings, SubjectKey } from './types';

/**
 * GitHub Pages でスマホからもクライアントID入力なしでログインしたい場合は、
 * ここに Google Cloud Console で作成した OAuth 2.0 クライアントID を記入して push してください。
 * （アプリ内の設定画面から入力してブラウザに保存することもできます）
 */
export const DEFAULT_GOOGLE_CLIENT_ID = '';

export const DEFAULT_SETTINGS: AppSettings = {
  googleClientId: DEFAULT_GOOGLE_CLIENT_ID,
  calendarId: 'primary',
  periodStart: '2026-12-26',
  periodEnd: '2027-01-06',
  syncTitleEmoji: false,
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  soundEnabled: true,
};

export interface SubjectMeta {
  key: SubjectKey;
  label: string;
  shortLabel: string;
  colorId: string;
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  softBgClass: string;
}

export const SUBJECT_META: Record<SubjectKey, SubjectMeta> = {
  math: {
    key: 'math',
    label: '数学',
    shortLabel: '数学',
    colorId: '9',
    hex: '#3b82f6',
    bgClass: 'bg-blue-500',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
    softBgClass: 'bg-blue-50',
  },
  japanese_bio: {
    key: 'japanese_bio',
    label: '国語・生物・提出物',
    shortLabel: '国語・生物',
    colorId: '6',
    hex: '#f97316',
    bgClass: 'bg-orange-500',
    textClass: 'text-orange-700',
    borderClass: 'border-orange-200',
    softBgClass: 'bg-orange-50',
  },
  english: {
    key: 'english',
    label: '英語・調整',
    shortLabel: '英語',
    colorId: '10',
    hex: '#10b981',
    bgClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    softBgClass: 'bg-emerald-50',
  },
  other: {
    key: 'other',
    label: 'その他',
    shortLabel: 'その他',
    colorId: '1',
    hex: '#6366f1',
    bgClass: 'bg-indigo-500',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    softBgClass: 'bg-indigo-50',
  },
};

export function inferSubject(colorId?: string, text = ''): SubjectKey {
  if (colorId === '9') return 'math';
  if (colorId === '6') return 'japanese_bio';
  if (colorId === '10') return 'english';

  const t = text;
  if (/数[AⅠI1]|青チャート|数学/.test(t)) return 'math';
  if (/英|論表|論理・表現|英検|文法|予備/.test(t)) return 'english';
  if (/国語|現国|物語|古文|漢文|生物|提出/.test(t)) return 'japanese_bio';
  return 'other';
}

export const STORAGE_KEYS = {
  SLOTS: 'studyhour_slots_v1',
  ASSIGNMENTS: 'studyhour_assignments_v1',
  LOGS: 'studyhour_logs_v1',
  SETTINGS: 'studyhour_settings_v1',
  TIMER: 'studyhour_timer_v1',
  AUTH: 'studyhour_auth_session_v1',
  METADATA_EVENT_ID: 'studyhour_meta_event_id_v1',
};
