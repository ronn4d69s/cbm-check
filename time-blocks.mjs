import { formatMinute } from './checklist.mjs';

const morning = [
  { id: 'block-1', start: 378, end: 480 },
  { id: 'block-2', start: 504, end: 625 },
];
const evening = [
  { id: 'block-5', start: 875, end: 930 },
  { id: 'block-6', start: 930, end: null },
];

export const blockProfiles = {
  normal: [
    ...morning,
    { id: 'block-3', start: 635, end: 720 },
    { id: 'block-4', start: 756, end: 865 },
    ...evening,
  ],
  short: [
    ...morning,
    { id: 'block-3', start: 635, end: 726 },
    { id: 'block-4', start: 762, end: 865 },
    ...evening,
  ],
  off: [],
};

export function displayBlock(blocks, minute) {
  return blocks.find(block => block.end === null || minute < block.end);
}

export function blockLabel(block) {
  return formatMinute(block.start) + '–' +
    (block.end === null ? 'Kvällstid' : formatMinute(block.end));
}

// Demo placement only. Warning evaluation uses the original task definition.
const untimedBlocks = {
  'ufo-trailer': 'block-4',
  'ufo-plan': 'block-6',
};

export function taskBlock(blocks, task) {
  if (task.displayBlock) return blocks.find(block => block.id === task.displayBlock);
  const minute = task.minute ?? task.warning?.yellow;
  if (minute !== undefined) return displayBlock(blocks, minute);
  return blocks.find(block => block.id === (untimedBlocks[task.id] ?? 'block-4'));
}
