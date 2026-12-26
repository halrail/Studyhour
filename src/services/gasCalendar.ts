import { inferSubject } from '../config';
import { matchAssignmentsForText } from '../data/initialWinterData';
import type { Assignment, SlotStatus, StudyLog, StudySlot } from '../types';
import { diffMinutes, extractDateKeyFromIso } from '../utils/date';

interface GasRawSlot {
  id: string;
  summary: string;
  description: string;
  start: string;
  end: string;
  colorId: string;
  status: SlotStatus;
  actualMinutes: number;
  note: string;
  linkedAssignmentIds: string[] | null;
}

interface GasBaseResponse {
  ok: boolean;
  error?: string;
}

interface GasSyncResponse extends GasBaseResponse {
  calendarName?: string;
  slots?: GasRawSlot[];
  assignments?: Assignment[] | null;
  logs?: StudyLog[] | null;
  updatedAt?: string | null;
}

interface GasSlotMutationResponse extends GasBaseResponse {
  id?: string;
}

async function callGasApi<T extends GasBaseResponse>(
  gasUrl: string,
  gasToken: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const trimmedUrl = gasUrl.trim();
  if (!trimmedUrl) {
    throw new Error('GAS ウェブアプリURL が設定されていません。');
  }
  if (!trimmedUrl.startsWith('https://script.google.com/')) {
    throw new Error(
      'GAS ウェブアプリURL は https://script.google.com/... で始まるURLを指定してください。',
    );
  }

  // Content-Type: text/plain を使うことで CORS プリフライト(OPTIONS)を回避し、
  // GitHub Pages から直接 GAS の doPost に安全に送信できます。
  const res = await fetch(trimmedUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      ...payload,
      token: gasToken.trim(),
    }),
  });

  const text = await res.text();
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    throw new Error(
      'GAS から JSON 以外の応答が返りました。デプロイ設定の「アクセスできるユーザー」が「全員」になっているか確認してください。',
    );
  }

  if (!res.ok || !data.ok) {
    throw new Error(data.error || `GAS API エラー (${res.status})`);
  }
  return data;
}

export async function syncFromGas(params: {
  gasUrl: string;
  gasToken: string;
  periodStart: string;
  periodEnd: string;
  fallbackAssignments: Assignment[];
}): Promise<{
  calendarName: string;
  slots: StudySlot[];
  assignments: Assignment[] | null;
  logs: StudyLog[] | null;
}> {
  const res = await callGasApi<GasSyncResponse>(params.gasUrl, params.gasToken, {
    action: 'sync',
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
  });

  const effectiveAssignments =
    Array.isArray(res.assignments) && res.assignments.length > 0
      ? res.assignments
      : params.fallbackAssignments;

  const slots: StudySlot[] = (res.slots || []).map((raw) => {
    const linked =
      Array.isArray(raw.linkedAssignmentIds) && raw.linkedAssignmentIds.length > 0
        ? raw.linkedAssignmentIds
        : matchAssignmentsForText(raw.summary, raw.description, effectiveAssignments);

    return {
      id: raw.id,
      summary: raw.summary,
      description: raw.description,
      start: raw.start,
      end: raw.end,
      dateKey: extractDateKeyFromIso(raw.start),
      plannedMinutes: diffMinutes(raw.start, raw.end),
      colorId: raw.colorId || '1',
      subject: inferSubject(raw.colorId, `${raw.summary} ${raw.description}`),
      status: raw.status || 'pending',
      actualMinutes: Number(raw.actualMinutes || 0),
      note: raw.note || '',
      linkedAssignmentIds: linked,
    };
  });

  return {
    calendarName: res.calendarName || 'Googleカレンダー',
    slots,
    assignments: Array.isArray(res.assignments) ? res.assignments : null,
    logs: Array.isArray(res.logs) ? res.logs : null,
  };
}

export async function updateSlotViaGas(params: {
  gasUrl: string;
  gasToken: string;
  slot: StudySlot;
  syncTitleEmoji: boolean;
}): Promise<string> {
  const res = await callGasApi<GasSlotMutationResponse>(
    params.gasUrl,
    params.gasToken,
    {
      action: 'updateSlot',
      slot: params.slot,
      syncTitleEmoji: params.syncTitleEmoji,
    },
  );
  return res.id || params.slot.id;
}

export async function createSlotViaGas(params: {
  gasUrl: string;
  gasToken: string;
  slot: StudySlot;
  syncTitleEmoji: boolean;
}): Promise<string> {
  const res = await callGasApi<GasSlotMutationResponse>(
    params.gasUrl,
    params.gasToken,
    {
      action: 'createSlot',
      slot: params.slot,
      syncTitleEmoji: params.syncTitleEmoji,
    },
  );
  return res.id || params.slot.id;
}

export async function deleteSlotViaGas(params: {
  gasUrl: string;
  gasToken: string;
  eventId: string;
}): Promise<void> {
  await callGasApi<GasBaseResponse>(params.gasUrl, params.gasToken, {
    action: 'deleteSlot',
    eventId: params.eventId,
  });
}

export async function saveMetadataViaGas(params: {
  gasUrl: string;
  gasToken: string;
  assignments: Assignment[];
  logs: StudyLog[];
}): Promise<void> {
  await callGasApi<GasBaseResponse>(params.gasUrl, params.gasToken, {
    action: 'saveMetadata',
    assignments: params.assignments,
    logs: params.logs,
  });
}

/**
 * スマホ移行用のワンタップ設定URLを生成（ハッシュ部分を使うためサーバーに送信されません）
 */
export function buildMobileSetupLink(gasUrl: string, gasToken: string): string {
  const payload = JSON.stringify({ u: gasUrl.trim(), t: gasToken.trim() });
  const encoded = btoa(unescape(encodeURIComponent(payload)));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#gas=${encoded}`;
}

export function parseMobileSetupHash(
  hash: string,
): { gasUrl: string; gasToken: string } | null {
  if (!hash) return null;
  const trimmed = hash.trim();
  const idx = trimmed.indexOf('#gas=');
  const encoded =
    idx !== -1
      ? trimmed.slice(idx + '#gas='.length).trim()
      : trimmed.startsWith('gas=')
        ? trimmed.slice('gas='.length).trim()
        : trimmed;

  if (!encoded) return null;
  try {
    const json = decodeURIComponent(escape(atob(encoded)));
    const parsed = JSON.parse(json) as { u?: string; t?: string };
    if (parsed.u && parsed.u.startsWith('https://script.google.com/')) {
      return {
        gasUrl: parsed.u,
        gasToken: parsed.t || '',
      };
    }
    return null;
  } catch {
    return null;
  }
}
