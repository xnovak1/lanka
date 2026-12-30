import { expect, test } from 'vitest';
import { AimSender } from '../../src/client/netcode/AimSender.ts';
import type { Aim } from '../../src/shared/protocol.ts';

const at = (x: number): Aim => ({ type: 'plank', x, y: 2, rotation: 0 });

test('an Aim is only sent when it changes', () => {
  const sent: (Aim | undefined)[] = [];
  const sender = new AimSender((aim) => sent.push(aim));
  const aims = [undefined, at(1), at(1), { ...at(1), rotation: 1 as const }, undefined, undefined];
  aims.forEach((aim, index) => sender.update(aim, index * 1000));
  expect(sent).toEqual([at(1), { ...at(1), rotation: 1 }, undefined]);
});

test('a fast mouse sends at most 20 Aims a second, and always the last one', () => {
  const sent: (Aim | undefined)[] = [];
  const sender = new AimSender((aim) => sent.push(aim));
  // One second at 200 frames per second, and then the mouse rests.
  for (let frame = 0; frame < 220; frame++) sender.update(at(Math.min(frame, 199)), frame * 5);
  expect(sent.length).toBeLessThanOrEqual(22);
  expect(sent.length).toBeGreaterThan(15);
  expect(sent.at(-1)).toEqual(at(199));
});
