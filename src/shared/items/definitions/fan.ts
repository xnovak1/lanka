import { boxesOverlap, type Box } from '../../simulation/collision.ts';
import { bodyBox } from '../../simulation/movement.ts';
import { FAN_REACH } from '../../simulation/tuning.ts';
import { facing } from '../facing.ts';
import type { ItemDefinition } from '../Item.ts';
import { onMap } from '../placing.ts';

/** Where a fan blows, in cells from its top left corner, unturned. It faces up, see `facing`. */
export const STREAM: Box = { x: 0, y: -FAN_REACH, width: 1, height: FAN_REACH };

export const fan: ItemDefinition = {
  name: 'Fan',
  description: 'Blows Players away.',
  category: 'helper',
  size: { width: 1, height: 1 },
  rotations: 4,
  isFirm: true,
  reach: [STREAM],
  solids: () => [{ x: 0, y: 0, width: 1, height: 1 }],
  affect(body, item) {
    if (!boxesOverlap(bodyBox(body), onMap(item, STREAM))) return body;
    const { x, y } = facing(item);
    const { wind = { x: 0, y: 0 } } = body;
    return { ...body, wind: { x: wind.x + x, y: wind.y + y } };
  },
};
