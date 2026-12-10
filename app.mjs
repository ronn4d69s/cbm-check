import { beforeCleaningActivation } from './activation.mjs';
import { stockholm, timeLabel } from './calendar.mjs';
import { formatMinute, checkEvent, checkState } from './checklist.mjs';
import { blockProfiles, displayBlock, blockLabel, taskBlock } from './time-blocks.mjs';
import { activeWarnings } from './rule-engine.mjs';
import { schedule } from './schedule.mjs';
import { profile } from './workdays.mjs';
import { openStore } from './store.mjs';

const byId = id => document.getElementById(id);
const status = byId('status');
const warning = byId('warning');
const datePicker = byId('view-date');
const override = byId('day-override');
const controls = new Map();
let day = stockholm();
let viewDate = day.date;
let renderedDate;
let events = [];
let alerts = [];
let start = day.date;
let store;
let cleaningActivation;
let activationProblem = 'Aktiveringen kontrolleras.';
let recovery;
let cleaningBlocked = true;
const blockedTask = task => cleaningBlocked && task.series === 'nozzle';
let pending = false;
let channel;
let request = 0;
let exceptions = {};
let blocks = [];

function jump(id, focus = false) {
  const element = byId(id);
  element?.scrollIntoView({ block: 'start' });
  if (focus) element?.focus({ preventScroll: true });
}

function renderTask(task, container) {
  const row = document.createElement('label');
  row.className = 'check';
  const input = document.createElement('input');
  input.id = task.id;
  input.type = 'checkbox';
  input.disabled = true;
  input.addEventListener('change', () => save(task, input.checked));
  row.append(input, task.title + (task.minute === undefined ? '' : ' · ' + formatMinute(task.minute)));
  if (beforeCleaningActivation(viewDate, task, cleaningActivation)) {
    const note = document.createElement('small');
    note.textContent = 'Före aktivering – ingen varning';
    row.append(note);
  }
  if (task.note) {
    const note = document.createElement('small');
    note.textContent = task.note;
    row.append(note);
  }
  container.append(row);
  controls.set(task.id, { input, task });
}

function renderSections() {
  controls.clear();
  renderedDate = viewDate;
  blocks = blockProfiles[profile(viewDate, exceptions)];
  const tasks = schedule(viewDate, exceptions);
  byId('blocks').replaceChildren(...blocks.map(block => {
    const section = document.createElement('section');
    section.id = block.id;
    section.tabIndex = -1;
    const heading = document.createElement('h2');
    heading.textContent = blockLabel(block);
    section.append(heading);
    for (const task of tasks.filter(candidate => taskBlock(blocks, candidate) === block)) {
      if (task.unconfigured) {
        const row = document.createElement('p');
        row.className = 'check';
        row.textContent = task.title + ' · ' + task.note;
        section.append(row);
        continue;
      }
      if (!task.children) {
        renderTask(task, section);
        continue;
      }
      const group = document.createElement('div');
      group.className = 'group';
      group.id = 'item-' + task.id;
      group.tabIndex = -1;
      const details = document.createElement('details');
      details.id = 'group-' + task.id;
      details.append(document.createElement('summary'));
      if (task.bulk) renderTask(task, group);
      else {
        const title = document.createElement('strong');
        title.className = 'group-title';
        title.textContent = task.title;
        group.append(title);
      }
      for (const child of task.children) renderTask(child, details);
      group.append(details);
      section.append(group);
    }
    return section;
  }));
}

function updateClock() {
  const active = displayBlock(blocks, day.minute);
  const profiles = { off: 'Arbetsfri dag i testkalendern', normal: 'Ordinarie testdag', short: 'Fredagsprofil i testkalendern' };
  byId('date').textContent = viewDate === day.date ? day.label : viewDate;
  byId('profile').textContent = profiles[profile(viewDate, exceptions)];
  datePicker.value = viewDate;
  override.value = Object.hasOwn(exceptions, viewDate) ? (exceptions[viewDate] ? 'work' : 'off') : '';
  override.disabled = pending || !store;
  for (const block of blocks) {
    const section = byId(block.id);
    const current = block === active && viewDate === day.date;
    section.classList.toggle('active', current);
    if (current) section.setAttribute('aria-current', 'time');
    else section.removeAttribute('aria-current');
  }
  const target = alerts[0];
  warning.hidden = !target || !store;
  if (target) {
    const destination = taskBlock(blockProfiles[profile(target.date, exceptions)], target.task);
    const above = target.date < viewDate ||
      (target.date === viewDate && destination?.start < active?.start);
    const below = target.date > viewDate ||
      (target.date === viewDate && destination?.start > active?.start);
    const arrow = above ? '↑' : below ? '↓' : '→';
    warning.dataset.level = target.red ? 'red' : 'yellow';
    warning.textContent = arrow + ' ' + (target.red ? 'Röd' : 'Gul') + ' varning (' + alerts.length + ')';
    warning.title = target.task.title + ' · ' + target.date;
  }
}

function render() {
  if (viewDate !== renderedDate) renderSections();
  const shown = events.filter(event => event.date === viewDate);
  const state = checkState(shown);
  for (const { input, task } of controls.values()) {
    input.disabled = pending || !store || blockedTask(task);
    if (!task.children) input.checked = Boolean(state.get(task.id));
    else {
      const done = task.children.filter(child => state.get(child.id)).length;
      input.checked = done === task.children.length;
      input.indeterminate = done > 0 && !input.checked;
    }
  }
  for (const task of schedule(viewDate, exceptions).filter(candidate => candidate.children)) {
    const done = task.children.filter(child => state.get(child.id)).length;
    byId('group-' + task.id).querySelector('summary').textContent =
      'Delpunkter · ' + done + ' av ' + task.children.length + ' klara';
  }
  byId('events').replaceChildren(...shown.slice().reverse().map(event => {
    const row = document.createElement('li');
    const kind = event.kind === 'bulk' ? 'Samlad' : 'Individuell';
    row.textContent = timeLabel.format(new Date(event.at)) + ' · ' + kind +
      ' · ' + (event.checked ? 'Avbockad' : 'Ångrad') + ' · ' + event.title;
    return row;
  }));
  if (!shown.length) {
    const row = document.createElement('li');
    row.textContent = 'Inga ändringar för datumet.';
    byId('events').append(row);
  }
  updateClock();
}

async function refresh() {
  const sequence = ++request;
  const now = stockholm();
  const selected = viewDate === day.date ? now.date : viewDate;
  const historyStart = cleaningActivation && cleaningActivation.date < start ? cleaningActivation.date : start;
  const from = selected < historyStart ? selected : historyStart;
  const records = store ? await store.since(from) : [];
  if (sequence !== request) return;
  day = now;
  viewDate = selected;
  events = records;
  const beforeMarker = cleaningActivation && (now.date < cleaningActivation.date ||
    (now.date === cleaningActivation.date && now.minute < cleaningActivation.minute));
  cleaningBlocked = Boolean(activationProblem || beforeMarker);
  byId('recover-cleaning').hidden = !store || !recovery;
  byId('recover-cleaning').textContent = recovery?.kind === 'restore' ? 'Återställ starttid' : 'Aktivera rengöring';
  byId('cleaning-status').textContent = cleaningBlocked
    ? 'Munstycksrengöring: inmatning och varningar pausade. ' +
      (activationProblem || 'Kontrollera enhetens datum och tid.') : '';
  alerts = activeWarnings(start, day, events, exceptions, undefined, cleaningActivation, cleaningBlocked);
  render();
}

function fail() {
  status.textContent = 'Lokal lagring kunde inte läsas eller uppdateras.';
}

async function save(task, checked) {
  if (!store || pending || blockedTask(task)) return;
  const date = viewDate;
  pending = true;
  ++request;
  render();
  try {
    const now = new Date();
    if (date === day.date && stockholm(now).date !== date) {
      status.textContent = 'En ny dag har börjat. Kontrollera dagens lista.';
    } else {
      await store.append(checkEvent(date, task, checked, now));
      channel?.postMessage('changed');
      status.textContent = '';
    }
    await refresh();
  } catch {
    fail();
  } finally {
    pending = false;
    render();
    controls.get(task.id)?.input.focus({ preventScroll: true });
  }
}

async function showDate(date) {
  if (!date || pending) return;
  viewDate = date;
  await refresh();
}

datePicker.onchange = () => showDate(datePicker.value).catch(fail);
override.onchange = async () => {
  try {
    const updated = { ...exceptions };
    if (override.value) updated[viewDate] = override.value === 'work';
    else delete updated[viewDate];
    localStorage.setItem('cbm-rules-exceptions', JSON.stringify(updated));
    exceptions = updated;
    renderedDate = undefined;
    await refresh();
  } catch {
    fail();
  }
};
byId('current').onclick = async () => {
  if (pending) return;
  try {
    await showDate(stockholm().date);
    jump(displayBlock(blocks, day.minute)?.id, true);
  } catch {
    fail();
  }
};
warning.onclick = async () => {
  const target = alerts[0];
  if (!target || pending) return;
  try {
    await showDate(target.date);
    if (target.task.children) {
      byId('group-' + target.task.id).open = true;
      jump('item-' + target.task.id, true);
    } else jump(target.task.id, true);
  } catch {
    fail();
  }
};

async function readActivation(confirmation) {
  try {
    cleaningActivation = await store.cleaningActivation(stockholm(), confirmation);
    activationProblem = '';
    recovery = null;
  } catch (error) {
    cleaningActivation = undefined;
    recovery = error.plan ?? null;
    activationProblem = recovery?.kind === 'activate'
      ? (recovery.conflict ? 'Startuppgifterna motsäger varandra. ' : '') +
        'Den ursprungliga starttiden kan inte fastställas.'
      : 'Aktiveringsuppgifterna kunde inte verifieras.';
  }
  renderedDate = undefined;
  await refresh();
}

const recoveryButton = byId('recover-cleaning');
recoveryButton.onclick = async () => {
  if (pending || !store || !recovery) return;
  const now = stockholm();
  const restore = recovery.kind === 'restore';
  const point = restore ? recovery.point : { date: now.date, minute: now.minute };
  const display = value => value.date + ' ' + formatMinute(value.minute);
  const message = (restore ? '' : activationProblem + '\n') + 'Enhetens tid (Stockholm): ' + display(now) + '.\n' +
    (restore ? 'Återställ den sparade starttiden ' : 'Aktivera rengöringen från ') + display(point) +
    '? Rengöringstider före denna tid ger ingen varning. Åtgärden sparas i återställningshistoriken.';
  if (!window.confirm(message)) return;
  pending = true;
  recoveryButton.disabled = true;
  try {
    await readActivation({ kind: restore ? 'restore' : 'activate', point });
    if (!activationProblem) channel?.postMessage('activation');
  } catch { fail(); }
  finally { pending = false; recoveryButton.disabled = false; render(); }
};

function refreshWhenIdle() {
  if (!pending) refresh().catch(fail);
}

try {
  start = localStorage.getItem('cbm-rules-start') ?? day.date;
  localStorage.setItem('cbm-rules-start', start);
  exceptions = JSON.parse(localStorage.getItem('cbm-rules-exceptions') ?? '{}');
  renderedDate = undefined;
  store = await openStore();
  // Render the other series before committing a first activation.
  await refresh();
  await readActivation();
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('cbm-check-demo');
    channel.onmessage = event => {
      if (event.data === 'activation') readActivation().catch(fail);
      else refreshWhenIdle();
    };
  }
} catch {
  store = undefined;
  renderedDate = undefined;
  fail();
  render();
}
jump(displayBlock(blocks, day.minute)?.id);
setInterval(refreshWhenIdle, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshWhenIdle();
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    status.textContent = 'Offline-start kunde inte förberedas.';
  });
}
