import { beforeCleaningActivation } from './activation.mjs';
import { checkState } from './checklist.mjs';
import { schedule } from './schedule.mjs';
import { addDays, adjacentWorkday } from './workdays.mjs';
import { configuration } from './configuration.mjs';

const instant = (date, minute) => date + 'T' + String(minute).padStart(4, '0');

export function activeWarnings(start, now, events, exceptions, settings = configuration, cleaningActivation = null, cleaningBlocked = false) {
  const byDate = new Map();
  for (const event of events) {
    if (!byDate.has(event.date)) byDate.set(event.date, []);
    byDate.get(event.date).push(event);
  }
  const occurrences = [];
  const nextBySeries = new Map();
  const completedSeries = new Set();
  const current = instant(now.date, now.minute);
  const firstDate = start > settings.effectiveDate ? start : settings.effectiveDate;
  // If only the legacy localStorage start was lost, retain cleaning history
  // from its durable activation without expanding any other warning series.
  const cleaningFirst = cleaningActivation && cleaningActivation.date > settings.effectiveDate
    ? cleaningActivation.date : settings.effectiveDate;
  const scanStart = cleaningActivation && cleaningFirst < firstDate ? cleaningFirst : firstDate;
  for (let date = now.date; date >= scanStart; date = addDays(date, -1)) {
    const state = checkState(byDate.get(date) ?? []);
    const tasks = schedule(date, exceptions, settings);
    for (const task of tasks.reverse()) {
      if (!task.warning || (cleaningBlocked && task.series === 'nozzle') || (date < firstDate && task.series !== 'nozzle') ||
        beforeCleaningActivation(date, task, cleaningActivation)) continue;
      const complete = task.children
        ? task.children.every(child => state.get(child.id))
        : state.get(task.id);
      const series = task.series ?? task.id;
      const next = nextBySeries.get(series);
      nextBySeries.set(series, { date, complete });
      const rule = task.warning;
      const laterComplete = completedSeries.has(series);
      if (complete && rule.clearLater) completedSeries.add(series);
      const nextDay = rule.nextYellow !== undefined || rule.nextRed !== undefined
        ? adjacentWorkday(date, 1, exceptions) : date;
      if (complete || (rule.clearLater && laterComplete) || (rule.clearNext && next?.complete &&
        (rule.nextRed === undefined || next.date === nextDay))) continue;
      const yellow = rule.nextYellow === undefined
        ? instant(date, rule.yellow) : instant(nextDay, rule.nextYellow);
      if (current < yellow || (rule.close !== undefined && current >= instant(date, rule.close))) continue;
      const red = (rule.red !== undefined && current >= instant(date, rule.red)) ||
        (rule.nextRed !== undefined && current >= instant(nextDay, rule.nextRed));
      occurrences.push({ date, task, yellow, red: Boolean(red) });
    }
  }
  return occurrences.sort((a, b) => Number(b.red) - Number(a.red) || a.yellow.localeCompare(b.yellow));
}
