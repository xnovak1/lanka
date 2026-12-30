import type { Buttons } from './buttons.ts';
import { isFree, moveBox, type Box, type Move } from './collision.ts';
import {
  AIR_ACCELERATION,
  BELT_SPEED,
  BODY_HEIGHT,
  BODY_WIDTH,
  CRAWL_SPEED,
  CROUCHED_GRAVITY,
  CROUCHED_HEIGHT,
  CROUCHED_MAX_FALL_SPEED,
  FAN_LIFT,
  FAN_RISE_SPEED,
  FAN_SPEED,
  GRAVITY,
  GROUND_ACCELERATION,
  HONEY_JUMP_SPEED,
  HONEY_SLIDE_SPEED,
  HONEY_SLOWDOWN,
  HONEY_WALL_JUMP_PUSH,
  HONEY_WALL_JUMP_SPEED,
  ICE_ACCELERATION,
  JUMP_SPEED,
  MAX_FALL_SPEED,
  RELEASED_JUMP_SPEED,
  RUN_SPEED,
  STEP_SECONDS,
  STEP_UP,
  WALL_JUMP_PUSH,
  WALL_JUMP_SPEED,
  WALL_REACH,
  WALL_SLIDE_SPEED,
} from './tuning.ts';

/** A direction along the x axis: left, neither or right. */
export type Side = -1 | 0 | 1;

/** A Player's character in motion. Everything the next step depends on is in here. */
export interface Body {
  /** The middle of the feet, in cells. */
  readonly x: number;
  readonly y: number;
  /** Cells per second. */
  readonly vx: number;
  readonly vy: number;
  readonly grounded: boolean;
  /** Low on the ground, or tucked in to fall faster. */
  readonly crouched: boolean;
  /** Where the wall is that the Player is sliding down, or 0. */
  readonly slidingOn: Side;
  /** Whether jump was held in the last step, because only a new press jumps. */
  readonly jumpHeld: boolean;
  /** Rising from a spring, which letting go of jump doesn't slow down. */
  readonly launched: boolean;
  /** Has come through a portal and is still in it, or has not left one since. */
  readonly inPortal?: boolean;

  // Items set these for the one step they are about to change. They are gone after it.
  /** How many more fans blow right than left, and down than up. */
  readonly wind?: { readonly x: number; readonly y: number };
  /** Standing on something without grip. */
  readonly slippery?: boolean;
  /** The sides with a wall without grip, which nobody can hold on to or jump off. */
  readonly icyWalls?: readonly Side[];
  /** Standing in honey. */
  readonly sticky?: boolean;
  /** The sides with honey on the wall. */
  readonly stickyWalls?: readonly Side[];
  /** How many more conveyor belts below the Player run right than left. */
  readonly belt?: number;
  /** Conveyor belts beside the Player that run up or down. */
  readonly wallBelts?: readonly { readonly side: Side; readonly y: Side }[];
}

export function bodyAt(x: number, y: number): Body {
  const still = { vx: 0, vy: 0, grounded: false, crouched: false, slidingOn: 0, jumpHeld: false } as const;
  return { x, y, ...still, launched: false };
}

/** The space a body takes up. */
export function bodyBox({ x, y, crouched }: Body): Box {
  const height = crouched ? CROUCHED_HEIGHT : BODY_HEIGHT;
  return { x: x - BODY_WIDTH / 2, y: y - height, width: BODY_WIDTH, height };
}

/** Moves a body by one step. */
export function stepBody(body: Body, buttons: Buttons, solids: readonly Box[]): Body {
  const crouched = buttons.crouch || (body.crouched && !hasRoomToStand(body, solids));
  const box = bodyBox({ ...body, crouched });
  const direction = (Number(buttons.right) - Number(buttons.left)) as Side;
  const speed = (crouched && body.grounded ? CRAWL_SPEED : RUN_SPEED) * (body.sticky ? HONEY_SLOWDOWN : 1);
  const groundAcceleration = body.slippery ? ICE_ACCELERATION : GROUND_ACCELERATION;
  const acceleration = body.grounded ? groundAcceleration : AIR_ACCELERATION;
  // Several fans blow no harder than one, so that a Player can always run against them.
  const windX = Math.sign(body.wind?.x ?? 0);
  const windY = Math.sign(body.wind?.y ?? 0);
  const wall = body.grounded ? 0 : wallBeside(box, direction, solids, body.icyWalls);
  const isWallSticky = body.stickyWalls?.includes(wall) ?? false;
  const carried = windX * FAN_SPEED + Math.sign(body.belt ?? 0) * BELT_SPEED;

  let vx = approach(body.vx, direction * speed + carried, acceleration * STEP_SECONDS);
  let vy = body.vy;
  if (buttons.jump && !body.jumpHeld) {
    if (body.grounded) {
      vy = body.sticky ? -HONEY_JUMP_SPEED : -JUMP_SPEED;
    } else if (wall !== 0) {
      vx = -wall * (isWallSticky ? HONEY_WALL_JUMP_PUSH : WALL_JUMP_PUSH);
      vy = isWallSticky ? -HONEY_WALL_JUMP_SPEED : -WALL_JUMP_SPEED;
    }
  }
  if (!buttons.jump && !body.launched) vy = Math.max(vy, -RELEASED_JUMP_SPEED);
  // It lifts nobody faster than its own speed, but doesn't slow down whoever rises faster.
  if (windY < 0 && vy > -FAN_RISE_SPEED) vy = Math.max(vy - FAN_LIFT * STEP_SECONDS, -FAN_RISE_SPEED);
  if (windY > 0) vy += FAN_LIFT * STEP_SECONDS;
  vy = crouched
    ? Math.min(vy + CROUCHED_GRAVITY * STEP_SECONDS, CROUCHED_MAX_FALL_SPEED)
    : Math.min(vy + GRAVITY * STEP_SECONDS, MAX_FALL_SPEED);
  const clings = wall !== 0 && wall === direction && !crouched;
  const wallBelt = clings ? (body.wallBelts?.find(({ side }) => side === wall)?.y ?? 0) : 0;
  // A belt that runs up takes them along instead of letting them slide.
  const slides = clings && (vy > 0 || wallBelt < 0);
  const slideSpeed = isWallSticky ? HONEY_SLIDE_SPEED : WALL_SLIDE_SPEED;
  if (slides) vy = Math.min(vy, wallBelt < 0 ? -BELT_SPEED : slideSpeed + wallBelt * BELT_SPEED);

  const [dx, dy] = [vx * STEP_SECONDS, vy * STEP_SECONDS];
  const move = body.grounded && vy > 0 ? walk(box, dx, dy, solids) : moveBox(box, dx, dy, solids);
  const grounded = move.hitY && vy > 0;
  return {
    x: body.x + move.dx,
    y: body.y + move.dy,
    vx: move.hitX ? 0 : vx,
    vy: move.hitY ? 0 : vy,
    grounded,
    crouched,
    slidingOn: slides && !grounded ? wall : 0,
    jumpHeld: buttons.jump,
    launched: body.launched && !move.hitY && vy < -RELEASED_JUMP_SPEED,
  };
}

/** Moves a box along the ground, up and down any steps that are low enough. */
function walk(box: Box, dx: number, dy: number, solids: readonly Box[]): Move {
  const flat = moveBox(box, dx, dy, solids);
  if (flat.hitX) {
    const up = moveBox(box, 0, -STEP_UP, solids).dy;
    const raised = { ...box, y: box.y + up };
    const over = moveBox(raised, dx, STEP_UP, solids);
    if (Math.abs(over.dx) > Math.abs(flat.dx)) return { ...over, dy: up + over.dy, hitY: true };
  }
  if (flat.hitY) return flat;
  // Looks a little further, because what is exactly as far away doesn't cut the movement short.
  const down = moveBox({ ...box, x: box.x + flat.dx }, 0, STEP_UP + 0.01, solids);
  return down.hitY ? { ...flat, dy: down.dy, hitY: true } : flat;
}

/** Looks only above the crouched body, because solids it is already inside don't hold it. */
function hasRoomToStand({ x, y }: Body, solids: readonly Box[]): boolean {
  const height = BODY_HEIGHT - CROUCHED_HEIGHT;
  return isFree({ x: x - BODY_WIDTH / 2, y: y - BODY_HEIGHT, width: BODY_WIDTH, height }, solids);
}

/** The side with a wall within reach that has some grip. Between two walls, the one the Player presses against counts. */
function wallBeside(box: Box, direction: Side, solids: readonly Box[], icy: readonly Side[] = []): Side {
  const sides: readonly Side[] = direction === 1 ? [1, -1] : [-1, 1];
  return sides.find((side) => !icy.includes(side) && moveBox(box, side * WALL_REACH, 0, solids).hitX) ?? 0;
}

function approach(value: number, target: number, change: number): number {
  return value < target ? Math.min(value + change, target) : Math.max(value - change, target);
}
