/** Every value to be tuned in playtests. Distances are in cells, and times in seconds. */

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

/** Players on the ground walk up and down steps of this height without jumping. */
export const STEP_UP = 0.5;

/** The fastest a Player slides down a wall. */
export const WALL_SLIDE_SPEED = 3;
/** How close a Player has to be to a wall to slide down it or jump off it. */
export const WALL_REACH = 0.1;
/** Speeds up and away from the wall. */
export const WALL_JUMP_SPEED = 18;
export const WALL_JUMP_PUSH = 10;

/** How many cells away a fan still blows. */
export const FAN_REACH = 5;
/** How fast a fan carries a Player sideways who stands still. Slower than running, so nobody is shut out. */
export const FAN_SPEED = 7;
/** A fan facing up speeds a Player up by this, against gravity, until they rise at `FAN_RISE_SPEED`. */
export const FAN_LIFT = 100;
export const FAN_RISE_SPEED = 7;

/** Launches Players about 6.5 cells high. */
export const SPRING_SPEED = 28;

/** In place of `GROUND_ACCELERATION`. */
export const ICE_ACCELERATION = 14;

/** What is left of the speed of a Player who walks through honey, and how fast they jump off it: 1.2 cells high. */
export const HONEY_SLOWDOWN = 0.4;
export const HONEY_JUMP_SPEED = 12;
/** The same for a wall with honey. */
export const HONEY_SLIDE_SPEED = 1;
export const HONEY_WALL_JUMP_SPEED = 11;
export const HONEY_WALL_JUMP_PUSH = 6;

/** How fast a conveyor belt runs. Slower than running, so that Players can get ahead against it. */
export const BELT_SPEED = 5;

/** How many cells around the start and every finish belong to their Safe Zones. */
export const SAFE_ZONE_MARGIN = 2;

/** How long a crumbling Platform holds after the first step on it. */
export const CRUMBLING_PLATFORM_SECONDS = 0.6;

/** How far a moving Platform slides, and how long that takes in one direction. */
export const MOVING_PLATFORM_TRAVEL = 4;
export const MOVING_PLATFORM_SECONDS = 1.6;

/** How long each part of a Match lasts. A Run has no time limit. */
export const BUILDING_SECONDS = 20;
export const SCORES_SECONDS = 5;
export const FINAL_SECONDS = 10;

/** Whoever presses and releases nothing for this long during a Run dies, so that nobody has to wait for them. */
export const IDLE_SECONDS = 30;
/** For this long before that, they are warned. */
export const IDLE_WARNING_SECONDS = 10;

export const FINISH_POINTS = 100;
/** For the first, second and third to finish a Run. */
export const PLACE_BONUSES: readonly number[] = [50, 30, 15];
/** For each Trap Kill. Shared equally by the Item Owners of a Combo. */
export const TRAP_KILL_POINTS = 20;

/** How long a saw takes to the other end of its track. */
export const SAW_SECONDS = 1.2;

/** How long an axe takes to swing from one side to the other. */
export const AXE_SECONDS = 1.3;

/** What a laser fires. Between two bolts there is room for a Player to pass. */
export const LASER = { everySeconds: 1, speed: 14, length: 0.9, width: 0.25 } as const;

/**
 * What a press of a Map does in turn, starting with the first. Players can stand on the ledges of its head, which
 * are what is wider than the rod on either side. It goes up slowly enough to jump off before it is at the ceiling.
 * Everything begins at an even step, when the server broadcasts, or whoever rides on it would be drawn beside it.
 */
export const PRESS = {
  waitSeconds: 50 / STEPS_PER_SECOND,
  warningSeconds: 24 / STEPS_PER_SECOND,
  dropSeconds: 8 / STEPS_PER_SECOND,
  downSeconds: 22 / STEPS_PER_SECOND,
  riseSeconds: 54 / STEPS_PER_SECOND,
  headHeight: 0.75,
  ledge: 0.5,
} as const;
/** A press pushes aside whoever is under or on it by no more than this. */
export const PRESS_BRUSH = 0.25;

/** What a flamethrower does in turn, starting with the first. */
export const FIRE = { offSeconds: 2.1, burningSeconds: 1.2 } as const;
