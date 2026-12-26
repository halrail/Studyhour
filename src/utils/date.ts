const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateJa(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const w = WEEKDAYS_JA[d.getDay()];
  return `${m}/${day}（${w}）`;
}

export function formatFullDateJa(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const w = WEEKDAYS_JA[d.getDay()];
  return `${y}年${m}月${day}日（${w}）`;
}

export function extractTimeHHMM(isoString: string): string {
  const match = isoString.match(/T(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  const d = new Date(isoString);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function extractDateKeyFromIso(isoString: string): string {
  const match = isoString.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  return toDateKey(new Date(isoString));
}

export function buildTokyoIso(dateKey: string, timeHHMM: string): string {
  return `${dateKey}T${timeHHMM}:00+09:00`;
}

export function diffMinutes(startIso: string, endIso: string): number {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.round((e - s) / 60000);
}

export function formatMinutesJa(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}分`;
  if (m === 0) return `${h}時間`;
  return `${h}時間${m}分`;
}

export function formatHoursShort(minutes: number): string {
  const h = minutes / 60;
  if (h === 0) return '0h';
  if (Number.isInteger(h)) return `${h}h`;
  return `${Math.round(h * 10) / 10}h`;
}

export function formatSecondsClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function listDateRange(startKey: string, endKey: string): string[] {
  const result: string[] = [];
  const cur = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  let guard = 0;
  while (cur <= end && guard < 90) {
    result.push(toDateKey(cur));
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return result;
}

export function addDays(dateKey: string, days: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}
