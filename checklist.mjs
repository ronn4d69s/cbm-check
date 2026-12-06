// Synthetic schedules and labels for testing the interface.
export const blocks = [
  { id: 'a', start: 0, end: 367, tasks: [
    { id: 'marker-a', title: 'Kontrollera testmarkör A' },
    { id: 'card-a', title: 'Granska exempelkort A' },
  ] },
  { id: 'b', start: 367, end: 743, tasks: [
    { id: 'marker-b', title: 'Kontrollera testmarkör B' },
    { id: 'round', title: 'Rondering – Demoområde', children: [
      { id: 'route-1', title: 'Kontrollpunkt Alfa' },
      { id: 'route-2', title: 'Kontrollpunkt Beta' },
      { id: 'route-3', title: 'Kontrollpunkt Gamma' },
    ] },
  ] },
  { id: 'c', start: 743, end: 1099, tasks: [
    { id: 'card-b', title: 'Granska exempelkort B' },
    { id: 'symbol', title: 'Bekräfta provsymbolen' },
  ] },
  { id: 'd', start: 1099, end: 1440, tasks: [
    { id: 'marker-c', title: 'Kontrollera testmarkör C' },
    { id: 'card-c', title: 'Granska exempelkort C' },
  ] },
];
export function currentBlock(minute) {
  return blocks.find(block => minute >= block.start && minute < block.end);
}
export function formatMinute(minute) {
  return [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');
}
export function checkState(events) {
  return new Map(events.flatMap(event => event.targets.map(id => [id, event.checked])));
}
export function checkEvent(date, task, checked, now = new Date()) {
  return {
    date, task: task.id, title: task.title, checked, at: now.toISOString(),
    kind: task.children ? 'bulk' : 'individual',
    targets: task.children ? task.children.map(child => child.id) : [task.id],
  };
}
