import { useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Target, TrendingUp } from 'lucide-react';
import { SUBJECT_META } from '../config';
import type { Assignment, StudyLog, StudySlot, SubjectKey } from '../types';
import { formatDateJa, formatHoursShort, formatMinutesJa } from '../utils/date';
import {
  computeAssignmentMetrics,
  computeDailySeries,
  computeOverallSummary,
  computeSubjectSummaries,
} from '../utils/stats';

interface AnalyticsViewProps {
  periodStart: string;
  periodEnd: string;
  slots: StudySlot[];
  assignments: Assignment[];
  logs: StudyLog[];
}

export function AnalyticsView({
  periodStart,
  periodEnd,
  slots,
  assignments,
  logs,
}: AnalyticsViewProps) {
  const daily = computeDailySeries(periodStart, periodEnd, slots, logs);
  const subjects = computeSubjectSummaries(slots, logs);
  const assignmentMetrics = computeAssignmentMetrics(assignments, slots, logs);
  const overall = computeOverallSummary(slots, assignments, logs);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(
    daily.find((d) => d.actualMinutes > 0)?.dateKey || daily[0]?.dateKey || periodStart,
  );

  const selectedDay = daily.find((d) => d.dateKey === selectedDayKey) || daily[0];
  const maxMinutes = Math.max(
    180,
    ...daily.map((d) => Math.max(d.plannedMinutes, d.actualMinutes)),
  );
  // Round up chart max to nearest 60 minutes
  const yAxisMax = Math.ceil(maxMinutes / 60) * 60;

  // Donut chart for slot status
  const totalSlots = Math.max(1, overall.totalSlots);
  const completedFrac = overall.completedSlots / totalSlots;
  const missedFrac = overall.missedSlots / totalSlots;
  const pendingFrac = overall.pendingSlots / totalSlots;
  const donutR = 44;
  const donutC = 2 * Math.PI * donutR;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-600" />
          学習進捗グラフ＆分析
        </h2>
        <p className="text-xs text-slate-500">
          期間（{formatDateJa(periodStart)} 〜 {formatDateJa(periodEnd)}）の日別勉強時間・教科バランス・達成率
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <Clock className="w-4 h-4" />
            累計勉強時間
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatMinutesJa(overall.totalActualMinutes)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            予定 {formatMinutesJa(overall.totalPlannedMinutes)}（{overall.timePercent}%）
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
            勉強枠の達成率
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {overall.slotPercent}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            達成 {overall.completedSlots} / 全 {overall.totalSlots}枠
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600">
            <Target className="w-4 h-4" />
            課題完了率
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {overall.assignmentPercent}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            完了 {overall.completedAssignments} / {overall.totalAssignments}課題
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <TrendingUp className="w-4 h-4" />
            未達成・残り枠
          </div>
          <p className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {overall.missedSlots}
            <span className="text-xs font-semibold text-slate-400"> 未達成</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            未実施 {overall.pendingSlots}枠
          </p>
        </div>
      </div>

      {/* Daily Study Time Bar Chart */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              日別の勉強時間（予定 vs 実績）
            </h3>
            <p className="text-[11px] text-slate-500">
              各日のバーをタップすると教科別の内訳を確認できます
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" />
              予定
            </span>
            {(['math', 'japanese_bio', 'english'] as SubjectKey[]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-2.5 rounded-xs"
                  style={{ backgroundColor: SUBJECT_META[k].hex }}
                />
                {SUBJECT_META[k].shortLabel}
              </span>
            ))}
          </div>
        </div>

        {/* SVG Chart */}
        <div className="overflow-x-auto no-scrollbar">
          <div className="min-w-[520px]">
            <svg
              viewBox={`0 0 ${Math.max(540, daily.length * 46 + 44)} 220`}
              className="w-full h-56"
              role="img"
              aria-label="日別の勉強時間グラフ"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 180 - ratio * 150;
                const mins = Math.round(yAxisMax * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={38}
                      y1={y}
                      x2={Math.max(530, daily.length * 46 + 34)}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={32}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-medium"
                    >
                      {formatHoursShort(mins)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {daily.map((d, idx) => {
                const xCenter = 60 + idx * 46;
                const barWidth = 24;
                const plannedH = (d.plannedMinutes / yAxisMax) * 150;
                const isSelected = selectedDay?.dateKey === d.dateKey;

                // Stacked actual segments
                const segKeys: SubjectKey[] = ['math', 'japanese_bio', 'english', 'other'];
                let currentY = 180;

                return (
                  <g
                    key={d.dateKey}
                    onClick={() => setSelectedDayKey(d.dateKey)}
                    className="cursor-pointer"
                  >
                    {/* Selection highlight */}
                    {isSelected && (
                      <rect
                        x={xCenter - 20}
                        y={20}
                        width={40}
                        height={188}
                        rx={10}
                        fill="#eef2ff"
                      />
                    )}

                    {/* Planned background bar */}
                    {plannedH > 0 && (
                      <rect
                        x={xCenter - barWidth / 2}
                        y={180 - plannedH}
                        width={barWidth}
                        height={plannedH}
                        rx={6}
                        fill="#e2e8f0"
                      />
                    )}

                    {/* Stacked actual bars */}
                    {segKeys.map((sk) => {
                      const mins = d.bySubject[sk];
                      if (mins <= 0) return null;
                      const h = (mins / yAxisMax) * 150;
                      currentY -= h;
                      return (
                        <rect
                          key={sk}
                          x={xCenter - barWidth / 2 + 2}
                          y={currentY}
                          width={barWidth - 4}
                          height={Math.max(2, h)}
                          rx={3}
                          fill={SUBJECT_META[sk].hex}
                        />
                      );
                    })}

                    {/* Actual hours top label */}
                    {d.actualMinutes > 0 && (
                      <text
                        x={xCenter}
                        y={Math.min(180 - plannedH, currentY) - 6}
                        textAnchor="middle"
                        className="fill-slate-700 text-[9px] font-bold"
                      >
                        {formatHoursShort(d.actualMinutes)}
                      </text>
                    )}

                    {/* Date label */}
                    <text
                      x={xCenter}
                      y={198}
                      textAnchor="middle"
                      className={`text-[10px] font-semibold ${
                        isSelected ? 'fill-indigo-700' : 'fill-slate-500'
                      }`}
                    >
                      {d.dateKey.slice(5).replace('-', '/')}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected day detail strip */}
        {selectedDay && (
          <div className="mt-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-extrabold text-slate-900">
                {formatDateJa(selectedDay.dateKey)}
              </span>
              <span className="ml-2 text-slate-600">
                実績 <strong>{formatMinutesJa(selectedDay.actualMinutes)}</strong> / 予定{' '}
                {formatMinutesJa(selectedDay.plannedMinutes)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold">
                達成 {selectedDay.completedSlots}/{selectedDay.totalSlots}枠
              </span>
              {(['math', 'japanese_bio', 'english', 'other'] as SubjectKey[]).map(
                (k) =>
                  selectedDay.bySubject[k] > 0 && (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1 text-slate-700 font-medium"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: SUBJECT_META[k].hex }}
                      />
                      {SUBJECT_META[k].shortLabel}{' '}
                      {formatMinutesJa(selectedDay.bySubject[k])}
                    </span>
                  ),
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom grid: Subject breakdown & Slot completion donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Subject Progress */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-4">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            教科別の学習時間＆達成率
          </h3>
          <div className="space-y-4">
            {subjects.map((sub) => {
              const meta = SUBJECT_META[sub.subject];
              const pct =
                sub.plannedMinutes > 0
                  ? Math.min(100, Math.round((sub.actualMinutes / sub.plannedMinutes) * 100))
                  : 0;
              return (
                <div key={sub.subject}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-800 flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                      />
                      {meta.label}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      <strong className="text-slate-900">
                        {formatMinutesJa(sub.actualMinutes)}
                      </strong>{' '}
                      / {formatMinutesJa(sub.plannedMinutes)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: meta.hex }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    達成枠 {sub.completedSlots} / {sub.totalSlots}枠
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Slot Status Donut */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-3">
            勉強枠の達成 / 未達成バランス
          </h3>

          <div className="flex items-center justify-center gap-6 my-2">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={donutR}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="13"
                />
                {/* Completed */}
                <circle
                  cx="55"
                  cy="55"
                  r={donutR}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="13"
                  strokeDasharray={`${donutC * completedFrac} ${donutC}`}
                  strokeDashoffset={0}
                />
                {/* Missed */}
                <circle
                  cx="55"
                  cy="55"
                  r={donutR}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="13"
                  strokeDasharray={`${donutC * missedFrac} ${donutC}`}
                  strokeDashoffset={-donutC * completedFrac}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {overall.slotPercent}%
                </span>
                <span className="text-[10px] text-slate-500">達成</span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-slate-600">達成:</span>
                <strong className="text-slate-900 tabular-nums">
                  {overall.completedSlots}枠
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500" />
                <span className="text-slate-600">未達成:</span>
                <strong className="text-slate-900 tabular-nums">
                  {overall.missedSlots}枠
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-slate-300" />
                <span className="text-slate-600">未実施:</span>
                <strong className="text-slate-900 tabular-nums">
                  {overall.pendingSlots}枠 ({Math.round(pendingFrac * 100)}%)
                </strong>
              </div>
            </div>
          </div>

          {/* Mini assignments bar summary */}
          <div className="mt-4 pt-3 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-700 mb-2">課題ごとの進捗</p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {assignmentMetrics.map((m) => (
                <div key={m.assignment.id} className="flex items-center gap-2 text-[11px]">
                  <span className="w-28 truncate text-slate-600 font-medium">
                    {m.assignment.title}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${m.progressPercent}%`,
                        backgroundColor: SUBJECT_META[m.assignment.subject].hex,
                      }}
                    />
                  </div>
                  <span className="w-8 text-right font-bold text-slate-700 tabular-nums">
                    {m.progressPercent}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
