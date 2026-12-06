import test from 'node:test';
import assert from 'node:assert/strict';
import { blockLabel, blockProfiles, displayBlock, taskBlock } from '../time-blocks.mjs';
import { profile } from '../workdays.mjs';
import { schedule } from '../schedule.mjs';

for (const [name, lunch] of [['normal', [720, 756]], ['short', [726, 762]]]) {
  test(name + ' profile routes every work and break boundary', () => {
    const blocks = blockProfiles[name];
    assert.deepEqual(blocks.map(({ start, end }) => [start, end]),
      [[378, 480], [504, 625], [635, lunch[0]], [lunch[1], 865], [875, 930], [930, null]]);
    for (const [minute, block] of [
      [0, 1], [377, 1], [378, 1], [479, 1], [480, 2], [503, 2], [504, 2],
      [624, 2], [625, 3], [634, 3], [635, 3], [lunch[0] - 1, 3],
      [lunch[0], 4], [lunch[1] - 1, 4], [lunch[1], 4],
      [864, 4], [865, 5], [874, 5], [875, 5], [929, 5], [930, 6], [1439, 6],
    ]) {
      assert.equal(displayBlock(blocks, minute).id, 'block-' + block, String(minute));
    }
    assert.equal(blockLabel(blocks.at(-1)), '15:30–Kvällstid');
  });
}

test('calendar selects pre-holiday and Friday profiles, respecting saved exceptions', () => {
  assert.equal(profile('2026-12-24'), 'short');
  assert.equal(profile('2026-12-11'), 'short');
  assert.equal(profile('2026-12-24', { '2026-12-24': false }), 'off');
  assert.equal(profile('2026-12-06', { '2026-12-06': true }), 'normal');
  assert.equal(displayBlock(blockProfiles.off, 800), undefined);
});

test('placement is complete and uses existing occurrence IDs and warning times', () => {
  for (const date of ['2026-12-07', '2026-12-10', '2026-12-11']) {
    const blocks = blockProfiles[profile(date)];
    const tasks = schedule(date);
    assert.ok(tasks.every(task => taskBlock(blocks, task)));
    const round = tasks.find(task => task.id === 'round-plan-1');
    assert.equal(taskBlock(blocks, round).id, 'block-3');
    assert.equal(round.warning.yellow, 635);
    assert.equal(taskBlock(blocks, tasks.find(task => task.id === 'ufo-plan')).id, 'block-6');
  }
});
