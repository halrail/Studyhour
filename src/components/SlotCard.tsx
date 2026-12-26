import { useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Pencil,
  Play,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import { SUBJECT_META } from '../config';
import type { Assignment, SlotStatus, StudySlot } from '../types';
import { extractTimeHHMM, formatMinutesJa } from '../utils/date';

interface SlotCardProps {
  slot: StudySlot;
  assignments: Assignment[];
  compact?: boolean;
  onChangeStatus: (slot: StudySlot, status: SlotStatus) => void;
  onUpdateActualMinutes: (
    slot: StudySlot,
    actualMinutes: number,
    markCompleted?: boolean,
  ) => void;
  onStartTimer: (slot: StudySlot) => void;
  onEdit: (slot: StudySlot) => void;
}

const STATUS_BADGE: Record<
  SlotStatus,
  { label: string; className: string; icon: typeof Circle }
> = {
  pending: {
    label: '未実施',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: Circle,
  },
  in_progress: {
    label: '進行中',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock,
  },
  completed: {
    label: '達成',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  missed: {
    label: '未達成',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
};

export function SlotCard({
  slot,
  assignments,
  compact = false,
  onChangeStatus,
  onUpdateActualMinutes,
  onStartTimer,
  onEdit,
}: SlotCardProps) {
  const [showTimeInput, setShowTimeInput] = useState(false);
  const [draftHours, setDraftHours] = useState(0);
  const [draftMins, setDraftMins] = useState(0);

  const subject = SUBJECT_META[slot.subject];
  const badge = STATUS_BADGE[slot.status];
  const BadgeIcon = badge.icon;
  const startTime = extractTimeHHMM(slot.start);
  const endTime = extractTimeHHMM(slot.end);

  const linkedAssignments = assignments.filter((a) =>
    slot.linkedAssignmentIds.includes(a.id),
  );

  const isCompleted = slot.status === 'completed';
  const isMissed = slot.status === 'missed';

  const openTimeEditor = () => {
    if (showTimeInput) {
      setShowTimeInput(false);
      return;
    }
    const base = slot.actualMinutes > 0 ? slot.actualMinutes : slot.plannedMinutes;
    setDraftHours(Math.floor(base / 60));
    setDraftMins(base % 60);
    setShowTimeInput(true);
  };

  const setDraftTotal = (totalMinutes: number) => {
    const clamped = Math.max(0, Math.min(720, Math.round(totalMinutes)));
    setDraftHours(Math.floor(clamped / 60));
    setDraftMins(clamped % 60);
  };

  const currentDraftTotal = Math.max(0, draftHours * 60 + draftMins);

  const handleSaveManualTime = (markCompleted: boolean) => {
    onUpdateActualMinutes(slot, currentDraftTotal, markCompleted);
    setShowTimeInput(false);
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border bg-white transition-all ${
        isCompleted
          ? 'border-emerald-200/80 bg-emerald-50/20'
          : isMissed
            ? 'border-rose-200/90 bg-rose-50/20'
            : 'border-slate-200/90 hover:border-slate-300 shadow-xs'
      }`}
    >
      {/* Left color accent */}
      <div
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ backgroundColor: subject.hex }}
      />

      <div className="pl-4 pr-3.5 py-3.5 sm:pl-5 sm:pr-4">
        {/* Top row: time, subject, status */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {startTime} – {endTime}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${subject.softBgClass} ${subject.textClass} ${subject.borderClass}`}
            >
              {subject.shortLabel}
            </span>
            <span className="text-slate-400">
              予定 {formatMinutesJa(slot.plannedMinutes)}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
          >
            <BadgeIcon className="w-3 h-3" />
            {badge.label}
          </span>
        </div>

        {/* Title & description */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3
              className={`font-bold text-[15px] leading-snug ${
                isCompleted
                  ? 'text-slate-600 line-through decoration-emerald-400/70'
                  : 'text-slate-900'
              }`}
            >
              {slot.summary}
            </h3>
            {!compact && slot.description && (
              <p className="mt-1 text-xs text-slate-500 leading-relaxed line-clamp-2">
                {slot.description}
              </p>
            )}
          </div>
          {slot.htmlLink && (
            <a
              href={slot.htmlLink}
              target="_blank"
              rel="noreferrer"
              title="Googleカレンダーで開く"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Linked assignments & actual time */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={openTimeEditor}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              slot.actualMinutes > 0
                ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                : 'bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
            }`}
            title="タップしてこの枠の勉強時間を手動入力"
          >
            <Clock className="w-3 h-3" />
            {slot.actualMinutes > 0
              ? `実績 ${formatMinutesJa(slot.actualMinutes)}`
              : '実績を手動入力'}
          </button>

          {linkedAssignments.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
            >
              課題: {a.title}
            </span>
          ))}
          {slot.note && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px]">
              メモ: {slot.note}
            </span>
          )}
        </div>

        {/* Inline manual time input panel */}
        {showTimeInput && (
          <div className="mt-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-950">
                この枠の勉強時間を手動入力（タイマー忘れ用）
              </span>
              <button
                type="button"
                onClick={() => setShowTimeInput(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/70 cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick preset & delta pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDraftTotal(slot.plannedMinutes)}
                className="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
              >
                予定どおり ({formatMinutesJa(slot.plannedMinutes)})
              </button>
              <button
                type="button"
                onClick={() => setDraftTotal(Math.round(slot.plannedMinutes / 2))}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer"
              >
                半分 ({formatMinutesJa(Math.round(slot.plannedMinutes / 2))})
              </button>
              <button
                type="button"
                onClick={() => setDraftTotal(currentDraftTotal + 15)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer"
              >
                +15分
              </button>
              <button
                type="button"
                onClick={() => setDraftTotal(currentDraftTotal + 30)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer"
              >
                +30分
              </button>
              <button
                type="button"
                onClick={() => setDraftTotal(0)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-500 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer"
              >
                0に戻す
              </button>
            </div>

            {/* Direct hours / minutes input */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={draftHours}
                  onChange={(e) =>
                    setDraftHours(Math.max(0, Math.min(12, Number(e.target.value) || 0)))
                  }
                  className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs font-bold tabular-nums"
                  aria-label="時間"
                />
                <span className="text-xs font-semibold text-slate-600">時間</span>
              </div>

              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={59}
                  step={5}
                  value={draftMins}
                  onChange={(e) =>
                    setDraftMins(Math.max(0, Math.min(59, Number(e.target.value) || 0)))
                  }
                  className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs font-bold tabular-nums"
                  aria-label="分"
                />
                <span className="text-xs font-semibold text-slate-600">分</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => handleSaveManualTime(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  時間を保存
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveManualTime(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  記録して達成
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangeStatus(slot, isCompleted ? 'pending' : 'completed')
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                isCompleted
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isCompleted ? '達成済み' : '達成'}
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeStatus(slot, isMissed ? 'pending' : 'missed')
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                isMissed
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              未達成
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openTimeEditor}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                showTimeInput
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
              title="この枠の勉強時間を手動入力"
            >
              <Plus className="w-3.5 h-3.5" />
              時間入力
            </button>
            <button
              type="button"
              onClick={() => onStartTimer(slot)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              タイマー
            </button>
            <button
              type="button"
              onClick={() => onEdit(slot)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              title="編集・別日に繰り越し"
            >
              {isMissed ? (
                <>
                  <CalendarClock className="w-3.5 h-3.5" />
                  リスケ
                </>
              ) : (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  編集
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
