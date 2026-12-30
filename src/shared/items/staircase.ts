import type { Box } from '../simulation/collision.ts';

/** Columns that fill the lower right half of a square, each one step higher than the one to its left. */
export function staircase(size: number, steps: number): Box[] {
  const step = size / steps;
  return Array.from({ length: steps }, (_, index) => {
    const height = (index + 1) * step;
    return { x: index * step, y: size - height, width: step, height };
  });
}
