// Shared report model used by the Reports screen and both exporters.
import { formatHM, hebrewDayName } from './time.js';

/**
 * @param entries daily_entries docs in the period
 * @param projects / taskTypes lists (archived ones included, for names)
 */
export function buildReport(entries, projects, taskTypes) {
  const pName = Object.fromEntries(projects.map((p) => [p.id, p.name]));
  const tName = Object.fromEntries(taskTypes.map((t) => [t.id, t.name]));
  const rows = entries
    .filter((e) => (e.total_seconds || 0) > 0 || (e.notes || []).length)
    .map((e) => ({
      id: e.id,
      date: e.work_date,
      day: hebrewDayName(e.work_date),
      project: pName[e.project_id] ?? '(פרויקט שנמחק)',
      taskType: tName[e.task_type_id] ?? '(סוג שנמחק)',
      notes: e.notes || [],
      seconds: e.total_seconds || 0,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.project.localeCompare(b.project, 'he') || a.taskType.localeCompare(b.taskType, 'he'));

  const totalSeconds = rows.reduce((s, r) => s + r.seconds, 0);
  const byProject = {};
  rows.forEach((r) => (byProject[r.project] = (byProject[r.project] || 0) + r.seconds));
  const projectTotals = Object.entries(byProject)
    .map(([name, seconds]) => ({ name, seconds }))
    .sort((a, b) => b.seconds - a.seconds);
  const activeDays = new Set(rows.filter((r) => r.seconds > 0).map((r) => r.date)).size;
  return {
    rows,
    totalSeconds,
    projectTotals,
    topProject: projectTotals[0] || null,
    activeDays,
    dailyAverageSeconds: activeDays ? Math.round(totalSeconds / activeDays) : 0,
  };
}

export const durationLabel = formatHM;
