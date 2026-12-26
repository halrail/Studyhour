/**
 * StudyHour — Google Apps Script (GAS) 連携用バックエンド
 *
 * 【セットアップ手順（約3分・クレジットカード不要）】
 * 1. https://script.google.com/ を開き「新しいプロジェクト」を作成
 * 2. このファイルの中身をすべてコピーして Code.gs に貼り付け
 * 3. 下の SECRET_TOKEN を好きな合言葉に変更して保存（Ctrl+S）
 * 4. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」
 *    - 次のユーザーとして実行：自分
 *    - アクセスできるユーザー：全員
 * 5. 初回のみ権限の承認画面が出るので「詳細」→「安全ではないページに移動」→「許可」
 * 6. 表示された「ウェブアプリ URL」と合言葉を StudyHour の設定画面に入力！
 */

// ★★★ 好きな合言葉に変更してください（アプリの設定画面にも同じ文字列を入力します） ★★★
const SECRET_TOKEN = 'studyhour-2026';

// 対象カレンダーID（自分のメインカレンダーは 'primary' のままでOK）
const CALENDAR_ID = 'primary';

const PROP_KEYS = {
  SLOT_META: 'sh_slot_meta_v1',
  ASSIGNMENTS: 'sh_assignments_v1',
  LOGS: 'sh_logs_v1',
  UPDATED_AT: 'sh_updated_at_v1',
};

const MAX_LOGS = 150;
const MAX_AUTH_FAILURES = 5;
const LOCK_SECONDS = 600; // 5回連続ミスで10分間ロック（総当たり防止）

function doGet(e) {
  return jsonResponse({
    ok: true,
    service: 'StudyHour GAS Calendar Sync',
    message: 'StudyHour GAS API は正常に稼働しています。アプリの設定画面から接続してください。',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    const cache = CacheService.getScriptCache();
    const failCount = Number(cache.get('sh_auth_fail') || 0);
    if (failCount >= MAX_AUTH_FAILURES) {
      return jsonResponse({
        ok: false,
        error: '合言葉の入力ミスが続いたため一時ロック中です（最大10分後に自動解除されます）。',
      });
    }

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(rawBody);

    if (SECRET_TOKEN && body.token !== SECRET_TOKEN) {
      cache.put('sh_auth_fail', String(failCount + 1), LOCK_SECONDS);
      return jsonResponse({
        ok: false,
        error: '合言葉（トークン）が一致しません。Code.gs の SECRET_TOKEN とアプリ設定を確認してください。',
      });
    }

    if (failCount > 0) {
      cache.remove('sh_auth_fail');
    }

    const action = body.action || 'sync';
    const cal = getTargetCalendar();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        calendarName: cal.getName(),
        timeZone: cal.getTimeZone(),
      });
    }

    if (action === 'sync') {
      return jsonResponse(handleSync(cal, body));
    }

    if (action === 'updateSlot') {
      return jsonResponse(handleUpdateSlot(cal, body));
    }

    if (action === 'createSlot') {
      return jsonResponse(handleCreateSlot(cal, body));
    }

    if (action === 'deleteSlot') {
      return jsonResponse(handleDeleteSlot(cal, body));
    }

    if (action === 'saveMetadata') {
      return jsonResponse(handleSaveMetadata(body));
    }

    return jsonResponse({ ok: false, error: '未対応のアクションです: ' + action });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function getTargetCalendar() {
  if (!CALENDAR_ID || CALENDAR_ID === 'primary') {
    return CalendarApp.getDefaultCalendar();
  }
  const cal = CalendarApp.getCalendarById(CALENDAR_ID);
  if (!cal) {
    throw new Error('指定されたカレンダーが見つかりません: ' + CALENDAR_ID);
  }
  return cal;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function readJsonProp(key, fallback) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_e) {
    return fallback;
  }
}

function writeJsonProp(key, value) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty(key, JSON.stringify(value));
}

function stripStatusEmoji(summary) {
  return String(summary || '').replace(/^(?:✅|❌|⏳)\s+/, '');
}

function applyStatusEmoji(summary, status, enabled) {
  const clean = stripStatusEmoji(summary);
  if (!enabled) return clean;
  if (status === 'completed') return '✅ ' + clean;
  if (status === 'missed') return '❌ ' + clean;
  if (status === 'in_progress') return '⏳ ' + clean;
  return clean;
}

function toTokyoIso(date) {
  return Utilities.formatDate(date, 'Asia/Tokyo', "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function handleSync(cal, body) {
  const periodStart = body.periodStart || '2026-12-26';
  const periodEnd = body.periodEnd || '2027-01-06';

  const startDate = new Date(periodStart + 'T00:00:00+09:00');
  const endDate = new Date(periodEnd + 'T23:59:59+09:00');

  const events = cal.getEvents(startDate, endDate);
  const slotMetaMap = readJsonProp(PROP_KEYS.SLOT_META, {});
  const assignments = readJsonProp(PROP_KEYS.ASSIGNMENTS, null);
  const logs = readJsonProp(PROP_KEYS.LOGS, null);
  const updatedAt = PropertiesService.getScriptProperties().getProperty(PROP_KEYS.UPDATED_AT);

  const slots = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.isAllDayEvent()) continue;

    const id = ev.getId();
    const rawTitle = ev.getTitle() || '（無題の予定）';
    const meta = slotMetaMap[id] || {};

    let status = meta.status || 'pending';
    if (!meta.status) {
      if (rawTitle.indexOf('✅ ') === 0) status = 'completed';
      else if (rawTitle.indexOf('❌ ') === 0) status = 'missed';
    }

    slots.push({
      id: id,
      summary: stripStatusEmoji(rawTitle),
      description: ev.getDescription() || '',
      start: toTokyoIso(ev.getStartTime()),
      end: toTokyoIso(ev.getEndTime()),
      colorId: ev.getColor() || '1',
      status: status,
      actualMinutes: Number(meta.actualMinutes || 0),
      note: meta.note || '',
      linkedAssignmentIds: Array.isArray(meta.linkedAssignmentIds)
        ? meta.linkedAssignmentIds
        : null,
    });
  }

  return {
    ok: true,
    calendarName: cal.getName(),
    slots: slots,
    assignments: assignments,
    logs: logs,
    updatedAt: updatedAt,
  };
}

function handleUpdateSlot(cal, body) {
  const slot = body.slot;
  if (!slot || !slot.id) {
    throw new Error('更新する勉強枠データが不足しています。');
  }

  const ev = cal.getEventById(slot.id);
  if (!ev) {
    throw new Error('Googleカレンダー上に該当の予定が見つかりませんでした。一度「今すぐ再同期」をお試しください。');
  }

  const title = applyStatusEmoji(slot.summary, slot.status, Boolean(body.syncTitleEmoji));
  ev.setTitle(title);
  ev.setDescription(slot.description || '');
  ev.setTime(new Date(slot.start), new Date(slot.end));
  if (slot.colorId) {
    ev.setColor(String(slot.colorId));
  }

  const slotMetaMap = readJsonProp(PROP_KEYS.SLOT_META, {});
  slotMetaMap[slot.id] = {
    status: slot.status || 'pending',
    actualMinutes: Math.max(0, Math.round(Number(slot.actualMinutes || 0))),
    note: slot.note || '',
    linkedAssignmentIds: Array.isArray(slot.linkedAssignmentIds)
      ? slot.linkedAssignmentIds
      : [],
    updatedAt: new Date().toISOString(),
  };
  writeJsonProp(PROP_KEYS.SLOT_META, slotMetaMap);

  return {
    ok: true,
    id: ev.getId(),
  };
}

function handleCreateSlot(cal, body) {
  const slot = body.slot;
  if (!slot) {
    throw new Error('作成する勉強枠データが不足しています。');
  }

  const title = applyStatusEmoji(slot.summary, slot.status, Boolean(body.syncTitleEmoji));
  const ev = cal.createEvent(title, new Date(slot.start), new Date(slot.end), {
    description: slot.description || '',
  });
  if (slot.colorId) {
    ev.setColor(String(slot.colorId));
  }

  const newId = ev.getId();
  const slotMetaMap = readJsonProp(PROP_KEYS.SLOT_META, {});
  slotMetaMap[newId] = {
    status: slot.status || 'pending',
    actualMinutes: Math.max(0, Math.round(Number(slot.actualMinutes || 0))),
    note: slot.note || '',
    linkedAssignmentIds: Array.isArray(slot.linkedAssignmentIds)
      ? slot.linkedAssignmentIds
      : [],
    updatedAt: new Date().toISOString(),
  };
  writeJsonProp(PROP_KEYS.SLOT_META, slotMetaMap);

  return {
    ok: true,
    id: newId,
  };
}

function handleDeleteSlot(cal, body) {
  const eventId = body.eventId;
  if (!eventId) {
    throw new Error('削除するイベントIDが不足しています。');
  }

  const ev = cal.getEventById(eventId);
  if (ev) {
    ev.deleteEvent();
  }

  const slotMetaMap = readJsonProp(PROP_KEYS.SLOT_META, {});
  if (slotMetaMap[eventId]) {
    delete slotMetaMap[eventId];
    writeJsonProp(PROP_KEYS.SLOT_META, slotMetaMap);
  }

  return { ok: true };
}

function handleSaveMetadata(body) {
  const props = PropertiesService.getScriptProperties();
  if (Array.isArray(body.assignments)) {
    props.setProperty(PROP_KEYS.ASSIGNMENTS, JSON.stringify(body.assignments));
  }
  if (Array.isArray(body.logs)) {
    const trimmedLogs = body.logs.slice(0, MAX_LOGS);
    props.setProperty(PROP_KEYS.LOGS, JSON.stringify(trimmedLogs));
  }
  const now = new Date().toISOString();
  props.setProperty(PROP_KEYS.UPDATED_AT, now);
  return { ok: true, updatedAt: now };
}
