import type { PlayerId } from '../protocol.ts';
import { NOTHING_HELD, type Buttons } from './buttons.ts';
import type { Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { bodyAt, stepBody, type Body } from './movement.ts';

/** What stays the same during a Run. Build it once per Run with `createWorld`. */
export interface World {
  readonly map: GameMap;
  readonly solids: readonly Box[];
}

/** Everything that changes during a Run. It is plain data, because the server sends it as JSON. */
export interface RunState {
  /** How many steps have been simulated. */
  readonly step: number;
  readonly runners: Readonly<Record<PlayerId, Runner>>;
}

/** One Player taking part in a Run. */
export interface Runner {
  readonly body: Body;
}

/** How far below the Map a Player falls before leaving it. */
const FALL_DEPTH = 3;

export function createWorld(map: GameMap): World {
  return { map, solids: [...map.terrain, ...edges(map)] };
}

export function startRun({ map }: World, playerIds: readonly PlayerId[]): RunState {
  const { start } = map;
  const spacing = start.width / playerIds.length;
  const runners = playerIds.map((id, index): [PlayerId, Runner] => [
    id,
    { body: bodyAt(start.x + spacing * (index + 0.5), start.y + start.height) },
  ]);
  return { step: 0, runners: Object.fromEntries(runners) };
}

/** Advances a Run by one step. The same arguments always give the same result, on any computer. */
export function stepRun(world: World, state: RunState, held: Readonly<Record<PlayerId, Buttons>>): RunState {
  const runners: Record<PlayerId, Runner> = {};
  for (const [id, runner] of Object.entries(state.runners)) {
    runners[id] = stepRunner(world, runner, held[id] ?? NOTHING_HELD);
  }
  return { step: state.step + 1, runners };
}

function stepRunner({ map, solids }: World, runner: Runner, buttons: Buttons): Runner {
  const body = stepBody(runner.body, buttons, solids);
  // There are no deaths yet, so falling into the pit leads back to the start.
  if (body.y > map.height + FALL_DEPTH) {
    return { body: bodyAt(map.start.x + map.start.width / 2, map.start.y + map.start.height) };
  }
  return { ...runner, body };
}

/** Walls around the Map on every side but the bottom, where the pit is open. */
function edges({ width, height }: GameMap): Box[] {
  const tall = { y: -1, width: 1, height: height + 2 * FALL_DEPTH };
  return [
    { x: -1, ...tall },
    { x: width, ...tall },
    { x: -1, y: -1, width: width + 2, height: 1 },
  ];
}
