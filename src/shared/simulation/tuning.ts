/** Every movement value, to be tuned in playtests. Distances are in cells, and times in seconds. */

export const STEPS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

export const BODY_WIDTH = 0.8;
export const BODY_HEIGHT = 1.5;
/** Fits through a gap of one cell. */
export const CROUCHED_HEIGHT = 0.9;

export const RUN_SPEED = 9;
export const CRAWL_SPEED = 3;
export const GROUND_ACCELERATION = 90;
export const AIR_ACCELERATION = 55;

export const GRAVITY = 58;
export const MAX_FALL_SPEED = 22;
/** Jumps about 3.4 cells high while the button is held. */
export const JUMP_SPEED = 20;
/** Letting go of the button slows a rising Player to this speed. */
export const RELEASED_JUMP_SPEED = 7;

/** Crouching in mid-air replaces the usual gravity and speed limit with these. */
export const CROUCHED_GRAVITY = 130;
export const CROUCHED_MAX_FALL_SPEED = 32;

/** The fastest a Player slides down a wall. */
export const WALL_SLIDE_SPEED = 3;
/** How close a Player has to be to a wall to slide down it or jump off it. */
export const WALL_REACH = 0.1;
/** Speeds up and away from the wall. */
export const WALL_JUMP_SPEED = 18;
export const WALL_JUMP_PUSH = 10;
