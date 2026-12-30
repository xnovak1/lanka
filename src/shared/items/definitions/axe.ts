import { AXE_SECONDS, STEPS_PER_SECOND } from '../../simulation/tuning.ts';
import { backAndForth } from '../backAndForth.ts';
import type { ItemDefinition } from '../Item.ts';

/** Where the handle hangs from the block, in cells. */
export const AXE_PIVOT = { x: 0.5, y: 1 } as const;
/** How many cells below that the middle of the head is, while the axe hangs straight down. */
export const AXE_LENGTH = 3.2;
/** The sine of the angle at which it turns around, about 53 degrees. */
const WIDEST = 0.8;

/** Half the side of each of the deadly squares, which lie inside the head. */
const EDGE = 0.3;
/** Where their middles are along the head, from one edge to the other. */
const ALONG_HEAD = [-0.6, 0, 0.6];

/** How long the axe takes from one side to the other. */
export const AXE_SWING_STEPS = AXE_SECONDS * STEPS_PER_SECOND;

/** The sine and cosine of its angle, which is 0 while it hangs straight down, and grows to the right. */
export function axeAngle(step: number): { sin: number; cos: number } {
  const sin = WIDEST * (2 * backAndForth(step, AXE_SECONDS) - 1);
  // Unlike `Math.cos`, a square root is the same in every browser.
  return { sin, cos: Math.sqrt(1 - sin * sin) };
}

/** Only the head kills, so Players can jump over it below the block, or stand on the block. */
export const axe: ItemDefinition = {
  name: 'Axe',
  description: 'Swings below a block. Jump over it!',
  category: 'trap',
  size: { width: 1, height: 1 },
  rotations: 1,
  isFirm: true,
  reach: [{ x: -3, y: 1, width: 7, height: 4 }],
  solids: () => [{ x: 0, y: 0, width: 1, height: 1 }],
  danger({ step }) {
    const { sin, cos } = axeAngle(step);
    return ALONG_HEAD.map((along) => ({
      x: AXE_PIVOT.x + AXE_LENGTH * sin + along * cos - EDGE,
      y: AXE_PIVOT.y + AXE_LENGTH * cos - along * sin - EDGE,
      width: 2 * EDGE,
      height: 2 * EDGE,
    }));
  },
};
