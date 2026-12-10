import { addDays, adjacentWorkday, isWorkday, profile, weekday } from './workdays.mjs';
import { configuration } from './configuration.mjs';

function weeklyDates(task, date, exceptions) {
  const offset = (weekday(date) - task.weekday + 7) % 7;
  const nominal = addDays(date, task.move === 1 ? -offset : (7 - offset) % 7);
  const dates = [];
  // Include adjacent nominal weeks if a string of non-working days shifts several occurrences.
  for (let candidate = nominal; ; candidate = addDays(candidate, -7 * task.move)) {
    const actual = isWorkday(candidate, exceptions) ? candidate : adjacentWorkday(candidate, task.move, exceptions);
    if (actual !== date) return dates;
    dates.push(candidate);
  }
}

export function schedule(date, exceptions, settings = configuration) {
  const dayProfile = profile(date, exceptions);
  if (dayProfile === 'off') return [];
  const { daily, weekly, cleaning, effectiveDate } = settings;
  const cleaningActive = !cleaning.effectiveDate || date >= cleaning.effectiveDate;
  const minutes = cleaningActive ? cleaning.minutes[dayProfile] : [];
  const cleaningTasks = minutes.length ? minutes.map((minute, index) => ({
    // Do not reuse the earlier prototype's index-based IDs for confirmed times.
    id: cleaning.occurrenceVersion
      ? cleaning.id + '-' + cleaning.occurrenceVersion + '-' + minute
      : cleaning.id + '-' + (index + 1),
    title: cleaning.title,
    minute,
    series: cleaning.id,
    warning: { yellow: minute + cleaning.delay, clearNext: cleaning.clearNext },
  })) : [{
    id: cleaning.id,
    title: cleaning.title,
    displayBlock: cleaning.displayBlock,
    note: cleaningActive ? 'Tider ej inställda' : 'Schemat gäller från ' + cleaning.effectiveDate,
    unconfigured: true,
  }];
  const weeklyTasks = weekly.flatMap(task => weeklyDates(task, date, exceptions).map(nominal => ({
    ...task, id: task.id + '-' + nominal,
    children: task.children?.map(child => ({ ...child, id: child.id + '-' + nominal })),
  })));
  return [...daily.filter(task =>
    (!task.normalOnly || dayProfile === 'normal') && (task.series !== 'cbm-fill' || date >= effectiveDate)),
  ...cleaningTasks, ...weeklyTasks];
}
