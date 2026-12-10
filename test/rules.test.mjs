import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEvent, checkState } from '../checklist.mjs';
import { activeWarnings } from '../rule-engine.mjs';
import { configuration } from '../configuration.mjs';
import { schedule } from '../schedule.mjs';
import { adjacentWorkday, holiday, profile } from '../workdays.mjs';

const mon = '2026-12-07';
const tue = '2026-12-08';
const find = (date, prefix, exceptions) => schedule(date, exceptions).find(task => task.id.startsWith(prefix));
const checked = (date, task) => checkEvent(date, task, true);
const alerts = (date, minute, events = [], exceptions) => activeWarnings(mon, { date, minute }, events, exceptions);
const forTask = (result, id) => result.find(item => item.task.id === id);

test('fixed warning thresholds, independent checks and carry across dates', () => {
  assert.equal(forTask(alerts(mon, 409), 'mona'), undefined);
  assert.equal(forTask(alerts(mon, 410), 'mona').red, false);
  assert.equal(forTask(alerts(mon, 504), 'mona').red, true);
  const records = [checked(tue, find(tue, 'mona'))];
  assert.equal(forTask(alerts(tue, 504, records), 'mona').date, mon);
  records.push(checked(mon, find(mon, 'mona')));
  assert.equal(forTask(alerts(tue, 504, records), 'mona'), undefined);
  assert.equal(forTask(alerts(tue, 504, records), 'colour-order').red, true);
});

test('completion of the next cleaning closes the preceding warning without checking it', () => {
  const fixture = { ...configuration, cleaning: {
    ...configuration.cleaning, effectiveDate: mon, minutes: { normal: [452, 530], short: [455, 532] },
  } };
  const [first, second] = schedule(mon, undefined, fixture).filter(task => task.series === 'nozzle');
  const at = (minute, events = []) => activeWarnings(mon, { date: mon, minute }, events, undefined, fixture);
  const records = [checked(mon, second)];
  assert.equal(forTask(at(first.minute + 9), first.id), undefined);
  assert.equal(forTask(at(first.minute + 10), first.id).red, false);
  assert.equal(forTask(at(second.minute, records), first.id), undefined);
  assert.equal(checkState(records).has(first.id), false);
});

test('break reminders expire without recording completion and lunch is absent on short days', () => {
  assert.equal(forTask(alerts(mon, 450), 'break-am').red, false);
  assert.equal(forTask(alerts(mon, 480), 'break-am'), undefined);
  assert.equal(forTask(alerts(tue, 0), 'break-am'), undefined);
  assert.equal(find('2026-12-11', 'break-lunch'), undefined);
});

test('rotation accepts a group confirmation on the next working day', () => {
  const round = find(mon, 'round-plan');
  const closed = { [tue]: false };
  const wed = '2026-12-09';
  assert.equal(round.children, undefined);
  assert.equal(forTask(alerts(mon, 635, []), round.id).red, false);
  assert.equal(forTask(alerts(wed, 635, [], closed).filter(item => item.date === mon), round.id).red, true);
  const record = checked(wed, find(wed, 'round-plan', closed));
  assert.equal(record.kind, 'bulk');
  assert.equal(forTask(alerts(wed, 635, [record], closed), round.id), undefined);
});

test('weekly move and escalation follow working days, with no eye-wash bulk shortcut', () => {
  const wed = '2026-12-09';
  const thu = '2026-12-10';
  const fri = '2026-12-11';
  const nextMon = '2026-12-14';
  const exceptions = { [mon]: false, [thu]: false, [fri]: false };
  const eye = find(tue, 'eyewash', exceptions);
  const inventory = find(wed, 'inventory', exceptions);
  const oil = find(wed, 'oil-cups', exceptions);
  assert.equal(eye.children.length, 2);
  assert.equal(eye.bulk, undefined);
  assert.equal(forTask(alerts(tue, 756, [checked(tue, eye.children[0])], exceptions), eye.id).red, false);
  assert.equal(forTask(alerts(wed, 390, [], exceptions), eye.id).red, true);
  assert.equal(forTask(alerts(wed, 840, [], exceptions), inventory.id).red, false);
  assert.equal(forTask(alerts(wed, 1000, [], exceptions), oil.id), undefined);
  assert.equal(forTask(alerts(nextMon, 720, [], exceptions), inventory.id).red, true);
  assert.equal(forTask(alerts(nextMon, 720, [], exceptions), oil.id).red, false);
});

test('Swedish holidays, dates before holidays and manual exceptions', () => {
  for (const date of ['2026-04-03', '2026-04-06', '2026-05-14', '2026-06-20', '2026-10-31']) {
    assert.equal(holiday(date), true);
  }
  assert.equal(profile('2026-04-02'), 'short');
  assert.equal(adjacentWorkday('2026-04-02', 1), '2026-04-07');
  assert.equal(adjacentWorkday('2026-04-02', 1, { '2026-04-03': true }), '2026-04-03');
});

test('four CBM occurrences warn at their own minute and only in yellow on both profiles', () => {
  for (const date of [mon, '2026-12-11']) {
    const tasks = schedule(date).filter(task => task.series === 'cbm-fill');
    assert.deepEqual(tasks.map(task => task.warning.yellow), [440, 620, 780, 860]);
    assert.deepEqual(tasks.map(task => task.displayBlock), ['block-1', 'block-2', 'block-3', 'block-4']);
    for (const { id, warning } of tasks) {
      const at = minute => forTask(alerts(date, minute).filter(item => item.date === date), id);
      assert.equal(at(warning.yellow - 1), undefined);
      assert.equal(at(warning.yellow).red, false);
      assert.equal(at(1439).red, false);
    }
  }
});

test('a later CBM check clears skipped slots and leaves earlier check history untouched', () => {
  const tasks = schedule(mon).filter(task => task.series === 'cbm-fill');
  const legacy = { id: 'cbm-sheet', title: 'Fylla i CBM arket (CBM1)' };
  const events = [checked(mon, legacy), checked(mon, tasks[2])];
  const original = structuredClone(events);
  const remaining = alerts(mon, 900, events).filter(item => item.task.series === 'cbm-fill');
  assert.deepEqual(remaining.map(item => item.task.id), ['cbm-fill-4']);
  assert.deepEqual(events, original);
  assert.deepEqual([...checkState(events)], [['cbm-sheet', true], ['cbm-fill-3', true]]);
});

test('the fourth CBM warning carries across a weekend and clears on the next working day', () => {
  const fri = '2026-12-11';
  const nextMon = '2026-12-14';
  const cbm4 = find(fri, 'cbm-fill-4');
  assert.equal(alerts('2026-12-13', 900).find(item => item.date === fri && item.task.id === cbm4.id).red, false);
  const events = [checked(nextMon, find(nextMon, 'cbm-fill-1'))];
  assert.equal(alerts(nextMon, 500, events).some(item => item.date === fri && item.task.id === cbm4.id), false);
  assert.equal(checkState(events.filter(event => event.date === fri)).has(cbm4.id), false);
  assert.equal(find('2026-12-04', 'cbm-fill'), undefined);
});

test('unconfirmed cleaning schedules are visible without generating demo times or warnings', () => {
  const fixture = { ...configuration, cleaning: {
    ...configuration.cleaning, effectiveDate: mon, minutes: { normal: [], short: [] },
  } };
  for (const date of [mon, '2026-12-11']) {
    const cleaning = schedule(date, undefined, fixture).filter(task => task.id.startsWith('nozzle'));
    assert.deepEqual(cleaning.map(task => task.id), ['nozzle']);
    assert.equal(cleaning[0].unconfigured, true);
    assert.equal(cleaning[0].minute, undefined);
    assert.equal(activeWarnings(mon, { date, minute: 1439 }, [], undefined, fixture).some(item => item.task.id.startsWith('nozzle')), false);
    assert.equal(schedule(date).some(task => task.children?.some(child => child.id.startsWith('round-demo'))), false);
  }
});

test('regulator warnings clear at the next matching check, unlike the safety confirmation', () => {
  for (const [id, yellow, red] of [['regulator-1', 420, 504], ['regulator-3', 780, 875]]) {
    assert.equal(forTask(alerts(mon, yellow - 1), id), undefined);
    assert.equal(forTask(alerts(mon, yellow), id).red, false);
    assert.equal(forTask(alerts(mon, red), id).red, true);
    const records = [checked(tue, find(tue, id)), checked(tue, find(tue, 'safety-check'))];
    const previous = alerts(tue, 900, records).filter(item => item.date === mon);
    assert.equal(forTask(previous, id), undefined);
    assert.equal(forTask(previous, 'safety-check').red, true);
  }
});
