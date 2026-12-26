import { inferSubject } from '../config';
import { matchAssignmentsForText } from '../data/initialWinterData';
import type {
  Assignment,
  CloudMetadataPayload,
  GoogleCalendarEventRaw,
  SlotStatus,
  StudySlot,
} from '../types';
import { addDays, diffMinutes, extractDateKeyFromIso } from '../utils/date';

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar';
const API_BASE = 'https://www.googleapis.com/calendar/v3';
const METADATA_SUMMARY = '[StudyHour] 学習進捗・課題データ';
const METADATA_START_MARKER = '---STUDYHOUR_DATA_START---';
const METADATA_END_MARKER = '---STUDYHOUR_DATA_END---';

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export interface AuthSession {
  accessToken: string;
  expiresAt: number;
  email?: string;
}

export function isGisReady(): boolean {
  return Boolean(window.google?.accounts?.oauth2?.initTokenClient);
}

export function requestGoogleAccessToken(
  clientId: string,
  prompt: '' | 'consent' | 'select_account' = '',
): Promise<AuthSession> {
  return new Promise((resolve, reject) => {
    if (!clientId.trim()) {
      reject(new Error('Google OAuth クライアントID が設定されていません。'));
      return;
    }
    if (!isGisReady()) {
      reject(
        new Error(
          'Google認証スクリプトの読み込みが完了していません。ネットワーク接続を確認してページを再読み込みしてください。',
        ),
      );
      return;
    }

    const tokenClient = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId.trim(),
      scope: CALENDAR_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description || resp.error || 'Googleログインがキャンセルされました。',
            ),
          );
          return;
        }
        const expiresInSec = resp.expires_in ?? 3500;
        resolve({
          accessToken: resp.access_token,
          expiresAt: Date.now() + (expiresInSec - 60) * 1000,
        });
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google認証ウィンドウを開けませんでした。'));
      },
    });

    tokenClient.requestAccessToken({ prompt });
  });
}

export function revokeGoogleToken(accessToken: string): void {
  if (window.google?.accounts?.oauth2?.revoke && accessToken) {
    window.google.accounts.oauth2.revoke(accessToken);
  }
}

async function gcalFetch<T>(
  accessToken: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: { message?: string } })?.error?.message ||
      `Google Calendar API Error (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function fetchCalendarProfile(
  accessToken: string,
  calendarId = 'primary',
): Promise<{ id: string; summary: string; timeZone: string }> {
  return gcalFetch(accessToken, `/calendars/${encodeURIComponent(calendarId)}`);
}

export function stripStatusEmoji(summary: string): string {
  return summary.replace(/^(?:✅|❌|⏳)\s+/, '');
}

export function applyStatusEmoji(
  summary: string,
  status: SlotStatus,
  enabled: boolean,
): string {
  const clean = stripStatusEmoji(summary);
  if (!enabled) return clean;
  if (status === 'completed') return `✅ ${clean}`;
  if (status === 'missed') return `❌ ${clean}`;
  if (status === 'in_progress') return `⏳ ${clean}`;
  return clean;
}

function parseMetadataDescription(description?: string): CloudMetadataPayload | null {
  if (!description) return null;
  const startIdx = description.indexOf(METADATA_START_MARKER);
  const endIdx = description.indexOf(METADATA_END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;
  const jsonStr = description
    .slice(startIdx + METADATA_START_MARKER.length, endIdx)
    .trim();
  try {
    const parsed = JSON.parse(jsonStr) as CloudMetadataPayload;
    if (Array.isArray(parsed.assignments) && Array.isArray(parsed.logs)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function encodeMetadataDescription(payload: CloudMetadataPayload): string {
  return [
    'StudyHour アプリの課題進捗・学習時間ログを PC・スマホ間で自動同期するための管理データです。削除しないでください。',
    METADATA_START_MARKER,
    JSON.stringify(payload),
    METADATA_END_MARKER,
  ].join('\n');
}

function isMetadataEvent(ev: GoogleCalendarEventRaw): boolean {
  return (
    ev.extendedProperties?.private?.shType === 'metadata' ||
    ev.summary === METADATA_SUMMARY
  );
}

function rawEventToStudySlot(
  ev: GoogleCalendarEventRaw,
  assignments: Assignment[],
): StudySlot | null {
  if (!ev.start?.dateTime || !ev.end?.dateTime) {
    // 終日イベントは勉強時間枠としては除外（必要なら管理イベントのみ別処理）
    return null;
  }
  const priv = ev.extendedProperties?.private || {};
  const rawSummary = ev.summary || '（無題の予定）';
  const cleanSummary = stripStatusEmoji(rawSummary);
  const description = ev.description || '';
  const colorId = ev.colorId || '1';

  let status: SlotStatus = 'pending';
  if (
    priv.shStatus === 'completed' ||
    priv.shStatus === 'missed' ||
    priv.shStatus === 'in_progress' ||
    priv.shStatus === 'pending'
  ) {
    status = priv.shStatus;
  } else if (rawSummary.startsWith('✅ ')) {
    status = 'completed';
  } else if (rawSummary.startsWith('❌ ')) {
    status = 'missed';
  }

  const actualMinutes = priv.shActualMinutes ? Number(priv.shActualMinutes) || 0 : 0;
  let linkedAssignmentIds: string[] = [];
  if (priv.shLinkedAssignments) {
    try {
      const parsed = JSON.parse(priv.shLinkedAssignments);
      if (Array.isArray(parsed)) linkedAssignmentIds = parsed;
    } catch {
      linkedAssignmentIds = [];
    }
  } else {
    linkedAssignmentIds = matchAssignmentsForText(cleanSummary, description, assignments);
  }

  return {
    id: ev.id,
    summary: cleanSummary,
    description,
    start: ev.start.dateTime,
    end: ev.end.dateTime,
    dateKey: extractDateKeyFromIso(ev.start.dateTime),
    plannedMinutes: diffMinutes(ev.start.dateTime, ev.end.dateTime),
    colorId,
    subject: inferSubject(colorId, `${cleanSummary} ${description}`),
    status,
    actualMinutes,
    note: priv.shNote || '',
    linkedAssignmentIds,
    htmlLink: ev.htmlLink,
    updatedAt: ev.updated,
  };
}

export async function syncFromGoogleCalendar(params: {
  accessToken: string;
  calendarId: string;
  periodStart: string;
  periodEnd: string;
  fallbackAssignments: Assignment[];
}): Promise<{
  slots: StudySlot[];
  metadata: CloudMetadataPayload | null;
  metadataEventId: string | null;
}> {
  const queryStart = addDays(params.periodStart, -2);
  const queryEnd = addDays(params.periodEnd, 2);

  const search = new URLSearchParams({
    timeMin: `${queryStart}T00:00:00+09:00`,
    timeMax: `${queryEnd}T23:59:59+09:00`,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const data = await gcalFetch<{ items?: GoogleCalendarEventRaw[] }>(
    params.accessToken,
    `/calendars/${encodeURIComponent(params.calendarId)}/events?${search.toString()}`,
  );

  const items = data.items || [];
  let metadata: CloudMetadataPayload | null = null;
  let metadataEventId: string | null = null;

  for (const ev of items) {
    if (isMetadataEvent(ev)) {
      metadataEventId = ev.id;
      metadata = parseMetadataDescription(ev.description);
      break;
    }
  }

  const effectiveAssignments = metadata?.assignments || params.fallbackAssignments;
  const slots: StudySlot[] = [];

  for (const ev of items) {
    if (ev.status === 'cancelled' || isMetadataEvent(ev)) continue;
    const slot = rawEventToStudySlot(ev, effectiveAssignments);
    if (!slot) continue;
    if (slot.dateKey >= params.periodStart && slot.dateKey <= params.periodEnd) {
      slots.push(slot);
    }
  }

  return { slots, metadata, metadataEventId };
}

export async function patchSlotToGoogleCalendar(params: {
  accessToken: string;
  calendarId: string;
  slot: StudySlot;
  syncTitleEmoji: boolean;
}): Promise<GoogleCalendarEventRaw> {
  const { slot, syncTitleEmoji } = params;
  const body = {
    summary: applyStatusEmoji(slot.summary, slot.status, syncTitleEmoji),
    description: slot.description,
    colorId: slot.colorId,
    start: {
      dateTime: slot.start,
      timeZone: 'Asia/Tokyo',
    },
    end: {
      dateTime: slot.end,
      timeZone: 'Asia/Tokyo',
    },
    extendedProperties: {
      private: {
        shStatus: slot.status,
        shActualMinutes: String(Math.max(0, Math.round(slot.actualMinutes))),
        shNote: slot.note,
        shLinkedAssignments: JSON.stringify(slot.linkedAssignmentIds),
        shUpdatedAt: new Date().toISOString(),
      },
    },
  };

  return gcalFetch<GoogleCalendarEventRaw>(
    params.accessToken,
    `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(slot.id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    },
  );
}

export async function createSlotInGoogleCalendar(params: {
  accessToken: string;
  calendarId: string;
  slot: Omit<StudySlot, 'id'>;
  syncTitleEmoji: boolean;
}): Promise<GoogleCalendarEventRaw> {
  const { slot, syncTitleEmoji } = params;
  const body = {
    summary: applyStatusEmoji(slot.summary, slot.status, syncTitleEmoji),
    description: slot.description,
    colorId: slot.colorId,
    start: {
      dateTime: slot.start,
      timeZone: 'Asia/Tokyo',
    },
    end: {
      dateTime: slot.end,
      timeZone: 'Asia/Tokyo',
    },
    extendedProperties: {
      private: {
        shStatus: slot.status,
        shActualMinutes: String(Math.max(0, Math.round(slot.actualMinutes))),
        shNote: slot.note,
        shLinkedAssignments: JSON.stringify(slot.linkedAssignmentIds),
        shUpdatedAt: new Date().toISOString(),
      },
    },
  };

  return gcalFetch<GoogleCalendarEventRaw>(
    params.accessToken,
    `/calendars/${encodeURIComponent(params.calendarId)}/events`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
}

export async function deleteSlotInGoogleCalendar(params: {
  accessToken: string;
  calendarId: string;
  eventId: string;
}): Promise<void> {
  await gcalFetch<void>(
    params.accessToken,
    `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(params.eventId)}`,
    { method: 'DELETE' },
  );
}

export async function saveCloudMetadataToCalendar(params: {
  accessToken: string;
  calendarId: string;
  periodStart: string;
  metadataEventId: string | null;
  payload: CloudMetadataPayload;
}): Promise<string> {
  const anchorDate = addDays(params.periodStart, -1);
  const anchorEnd = params.periodStart;
  const body = {
    summary: METADATA_SUMMARY,
    description: encodeMetadataDescription(params.payload),
    transparency: 'transparent',
    start: { date: anchorDate },
    end: { date: anchorEnd },
    reminders: {
      useDefault: false,
      overrides: [],
    },
    extendedProperties: {
      private: {
        shType: 'metadata',
        shUpdatedAt: params.payload.updatedAt,
      },
    },
  };

  if (params.metadataEventId) {
    try {
      const updated = await gcalFetch<GoogleCalendarEventRaw>(
        params.accessToken,
        `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(params.metadataEventId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        },
      );
      return updated.id;
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status !== 404 && status !== 410) {
        throw err;
      }
    }
  }

  const created = await gcalFetch<GoogleCalendarEventRaw>(
    params.accessToken,
    `/calendars/${encodeURIComponent(params.calendarId)}/events`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
  return created.id;
}
