import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { SUBJECT_META } from '../config';
import type {
  Assignment,
  AssignmentStatus,
  StudyLog,
  StudySlot,
  SubjectKey,
} from '../types';
import { formatDateJa, formatMinutesJa } from '../utils/date';
import { computeAssignmentMetrics } from '../utils/stats';

interface AssignmentsViewProps {
  assignments: Assignment[];
  slots: StudySlot[];
  logs: StudyLog[];
  onUpsertAssignment: (assignment: Assignment) => void;
  onDeleteAssignment: (id: string) => void;
}

export function AssignmentsView({
  assignments,
  slots,
  logs,
  onUpsertAssignment,
  onDeleteAssignment,
}: AssignmentsViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectKey>('all');
  const [editing, setEditing] = useState<Assignment | null>(null);

  const metrics = computeAssignmentMetrics(assignments, slots, logs);
  const filtered = metrics.filter((m) =>
    subjectFilter === 'all' ? true : m.assignment.subject === subjectFilter,
  );

  const completedCount = assignments.filter((a) => a.status === 'completed').length;
  const avgPercent =
    metrics.length > 0
      ? Math.round(
          metrics.reduce((acc, m) => acc + m.progressPercent, 0) / metrics.length,
        )
      : 0;

  const handleToggleComplete = (a: Assignment) => {
    const nextStatus: AssignmentStatus =
      a.status === 'completed' ? 'in_progress' : 'completed';
    onUpsertAssignment({
      ...a,
      status: nextStatus,
      progressOverride: nextStatus === 'completed' ? 100 : a.progressOverride === 100 ? null : a.progressOverride,
    });
  };

  const handleSliderChange = (a: Assignment, value: number) => {
    const status: AssignmentStatus =
      value >= 100 ? 'completed' : value > 0 ? 'in_progress' : 'not_started';
    onUpsertAssignment({
      ...a,
      progressOverride: value,
      status,
    });
  };

  const openNewModal = () => {
    setEditing({
      id: `asg-${Date.now()}`,
      title: '',
      subject: 'math',
      targetMinutes: 120,
      manualMinutes: 0,
      progressOverride: null,
      status: 'not_started',
      unitLabel: '',
      unitProgress: '',
      dueDate: '2026-12-30',
      memo: '',
      keywords: [],
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & overall summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            冬休み課題の達成状況
          </h2>
          <p className="text-xs text-slate-500">
            カレンダーの勉強枠やタイマー記録と自動で累計時間が連動します
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          課題を追加
        </button>
      </div>

      {/* Progress banner */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-2.5">
          <div>
            <p className="text-xs font-semibold text-slate-500">課題全体の進捗</p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {completedCount}{' '}
              <span className="text-sm font-semibold text-slate-400">
                / {assignments.length} 課題完了
              </span>
            </p>
          </div>
          <span className="text-lg font-extrabold text-indigo-600 tabular-nums">
            平均 {avgPercent}%
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${avgPercent}%` }}
          />
        </div>
      </div>

      {/* Subject filter */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSubjectFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
            subjectFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          すべて ({assignments.length})
        </button>
        {(['math', 'japanese_bio', 'english', 'other'] as SubjectKey[]).map((key) => {
          const count = assignments.filter((a) => a.subject === key).length;
          if (count === 0) return null;
          const meta = SUBJECT_META[key];
          const active = subjectFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubjectFilter(key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                active
                  ? `${meta.softBgClass} ${meta.textClass} ${meta.borderClass}`
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {meta.shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Assignment cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map(
          ({
            assignment: a,
            loggedMinutes,
            linkedSlotCount,
            completedLinkedSlots,
            progressPercent,
          }) => {
            const meta = SUBJECT_META[a.subject];
            const isDone = a.status === 'completed';

            return (
              <div
                key={a.id}
                className={`rounded-2xl border bg-white p-4 transition-all ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50/20'
                    : 'border-slate-200/90 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(a)}
                      className="mt-0.5 shrink-0 cursor-pointer"
                      title={isDone ? '完了を取り消す' : 'この課題を完了にする'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 hover:text-emerald-500" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.softBgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {a.dueDate && (
                          <span className="text-[11px] text-slate-400">
                            目標 {formatDateJa(a.dueDate)}
                          </span>
                        )}
                      </div>
                      <h3
                        className={`text-sm font-bold leading-snug ${
                          isDone ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {a.title}
                      </h3>
                      {a.unitLabel && (
                        <p className="text-xs text-slate-500 mt-0.5">{a.unitLabel}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing(a)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="課題を編集"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`「${a.title}」を削除しますか？`)) {
                          onDeleteAssignment(a.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="課題を削除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress bar + slider */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-600 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      累計 {formatMinutesJa(loggedMinutes)} / 目安{' '}
                      {formatMinutesJa(a.targetMinutes)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {a.progressOverride !== null && !isDone && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpsertAssignment({ ...a, progressOverride: null })
                          }
                          className="text-[10px] text-slate-400 hover:text-indigo-600 inline-flex items-center gap-0.5 cursor-pointer"
                          title="時間からの自動計算に戻す"
                        >
                          <RotateCcw className="w-3 h-3" />
                          自動
                        </button>
                      )}
                      <span className="font-extrabold text-slate-800 tabular-nums">
                        {progressPercent}%
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progressPercent}
                    onChange={(e) => handleSliderChange(a, Number(e.target.value))}
                    className="w-full accent-indigo-600 h-2 bg-slate-100 rounded-lg cursor-pointer"
                    aria-label={`${a.title} の進捗`}
                  />

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      連携枠: {completedLinkedSlots}/{linkedSlotCount}枠達成
                    </span>
                    {a.unitProgress && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                        現在: {a.unitProgress}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          },
        )}
      </div>

      {/* Edit / Create Assignment Modal */}
      {editing && (
        <AssignmentEditModal
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(saved) => {
            onUpsertAssignment(saved);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function AssignmentEditModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Assignment;
  onClose: () => void;
  onSave: (a: Assignment) => void;
}) {
  const [form, setForm] = useState<Assignment>(initial);
  const [keywordsText, setKeywordsText] = useState(initial.keywords.join(', '));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const keywords = keywordsText
      .split(/[,、\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onSave({
      ...form,
      title: form.title.trim(),
      keywords: keywords.length > 0 ? keywords : [form.title.trim()],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">
            {initial.title ? '課題を編集' : '新しい課題を追加'}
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
              課題名 *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="例: 数A 青チャート"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                教科
              </label>
              <select
                value={form.subject}
                onChange={(e) =>
                  setForm({ ...form, subject: e.target.value as SubjectKey })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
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
                目安時間（分）
              </label>
              <input
                type="number"
                min={10}
                step={15}
                value={form.targetMinutes}
                onChange={(e) =>
                  setForm({ ...form, targetMinutes: Math.max(10, Number(e.target.value) || 60) })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                目標完了日
              </label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ステータス
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as AssignmentStatus,
                    progressOverride:
                      e.target.value === 'completed' ? 100 : form.progressOverride,
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="not_started">未着手</option>
                <option value="in_progress">進行中</option>
                <option value="completed">完了</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                範囲・分量メモ
              </label>
              <input
                type="text"
                value={form.unitLabel}
                onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                placeholder="例: 14ページ（目安6h）"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                現在の進捗メモ
              </label>
              <input
                type="text"
                value={form.unitProgress}
                onChange={(e) => setForm({ ...form, unitProgress: e.target.value })}
                placeholder="例: 8/14ページ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              カレンダー自動紐づけキーワード（カンマ区切り）
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="例: 数A, 青チャート"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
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
              保存する
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
