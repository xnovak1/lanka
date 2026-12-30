import type { Box } from '../simulation/collision.ts';

/**
 * Columns from the lower left to the upper right corner of a square, each one step higher than the one to
 * its left. They reach down to the bottom, or only as far as this thickness.
 */
export function staircase(size: number, steps: number, thickness = size): Box[] {
  const step = size / steps;
  return Array.from({ length: steps }, (_, index) => {
    const height = (index + 1) * step;
    return { x: index * step, y: size - height, width: step, height: Math.min(height, thickness) };
  });
}
