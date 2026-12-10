import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration } from '../configuration.mjs';
import { schedule } from '../schedule.mjs';
import { activeWarnings } from '../rule-engine.mjs';
import { checkEvent, checkState, formatMinute } from '../checklist.mjs';
import { addDays, profile } from '../workdays.mjs';
import { blockProfiles, taskBlock } from '../time-blocks.mjs';

// Acceptance oracle: CBM document v0.15 section 6, D5 (2026-12-08).
// Do not generate these expectations from implementation arrays.
const expected = {
  normal: '07:30 09:00 10:00 11:00 12:00 13:30 14:30 15:30 16:30 17:30 18:30 19:30 20:30 21:30 22:30 23:00'.split(' '),
  short: '07:30 09:00 10:00 11:00 12:00 13:00 14:00 15:00 16:00 17:00 18:00'.split(' '),
};
const start = '2026-12-09';
const settings = { ...configuration, cleaning: { ...configuration.cleaning, effectiveDate: start } };
const cleaning = (date, exceptions, config = settings) => schedule(date, exceptions, config).filter(t => t.series === 'nozzle');
const warnings = (date, minute, events = [], exceptions, config = settings, from = '2026-12-06') => activeWarnings(from, { date, minute }, events, exceptions, config).filter(w => w.task.series === 'nozzle');
const check = (date, task, checked = true) => checkEvent(date, task, checked, new Date(date + 'T20:00:00Z'));
const find = (list, date, task) => list.find(w => w.date === date && w.task.id === task.id);

for (const [name, date] of [['normal', start], ['short', '2026-12-11']]) {
  test('CBM-CLEAN-01/02/05: exact confirmed ' + name + ' times, unique IDs and placement', () => {
    assert.deepEqual(configuration.cleaning.minutes[name].map(formatMinute), expected[name]);
    const tasks = cleaning(date);
    assert.deepEqual(tasks.map(t => formatMinute(t.minute)), expected[name]);
    assert.equal(new Set(tasks.map(t => t.id)).size, expected[name].length);
    assert.ok(tasks.every(t => t.id === 'nozzle-v1-' + t.minute));
    const expectedBlocks = name === 'normal'
      ? [1, 2, 2, 3, 4, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6]
      : [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 6];
    assert.deepEqual(tasks.map(t => taskBlock(blockProfiles[name], t)?.id),
      expectedBlocks.map(n => 'block-' + n));
  });
  test('CBM-CLEAN-03: all ' + name + ' thresholds, yellow only, independent completion', () => {
    const tasks = cleaning(date);
    for (const [index, task] of tasks.entries()) {
      assert.equal(task.warning.yellow, task.minute + 10);
      assert.equal(find(warnings(date, task.minute + 9), date, task), undefined);
      assert.equal(find(warnings(date, task.minute + 10), date, task).red, false);
      assert.equal(find(warnings(date, 1439), date, task).red, false);
      const event = check(date, task);
      assert.deepEqual([...checkState([event])], [[task.id, true]]);
      assert.equal(find(warnings(date, 1439, [event]), date, task), undefined);
      if (tasks[index + 1]) assert.equal(find(warnings(date, 1439, [event]), date, tasks[index + 1]).red, false);
    }
  });
}

test('CBM-CLEAN-02: pre-holiday, closed days, manual workday and shared-time IDs', () => {
  assert.deepEqual(cleaning('2026-12-24').map(t => formatMinute(t.minute)), expected.short);
  assert.deepEqual(cleaning('2026-12-25'), []);
  assert.deepEqual(cleaning('2026-12-12'), []);
  assert.deepEqual(cleaning(start, { [start]: false }), []);
  assert.deepEqual(cleaning('2026-12-12', { '2026-12-12': true }).map(t => formatMinute(t.minute)), expected.short);
  assert.equal(cleaning(start)[0].id, cleaning('2026-12-11')[0].id);
});

test('CBM-CLEAN-04: next check clears only prior occurrence; history and undo preserved', () => {
  const [first, second, third] = cleaning(start);
  const records = [check(start, second)];
  const before = structuredClone(records);
  assert.equal(find(warnings(start, second.minute + 10, records), start, first), undefined);
  assert.equal(checkState(records).has(first.id), false);
  assert.deepEqual(records, before);
  assert.equal(find(warnings(start, third.minute + 10, [check(start, third)]), start, first).red, false);
  records.push(check(start, second, false));
  assert.equal(find(warnings(start, second.minute + 10, records), start, first).red, false);
  assert.equal(checkState(records).get(second.id), false);
});

test('CBM-CLEAN-04: final Friday warning carries over weekend and clears by next workday', () => {
  const fri = '2026-12-11', mon = '2026-12-14';
  const last = cleaning(fri).at(-1);
  assert.equal(find(warnings('2026-12-13', 720), fri, last).red, false);
  const records = [check(mon, cleaning(mon)[0])];
  assert.equal(find(warnings(mon, 500, records), fri, last), undefined);
  assert.equal(checkState(records.filter(e => e.date === fri)).has(last.id), false);
});

test('activation is prospective: pre-activation schedule and warning history do not change', () => {
  const actualStart = configuration.cleaning.effectiveDate;
  const previous = addDays(actualStart, -1);
  assert.deepEqual(cleaning(previous, { [previous]: true }, configuration), []);
  assert.equal(warnings(previous, 1439, [], { [previous]: true }, configuration).length, 0);
  assert.deepEqual(cleaning(actualStart, { [actualStart]: true }, configuration).map(t => formatMinute(t.minute)), expected[profile(actualStart, { [actualStart]: true })]);
  assert.equal(configuration.effectiveDate, '2026-12-06');
  assert.equal(warnings(start, 1439).some(w => w.date < start), false);
  assert.equal(schedule('2026-12-07').filter(t => t.series === 'cbm-fill').length, 4);
});

test('legacy index-based cleaning records cannot satisfy new confirmed occurrences', () => {
  const first = cleaning(start)[0];
  const legacy = check(start, { id: 'nozzle-1', title: 'Munstycksrengöring' });
  const saved = [legacy, check('2026-12-08', { id: 'cbm-sheet', title: 'Fylla i CBM' })];
  const before = structuredClone(saved);
  assert.equal(find(warnings(start, first.minute + 10, saved), start, first).red, false);
  assert.equal(checkState(saved).has(first.id), false);
  assert.deepEqual(saved, before);
});
