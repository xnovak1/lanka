/** Every movement value, to be tuned in playtests. Distances are in cells, and times in seconds. */

export const STEPS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

export const BODY_WIDTH = 0.8;
export const BODY_HEIGHT = 1.5;

export const RUN_SPEED = 9;
export const GROUND_ACCELERATION = 90;
export const AIR_ACCELERATION = 55;

export const GRAVITY = 58;
export const MAX_FALL_SPEED = 22;
/** Jumps about 3.4 cells high while the button is held. */
export const JUMP_SPEED = 20;
/** Letting go of the button slows a rising Player to this speed. */
export const RELEASED_JUMP_SPEED = 7;
