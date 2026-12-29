import { boxesOverlap, type Box } from '../../simulation/collision.ts';
import type { GameMap } from '../../simulation/GameMap.ts';
import { STREAM } from '../definitions/fan.ts';
import { fireAt } from '../definitions/fireplace.ts';
import { facing } from '../facing.ts';
import { footprint, onMap, type Placement } from '../placing.ts';
import type { ComboDefinition } from './Combo.ts';

/** How much of the stream's width the flames fill. */
const FLAME_WIDTH = 0.7;

/** The fan blows the flames as far as its stream reaches, whenever the fire burns. */
export const flamethrower: ComboDefinition = {
  name: 'Flamethrower',
  parts: ['fan', 'fireplace'],
  danger: ([fan], map, step) => (fireAt(step) === 'burning' ? [flames(fan, map)] : []),
};

function flames(fan: Placement, map: GameMap): Box {
  const length = flameLength(fan, map);
  return onMap(fan, { x: (1 - FLAME_WIDTH) / 2, y: -length, width: FLAME_WIDTH, height: length });
}

/** How many cells the flames reach from the fan. They stop at the edge of a Safe Zone. */
export function flameLength(fan: Placement, { safeZones }: GameMap): number {
  const stream = onMap(fan, STREAM);
  const gaps = safeZones.filter((zone) => boxesOverlap(stream, zone)).map((zone) => gapTo(zone, fan));
  return Math.min(STREAM.height, ...gaps);
}

/** The distance from a fan to something that it blows at. */
function gapTo(target: Box, fan: Placement): number {
  const from = footprint(fan);
  const { x, y } = facing(fan);
  if (x !== 0) return x > 0 ? target.x - (from.x + from.width) : from.x - (target.x + target.width);
  return y > 0 ? target.y - (from.y + from.height) : from.y - (target.y + target.height);
}
