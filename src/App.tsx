import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Cloud,
  CloudOff,
  Home,
  RefreshCw,
  Settings,
  Timer,
} from 'lucide-react';
import { INITIAL_ASSIGNMENTS, INITIAL_SLOTS } from './data/initialWinterData';
import {
  createSlotViaGas,
  deleteSlotViaGas,
  parseMobileSetupHash,
  saveMetadataViaGas,
  syncFromGas,
  updateSlotViaGas,
} from './services/gasCalendar';
import {
  type AuthSession,
  createSlotInGoogleCalendar,
  deleteSlotInGoogleCalendar,
  fetchCalendarProfile,
  patchSlotToGoogleCalendar,
  requestGoogleAccessToken,
  revokeGoogleToken,
  saveCloudMetadataToCalendar,
  syncFromGoogleCalendar,
} from './services/googleCalendar';
import type {
  AppSettings,
  Assignment,
  NavTab,
  SlotStatus,
  StudyLog,
  StudySlot,
  SubjectKey,
  TimerMode,
  TimerState,
} from './types';
import { formatSecondsClock, getTodayKey } from './utils/date';
import {
  loadAssignments,
  loadAuthSession,
  loadLogs,
  loadMetadataEventId,
  loadSettings,
  loadSlots,
  loadTimerState,
  saveAssignments,
  saveAuthSession,
  saveLogs,
  saveMetadataEventId,
  saveSettings,
  saveSlots,
  saveTimerState,
} from './utils/storage';
import { AnalyticsView } from './components/AnalyticsView';
import { AssignmentsView } from './components/AssignmentsView';
import { HomeView } from './components/HomeView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsModal } from './components/SettingsModal';
import { SlotModal } from './components/SlotModal';
import { TimerView } from './components/TimerView';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: '今日', icon: Home },
  { id: 'schedule', label: '予定', icon: Calendar },
  { id: 'timer', label: 'タイマー', icon: Timer },
  { id: 'assignments', label: '課題', icon: BookOpen },
  { id: 'analytics', label: 'グラフ', icon: BarChart3 },
];

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [slots, setSlots] = useState<StudySlot[]>(() => loadSlots());
  const [assignments, setAssignments] = useState<Assignment[]>(() =>
    loadAssignments(),
  );
  const [logs, setLogs] = useState<StudyLog[]>(() => loadLogs());
  const [timer, setTimer] = useState<TimerState>(() => loadTimerState());

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = getTodayKey();
    const s = loadSettings();
    if (today >= s.periodStart && today <= s.periodEnd) return today;
    return s.periodStart;
  });

  const [auth, setAuth] = useState<AuthSession | null>(() => loadAuthSession());
  const [metadataEventId, setMetadataEventId] = useState<string | null>(() =>
    loadMetadataEventId(),
  );
  const [gasCalendarName, setGasCalendarName] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'info' | 'success' | 'error';
  } | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [slotModal, setSlotModal] = useState<{
    mode: 'create' | 'edit';
    slot?: StudySlot;
    defaultDateKey: string;
  } | null>(null);

  const [badgeNow, setBadgeNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer.isRunning) return;
    const id = window.setInterval(() => setBadgeNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer.isRunning]);

  const showToast = useCallback(
    (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
      setToast({ message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Persist locally
  useEffect(() => saveSlots(slots), [slots]);
  useEffect(() => saveAssignments(assignments), [assignments]);
  useEffect(() => saveLogs(logs), [logs]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveTimerState(timer), [timer]);
  useEffect(() => saveAuthSession(auth), [auth]);
  useEffect(() => saveMetadataEventId(metadataEventId), [metadataEventId]);

  const isGasActive =
    settings.syncMode === 'gas' && Boolean(settings.gasUrl.trim());
  const isOAuthActive =
    settings.syncMode === 'google_oauth' &&
    Boolean(auth && Date.now() < auth.expiresAt);
  const isConnected = isGasActive || isOAuthActive;

  const assignmentsRef = useRef(assignments);
  const logsRef = useRef(logs);
  assignmentsRef.current = assignments;
  logsRef.current = logs;

  const stampSyncTime = useCallback(() => {
    setLastSyncAt(
      new Date().toLocaleTimeString('ja-JP', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    );
  }, []);

  // Debounced cloud metadata sync for assignments & logs
  const metaSyncTimeoutRef = useRef<number | null>(null);
  const scheduleCloudMetadataPush = useCallback(
    (nextAssignments: Assignment[], nextLogs: StudyLog[]) => {
      if (!isGasActive && !isOAuthActive) return;
      if (metaSyncTimeoutRef.current) {
        window.clearTimeout(metaSyncTimeoutRef.current);
      }
      metaSyncTimeoutRef.current = window.setTimeout(async () => {
        try {
          if (isGasActive) {
            await saveMetadataViaGas({
              gasUrl: settings.gasUrl,
              gasToken: settings.gasToken,
              assignments: nextAssignments,
              logs: nextLogs,
            });
            stampSyncTime();
          } else if (isOAuthActive && auth) {
            const newId = await saveCloudMetadataToCalendar({
              accessToken: auth.accessToken,
              calendarId: settings.calendarId,
              periodStart: settings.periodStart,
              metadataEventId,
              payload: {
                version: 1,
                updatedAt: new Date().toISOString(),
                assignments: nextAssignments,
                logs: nextLogs,
              },
            });
            setMetadataEventId(newId);
            stampSyncTime();
          }
        } catch (err) {
          showToast(
            `進捗データのクラウド保存に失敗しました: ${(err as Error).message}`,
            'error',
          );
        }
      }, 500);
    },
    [
      isGasActive,
      isOAuthActive,
      settings.gasUrl,
      settings.gasToken,
      settings.calendarId,
      settings.periodStart,
      auth,
      metadataEventId,
      stampSyncTime,
      showToast,
    ],
  );

  // Sync via GAS
  const runGasSync = useCallback(
    async (
      targetSettings: AppSettings,
      options: { silent?: boolean } = {},
    ) => {
      if (!targetSettings.gasUrl.trim()) return;
      setIsSyncing(true);
      try {
        const result = await syncFromGas({
          gasUrl: targetSettings.gasUrl,
          gasToken: targetSettings.gasToken,
          periodStart: targetSettings.periodStart,
          periodEnd: targetSettings.periodEnd,
          fallbackAssignments: assignmentsRef.current,
        });

        setGasCalendarName(result.calendarName);
        setSlots(result.slots);
        if (result.assignments && result.assignments.length > 0) {
          setAssignments(result.assignments);
        } else {
          // Initialize cloud assignments on first GAS sync
          saveMetadataViaGas({
            gasUrl: targetSettings.gasUrl,
            gasToken: targetSettings.gasToken,
            assignments: assignmentsRef.current,
            logs: logsRef.current,
          }).catch(() => {});
        }
        if (result.logs) {
          setLogs(result.logs);
        }

        stampSyncTime();
        if (!options.silent) {
          showToast(
            `Googleカレンダーと同期しました（${result.slots.length}件の勉強枠）`,
            'success',
          );
        }
      } catch (err) {
        showToast(`GAS同期エラー: ${(err as Error).message}`, 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [stampSyncTime, showToast],
  );

  // Sync via Google OAuth
  const runOAuthSync = useCallback(
    async (session: AuthSession, currentSettings: AppSettings) => {
      setIsSyncing(true);
      try {
        const result = await syncFromGoogleCalendar({
          accessToken: session.accessToken,
          calendarId: currentSettings.calendarId,
          periodStart: currentSettings.periodStart,
          periodEnd: currentSettings.periodEnd,
          fallbackAssignments: assignmentsRef.current,
        });

        setSlots(result.slots);
        if (result.metadata) {
          setAssignments(result.metadata.assignments);
          setLogs(result.metadata.logs);
        }
        if (result.metadataEventId) {
          setMetadataEventId(result.metadataEventId);
        } else {
          const createdMetaId = await saveCloudMetadataToCalendar({
            accessToken: session.accessToken,
            calendarId: currentSettings.calendarId,
            periodStart: currentSettings.periodStart,
            metadataEventId: null,
            payload: {
              version: 1,
              updatedAt: new Date().toISOString(),
              assignments: assignmentsRef.current,
              logs: logsRef.current,
            },
          });
          setMetadataEventId(createdMetaId);
        }

        stampSyncTime();
        showToast(
          `Googleカレンダーと同期しました（${result.slots.length}件の勉強枠）`,
          'success',
        );
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (status === 401) {
          setAuth(null);
          showToast(
            'Googleログインの有効期限が切れました。設定から再ログインしてください。',
            'error',
          );
        } else {
          showToast(`同期エラー: ${(err as Error).message}`, 'error');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [stampSyncTime, showToast],
  );

  // Startup: check mobile setup hash (#gas=...) and auto-sync if GAS is configured
  const didBootRef = useRef(false);
  useEffect(() => {
    if (didBootRef.current) return;
    didBootRef.current = true;

    const hashSetup = parseMobileSetupHash(window.location.hash);
    if (hashSetup) {
      // Remove token hash from URL immediately for safety
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
      const nextSettings: AppSettings = {
        ...settings,
        syncMode: 'gas',
        gasUrl: hashSetup.gasUrl,
        gasToken: hashSetup.gasToken,
      };
      setSettings(nextSettings);
      showToast('スマホ連携リンクからGAS設定を読み込みました！同期中...', 'info');
      runGasSync(nextSettings);
      return;
    }

    if (settings.syncMode === 'gas' && settings.gasUrl.trim()) {
      runGasSync(settings, { silent: true });
    }
  }, [settings, runGasSync, showToast]);

  // Auto re-sync when returning to tab (great for switching between PC & phone)
  const lastVisibilitySyncRef = useRef(Date.now());
  useEffect(() => {
    const onVisChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastVisibilitySyncRef.current < 45_000) return;
      if (settings.syncMode === 'gas' && settings.gasUrl.trim()) {
        lastVisibilitySyncRef.current = Date.now();
        runGasSync(settings, { silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [settings, runGasSync]);

  const handleConnectGas = (gasUrl: string, gasToken: string) => {
    const next: AppSettings = {
      ...settings,
      syncMode: 'gas',
      gasUrl,
      gasToken,
    };
    setSettings(next);
    runGasSync(next);
  };

  const handleDisconnectGas = () => {
    setSettings((prev) => ({ ...prev, gasUrl: '', gasToken: '' }));
    setGasCalendarName('');
    setLastSyncAt(null);
    showToast('GAS連携を解除しました（ローカルデータは保持されます）', 'info');
  };

  const handleSignInOAuth = async (clientId: string) => {
    setIsSyncing(true);
    try {
      const session = await requestGoogleAccessToken(clientId, 'consent');
      try {
        const profile = await fetchCalendarProfile(
          session.accessToken,
          settings.calendarId,
        );
        session.email = profile.summary || profile.id;
      } catch {
        // non-fatal
      }
      setAuth(session);
      const nextSettings: AppSettings = {
        ...settings,
        syncMode: 'google_oauth',
        googleClientId: clientId,
      };
      setSettings(nextSettings);
      await runOAuthSync(session, nextSettings);
    } catch (err) {
      showToast((err as Error).message, 'error');
      setIsSyncing(false);
    }
  };

  const handleSignOutOAuth = () => {
    if (auth?.accessToken) {
      revokeGoogleToken(auth.accessToken);
    }
    setAuth(null);
    showToast('ログアウトしました（ローカルデータは保持されています）', 'info');
  };

  const handleSyncNow = () => {
    if (settings.syncMode === 'gas') {
      if (settings.gasUrl.trim()) {
        runGasSync(settings);
      } else {
        setShowSettings(true);
      }
      return;
    }

    if (!auth || Date.now() >= auth.expiresAt) {
      if (settings.googleClientId) {
        handleSignInOAuth(settings.googleClientId);
      } else {
        setShowSettings(true);
      }
      return;
    }
    runOAuthSync(auth, settings);
  };

  const pushSlotUpdate = async (updatedSlot: StudySlot) => {
    if (isGasActive) {
      await updateSlotViaGas({
        gasUrl: settings.gasUrl,
        gasToken: settings.gasToken,
        slot: updatedSlot,
        syncTitleEmoji: settings.syncTitleEmoji,
      });
      stampSyncTime();
    } else if (isOAuthActive && auth) {
      await patchSlotToGoogleCalendar({
        accessToken: auth.accessToken,
        calendarId: settings.calendarId,
        slot: updatedSlot,
        syncTitleEmoji: settings.syncTitleEmoji,
      });
      stampSyncTime();
    }
  };

  const handleUpdateSlotActualMinutes = async (
    slot: StudySlot,
    actualMinutes: number,
    markCompleted = false,
  ) => {
    const safeMinutes = Math.max(0, Math.round(actualMinutes));
    const reachedPlanned =
      slot.plannedMinutes > 0 && safeMinutes >= slot.plannedMinutes;

    let nextStatus: SlotStatus = slot.status;
    if (markCompleted || reachedPlanned) {
      nextStatus = 'completed';
    } else if (safeMinutes === 0) {
      nextStatus = slot.status === 'missed' ? 'missed' : 'pending';
    } else if (slot.status === 'pending' || slot.status === 'missed') {
      nextStatus = 'in_progress';
    }

    const updatedSlot: StudySlot = {
      ...slot,
      actualMinutes: safeMinutes,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    setSlots((prev) => prev.map((s) => (s.id === slot.id ? updatedSlot : s)));

    if (safeMinutes > 0 && slot.linkedAssignmentIds.length > 0) {
      const nextAssignments = assignments.map((a) =>
        slot.linkedAssignmentIds.includes(a.id) && a.status === 'not_started'
          ? { ...a, status: 'in_progress' as const }
          : a,
      );
      setAssignments(nextAssignments);
      scheduleCloudMetadataPush(nextAssignments, logs);
    }

    const successMsg =
      nextStatus === 'completed'
        ? '勉強時間を記録し、この枠を達成にしました'
        : 'この枠の勉強時間を保存しました';

    if (isConnected) {
      try {
        await pushSlotUpdate(updatedSlot);
        showToast(successMsg, 'success');
      } catch (err) {
        showToast(
          `カレンダー更新に失敗しました: ${(err as Error).message}`,
          'error',
        );
      }
    } else {
      showToast(successMsg, 'success');
    }
  };

  // Slot operations
  const handleChangeSlotStatus = async (slot: StudySlot, nextStatus: SlotStatus) => {
    const updatedSlot: StudySlot = {
      ...slot,
      status: nextStatus,
      actualMinutes:
        nextStatus === 'completed' && slot.actualMinutes === 0
          ? slot.plannedMinutes
          : slot.actualMinutes,
      updatedAt: new Date().toISOString(),
    };
    setSlots((prev) => prev.map((s) => (s.id === slot.id ? updatedSlot : s)));

    if (nextStatus === 'completed' && slot.linkedAssignmentIds.length > 0) {
      const nextAssignments = assignments.map((a) =>
        slot.linkedAssignmentIds.includes(a.id) && a.status === 'not_started'
          ? { ...a, status: 'in_progress' as const }
          : a,
      );
      setAssignments(nextAssignments);
      scheduleCloudMetadataPush(nextAssignments, logs);
    }

    if (isConnected) {
      try {
        await pushSlotUpdate(updatedSlot);
      } catch (err) {
        showToast(
          `カレンダー更新に失敗しました: ${(err as Error).message}`,
          'error',
        );
      }
    }
  };

  const handleSaveSlot = async (slot: StudySlot, isNew: boolean) => {
    setSlotModal(null);

    if (isNew) {
      setSlots((prev) => [...prev, slot]);
      if (isGasActive) {
        try {
          const newId = await createSlotViaGas({
            gasUrl: settings.gasUrl,
            gasToken: settings.gasToken,
            slot,
            syncTitleEmoji: settings.syncTitleEmoji,
          });
          setSlots((prev) =>
            prev.map((s) => (s.id === slot.id ? { ...s, id: newId } : s)),
          );
          stampSyncTime();
          showToast('Googleカレンダーに予定を作成しました', 'success');
        } catch (err) {
          showToast(
            `Googleカレンダーへの作成に失敗しました: ${(err as Error).message}`,
            'error',
          );
        }
      } else if (isOAuthActive && auth) {
        try {
          const created = await createSlotInGoogleCalendar({
            accessToken: auth.accessToken,
            calendarId: settings.calendarId,
            slot,
            syncTitleEmoji: settings.syncTitleEmoji,
          });
          setSlots((prev) =>
            prev.map((s) =>
              s.id === slot.id
                ? { ...s, id: created.id, htmlLink: created.htmlLink }
                : s,
            ),
          );
          stampSyncTime();
          showToast('Googleカレンダーに予定を作成しました', 'success');
        } catch (err) {
          showToast(
            `Googleカレンダーへの作成に失敗しました: ${(err as Error).message}`,
            'error',
          );
        }
      } else {
        showToast('新しい勉強枠を追加しました', 'success');
      }
    } else {
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? slot : s)));
      if (isConnected) {
        try {
          await pushSlotUpdate(slot);
          showToast('Googleカレンダーの予定を更新しました', 'success');
        } catch (err) {
          showToast(
            `Googleカレンダーの更新に失敗しました: ${(err as Error).message}`,
            'error',
          );
        }
      } else {
        showToast('勉強枠を更新しました', 'success');
      }
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    setSlotModal(null);
    setSlots((prev) => prev.filter((s) => s.id !== slotId));

    if (isGasActive && !slotId.startsWith('local-')) {
      try {
        await deleteSlotViaGas({
          gasUrl: settings.gasUrl,
          gasToken: settings.gasToken,
          eventId: slotId,
        });
        stampSyncTime();
        showToast('Googleカレンダーから予定を削除しました', 'info');
      } catch (err) {
        showToast(
          `カレンダー削除に失敗しました: ${(err as Error).message}`,
          'error',
        );
      }
    } else if (isOAuthActive && auth && !slotId.startsWith('local-')) {
      try {
        await deleteSlotInGoogleCalendar({
          accessToken: auth.accessToken,
          calendarId: settings.calendarId,
          eventId: slotId,
        });
        stampSyncTime();
        showToast('Googleカレンダーから予定を削除しました', 'info');
      } catch (err) {
        showToast(
          `カレンダー削除に失敗しました: ${(err as Error).message}`,
          'error',
        );
      }
    } else {
      showToast('勉強枠を削除しました', 'info');
    }
  };

  const handleStartTimerForSlot = (slot: StudySlot) => {
    const remainingMins = Math.max(10, slot.plannedMinutes - slot.actualMinutes);
    setTimer((prev) => ({
      ...prev,
      mode: prev.mode === 'pomodoro' ? 'pomodoro' : 'countdown',
      phase: 'focus',
      isRunning: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
      targetSeconds:
        prev.mode === 'pomodoro'
          ? settings.pomodoroWorkMinutes * 60
          : remainingMins * 60,
      selectedSlotId: slot.id,
      selectedAssignmentId: slot.linkedAssignmentIds[0] || null,
    }));
    setActiveTab('timer');
  };

  const handleRecordStudy = async (params: {
    minutes: number;
    slotId?: string;
    assignmentId?: string;
    subject: SubjectKey;
    title: string;
    mode: TimerMode | 'manual';
    markSlotCompleted?: boolean;
  }) => {
    const now = new Date();
    const startDate = new Date(now.getTime() - params.minutes * 60000);
    const targetSlot = params.slotId
      ? slots.find((s) => s.id === params.slotId)
      : undefined;

    const newLog: StudyLog = {
      id: `log-${Date.now()}`,
      dateKey: targetSlot?.dateKey || getTodayKey(),
      slotId: params.slotId,
      assignmentId: params.assignmentId,
      subject: params.subject,
      title: params.title,
      minutes: params.minutes,
      startedAt: startDate.toISOString(),
      endedAt: now.toISOString(),
      mode: params.mode,
    };

    const nextLogs = [newLog, ...logs];
    setLogs(nextLogs);

    let nextAssignments = assignments;
    const relatedAssignmentIds = new Set<string>();
    if (params.assignmentId) relatedAssignmentIds.add(params.assignmentId);
    targetSlot?.linkedAssignmentIds.forEach((id) => relatedAssignmentIds.add(id));

    if (relatedAssignmentIds.size > 0) {
      nextAssignments = assignments.map((a) =>
        relatedAssignmentIds.has(a.id) && a.status === 'not_started'
          ? { ...a, status: 'in_progress' as const }
          : a,
      );
      setAssignments(nextAssignments);
    }

    scheduleCloudMetadataPush(nextAssignments, nextLogs);

    if (targetSlot) {
      const nextActualMinutes = targetSlot.actualMinutes + params.minutes;
      const reachedPlanned =
        targetSlot.plannedMinutes > 0 &&
        nextActualMinutes >= targetSlot.plannedMinutes;

      const nextStatus: SlotStatus =
        params.markSlotCompleted || reachedPlanned
          ? 'completed'
          : targetSlot.status === 'pending' || targetSlot.status === 'missed'
            ? 'in_progress'
            : targetSlot.status;

      const updatedSlot: StudySlot = {
        ...targetSlot,
        actualMinutes: nextActualMinutes,
        status: nextStatus,
        updatedAt: now.toISOString(),
      };
      setSlots((prev) => prev.map((s) => (s.id === targetSlot.id ? updatedSlot : s)));

      if (isConnected) {
        try {
          await pushSlotUpdate(updatedSlot);
        } catch (err) {
          showToast(
            `Googleカレンダーへの実績反映に失敗: ${(err as Error).message}`,
            'error',
          );
        }
      }
    }
  };

  const handleDeleteLog = (logId: string) => {
    const target = logs.find((l) => l.id === logId);
    const nextLogs = logs.filter((l) => l.id !== logId);
    setLogs(nextLogs);

    if (target?.slotId) {
      const slot = slots.find((s) => s.id === target.slotId);
      if (slot) {
        const updatedSlot: StudySlot = {
          ...slot,
          actualMinutes: Math.max(0, slot.actualMinutes - target.minutes),
        };
        setSlots((prev) => prev.map((s) => (s.id === slot.id ? updatedSlot : s)));
        if (isConnected) {
          pushSlotUpdate(updatedSlot).catch(() => {});
        }
      }
    }
    scheduleCloudMetadataPush(assignments, nextLogs);
  };

  const handleUpsertAssignment = (assignment: Assignment) => {
    const exists = assignments.some((a) => a.id === assignment.id);
    const next = exists
      ? assignments.map((a) => (a.id === assignment.id ? assignment : a))
      : [...assignments, assignment];
    setAssignments(next);
    scheduleCloudMetadataPush(next, logs);
  };

  const handleDeleteAssignment = (id: string) => {
    const next = assignments.filter((a) => a.id !== id);
    setAssignments(next);
    scheduleCloudMetadataPush(next, logs);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      slots,
      assignments,
      logs,
      settings: { ...settings, googleClientId: '', gasToken: '' },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyhour-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('バックアップJSONを書き出しました', 'success');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.slots)) setSlots(parsed.slots);
      if (Array.isArray(parsed.assignments)) setAssignments(parsed.assignments);
      if (Array.isArray(parsed.logs)) setLogs(parsed.logs);
      showToast('バックアップデータを読み込みました', 'success');
      setShowSettings(false);
    } catch {
      showToast('JSONファイルの読み込みに失敗しました', 'error');
    }
  };

  const handleResetDemoData = () => {
    setSlots(INITIAL_SLOTS);
    setAssignments(INITIAL_ASSIGNMENTS);
    setLogs([]);
    showToast('冬休みの初期スケジュールに戻しました', 'info');
    setShowSettings(false);
  };

  const runningElapsed =
    timer.accumulatedSeconds +
    (timer.isRunning && timer.startedAtMs
      ? Math.max(0, Math.floor((badgeNow - timer.startedAtMs) / 1000))
      : 0);
  const runningDisplay =
    timer.mode === 'stopwatch'
      ? runningElapsed
      : Math.max(0, timer.targetSeconds - runningElapsed);

  const connectionLabel = isGasActive
    ? gasCalendarName || 'GAS 連携済み'
    : auth?.email || 'OAuth 連携済み';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200/90 z-30">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="" className="w-9 h-9 rounded-xl shadow-xs" />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                StudyHour
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                冬休み学習＆カレンダー連携
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4.5 h-4.5" />
                  {item.label}
                </span>
                {item.id === 'timer' && timer.isRunning && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold tabular-nums">
                    {formatSecondsClock(runningDisplay)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sync & settings footer in sidebar */}
        <div className="p-3.5 border-t border-slate-100 space-y-2">
          <button
            type="button"
            onClick={isConnected ? handleSyncNow : () => setShowSettings(true)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              {isConnected ? (
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span className="truncate">
                {isConnected ? 'Google同期済み' : 'Google未連携'}
              </span>
            </span>
            {isConnected && (
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            連携・アプリ設定
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen">
        {/* Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="./icon.svg" alt="" className="w-7 h-7 rounded-lg" />
            <span className="font-extrabold text-sm text-slate-900">StudyHour</span>
          </div>

          <div className="flex items-center gap-1.5">
            {timer.isRunning && activeTab !== 'timer' && (
              <button
                type="button"
                onClick={() => setActiveTab('timer')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold tabular-nums cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5" />
                {formatSecondsClock(runningDisplay)}
              </button>
            )}

            <button
              type="button"
              onClick={isConnected ? handleSyncNow : () => setShowSettings(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                isConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
              title={isConnected ? 'Googleカレンダーと再同期' : 'Google連携を設定'}
            >
              {isConnected ? (
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
              ) : (
                <CloudOff className="w-3.5 h-3.5" />
              )}
              {isConnected ? '同期' : '未連携'}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="設定"
            >
              <Settings className="w-4.5 h-4.5" />
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10">
          {activeTab === 'home' && (
            <HomeView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              slots={slots}
              assignments={assignments}
              logs={logs}
              onChangeStatus={handleChangeSlotStatus}
              onUpdateActualMinutes={handleUpdateSlotActualMinutes}
              onStartTimer={handleStartTimerForSlot}
              onEditSlot={(slot) =>
                setSlotModal({
                  mode: 'edit',
                  slot,
                  defaultDateKey: slot.dateKey,
                })
              }
              onCreateSlot={(dk) =>
                setSlotModal({ mode: 'create', defaultDateKey: dk })
              }
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleView
              periodStart={settings.periodStart}
              periodEnd={settings.periodEnd}
              slots={slots}
              assignments={assignments}
              onChangeStatus={handleChangeSlotStatus}
              onUpdateActualMinutes={handleUpdateSlotActualMinutes}
              onStartTimer={handleStartTimerForSlot}
              onEditSlot={(slot) =>
                setSlotModal({
                  mode: 'edit',
                  slot,
                  defaultDateKey: slot.dateKey,
                })
              }
              onCreateSlot={(dk) =>
                setSlotModal({ mode: 'create', defaultDateKey: dk })
              }
            />
          )}

          {activeTab === 'timer' && (
            <TimerView
              timer={timer}
              setTimer={setTimer}
              slots={slots}
              assignments={assignments}
              logs={logs}
              settings={settings}
              onToggleSound={() =>
                setSettings((prev) => ({
                  ...prev,
                  soundEnabled: !prev.soundEnabled,
                }))
              }
              onRecordStudy={handleRecordStudy}
              onDeleteLog={handleDeleteLog}
            />
          )}

          {activeTab === 'assignments' && (
            <AssignmentsView
              assignments={assignments}
              slots={slots}
              logs={logs}
              onUpsertAssignment={handleUpsertAssignment}
              onDeleteAssignment={handleDeleteAssignment}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              periodStart={settings.periodStart}
              periodEnd={settings.periodEnd}
              slots={slots}
              assignments={assignments}
              logs={logs}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-bottom">
          <div className="grid grid-cols-5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center py-2 text-[10px] font-bold transition-colors cursor-pointer ${
                    active ? 'text-indigo-600' : 'text-slate-400'
                  }`}
                >
                  <Icon className={`w-5 h-5 mb-0.5 ${active ? 'stroke-[2.5]' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-sm z-50 rounded-2xl px-4 py-3 text-xs font-bold shadow-lg border ${
            toast.tone === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : toast.tone === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Modals */}
      {slotModal && (
        <SlotModal
          mode={slotModal.mode}
          initialSlot={slotModal.slot}
          defaultDateKey={slotModal.defaultDateKey}
          assignments={assignments}
          onClose={() => setSlotModal(null)}
          onSave={handleSaveSlot}
          onDelete={handleDeleteSlot}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          isConnected={isConnected}
          connectionLabel={connectionLabel}
          isSyncing={isSyncing}
          lastSyncAt={lastSyncAt}
          onClose={() => setShowSettings(false)}
          onUpdateSettings={(next) => {
            setSettings(next);
            showToast('設定を保存しました', 'success');
          }}
          onConnectGas={handleConnectGas}
          onDisconnectGas={handleDisconnectGas}
          onSignInOAuth={handleSignInOAuth}
          onSignOutOAuth={handleSignOutOAuth}
          onSyncNow={handleSyncNow}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onResetDemoData={handleResetDemoData}
        />
      )}
    </div>
  );
}
