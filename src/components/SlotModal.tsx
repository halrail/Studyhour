import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { SUBJECT_META } from '../config';
import type { Assignment, SlotStatus, StudySlot, SubjectKey } from '../types';
import {
  buildTokyoIso,
  diffMinutes,
  extractDateKeyFromIso,
  extractTimeHHMM,
} from '../utils/date';

interface SlotModalProps {
  mode: 'create' | 'edit';
  initialSlot?: StudySlot;
  defaultDateKey: string;
  assignments: Assignment[];
  onClose: () => void;
  onSave: (slot: StudySlot, isNew: boolean) => void;
  onDelete?: (slotId: string) => void;
}

export function SlotModal({
  mode,
  initialSlot,
  defaultDateKey,
  assignments,
  onClose,
  onSave,
  onDelete,
}: SlotModalProps) {
  const [summary, setSummary] = useState(initialSlot?.summary || '');
  const [description, setDescription] = useState(initialSlot?.description || '');
  const [dateKey, setDateKey] = useState(
    initialSlot ? extractDateKeyFromIso(initialSlot.start) : defaultDateKey,
  );
  const [startTime, setStartTime] = useState(
    initialSlot ? extractTimeHHMM(initialSlot.start) : '08:30',
  );
  const [endTime, setEndTime] = useState(
    initialSlot ? extractTimeHHMM(initialSlot.end) : '10:30',
  );
  const [subject, setSubject] = useState<SubjectKey>(initialSlot?.subject || 'math');
  const [status, setStatus] = useState<SlotStatus>(initialSlot?.status || 'pending');
  const [actualMinutes, setActualMinutes] = useState(initialSlot?.actualMinutes ?? 0);
  const [note, setNote] = useState(initialSlot?.note || '');
  const [linkedIds, setLinkedIds] = useState<string[]>(
    initialSlot?.linkedAssignmentIds || [],
  );

  const toggleLinked = (id: string) => {
    setLinkedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    const startIso = buildTokyoIso(dateKey, startTime);
    const endIso = buildTokyoIso(dateKey, endTime);
    const planned = diffMinutes(startIso, endIso);
    if (planned <= 0) {
      window.alert('終了時刻は開始時刻より後にしてください。');
      return;
    }

    const slot: StudySlot = {
      id: initialSlot?.id || `local-${Date.now()}`,
      summary: summary.trim(),
      description: description.trim(),
      start: startIso,
      end: endIso,
      dateKey,
      plannedMinutes: planned,
      colorId: SUBJECT_META[subject].colorId,
      subject,
      status,
      actualMinutes: Math.max(0, Math.round(actualMinutes)),
      note: note.trim(),
      linkedAssignmentIds: linkedIds,
      htmlLink: initialSlot?.htmlLink,
      updatedAt: new Date().toISOString(),
    };
    onSave(slot, mode === 'create');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">
            {mode === 'create' ? '新しい勉強枠を作成' : '勉強枠の編集・リスケジュール'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              タイトル *
            </label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="例: 数A 青チャート（2h）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                日付
              </label>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                開始
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                終了
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                教科カラー
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectKey)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
              >
                {Object.values(SUBJECT_META).map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                達成状況
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const next = e.target.value as SlotStatus;
                  setStatus(next);
                  if (next === 'completed' && actualMinutes === 0) {
                    const p = diffMinutes(
                      buildTokyoIso(dateKey, startTime),
                      buildTokyoIso(dateKey, endTime),
                    );
                    if (p > 0) setActualMinutes(p);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
              >
                <option value="pending">未実施</option>
                <option value="in_progress">進行中</option>
                <option value="completed">達成</option>
                <option value="missed">未達成</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                実績時間（分）
              </label>
              <input
                type="number"
                min={0}
                max={720}
                value={actualMinutes}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setActualMinutes(val);
                  const planned = diffMinutes(
                    buildTokyoIso(dateKey, startTime),
                    buildTokyoIso(dateKey, endTime),
                  );
                  if (
                    planned > 0 &&
                    val >= planned &&
                    (status === 'pending' || status === 'in_progress')
                  ) {
                    setStatus('completed');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              予定の説明（Googleカレンダー説明欄）
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例: 冬休み課題：数A 青チャート（14ページ目安6hのうち2h）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              振り返りメモ（アプリ進捗用）
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例: 例題24まで完了、図形問題が難しかった"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              紐づける冬休み課題
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {assignments.map((a) => {
                const selected = linkedIds.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleLinked(a.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {a.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            {mode === 'edit' && initialSlot && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `「${initialSlot.summary}」を削除しますか？（Googleカレンダー連携中はカレンダーからも削除されます）`,
                    )
                  ) {
                    onDelete(initialSlot.id);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                削除
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                {mode === 'create' ? '作成する' : '保存する'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
