const zone = 'Europe/Stockholm';
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dateLabel = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone, weekday: 'long', day: 'numeric', month: 'long',
});
export const timeLabel = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone, timeStyle: 'medium',
});
export function stockholm(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]));
  return {
    date: [parts.year, parts.month, parts.day].join('-'),
    label: dateLabel.format(now),
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}
