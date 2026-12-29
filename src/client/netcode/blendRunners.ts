import type { Runner } from '../../shared/simulation/run.ts';

export interface Position {
  readonly x: number;
  readonly y: number;
}

/** Moving further than this between two states, in cells, means starting somewhere else. */
const MAX_BLENDED = 3;

/** A Runner part of the way, from 0 to 1, between two states. */
export function blendRunners(from: Runner, to: Runner, progress: number): Runner {
  const dx = to.body.x - from.body.x;
  const dy = to.body.y - from.body.y;
  if (progress >= 1 || Math.hypot(dx, dy) > MAX_BLENDED) return to;
  const { x, y } = from.body;
  return { ...to, body: { ...to.body, x: x + dx * progress, y: y + dy * progress } };
}
