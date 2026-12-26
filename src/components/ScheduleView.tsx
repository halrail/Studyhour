import { useState } from 'react';
import { AlertTriangle, Calendar, Plus } from 'lucide-react';
import type { Assignment, SlotStatus, StudySlot } from '../types';
import { formatDateJa, formatMinutesJa, listDateRange } from '../utils/date';
import { SlotCard } from './SlotCard';

interface ScheduleViewProps {
  periodStart: string;
  periodEnd: string;
  slots: StudySlot[];
  assignments: Assignment[];
  onChangeStatus: (slot: StudySlot, status: SlotStatus) => void;
  onUpdateActualMinutes: (
    slot: StudySlot,
    actualMinutes: number,
    markCompleted?: boolean,
  ) => void;
  onStartTimer: (slot: StudySlot) => void;
  onEditSlot: (slot: StudySlot) => void;
  onCreateSlot: (dateKey: string) => void;
}

type FilterStatus = 'all' | SlotStatus;

export function ScheduleView({
  periodStart,
  periodEnd,
  slots,
  assignments,
  onChangeStatus,
  onUpdateActualMinutes,
  onStartTimer,
  onEditSlot,
  onCreateSlot,
}: ScheduleViewProps) {
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');

  const dateKeys = listDateRange(periodStart, periodEnd);
  const missedSlots = slots.filter((s) => s.status === 'missed');

  const filteredSlots = slots
    .filter((s) => (selectedDay === 'all' ? true : s.dateKey === selectedDay))
    .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
    .sort((a, b) => a.start.localeCompare(b.start));

  // Group by dateKey
  const grouped = new Map<string, StudySlot[]>();
  for (const s of filteredSlots) {
    const list = grouped.get(s.dateKey) || [];
    list.push(s);
    grouped.set(s.dateKey, list);
  }
  const groupedEntries = Array.from(grouped.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            冬休みスケジュール管理
          </h2>
          <p className="text-xs text-slate-500">
            Googleカレンダーの勉強枠を一覧管理・達成チェック・別日へリスケできます
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onCreateSlot(selectedDay === 'all' ? periodStart : selectedDay)
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer shadow-xs"
        >
          <Plus className="w-4 h-4" />
          新しい予定
        </button>
      </div>

      {/* Missed alert banner */}
      {missedSlots.length > 0 && statusFilter !== 'missed' && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <div className="flex items-center gap-2.5 text-rose-800 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>
              <strong>未達成の勉強枠が {missedSlots.length}件</strong> あります。予備日や別日に繰り越せます。
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedDay('all');
              setStatusFilter('missed');
            }}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
          >
            確認する
          </button>
        </div>
      )}

      {/* Horizontal Date strip */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedDay('all')}
          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            selectedDay === 'all'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          全日程 ({slots.length})
        </button>
        {dateKeys.map((dk) => {
          const dayItems = slots.filter((s) => s.dateKey === dk);
          const done = dayItems.filter((s) => s.status === 'completed').length;
          const active = selectedDay === dk;
          return (
            <button
              key={dk}
              type="button"
              onClick={() => setSelectedDay(dk)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-left border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : dayItems.length === 0
                    ? 'bg-slate-100/70 text-slate-400 border-slate-200/70'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div className="text-xs font-bold whitespace-nowrap">
                {formatDateJa(dk)}
              </div>
              <div
                className={`text-[10px] tabular-nums ${
                  active ? 'text-indigo-100' : 'text-slate-400'
                }`}
              >
                {dayItems.length > 0 ? `${done}/${dayItems.length}枠` : '休み'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', 'すべて'],
            ['pending', '未実施'],
            ['in_progress', '進行中'],
            ['completed', '達成'],
            ['missed', '未達成'],
          ] as [FilterStatus, string][]
        ).map(([val, label]) => {
          const active = statusFilter === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Grouped slot list */}
      {groupedEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          条件に一致する勉強枠はありません。
        </div>
      ) : (
        <div className="space-y-6">
          {groupedEntries.map(([dk, dayItems]) => {
            const dayPlanned = dayItems.reduce((a, s) => a + s.plannedMinutes, 0);
            const dayActual = dayItems.reduce((a, s) => a + s.actualMinutes, 0);
            const dayDone = dayItems.filter((s) => s.status === 'completed').length;

            return (
              <section key={dk} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-800">
                      {formatDateJa(dk)}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      達成 {dayDone}/{dayItems.length}枠
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>
                      実績 <strong className="text-slate-800">{formatMinutesJa(dayActual)}</strong> /{' '}
                      {formatMinutesJa(dayPlanned)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateSlot(dk)}
                      className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                      title="この日に予定を追加"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {dayItems.map((slot) => (
                    <SlotCard
                      key={slot.id}
                      slot={slot}
                      assignments={assignments}
                      onChangeStatus={onChangeStatus}
                      onUpdateActualMinutes={onUpdateActualMinutes}
                      onStartTimer={onStartTimer}
                      onEdit={onEditSlot}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
