export function formatMinute(minute) {
  return [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');
}
export function checkState(events) {
  return new Map(events.flatMap(event => event.targets.map(id => [id, event.checked])));
}
export function checkEvent(date, task, checked, now = new Date()) {
  return {
    date, task: task.id, title: task.title, checked, at: now.toISOString(),
    kind: task.children || task.bulk ? 'bulk' : 'individual',
    targets: task.children ? task.children.map(child => child.id) : [task.id],
  };
}
