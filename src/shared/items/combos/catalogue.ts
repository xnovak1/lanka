import type { Box } from '../../simulation/collision.ts';
import { footprint, type Placement } from '../placing.ts';
import type { ComboDefinition, Parts } from './Combo.ts';
import { flamethrower } from './flamethrower.ts';

/** Every type of Combo. Each also needs a drawing in `client/game/items/comboDrawings.ts`. */
export const COMBOS = {
  flamethrower,
} satisfies Record<string, ComboDefinition>;

export type ComboType = keyof typeof COMBOS;

/** Two Items on the Map that form a Combo. */
export interface Combo<Part extends Placement = Placement> {
  readonly type: ComboType;
  readonly parts: Parts<Part>;
}

/**
 * All Combos among these Items, in the order in which they were completed. An Item belongs to one with
 * each of its neighbours that it matches.
 */
export function findCombos<Part extends Placement>(items: readonly Part[]): Combo<Part>[] {
  return items.flatMap((item, index) =>
    items
      .slice(0, index)
      .filter((earlier) => shareEdge(footprint(earlier), footprint(item)))
      .flatMap((earlier) => combosOf(earlier, item)),
  );
}

function combosOf<Part extends Placement>(a: Part, b: Part): Combo<Part>[] {
  return (Object.keys(COMBOS) as ComboType[]).flatMap((type) => {
    const [first, second] = COMBOS[type].parts;
    if (a.type === first && b.type === second) return [{ type, parts: [a, b] as const }];
    if (b.type === first && a.type === second) return [{ type, parts: [b, a] as const }];
    return [];
  });
}

/** Whether two areas made of whole cells lie side by side. Touching at a corner is not enough. */
function shareEdge(a: Box, b: Box): boolean {
  const gapX = Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width);
  const gapY = Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height);
  return (gapX === 0 && gapY < 0) || (gapY === 0 && gapX < 0);
}
