import { boxesOverlap, type Box } from '../simulation/collision.ts';
import { bodyBox, type Body } from '../simulation/movement.ts';
import type { Cell } from './Item.ts';
import { footprint, type Placement } from './placing.ts';

/** The part that takes in whoever touches it, in cells from the top left corner. */
const CORE: Box = { x: 0.3, y: 0.2, width: 0.4, height: 1.6 };

/** One end of a pair of portals, and where the other is. */
export interface PortalEnd {
  readonly at: Box;
  readonly exit: Cell;
}

export function portalEnds(items: readonly Placement[]): PortalEnd[] {
  return items.flatMap((item) => (item.exit ? [{ at: footprint(item), exit: item.exit }] : []));
}

/**
 * Takes a body that has just touched a portal to the other end, at the same speed. Whoever comes out has to
 * leave that end before either works again for them. `wasInPortal` is from before the step.
 */
export function warp(body: Body, ends: readonly PortalEnd[], wasInPortal: boolean): Body {
  const box = bodyBox(body);
  const end = ends.find(({ at }) => boxesOverlap(box, { ...CORE, x: at.x + CORE.x, y: at.y + CORE.y }));
  if (!end) return body;
  if (wasInPortal) return { ...body, inPortal: true };
  const { at, exit } = end;
  // Completely within the cells of the other end, because those are known to be free.
  const feet = Math.min(at.height, Math.max(box.height, body.y - at.y));
  return { ...body, x: exit.x + at.width / 2, y: exit.y + feet, grounded: false, slidingOn: 0, inPortal: true };
}
