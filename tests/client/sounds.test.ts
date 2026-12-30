import { expect, test } from 'vitest';
import { samplesOf, SOUND_NAMES } from '../../src/client/sound/sounds.ts';

test.each(SOUND_NAMES)('%s is short, can be heard, and begins and ends without a click', (name) => {
  const samples = samplesOf(name, 48_000);
  const peak = samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
  expect(samples.every(Number.isFinite)).toBe(true);
  expect(samples.length).toBeLessThanOrEqual(48_000);
  expect(peak).toBeGreaterThan(0.05);
  expect(peak).toBeLessThan(0.9);
  expect(samples[0]).toBeCloseTo(0);
  expect(samples.at(-1)).toBeCloseTo(0);
});
