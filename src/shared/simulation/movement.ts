import type { Buttons } from './buttons.ts';
import { isFree, moveBox, type Box } from './collision.ts';
import {
  AIR_ACCELERATION,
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
  ICE_ACCELERATION,
  JUMP_SPEED,
  MAX_FALL_SPEED,
  RELEASED_JUMP_SPEED,
  RUN_SPEED,
  STEP_SECONDS,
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

  // Items set these for the one step they are about to change. They are gone after it.
  /** How many more fans blow right than left, and down than up. */
  readonly wind?: { readonly x: number; readonly y: number };
  /** Standing on something without grip. */
  readonly slippery?: boolean;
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
  const speed = crouched && body.grounded ? CRAWL_SPEED : RUN_SPEED;
  const groundAcceleration = body.slippery ? ICE_ACCELERATION : GROUND_ACCELERATION;
  const acceleration = body.grounded ? groundAcceleration : AIR_ACCELERATION;
  // Several fans blow no harder than one, so that a Player can always run against them.
  const windX = Math.sign(body.wind?.x ?? 0);
  const windY = Math.sign(body.wind?.y ?? 0);
  const wall = body.grounded ? 0 : wallBeside(box, direction, solids);

  let vx = approach(body.vx, direction * speed + windX * FAN_SPEED, acceleration * STEP_SECONDS);
  let vy = body.vy;
  if (buttons.jump && !body.jumpHeld) {
    if (body.grounded) {
      vy = -JUMP_SPEED;
    } else if (wall !== 0) {
      vx = -wall * WALL_JUMP_PUSH;
      vy = -WALL_JUMP_SPEED;
    }
  }
  if (!buttons.jump && !body.launched) vy = Math.max(vy, -RELEASED_JUMP_SPEED);
  // It lifts nobody faster than its own speed, but doesn't slow down whoever rises faster.
  if (windY < 0 && vy > -FAN_RISE_SPEED) vy = Math.max(vy - FAN_LIFT * STEP_SECONDS, -FAN_RISE_SPEED);
  if (windY > 0) vy += FAN_LIFT * STEP_SECONDS;
  vy = crouched
    ? Math.min(vy + CROUCHED_GRAVITY * STEP_SECONDS, CROUCHED_MAX_FALL_SPEED)
    : Math.min(vy + GRAVITY * STEP_SECONDS, MAX_FALL_SPEED);
  const slides = wall !== 0 && wall === direction && vy > 0 && !crouched;
  if (slides) vy = Math.min(vy, WALL_SLIDE_SPEED);

  const move = moveBox(box, vx * STEP_SECONDS, vy * STEP_SECONDS, solids);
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

/** Looks only above the crouched body, because solids it is already inside don't hold it. */
function hasRoomToStand({ x, y }: Body, solids: readonly Box[]): boolean {
  const height = BODY_HEIGHT - CROUCHED_HEIGHT;
  return isFree({ x: x - BODY_WIDTH / 2, y: y - BODY_HEIGHT, width: BODY_WIDTH, height }, solids);
}

/** The side with a wall within reach. Between two walls, the one the Player presses against counts. */
function wallBeside(box: Box, direction: Side, solids: readonly Box[]): Side {
  const sides: readonly Side[] = direction === 1 ? [1, -1] : [-1, 1];
  return sides.find((side) => moveBox(box, side * WALL_REACH, 0, solids).hitX) ?? 0;
}

function approach(value: number, target: number, change: number): number {
  return value < target ? Math.min(value + change, target) : Math.max(value - change, target);
}
