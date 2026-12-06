export function addDays(date, amount) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
}
export const weekday = date => new Date(date + 'T00:00:00Z').getUTCDay();

function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const h = (19 * a + b - d - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, n % 31 + 1)).toISOString().slice(0, 10);
}

export function holiday(date) {
  const monthDay = date.slice(5);
  const weekDay = weekday(date);
  if (weekDay === 0 || ['01-01', '01-06', '05-01', '06-06', '12-25', '12-26'].includes(monthDay)) return true;
  if (weekDay === 6 && ((monthDay >= '06-20' && monthDay <= '06-26') ||
    (monthDay >= '10-31' && monthDay <= '11-06'))) return true;
  const sunday = easter(Number(date.slice(0, 4)));
  return [-2, 1, 39].some(offset => date === addDays(sunday, offset));
}

export function isWorkday(date, exceptions = {}) {
  return exceptions[date] ?? (weekday(date) !== 6 && !holiday(date));
}

export function adjacentWorkday(date, direction, exceptions) {
  let candidate = addDays(date, direction);
  while (!isWorkday(candidate, exceptions)) candidate = addDays(candidate, direction);
  return candidate;
}

export function profile(date, exceptions) {
  if (!isWorkday(date, exceptions)) return 'off';
  return weekday(date) === 5 || holiday(addDays(date, 1)) ? 'short' : 'normal';
}
