import { boxesOverlap, type Box } from '../simulation/collision.ts';
import { bodyBox, type Body } from '../simulation/movement.ts';
import type { Cell } from './Item.ts';
import { footprint, type Placement } from './placing.ts';

/** The part that takes in whoever touches it, in cells from the top left corner. */
const CORE: Box = { x: 0.3, y: 0.2, width: 0.4, height: 1.6 };

/** A portal that is linked, and where the other one is. */
export interface PortalEnd {
  readonly at: Box;
  readonly exit: Cell;
}

/**
 * Links every portal that leads nowhere with the next one like it, in the order they were placed, whoever
 * owns them. Those that are linked stay so, until one of them is gone.
 */
export function linkPortals<Part extends Placement>(items: readonly Part[]): Part[] {
  const portals = items.filter(({ type }) => type === 'portal');
  const isLinked = ({ exit }: Part) => exit && portals.some(({ x, y }) => x === exit.x && y === exit.y);
  const waiting = portals.filter((item) => !isLinked(item));
  return items.map((item) => {
    const index = waiting.indexOf(item);
    if (index === -1) return item;
    const { exit: _, ...alone } = item;
    // The first with the second, the third with the fourth, and so on.
    const other = waiting[index % 2 === 0 ? index + 1 : index - 1];
    return (other ? { ...alone, exit: { x: other.x, y: other.y } } : alone) as Part;
  });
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
