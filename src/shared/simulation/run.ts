import { definitionOf } from '../items/catalogue.ts';
import { COMBOS, findCombos, type Combo } from '../items/combos/catalogue.ts';
import { coatingPieces, feelCoatings, type CoatingPiece } from '../items/coatings.ts';
import type { Moment, PlacedItem } from '../items/Item.ts';
import { onMap } from '../items/placing.ts';
import { portalEnds, warp, type PortalEnd } from '../items/portals.ts';
import { boxesOf, pathOf, stepFlights, type Flight, type Path } from '../items/projectiles.ts';
import type { PlayerId } from '../protocol.ts';
import { NOTHING_HELD, type Buttons } from './buttons.ts';
import { carryBody, type MovingSolid } from './carrying.ts';
import { boxesOverlap, type Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { feelUpdrafts, isCrushed, lavaAt, liftAt, pressHead, pressRod } from './machines.ts';
import { bodyAt, bodyBox, stepBody, type Body } from './movement.ts';

/** What stays the same during a Run. Build it once per Run with `createWorld`. */
export interface World {
  readonly map: GameMap;
  /** The Fixtures of the Map, and then the others in the order they were placed. */
  readonly items: readonly PlacedItem[];
  readonly combos: readonly Combo<PlacedItem>[];
  /** Ice and honey. */
  readonly coatings: readonly CoatingPiece[];
  readonly portals: readonly PortalEnd[];
  /** Where Traps that fire something send it, by their id. */
  readonly paths: ReadonlyMap<string, Path>;
  /** The solid parts of the Map. Items add theirs at every step. */
  readonly solids: readonly Box[];
}

/** Everything that changes during a Run. It is plain data, because the server sends it as JSON. */
export interface RunState {
  /** How many steps have been simulated. */
  readonly step: number;
  readonly runners: Readonly<Record<PlayerId, Runner>>;
  /**
   * What Items remember, by their id. Only for those that have a `startState`, and a list of `Flight`s
   * for those that fire something.
   */
  readonly items: Readonly<Record<string, unknown>>;
}

/** What it takes to draw the Items as they are at one moment of a Run. The step can lie between two whole ones. */
export type ItemsMoment = Pick<RunState, 'step' | 'items'>;

/** One Player taking part in a Run. */
export interface Runner {
  readonly body: Body;
  /** How the Run ended for this Player. While it is missing, they are still running. */
  readonly outcome?: Outcome;
}

export interface Outcome {
  readonly type: 'finished' | 'died';
  /** The step in which it happened. */
  readonly step: number;
  /**
   * The Item Owners of what killed the Player: one for a Trap, one or two for a Combo, and none for a part of
   * the Map. Missing if it was the pit, or if the Player was idle or disconnected.
   */
  readonly trapOwnerIds?: readonly PlayerId[];
}

interface Danger {
  readonly box: Box;
  readonly ownerIds: readonly PlayerId[];
}

export function createWorld(map: GameMap, placed: readonly PlacedItem[]): World {
  const items = [...map.fixtures, ...placed];
  return {
    map,
    items,
    combos: findCombos(placed),
    portals: portalEnds(items),
    coatings: items.filter((item) => definitionOf(item).isCoating).flatMap((item) => coatingPieces(map, placed, item)),
    paths: new Map(items.filter((item) => definitionOf(item).fires).map((item) => [item.id, pathOf(map, placed, item)])),
    solids: [...map.terrain, ...edges(map)],
  };
}

/** Spreads the Players across the start, or puts all of them in the middle of it, equally far from the finish. */
export function startRun({ map, items }: World, playerIds: readonly PlayerId[], together = false): RunState {
  const { start } = map;
  const spacing = together ? 0 : start.width / playerIds.length;
  const first = start.x + (together ? start.width : spacing) / 2;
  const runners = playerIds.map((id, index): [PlayerId, Runner] => [
    id,
    { body: bodyAt(first + spacing * index, start.y + start.height) },
  ]);
  const states = items.flatMap((item): [string, unknown][] => {
    const { startState, fires } = definitionOf(item);
    if (fires) return [[item.id, []]];
    return startState === undefined ? [] : [[item.id, startState]];
  });
  return { step: 0, runners: Object.fromEntries(runners), items: Object.fromEntries(states) };
}

/** Advances a Run by one step. The same arguments always give the same result, on any computer. */
export function stepRun(world: World, state: RunState, held: Readonly<Record<PlayerId, Buttons>>): RunState {
  const step = state.step + 1;
  const momentOf = (item: PlacedItem): Moment => ({ step, state: state.items[item.id] });
  const moving = followSolids(world, state.items, state.step, step);
  const solids = moving.map(({ to }) => to);
  const flights = flightsAfter(world, state, step);
  const dangers = dangersIn(world, step, momentOf, flights);
  const heads = headsOf(world.map, state.step, step);

  const runners: Record<PlayerId, Runner> = {};
  for (const [id, runner] of Object.entries(state.runners)) {
    if (!runner.outcome && heads.some((head) => isCrushed(runner.body, head, solids))) {
      runners[id] = { body: runner.body, outcome: { type: 'died', step, trapOwnerIds: [] } };
      continue;
    }
    const carried = runner.outcome?.type === 'died' ? runner : { ...runner, body: carryBody(runner.body, moving) };
    const body = moveRunner(world, carried, held[id] ?? NOTHING_HELD, solids, momentOf);
    runners[id] = { body, ...outcomeOf(world, runner, body, dangers, step) };
  }
  const running = Object.values(runners).flatMap(({ body, outcome }) => (outcome ? [] : [body]));
  const items: Record<string, unknown> = { ...state.items, ...flights };
  for (const item of world.items) {
    const { nextState } = definitionOf(item);
    if (nextState) items[item.id] = nextState(running, item, momentOf(item));
  }
  return { step, runners, items };
}

/** Whether nobody is running any more. There is no time limit. */
export function isRunOver({ runners }: RunState): boolean {
  return Object.values(runners).every((runner) => runner.outcome);
}

/** Everything solid at one step, and where it was at another. */
export function followSolids(
  { map, solids, items }: World,
  remembered: RunState['items'],
  fromStep: number,
  toStep: number,
): MovingSolid[] {
  const moving = items.flatMap((item) => {
    // The state is the same for both, so all that differs is motion.
    const boxesAt = (step: number) => definitionOf(item).solids?.({ step, state: remembered[item.id] }) ?? [];
    const before = boxesAt(fromStep);
    return boxesAt(toStep).map((box, index) => {
      const to = onMap(item, box);
      return { from: before[index] ? onMap(item, before[index]) : to, to };
    });
  });
  const lifts = map.lifts.map((lift) => ({ from: liftAt(lift, fromStep), to: liftAt(lift, toStep) }));
  const rods = map.presses.map((press) => ({ from: pressRod(press, fromStep), to: pressRod(press, toStep) }));
  return [
    ...solids.map((box) => ({ from: box, to: box })),
    ...lifts,
    ...rods,
    ...headsOf(map, fromStep, toStep),
    ...moving,
  ];
}

/** The heads of all presses at one step, and where they were at another. */
function headsOf({ presses }: GameMap, fromStep: number, toStep: number): MovingSolid[] {
  return presses.map((press) => ({ from: pressHead(press, fromStep), to: pressHead(press, toStep) }));
}

/** Everything in the air after a step, by the id of the Trap that fired it. */
function flightsAfter({ map, items, paths }: World, state: RunState, step: number): Record<string, readonly Flight[]> {
  if (paths.size === 0) return {};
  const machines = [
    ...map.lifts.map((lift) => liftAt(lift, step)),
    ...map.presses.flatMap((press) => [pressRod(press, step), pressHead(press, step)]),
  ];
  const loose = items.flatMap((item) => {
    const { isFirm, solids } = definitionOf(item);
    if (isFirm || !solids) return [];
    return solids({ step, state: state.items[item.id] }).map((box) => onMap(item, box));
  });
  return Object.fromEntries(
    items.flatMap((item) => {
      const { fires } = definitionOf(item);
      if (!fires) return [];
      const before = state.items[item.id] as readonly Flight[];
      return [[item.id, stepFlights(fires, paths.get(item.id)!, before, [...machines, ...loose], step)]];
    }),
  );
}

/** The dangerous boxes of all Items on the Map at one moment, with what they have fired. */
function dangersOf(
  { items, paths }: World,
  momentOf: (item: PlacedItem) => Moment,
  flights: Readonly<Record<string, readonly Flight[]>>,
): { item: PlacedItem; box: Box }[] {
  return items.flatMap((item) => {
    const { danger, fires } = definitionOf(item);
    const moment = momentOf(item);
    const own = (danger?.(moment) ?? []).map((box) => onMap(item, box));
    const flying = (fires && flights[item.id])?.filter(({ stoppedAt }) => stoppedAt === undefined) ?? [];
    const fired = flying.flatMap((flight) => boxesOf(fires!, paths.get(item.id)!, flight, moment.step));
    return [...own, ...fired].map((box) => ({ item, box }));
  });
}

/** Everything that kills at one moment, and who gets the Trap Kill. */
function dangersIn(
  world: World,
  step: number,
  momentOf: (item: PlacedItem) => Moment,
  flights: Readonly<Record<string, readonly Flight[]>>,
): Danger[] {
  const { map, combos } = world;
  return [
    ...dangersOf(world, momentOf, flights).map(({ item, box }) => {
      const combo = combos.find(({ parts }) => parts.includes(item));
      return { box, ownerIds: combo ? ownersOf(combo) : [item.ownerId] };
    }),
    ...combos.flatMap((combo) =>
      (COMBOS[combo.type].danger?.(combo.parts, map, step) ?? []).map((box) => ({ box, ownerIds: ownersOf(combo) })),
    ),
  ];
}

function ownersOf({ parts }: Combo<PlacedItem>): PlayerId[] {
  return [...new Set(parts.map(({ ownerId }) => ownerId))];
}

function moveRunner(
  { map, items, coatings, portals }: World,
  { body, outcome }: Runner,
  buttons: Buttons,
  solids: readonly Box[],
  momentOf: (item: PlacedItem) => Moment,
): Body {
  if (outcome?.type === 'died') return body;
  // Whoever has finished only comes to rest.
  if (outcome) return stepBody(body, NOTHING_HELD, solids);
  const affected = items.reduce(
    (current, item) => definitionOf(item).affect?.(current, item, momentOf(item)) ?? current,
    feelUpdrafts(body, map.updrafts),
  );
  const moved = stepBody(feelCoatings(affected, coatings), buttons, solids);
  return warp(moved, portals, body.inPortal ?? false);
}

function outcomeOf(
  { map }: World,
  { outcome }: Runner,
  body: Body,
  dangers: readonly Danger[],
  step: number,
): Pick<Runner, 'outcome'> {
  if (outcome) return { outcome };
  if (body.y > lavaAt(map, step)) return { outcome: { type: 'died', step } };
  const box = bodyBox(body);
  // Whoever touches several Traps at once dies to the one placed first.
  const danger = dangers.find((danger) => boxesOverlap(box, danger.box));
  if (danger) return { outcome: { type: 'died', step, trapOwnerIds: danger.ownerIds } };
  if (map.finishes.some((finish) => boxesOverlap(box, finish))) return { outcome: { type: 'finished', step } };
  return {};
}

/** Walls around the Map on every side but the bottom, where the pit is open. */
function edges({ width, height }: GameMap): Box[] {
  const tall = { y: -1, width: 1, height: height + 2 };
  return [
    { x: -1, ...tall },
    { x: width, ...tall },
    { x: -1, y: -1, width: width + 2, height: 1 },
  ];
}
