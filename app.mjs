import { stockholm, timeLabel } from './calendar.mjs';
import { blocks, currentBlock, formatMinute, checkEvent, checkState } from './checklist.mjs';
import { demoWarning } from './warnings.mjs';
import { openStore } from './store.mjs';

const byId = id => document.getElementById(id);
const status = byId('status');
const warning = byId('warning');
const controls = new Map();
let day = stockholm();
let state = new Map();
let store;
let pending = false;
let channel;

function jump(id, focus = false) {
  const element = byId(id);
  element.scrollIntoView({ block: 'start' });
  if (focus) element.focus({ preventScroll: true });
}

function renderTask(task, container) {
  const row = document.createElement('label');
  row.className = 'check';
  const input = document.createElement('input');
  input.id = task.id;
  input.type = 'checkbox';
  input.disabled = true;
  input.addEventListener('change', () => save(task, input.checked));
  row.append(input, task.title);
  container.append(row);
  controls.set(task.id, { input, task });
}

for (const block of blocks) {
  const section = document.createElement('section');
  section.id = block.id;
  section.tabIndex = -1;
  const heading = document.createElement('h2');
  heading.textContent = formatMinute(block.start) + '–' + formatMinute(block.end);
  section.append(heading);
  for (const task of block.tasks) {
    if (!task.children) {
      renderTask(task, section);
      continue;
    }
    const group = document.createElement('div');
    group.className = 'group';
    const details = document.createElement('details');
    details.id = 'group-' + task.id;
    const summary = document.createElement('summary');
    details.append(summary);
    renderTask(task, group);
    for (const child of task.children) renderTask(child, details);
    group.append(details);
    section.append(group);
  }
  byId('blocks').append(section);
}

function updateClock() {
  const active = currentBlock(day.minute);
  byId('date').textContent = day.label;
  for (const block of blocks) {
    const section = byId(block.id);
    section.classList.toggle('active', block === active);
    if (block === active) section.setAttribute('aria-current', 'time');
    else section.removeAttribute('aria-current');
  }
  const target = demoWarning(state);
  warning.hidden = !target || !store;
  if (target) {
    const destination = blocks.find(block => block.tasks.some(task => task.id === target.group));
    const arrow = destination.start < active.start ? '↑' : destination.start > active.start ? '↓' : '→';
    warning.textContent = arrow + ' Testvarning';
  }
}

function render(events) {
  state = checkState(events);
  for (const { input, task } of controls.values()) {
    input.disabled = pending || !store;
    if (!task.children) {
      input.checked = Boolean(state.get(task.id));
      continue;
    }
    const done = task.children.filter(child => state.get(child.id)).length;
    input.checked = done === task.children.length;
    input.indeterminate = done > 0 && !input.checked;
    byId('group-' + task.id).querySelector('summary').textContent =
      'Delpunkter · ' + done + ' av ' + task.children.length + ' klara';
  }
  byId('events').replaceChildren(...events.slice().reverse().map(event => {
    const row = document.createElement('li');
    const kind = event.kind === 'bulk' ? 'Samlad' : 'Individuell';
    row.textContent = timeLabel.format(new Date(event.at)) + ' · ' + kind +
      ' · ' + (event.checked ? 'Avbockad' : 'Ångrad') + ' · ' + event.title;
    return row;
  }));
  if (!events.length) {
    const row = document.createElement('li');
    row.textContent = 'Inga ändringar idag.';
    byId('events').append(row);
  }
  updateClock();
}

let events = [];
async function refresh() {
  day = stockholm();
  if (store) events = await store.list(day.date);
  render(events);
}
function fail() {
  status.textContent = 'Lokal lagring kunde inte läsas eller uppdateras.';
}
async function save(task, checked) {
  if (!store || pending) return;
  const input = controls.get(task.id).input;
  pending = true;
  render(events);
  try {
    const now = new Date();
    if (stockholm(now).date === day.date) {
      await store.append(checkEvent(day.date, task, checked, now));
      channel?.postMessage('changed');
      status.textContent = '';
    } else {
      status.textContent = 'En ny dag har börjat. Kontrollera dagens lista.';
    }
    await refresh();
  } catch {
    fail();
  } finally {
    pending = false;
    render(events);
    input.focus({ preventScroll: true });
  }
}

byId('current').onclick = () => jump(currentBlock(day.minute).id, true);
warning.onclick = () => {
  const target = demoWarning(state);
  if (!target) return;
  byId('group-' + target.group).open = true;
  jump(target.target, true);
};
function refreshWhenIdle() {
  if (!pending) refresh().catch(fail);
}
requestAnimationFrame(() => jump(currentBlock(day.minute).id));
try {
  store = await openStore();
  await refresh();
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('cbm-check-demo');
    channel.onmessage = refreshWhenIdle;
  }
} catch {
  store = undefined;
  render(events);
  fail();
}
setInterval(refreshWhenIdle, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshWhenIdle();
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    status.textContent = 'Offline-start kunde inte förberedas.';
  });
}