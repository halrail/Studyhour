import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SUBJECT_META } from '../config';
import type {
  AppSettings,
  Assignment,
  StudyLog,
  StudySlot,
  SubjectKey,
  TimerMode,
  TimerState,
} from '../types';
import {
  extractTimeHHMM,
  formatDateJa,
  formatMinutesJa,
  formatSecondsClock,
  getTodayKey,
} from '../utils/date';
import { playChime } from '../utils/sound';

interface TimerViewProps {
  timer: TimerState;
  setTimer: React.Dispatch<React.SetStateAction<TimerState>>;
  slots: StudySlot[];
  assignments: Assignment[];
  logs: StudyLog[];
  settings: AppSettings;
  onToggleSound: () => void;
  onRecordStudy: (params: {
    minutes: number;
    slotId?: string;
    assignmentId?: string;
    subject: SubjectKey;
    title: string;
    mode: TimerMode | 'manual';
    markSlotCompleted?: boolean;
  }) => void;
  onDeleteLog: (logId: string) => void;
}

export function TimerView({
  timer,
  setTimer,
  slots,
  assignments,
  logs,
  settings,
  onToggleSound,
  onRecordStudy,
  onDeleteLog,
}: TimerViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [freeSubject, setFreeSubject] = useState<SubjectKey>('math');
  const [freeTitle, setFreeTitle] = useState('自主学習');
  const [manualMinutes, setManualMinutes] = useState(30);
  const [justFinishedToast, setJustFinishedToast] = useState<string | null>(null);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === timer.selectedSlotId) || null,
    [slots, timer.selectedSlotId],
  );
  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === timer.selectedAssignmentId) || null,
    [assignments, timer.selectedAssignmentId],
  );

  // Elapsed seconds calculation (accurate across background / phone sleep)
  const elapsedSeconds =
    timer.accumulatedSeconds +
    (timer.isRunning && timer.startedAtMs
      ? Math.max(0, Math.floor((nowMs - timer.startedAtMs) / 1000))
      : 0);

  const displaySeconds =
    timer.mode === 'stopwatch'
      ? elapsedSeconds
      : Math.max(0, timer.targetSeconds - elapsedSeconds);

  const progressRatio =
    timer.mode === 'stopwatch'
      ? (elapsedSeconds % 3600) / 3600
      : timer.targetSeconds > 0
        ? Math.min(1, elapsedSeconds / timer.targetSeconds)
        : 0;

  useEffect(() => {
    if (!timer.isRunning) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [timer.isRunning]);

  // Detect countdown/pomodoro completion
  useEffect(() => {
    if (
      timer.isRunning &&
      timer.mode !== 'stopwatch' &&
      timer.targetSeconds > 0 &&
      elapsedSeconds >= timer.targetSeconds
    ) {
      if (settings.soundEnabled) {
        playChime('finish');
      }

      if (timer.mode === 'pomodoro') {
        if (timer.phase === 'focus') {
          const focusMins = Math.max(1, Math.round(timer.targetSeconds / 60));
          onRecordStudy({
            minutes: focusMins,
            slotId: selectedSlot?.id,
            assignmentId: selectedAssignment?.id,
            subject: selectedSlot?.subject || selectedAssignment?.subject || freeSubject,
            title: selectedSlot?.summary || selectedAssignment?.title || freeTitle,
            mode: 'pomodoro',
            markSlotCompleted: false,
          });
          setJustFinishedToast(
            `ポモドーロ集中 ${focusMins}分 を自動記録しました！休憩に入りましょう。`,
          );
          setTimer((prev) => ({
            ...prev,
            isRunning: false,
            phase: 'break',
            targetSeconds: settings.pomodoroBreakMinutes * 60,
            accumulatedSeconds: 0,
            startedAtMs: null,
            pomodoroCount: prev.pomodoroCount + 1,
          }));
        } else {
          setJustFinishedToast('休憩終了！次の集中セットを始められます。');
          setTimer((prev) => ({
            ...prev,
            isRunning: false,
            phase: 'focus',
            targetSeconds: settings.pomodoroWorkMinutes * 60,
            accumulatedSeconds: 0,
            startedAtMs: null,
          }));
        }
      } else {
        // Countdown finished
        setJustFinishedToast(
          'タイマーが完了しました！下のボタンから勉強時間を記録できます。',
        );
        setTimer((prev) => ({
          ...prev,
          isRunning: false,
          accumulatedSeconds: prev.targetSeconds,
          startedAtMs: null,
        }));
      }
    }
  }, [
    elapsedSeconds,
    timer.isRunning,
    timer.mode,
    timer.phase,
    timer.targetSeconds,
    settings.soundEnabled,
    settings.pomodoroBreakMinutes,
    settings.pomodoroWorkMinutes,
    selectedSlot,
    selectedAssignment,
    freeSubject,
    freeTitle,
    onRecordStudy,
    setTimer,
  ]);

  const handleToggleRun = () => {
    setJustFinishedToast(null);
    if (timer.isRunning) {
      const now = Date.now();
      const extra = timer.startedAtMs
        ? Math.max(0, Math.floor((now - timer.startedAtMs) / 1000))
        : 0;
      setTimer((prev) => ({
        ...prev,
        isRunning: false,
        accumulatedSeconds: prev.accumulatedSeconds + extra,
        startedAtMs: null,
      }));
    } else {
      const now = Date.now();
      setNowMs(now);
      setTimer((prev) => ({
        ...prev,
        isRunning: true,
        startedAtMs: now,
      }));
    }
  };

  const handleReset = () => {
    setJustFinishedToast(null);
    setTimer((prev) => ({
      ...prev,
      isRunning: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
    }));
  };

  const handleChangeMode = (mode: TimerMode) => {
    setJustFinishedToast(null);
    const defaultTarget =
      mode === 'pomodoro'
        ? settings.pomodoroWorkMinutes * 60
        : mode === 'countdown'
          ? (selectedSlot
              ? Math.max(15, selectedSlot.plannedMinutes - selectedSlot.actualMinutes)
              : 60) * 60
          : 0;

    setTimer((prev) => ({
      ...prev,
      mode,
      phase: 'focus',
      isRunning: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
      targetSeconds: defaultTarget,
    }));
  };

  const handleSelectSlot = (slotId: string) => {
    if (!slotId) {
      setTimer((prev) => ({ ...prev, selectedSlotId: null }));
      return;
    }
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) return;
    const remainingMins = Math.max(10, slot.plannedMinutes - slot.actualMinutes);
    setTimer((prev) => ({
      ...prev,
      selectedSlotId: slot.id,
      selectedAssignmentId: slot.linkedAssignmentIds[0] || null,
      isRunning: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
      targetSeconds:
        prev.mode === 'pomodoro'
          ? settings.pomodoroWorkMinutes * 60
          : remainingMins * 60,
    }));
  };

  const handleSaveElapsed = (markSlotCompleted: boolean) => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    onRecordStudy({
      minutes: mins,
      slotId: selectedSlot?.id,
      assignmentId: selectedAssignment?.id,
      subject: selectedSlot?.subject || selectedAssignment?.subject || freeSubject,
      title: selectedSlot?.summary || selectedAssignment?.title || freeTitle || '自主学習',
      mode: timer.mode,
      markSlotCompleted,
    });
    setJustFinishedToast(
      `${formatMinutesJa(mins)} を記録しました${markSlotCompleted && selectedSlot ? '（枠を達成にしました！）' : '！'}`,
    );
    handleReset();
  };

  const handleManualAdd = (markSlotCompleted = false) => {
    if (manualMinutes <= 0) return;
    const willReachPlanned =
      Boolean(selectedSlot) &&
      selectedSlot!.plannedMinutes > 0 &&
      selectedSlot!.actualMinutes + manualMinutes >= selectedSlot!.plannedMinutes;
    const completed = markSlotCompleted || willReachPlanned;

    onRecordStudy({
      minutes: manualMinutes,
      slotId: selectedSlot?.id,
      assignmentId: selectedAssignment?.id,
      subject: selectedSlot?.subject || selectedAssignment?.subject || freeSubject,
      title: selectedSlot?.summary || selectedAssignment?.title || freeTitle || '自主学習',
      mode: 'manual',
      markSlotCompleted: completed,
    });
    setJustFinishedToast(
      `${formatMinutesJa(manualMinutes)} を手動記録しました${completed && selectedSlot ? '（枠を達成にしました！）' : '！'}`,
    );
  };

  // Sort slots with today's upcoming first
  const todayKey = getTodayKey();
  const sortedSlots = useMemo(() => {
    return [...slots].sort((a, b) => {
      const aToday = a.dateKey === todayKey ? 0 : 1;
      const bToday = b.dateKey === todayKey ? 0 : 1;
      if (aToday !== bToday) return aToday - bToday;
      return a.start.localeCompare(b.start);
    });
  }, [slots, todayKey]);

  const todayLogs = useMemo(
    () =>
      logs
        .filter((l) => l.dateKey === todayKey)
        .sort((a, b) => b.endedAt.localeCompare(a.endedAt)),
    [logs, todayKey],
  );

  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const activeColor =
    timer.mode === 'pomodoro' && timer.phase === 'break'
      ? '#10b981'
      : selectedSlot
        ? SUBJECT_META[selectedSlot.subject].hex
        : '#4f46e5';

  return (
    <div className="space-y-5">
      {/* Mode switcher & sound toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/75">
          {(
            [
              ['countdown', 'カウントダウン'],
              ['pomodoro', 'ポモドーロ'],
              ['stopwatch', 'ストップウォッチ'],
            ] as [TimerMode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => handleChangeMode(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                timer.mode === m
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          title={settings.soundEnabled ? '終了音をミュート' : '終了音をオン'}
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-4 h-4 text-indigo-600" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
        </button>
      </div>

      {justFinishedToast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center justify-between gap-2">
          <span>{justFinishedToast}</span>
          <button
            type="button"
            onClick={() => setJustFinishedToast(null)}
            className="text-emerald-600 hover:underline text-xs cursor-pointer"
          >
            閉じる
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Clock Card */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-6 shadow-xs flex flex-col items-center">
          {/* Phase badge for Pomodoro */}
          {timer.mode === 'pomodoro' && (
            <div className="mb-3 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  timer.phase === 'focus'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {timer.phase === 'focus' ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    集中タイム（{settings.pomodoroWorkMinutes}分）
                  </>
                ) : (
                  <>
                    <Coffee className="w-3.5 h-3.5" />
                    休憩タイム（{settings.pomodoroBreakMinutes}分）
                  </>
                )}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                完了 {timer.pomodoroCount}セット
              </span>
            </div>
          )}

          {/* Circular clock */}
          <div className="relative w-60 h-60 sm:w-64 sm:h-64 flex items-center justify-center my-2">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="12"
              />
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke={activeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                {formatSecondsClock(displaySeconds)}
              </span>
              <span className="mt-2 text-xs font-semibold text-slate-500 truncate max-w-[180px]">
                {selectedSlot
                  ? selectedSlot.summary
                  : selectedAssignment
                    ? selectedAssignment.title
                    : freeTitle}
              </span>
              {elapsedSeconds > 0 && (
                <span className="mt-1 text-[11px] font-medium text-indigo-600 tabular-nums">
                  経過 {formatSecondsClock(elapsedSeconds)}
                </span>
              )}
            </div>
          </div>

          {/* Preset duration buttons for countdown */}
          {timer.mode === 'countdown' && !timer.isRunning && (
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {[25, 45, 60, 90, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setTimer((prev) => ({
                      ...prev,
                      targetSeconds: m * 60,
                      accumulatedSeconds: 0,
                      startedAtMs: null,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    timer.targetSeconds === m * 60
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {m}分
                </button>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleRun}
              className={`inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-white shadow-sm transition-transform active:scale-95 cursor-pointer ${
                timer.isRunning
                  ? 'bg-amber-500 hover:bg-amber-600'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {timer.isRunning ? (
                <>
                  <Pause className="w-5 h-5 fill-current" />
                  一時停止
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  {elapsedSeconds > 0 ? '再開する' : 'スタート'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="p-3.5 rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              title="リセット"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          {/* Record elapsed study time */}
          {elapsedSeconds >= 30 && (
            <div className="mt-5 w-full pt-4 border-t border-slate-100 flex flex-wrap justify-center gap-2">
              {selectedSlot && (
                <button
                  type="button"
                  onClick={() => handleSaveElapsed(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {Math.max(1, Math.round(elapsedSeconds / 60))}分を記録して枠を達成にする
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveElapsed(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {Math.max(1, Math.round(elapsedSeconds / 60))}分を途中記録する
              </button>
            </div>
          )}
        </div>

        {/* Right column: Target selector + Manual quick log */}
        <div className="lg:col-span-5 space-y-4">
          {/* Study target */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">計測する勉強対象</h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Googleカレンダーの勉強枠
              </label>
              <select
                value={timer.selectedSlotId || ''}
                onChange={(e) => handleSelectSlot(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">（枠に紐づけず自由学習）</option>
                {sortedSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatDateJa(s.dateKey)} {extractTimeHHMM(s.start)} {s.summary}
                    {s.status === 'completed' ? ' [達成]' : ''}
                  </option>
                ))}
              </select>
            </div>

            {!selectedSlot && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    課題に紐づける（任意）
                  </label>
                  <select
                    value={timer.selectedAssignmentId || ''}
                    onChange={(e) =>
                      setTimer((prev) => ({
                        ...prev,
                        selectedAssignmentId: e.target.value || null,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">（指定なし）</option>
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedAssignment && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        教科
                      </label>
                      <select
                        value={freeSubject}
                        onChange={(e) => setFreeSubject(e.target.value as SubjectKey)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium"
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
                        メモ
                      </label>
                      <input
                        type="text"
                        value={freeTitle}
                        onChange={(e) => setFreeTitle(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                        placeholder="例: 英単語暗記"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {selectedSlot && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {selectedSlot.summary}
                  </span>
                  <span className="text-slate-500">
                    {formatDateJa(selectedSlot.dateKey)}
                  </span>
                </div>
                <p className="text-slate-500">
                  現在の実績: <strong>{formatMinutesJa(selectedSlot.actualMinutes)}</strong> / 予定{' '}
                  {formatMinutesJa(selectedSlot.plannedMinutes)}
                </p>
              </div>
            )}
          </div>

          {/* Quick manual entry */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              タイマーなしで時間を直接記録
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {[15, 30, 45, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setManualMinutes(m)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    manualMinutes === m
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  +{m}分
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={600}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(Math.max(1, Number(e.target.value) || 0))}
                className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-center tabular-nums"
              />
              <span className="text-xs text-slate-500">分</span>
              <button
                type="button"
                onClick={() => handleManualAdd(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                勉強時間を追加
              </button>
            </div>
            {selectedSlot && (
              <button
                type="button"
                onClick={() => handleManualAdd(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {manualMinutes}分を記録してこの枠を達成にする
              </button>
            )}
          </div>

          {/* Today's timer logs */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-2.5">
              今日の記録履歴（{todayLogs.length}件）
            </h3>
            {todayLogs.length === 0 ? (
              <p className="text-xs text-slate-400">
                まだ今日のタイマー・手動記録はありません。
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">
                        {log.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatMinutesJa(log.minutes)} ・ {extractTimeHHMM(log.endedAt)} 記録
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="この履歴を削除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
