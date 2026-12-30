import { standsOn } from '../../simulation/carrying.ts';
import { bodyBox, type Side } from '../../simulation/movement.ts';
import { isBeside } from '../coatings.ts';
import { facing } from '../facing.ts';
import type { ItemDefinition, PlacedItem, Rotation } from '../Item.ts';
import { footprint } from '../placing.ts';

const SIZE = { width: 3, height: 1 };

/** Runs to the right while unturned. On its end, it carries whoever clings to either side up or down. */
export const conveyorBelt: ItemDefinition = {
  name: 'Conveyor Belt',
  description: 'Carries you along, or up a wall on its end.',
  category: 'platform',
  size: SIZE,
  rotations: 4,
  isFirm: true,
  solids: () => [{ x: 0, y: 0, ...SIZE }],
  affect(body, item) {
    const { x, y } = beltDirection(item);
    const belt = footprint(item);
    if (x !== 0) return standsOn(body, belt) ? { ...body, belt: (body.belt ?? 0) + x } : body;
    const box = bodyBox(body);
    const side = ([-1, 1] as const).find((wall) =>
      isBeside(box, wall, { ...belt, x: wall > 0 ? belt.x : belt.x + belt.width }),
    );
    return side ? { ...body, wallBelts: [...(body.wallBelts ?? []), { side, y: y as Side }] } : body;
  },
};

function beltDirection({ rotation }: PlacedItem) {
  return facing({ rotation: ((rotation + 1) % 4) as Rotation });
}
