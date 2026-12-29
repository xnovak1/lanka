import type { Buttons } from './buttons.ts';
import { moveBox, type Box } from './collision.ts';
import {
  AIR_ACCELERATION,
  BODY_HEIGHT,
  BODY_WIDTH,
  GRAVITY,
  GROUND_ACCELERATION,
  JUMP_SPEED,
  MAX_FALL_SPEED,
  RELEASED_JUMP_SPEED,
  RUN_SPEED,
  STEP_SECONDS,
} from './tuning.ts';

/** A Player's character in motion. Everything the next step depends on is in here. */
export interface Body {
  /** The middle of the feet, in cells. */
  readonly x: number;
  readonly y: number;
  /** Cells per second. */
  readonly vx: number;
  readonly vy: number;
  readonly grounded: boolean;
  /** Whether jump was held in the last step, because only a new press jumps. */
  readonly jumpHeld: boolean;
}

export function bodyAt(x: number, y: number): Body {
  return { x, y, vx: 0, vy: 0, grounded: false, jumpHeld: false };
}

/** The space a body takes up. */
export function bodyBox({ x, y }: Body): Box {
  return { x: x - BODY_WIDTH / 2, y: y - BODY_HEIGHT, width: BODY_WIDTH, height: BODY_HEIGHT };
}

/** Moves a body by one step. */
export function stepBody(body: Body, buttons: Buttons, solids: readonly Box[]): Body {
  const direction = Number(buttons.right) - Number(buttons.left);
  const acceleration = body.grounded ? GROUND_ACCELERATION : AIR_ACCELERATION;
  const vx = approach(body.vx, direction * RUN_SPEED, acceleration * STEP_SECONDS);

  let vy = body.vy;
  if (buttons.jump && !body.jumpHeld && body.grounded) vy = -JUMP_SPEED;
  if (!buttons.jump) vy = Math.max(vy, -RELEASED_JUMP_SPEED);
  vy = Math.min(vy + GRAVITY * STEP_SECONDS, MAX_FALL_SPEED);

  const move = moveBox(bodyBox(body), vx * STEP_SECONDS, vy * STEP_SECONDS, solids);
  return {
    x: body.x + move.dx,
    y: body.y + move.dy,
    vx: move.hitX ? 0 : vx,
    vy: move.hitY ? 0 : vy,
    grounded: move.hitY && vy > 0,
    jumpHeld: buttons.jump,
  };
}

function approach(value: number, target: number, change: number): number {
  return value < target ? Math.min(value + change, target) : Math.max(value - change, target);
}
