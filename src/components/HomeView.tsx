import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Play,
  Plus,
  Target,
} from 'lucide-react';
import { SUBJECT_META } from '../config';
import type {
  Assignment,
  NavTab,
  SlotStatus,
  StudyLog,
  StudySlot,
  SubjectKey,
} from '../types';
import {
  addDays,
  extractTimeHHMM,
  formatDateJa,
  formatFullDateJa,
  formatMinutesJa,
  getTodayKey,
} from '../utils/date';
import {
  computeDayActualMinutes,
  computeOverallSummary,
} from '../utils/stats';
import { SlotCard } from './SlotCard';

interface HomeViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  slots: StudySlot[];
  assignments: Assignment[];
  logs: StudyLog[];
  onChangeStatus: (slot: StudySlot, status: SlotStatus) => void;
  onUpdateActualMinutes: (
    slot: StudySlot,
    actualMinutes: number,
    markCompleted?: boolean,
  ) => void;
  onStartTimer: (slot: StudySlot) => void;
  onEditSlot: (slot: StudySlot) => void;
  onCreateSlot: (dateKey: string) => void;
  onNavigate: (tab: NavTab) => void;
}

export function HomeView({
  selectedDate,
  onSelectDate,
  slots,
  assignments,
  logs,
  onChangeStatus,
  onUpdateActualMinutes,
  onStartTimer,
  onEditSlot,
  onCreateSlot,
  onNavigate,
}: HomeViewProps) {
  const todayKey = getTodayKey();
  const isToday = selectedDate === todayKey;

  const daySlots = slots
    .filter((s) => s.dateKey === selectedDate)
    .sort((a, b) => a.start.localeCompare(b.start));

  const plannedMinutes = daySlots.reduce((a, s) => a + s.plannedMinutes, 0);
  const actualMinutes = computeDayActualMinutes(selectedDate, slots, logs);
  const completedCount = daySlots.filter((s) => s.status === 'completed').length;
  const missedCount = daySlots.filter((s) => s.status === 'missed').length;
  const remainingMinutes = Math.max(0, plannedMinutes - actualMinutes);
  const dayPercent =
    plannedMinutes > 0
      ? Math.min(100, Math.round((actualMinutes / plannedMinutes) * 100))
      : actualMinutes > 0
        ? 100
        : 0;

  const nextSlot = daySlots.find(
    (s) => s.status === 'in_progress' || s.status === 'pending',
  );

  const overall = computeOverallSummary(slots, assignments, logs);

  // Subject breakdown for selected day
  const subjectTotals: Record<SubjectKey, number> = {
    math: 0,
    japanese_bio: 0,
    english: 0,
    other: 0,
  };
  for (const s of daySlots) {
    subjectTotals[s.subject] += s.actualMinutes;
  }
  for (const l of logs) {
    if (l.dateKey === selectedDate && !l.slotId) {
      subjectTotals[l.subject] += l.minutes;
    }
  }

  // Ring geometry
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - dayPercent / 100);

  return (
    <div className="space-y-5">
      {/* Date switcher */}
      <div className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-2xl px-3 py-2 shadow-xs">
        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, -1))}
          className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
          aria-label="前の日"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="text-center">
            <p className="text-sm sm:text-base font-bold text-slate-900">
              {formatFullDateJa(selectedDate)}
            </p>
            <p className="text-[11px] text-slate-500">
              {isToday ? '今日の学習スケジュール' : '選択した日の学習記録'}
            </p>
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="ml-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
            >
              今日へ
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, 1))}
          className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
          aria-label="次の日"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Hero: Daily study time */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e3a5f] via-[#234876] to-[#2e5a94] text-white p-5 sm:p-6 shadow-md">
        <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/5 blur-xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-12 w-36 h-36 rounded-full bg-sky-300/10 blur-xl pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            {/* Progress Ring */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl sm:text-2xl font-extrabold tabular-nums">
                  {dayPercent}%
                </span>
                <span className="text-[10px] text-sky-200 font-medium">
                  日別達成率
                </span>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                {formatDateJa(selectedDate)} の勉強時間
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
                  {formatMinutesJa(actualMinutes)}
                </span>
                <span className="text-xs sm:text-sm text-sky-200/90">
                  / 予定 {formatMinutesJa(plannedMinutes)}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 backdrop-blur-xs">
                  <Target className="w-3.5 h-3.5 text-emerald-300" />
                  枠 {completedCount}/{daySlots.length} 達成
                </span>
                {remainingMinutes > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12">
                    <Clock className="w-3.5 h-3.5 text-sky-200" />
                    あと {formatMinutesJa(remainingMinutes)}
                  </span>
                )}
                {missedCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/30 text-rose-100">
                    未達成 {missedCount}枠
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick next study button */}
          {nextSlot && (
            <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 sm:max-w-xs w-full backdrop-blur-xs">
              <p className="text-[11px] font-semibold text-sky-200 mb-1">
                次の勉強枠（{extractTimeHHMM(nextSlot.start)}〜）
              </p>
              <p className="text-sm font-bold text-white truncate">
                {nextSlot.summary}
              </p>
              <button
                type="button"
                onClick={() => onStartTimer(nextSlot)}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                この枠でタイマー開始
              </button>
            </div>
          )}
        </div>

        {/* Subject mini breakdown bar */}
        {actualMinutes > 0 && (
          <div className="relative mt-4 pt-3 border-t border-white/15">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/15">
              {(['math', 'japanese_bio', 'english', 'other'] as SubjectKey[]).map(
                (key) => {
                  const mins = subjectTotals[key];
                  if (mins <= 0) return null;
                  const pct = (mins / actualMinutes) * 100;
                  return (
                    <div
                      key={key}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: SUBJECT_META[key].hex,
                      }}
                      title={`${SUBJECT_META[key].shortLabel}: ${formatMinutesJa(mins)}`}
                    />
                  );
                },
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-sky-100">
              {(['math', 'japanese_bio', 'english', 'other'] as SubjectKey[]).map(
                (key) => {
                  const mins = subjectTotals[key];
                  if (mins <= 0) return null;
                  return (
                    <span key={key} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: SUBJECT_META[key].hex }}
                      />
                      {SUBJECT_META[key].shortLabel} {formatMinutesJa(mins)}
                    </span>
                  );
                },
              )}
            </div>
          </div>
        )}
      </div>

      {/* Winter break overview quick cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left rounded-2xl bg-white border border-slate-200/80 p-3 sm:p-4 hover:border-indigo-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-indigo-600 text-xs font-semibold">
            <Flame className="w-4 h-4" />
            <span className="truncate">冬休み累計</span>
          </div>
          <p className="mt-1 text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">
            {formatMinutesJa(overall.totalActualMinutes)}
          </p>
          <p className="text-[11px] text-slate-500">
            予定 {formatMinutesJa(overall.totalPlannedMinutes)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assignments')}
          className="text-left rounded-2xl bg-white border border-slate-200/80 p-3 sm:p-4 hover:border-emerald-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold">
            <BookOpen className="w-4 h-4" />
            <span className="truncate">課題完了</span>
          </div>
          <p className="mt-1 text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">
            {overall.completedAssignments}
            <span className="text-xs font-semibold text-slate-400">
              /{overall.totalAssignments}
            </span>
          </p>
          <p className="text-[11px] text-slate-500">
            達成率 {overall.assignmentPercent}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="text-left rounded-2xl bg-white border border-slate-200/80 p-3 sm:p-4 hover:border-blue-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-blue-600 text-xs font-semibold">
            <Calendar className="w-4 h-4" />
            <span className="truncate">勉強枠</span>
          </div>
          <p className="mt-1 text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">
            {overall.completedSlots}
            <span className="text-xs font-semibold text-slate-400">
              /{overall.totalSlots}
            </span>
          </p>
          <p className="text-[11px] text-slate-500">
            未達成 {overall.missedSlots}枠
          </p>
        </button>
      </div>

      {/* Day's Slots Timeline */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            {formatDateJa(selectedDate)} の勉強枠
            <span className="text-xs font-semibold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full">
              {daySlots.length}枠
            </span>
          </h2>
          <button
            type="button"
            onClick={() => onCreateSlot(selectedDate)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            予定を追加
          </button>
        </div>

        {daySlots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              この日に登録されている勉強枠はありません
            </p>
            <p className="mt-1 text-xs text-slate-500">
              年末年始のお休み日か、予定外の空き日です。新しく勉強枠を追加するか、タイマーから自由学習を記録できます。
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onCreateSlot(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                勉強枠を追加
              </button>
              <button
                type="button"
                onClick={() => onNavigate('timer')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                タイマーで自由学習
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {daySlots.map((slot) => (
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
        )}
      </div>
    </div>
  );
}
