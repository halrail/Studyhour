import type { Assignment, StudyLog, StudySlot, SubjectKey } from '../types';
import { listDateRange } from './date';

export interface DaySummary {
  dateKey: string;
  plannedMinutes: number;
  actualMinutes: number;
  completedSlots: number;
  missedSlots: number;
  totalSlots: number;
  bySubject: Record<SubjectKey, number>;
}

export interface SubjectSummary {
  subject: SubjectKey;
  plannedMinutes: number;
  actualMinutes: number;
  completedSlots: number;
  totalSlots: number;
}

export interface AssignmentMetrics {
  assignment: Assignment;
  loggedMinutes: number;
  linkedSlotCount: number;
  completedLinkedSlots: number;
  progressPercent: number;
}

export function computeDayActualMinutes(
  dateKey: string,
  slots: StudySlot[],
  logs: StudyLog[],
): number {
  const daySlots = slots.filter((s) => s.dateKey === dateKey);
  const slotMinutes = daySlots.reduce((acc, s) => acc + (s.actualMinutes || 0), 0);
  // 枠に紐づかない独立ログのみ加算（二重カウント防止）
  const freeLogMinutes = logs
    .filter((l) => l.dateKey === dateKey && !l.slotId)
    .reduce((acc, l) => acc + (l.minutes || 0), 0);
  return slotMinutes + freeLogMinutes;
}

export function computeDailySeries(
  periodStart: string,
  periodEnd: string,
  slots: StudySlot[],
  logs: StudyLog[],
): DaySummary[] {
  const dates = listDateRange(periodStart, periodEnd);
  return dates.map((dateKey) => {
    const daySlots = slots.filter((s) => s.dateKey === dateKey);
    const freeLogs = logs.filter((l) => l.dateKey === dateKey && !l.slotId);

    const bySubject: Record<SubjectKey, number> = {
      math: 0,
      japanese_bio: 0,
      english: 0,
      other: 0,
    };

    let plannedMinutes = 0;
    let actualMinutes = 0;
    let completedSlots = 0;
    let missedSlots = 0;

    for (const s of daySlots) {
      plannedMinutes += s.plannedMinutes;
      actualMinutes += s.actualMinutes;
      bySubject[s.subject] += s.actualMinutes;
      if (s.status === 'completed') completedSlots += 1;
      if (s.status === 'missed') missedSlots += 1;
    }

    for (const l of freeLogs) {
      actualMinutes += l.minutes;
      bySubject[l.subject] += l.minutes;
    }

    return {
      dateKey,
      plannedMinutes,
      actualMinutes,
      completedSlots,
      missedSlots,
      totalSlots: daySlots.length,
      bySubject,
    };
  });
}

export function computeSubjectSummaries(
  slots: StudySlot[],
  logs: StudyLog[],
): SubjectSummary[] {
  const keys: SubjectKey[] = ['math', 'japanese_bio', 'english', 'other'];
  const map: Record<SubjectKey, SubjectSummary> = {
    math: { subject: 'math', plannedMinutes: 0, actualMinutes: 0, completedSlots: 0, totalSlots: 0 },
    japanese_bio: { subject: 'japanese_bio', plannedMinutes: 0, actualMinutes: 0, completedSlots: 0, totalSlots: 0 },
    english: { subject: 'english', plannedMinutes: 0, actualMinutes: 0, completedSlots: 0, totalSlots: 0 },
    other: { subject: 'other', plannedMinutes: 0, actualMinutes: 0, completedSlots: 0, totalSlots: 0 },
  };

  for (const s of slots) {
    const item = map[s.subject];
    item.plannedMinutes += s.plannedMinutes;
    item.actualMinutes += s.actualMinutes;
    item.totalSlots += 1;
    if (s.status === 'completed') item.completedSlots += 1;
  }

  for (const l of logs) {
    if (!l.slotId) {
      map[l.subject].actualMinutes += l.minutes;
    }
  }

  return keys
    .map((k) => map[k])
    .filter((item) => item.totalSlots > 0 || item.actualMinutes > 0);
}

export function computeAssignmentMetrics(
  assignments: Assignment[],
  slots: StudySlot[],
  logs: StudyLog[],
): AssignmentMetrics[] {
  return assignments.map((assignment) => {
    const linkedSlots = slots.filter((s) =>
      s.linkedAssignmentIds.includes(assignment.id),
    );
    const slotMinutes = linkedSlots.reduce((acc, s) => {
      const share = s.linkedAssignmentIds.length > 0 ? s.actualMinutes / s.linkedAssignmentIds.length : 0;
      return acc + share;
    }, 0);

    const directLogMinutes = logs
      .filter((l) => !l.slotId && l.assignmentId === assignment.id)
      .reduce((acc, l) => acc + l.minutes, 0);

    const loggedMinutes = Math.round(slotMinutes + directLogMinutes + (assignment.manualMinutes || 0));
    const completedLinkedSlots = linkedSlots.filter((s) => s.status === 'completed').length;

    let progressPercent = 0;
    if (assignment.status === 'completed') {
      progressPercent = 100;
    } else if (assignment.progressOverride !== null) {
      progressPercent = Math.max(0, Math.min(100, assignment.progressOverride));
    } else if (assignment.targetMinutes > 0) {
      progressPercent = Math.min(99, Math.round((loggedMinutes / assignment.targetMinutes) * 100));
    }

    return {
      assignment,
      loggedMinutes,
      linkedSlotCount: linkedSlots.length,
      completedLinkedSlots,
      progressPercent,
    };
  });
}

export function computeOverallSummary(
  slots: StudySlot[],
  assignments: Assignment[],
  logs: StudyLog[],
) {
  const totalPlannedMinutes = slots.reduce((a, s) => a + s.plannedMinutes, 0);
  const slotActualMinutes = slots.reduce((a, s) => a + s.actualMinutes, 0);
  const freeLogMinutes = logs.filter((l) => !l.slotId).reduce((a, l) => a + l.minutes, 0);
  const totalActualMinutes = slotActualMinutes + freeLogMinutes;

  const totalSlots = slots.length;
  const completedSlots = slots.filter((s) => s.status === 'completed').length;
  const missedSlots = slots.filter((s) => s.status === 'missed').length;
  const pendingSlots = totalSlots - completedSlots - missedSlots;

  const totalAssignments = assignments.length;
  const completedAssignments = assignments.filter((a) => a.status === 'completed').length;
  const inProgressAssignments = assignments.filter((a) => a.status === 'in_progress').length;

  return {
    totalPlannedMinutes,
    totalActualMinutes,
    timePercent:
      totalPlannedMinutes > 0
        ? Math.min(100, Math.round((totalActualMinutes / totalPlannedMinutes) * 100))
        : 0,
    totalSlots,
    completedSlots,
    missedSlots,
    pendingSlots,
    slotPercent: totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0,
    totalAssignments,
    completedAssignments,
    inProgressAssignments,
    assignmentPercent:
      totalAssignments > 0 ? Math.round((completedAssignments / totalAssignments) * 100) : 0,
  };
}
