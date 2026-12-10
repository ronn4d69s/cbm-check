// Confirmed public CBM Check configuration, effective 2026-12-06.
const sameDay = (yellow, options = {}) => ({ yellow, ...options });
const cbm = [
  ['06:30', '07:20', 440, 'block-1'],
  ['07:20', '10:20', 620, 'block-2'],
  ['10:20', '13:00', 780, 'block-3'],
  ['13:00', '14:20', 860, 'block-4'],
].map(([start, end, yellow, displayBlock], index) => ({
  id: 'cbm-fill-' + (index + 1),
  title: 'Fylla i CBM (' + start + '-' + end + ')',
  displayBlock,
  series: 'cbm-fill',
  warning: sameDay(yellow, { clearLater: true }),
}));

export const configuration = {
  effectiveDate: '2026-12-06',
  daily: [
    { id: 'mona', title: 'Monaorder', warning: sameDay(410, { red: 504 }) },
    { id: 'colour-order', title: 'Kundkulörsbeställning', warning: sameDay(410, { red: 504 }) },
    { id: 'safety-check', title: 'Bekräfta säkerhetskontroll', warning: sameDay(420, { red: 504 }) },
    { id: 'regulator-1', title: 'Färgregulatorer (CBM1)', warning: sameDay(420, { red: 504, clearNext: true }) },
    { id: 'bypass', title: 'Överbryggningar', warning: sameDay(504) },
    { id: 'break-am', title: 'Förberedelse inför morgonrast', warning: sameDay(450, { close: 480 }) },
    { id: '5s', title: '5S-kontroll', warning: sameDay(600) },
    { id: 'round-plan-1', title: 'Rondering – Plan 1', bulk: true,
      note: 'Delpunkter ej inställda', warning: sameDay(635, { nextRed: 635, clearNext: true }) },
    { id: 'break-lunch', title: 'Förberedelse inför lunchrast', normalOnly: true,
      warning: sameDay(690, { close: 720 }) },
    { id: 'regulator-3', title: 'Färgregulatorer (CBM3)', warning: sameDay(780, { red: 875, clearNext: true }) },
    { id: 'ufo-trailer', title: 'UFO Släp', displayBlock: 'block-4', note: 'Tid ej inställd' },
    { id: 'ufo-plan', title: 'UFO Plan 1 & 2', displayBlock: 'block-6', note: 'Tid ej inställd' },
    ...cbm,
  ],
  weekly: [
    { id: 'eyewash', title: 'Cederroth · Ögonduschar', weekday: 1, move: 1,
      warning: sameDay(756, { nextRed: 390 }),
      children: [
        { id: 'eyewash-plan-1', title: 'Plan 1' },
        { id: 'eyewash-plan-2', title: 'Plan 2' },
      ] },
    { id: 'inventory', title: 'Inventering', weekday: 4, move: -1,
      warning: sameDay(840, { nextRed: 720 }) },
    { id: 'oil-cups', title: 'Olja i oljekopparna', weekday: 4, move: -1, displayBlock: 'block-4',
      note: 'Tid för kontroll ej inställd', warning: { nextYellow: 390 } },
  ],
  cleaning: {
    id: 'nozzle', title: 'Munstycksrengöring', displayBlock: 'block-2',
    // Approved prospective cleaning date (Europe/Stockholm).
    effectiveDate: '2026-12-10',
    occurrenceVersion: 'v1',
    minutes: {
      normal: [450, 540, 600, 660, 720, 810, 870, 930, 990, 1050, 1110, 1170, 1230, 1290, 1350, 1380],
      short: [450, 540, 600, 660, 720, 780, 840, 900, 960, 1020, 1080],
    },
    delay: 10, clearNext: true,
  },
};
