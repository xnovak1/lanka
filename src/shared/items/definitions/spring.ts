import { boxesOverlap, type Box } from '../../simulation/collision.ts';
import { bodyBox, type Body } from '../../simulation/movement.ts';
import { SPRING_SPEED } from '../../simulation/tuning.ts';
import { facing } from '../facing.ts';
import type { ItemDefinition, PlacedItem } from '../Item.ts';
import { onMap } from '../placing.ts';

const COIL: Box = { x: 0.1, y: 0.3, width: 0.8, height: 0.7 };

/** Remembers the step in which somebody last touched it, or null. */
export const spring: ItemDefinition<number | null> = {
  name: 'Spring',
  description: 'Launches whoever touches it.',
  category: 'helper',
  size: { width: 1, height: 1 },
  rotations: 4,
  affect(body, item) {
    if (!touches(body, item)) return body;
    const { x, y } = facing(item);
    // Off the ground, so that a jump at the same moment doesn't replace the launch.
    if (x !== 0) return { ...body, vx: x * SPRING_SPEED, grounded: false };
    return { ...body, vy: y * SPRING_SPEED, grounded: false, launched: y < 0 };
  },
  startState: null,
  nextState: (bodies, item, { step, state }) => (bodies.some((body) => touches(body, item)) ? step : state),
};

function touches(body: Body, item: PlacedItem): boolean {
  return boxesOverlap(bodyBox(body), onMap(item, COIL));
}
