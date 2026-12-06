import { addDays, adjacentWorkday, isWorkday, profile, weekday } from './workdays.mjs';

// All timetable values are invented to exercise the rules in the public demo.
const rule = (yellow, options = {}) => ({ yellow, ...options });
const daily = [
  { id: 'mona', title: 'Monaorder', block: 'a', warning: rule(357, { red: 419 }) },
  { id: 'colour-order', title: 'Kundkulörsbeställning', block: 'a', warning: rule(357, { red: 419 }) },
  { id: 'safety-check', title: 'Bekräfta säkerhetskontroll', block: 'b', warning: rule(378, { red: 419 }) },
  { id: 'regulator-1', title: 'Färgregulatorer (CBM1)', block: 'b', warning: rule(378, { red: 419, clearNext: true }) },
  { id: 'cbm-sheet', title: 'Fylla i CBM arket (CBM1)', block: 'b', warning: rule(391) },
  { id: 'bypass', title: 'Överbryggningar', block: 'b', warning: rule(419) },
  { id: 'break-am', title: 'Förberedelse inför morgonrast', block: 'b', warning: rule(401, { close: 428 }) },
  { id: '5s', title: '5S-kontroll', block: 'b', warning: rule(552) },
  { id: 'round-plan-1', title: 'Rondering – Plan 1', block: 'b', bulk: true,
    warning: rule(583, { nextRed: 583, clearNext: true }),
    children: [
      { id: 'round-demo-alpha', title: 'Kontrollpunkt Alfa (exempel)' },
      { id: 'round-demo-beta', title: 'Kontrollpunkt Beta (exempel)' },
    ] },
  { id: 'break-lunch', title: 'Förberedelse inför lunchrast', block: 'b', normalOnly: true,
    warning: rule(653, { close: 674 }) },
  { id: 'regulator-3', title: 'Färgregulatorer (CBM3)', block: 'c', warning: rule(781, { red: 839, clearNext: true }) },
  { id: 'ufo-trailer', title: 'UFO Släp', block: 'c' },
  { id: 'ufo-plan', title: 'UFO Plan 1 & 2', block: 'd' },
];
const weekly = [
  { id: 'eyewash', title: 'Cederroth · Ögonduschar', block: 'b', weekday: 1, move: 1,
    warning: rule(702, { nextRed: 389 }),
    children: [
      { id: 'eyewash-plan-1', title: 'Plan 1' },
      { id: 'eyewash-plan-2', title: 'Plan 2' },
    ] },
  { id: 'inventory', title: 'Inventering', block: 'c', weekday: 4, move: -1,
    warning: rule(812, { nextRed: 716 }) },
  { id: 'oil-cups', title: 'Olja i oljekopparna', block: 'c', weekday: 4, move: -1,
    warning: { nextYellow: 389 } },
];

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

export function schedule(date, exceptions) {
  const dayProfile = profile(date, exceptions);
  if (dayProfile === 'off') return [];
  const cleaning = (dayProfile === 'normal' ? [452, 530, 615, 766] : [455, 532, 618]).map((minute, i) => ({
    id: 'nozzle-' + (i + 1), title: 'Munstycksrengöring', minute,
    block: minute < 743 ? 'b' : 'c', series: 'nozzle',
    warning: rule(minute + 10, { clearNext: true }),
  }));
  const weeklyTasks = weekly.flatMap(task => weeklyDates(task, date, exceptions).map(nominal => ({
    ...task, id: task.id + '-' + nominal,
    children: task.children?.map(child => ({ ...child, id: child.id + '-' + nominal })),
  })));
  return [...daily.filter(task => !task.normalOnly || dayProfile === 'normal'), ...cleaning, ...weeklyTasks];
}
