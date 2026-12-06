import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEvent, checkState } from '../checklist.mjs';
import { activeWarnings } from '../rule-engine.mjs';
import { schedule } from '../schedule.mjs';
import { adjacentWorkday, holiday, profile } from '../workdays.mjs';

const mon = '2026-12-07';
const tue = '2026-12-08';
const find = (date, prefix, exceptions) => schedule(date, exceptions).find(task => task.id.startsWith(prefix));
const checked = (date, task) => checkEvent(date, task, true);
const alerts = (date, minute, events = [], exceptions) => activeWarnings(mon, { date, minute }, events, exceptions);
const forTask = (result, id) => result.find(item => item.task.id === id);

test('fixed warning thresholds, independent checks and carry across dates', () => {
  assert.equal(forTask(alerts(mon, 356), 'mona'), undefined);
  assert.equal(forTask(alerts(mon, 357), 'mona').red, false);
  assert.equal(forTask(alerts(mon, 419), 'mona').red, true);
  const records = [checked(tue, find(tue, 'mona'))];
  assert.equal(forTask(alerts(tue, 420, records), 'mona').date, mon);
  records.push(checked(mon, find(mon, 'mona')));
  assert.equal(forTask(alerts(tue, 420, records), 'mona'), undefined);
  assert.equal(forTask(alerts(tue, 420, records), 'colour-order').red, true);
});

test('completion of the next cleaning closes the preceding warning without checking it', () => {
  const first = find(mon, 'nozzle-1');
  const second = find(mon, 'nozzle-2');
  const records = [checked(mon, second)];
  assert.equal(forTask(alerts(mon, first.minute + 9), first.id), undefined);
  assert.equal(forTask(alerts(mon, first.minute + 10), first.id).red, false);
  assert.equal(forTask(alerts(mon, second.minute, records), first.id), undefined);
  assert.equal(checkState(records).has(first.id), false);
});

test('break reminders expire without recording completion and lunch is absent on short days', () => {
  assert.equal(forTask(alerts(mon, 401), 'break-am').red, false);
  assert.equal(forTask(alerts(mon, 428), 'break-am'), undefined);
  assert.equal(forTask(alerts(tue, 0), 'break-am'), undefined);
  assert.equal(find('2026-12-11', 'break-lunch'), undefined);
});

test('rounding is cleared by all children or one bulk check on the next workday', () => {
  const round = find(mon, 'round-plan');
  const closed = { [tue]: false };
  const wed = '2026-12-09';
  assert.equal(forTask(alerts(mon, 583, [checked(mon, round.children[0])]), round.id).red, false);
  assert.equal(forTask(alerts(wed, 583, [], closed).filter(item => item.date === mon), round.id).red, true);
  const record = checked(wed, find(wed, 'round-plan', closed));
  assert.equal(record.kind, 'bulk');
  assert.equal(forTask(alerts(wed, 583, [record], closed), round.id), undefined);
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
  assert.equal(forTask(alerts(tue, 702, [checked(tue, eye.children[0])], exceptions), eye.id).red, false);
  assert.equal(forTask(alerts(wed, 389, [], exceptions), eye.id).red, true);
  assert.equal(forTask(alerts(wed, 812, [], exceptions), inventory.id).red, false);
  assert.equal(forTask(alerts(wed, 1000, [], exceptions), oil.id), undefined);
  assert.equal(forTask(alerts(nextMon, 716, [], exceptions), inventory.id).red, true);
  assert.equal(forTask(alerts(nextMon, 716, [], exceptions), oil.id).red, false);
});

test('Swedish holidays, dates before holidays and manual exceptions', () => {
  for (const date of ['2026-04-03', '2026-04-06', '2026-05-14', '2026-06-20', '2026-10-31']) {
    assert.equal(holiday(date), true);
  }
  assert.equal(profile('2026-04-02'), 'short');
  assert.equal(adjacentWorkday('2026-04-02', 1), '2026-04-07');
  assert.equal(adjacentWorkday('2026-04-02', 1, { '2026-04-03': true }), '2026-04-03');
});
