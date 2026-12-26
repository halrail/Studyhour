import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Pencil,
  Play,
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
  onStartTimer,
  onEdit,
}: SlotCardProps) {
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
                isCompleted ? 'text-slate-600 line-through decoration-emerald-400/70' : 'text-slate-900'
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
          {slot.actualMinutes > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
              実績 {formatMinutesJa(slot.actualMinutes)}
            </span>
          )}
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
              {isMissed ? '未達成' : '未達成'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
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
