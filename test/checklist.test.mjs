import test from 'node:test';
import assert from 'node:assert/strict';
import { stockholm } from '../calendar.mjs';
import { checkEvent, checkState } from '../checklist.mjs';
import { blocks, currentBlock } from './fixtures/synthetic-checklist.mjs';
import { demoWarning } from './fixtures/demo-warning.mjs';

test('Stockholm date rolls over independent of UTC and follows DST', () => {
  assert.equal(stockholm(new Date('2026-12-06T23:00:00Z')).date, '2026-12-07');
  assert.equal(stockholm(new Date('2026-03-29T00:59:00Z')).minute, 119);
  assert.equal(stockholm(new Date('2026-03-29T01:00:00Z')).minute, 180);
});
test('time blocks cover every minute with exclusive end boundaries', () => {
  for (let minute = 0; minute < 1440; minute++) {
    assert.equal(blocks.filter(block => block.start <= minute && minute < block.end).length, 1);
  }
  assert.equal(currentBlock(366).id, 'a');
  assert.equal(currentBlock(367).id, 'b');
});
test('individual and bulk checks retain distinct history and allow undo', () => {
  const round = blocks[1].tasks[1];
  const event = (task, checked) => checkEvent('2026-12-06', task, checked);
  const individual = event(round.children[0], true);
  const bulk = event(round, true);
  assert.equal(individual.kind, 'individual');
  assert.equal(bulk.kind, 'bulk');
  assert.equal(bulk.targets.length, 3);
  assert.equal(demoWarning(checkState([individual])).target, 'route-2');
  assert.equal(demoWarning(checkState([individual, bulk])), null);
  assert.equal(demoWarning(checkState([individual, bulk, event(round.children[1], false)])).target, 'route-2');
});
