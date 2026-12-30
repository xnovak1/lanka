import { definitionOf } from '../items/catalogue.ts';
import { COMBOS, findCombos, type Combo } from '../items/combos/catalogue.ts';
import type { Moment, PlacedItem } from '../items/Item.ts';
import { onMap } from '../items/placing.ts';
import type { PlayerId } from '../protocol.ts';
import { NOTHING_HELD, type Buttons } from './buttons.ts';
import { carryBody, type MovingSolid } from './carrying.ts';
import { boxesOverlap, type Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { bodyAt, bodyBox, stepBody, type Body } from './movement.ts';
import { RUN_SECONDS, STEPS_PER_SECOND } from './tuning.ts';

/** What stays the same during a Run. Build it once per Run with `createWorld`. */
export interface World {
  readonly map: GameMap;
  /** In the order they were placed. */
  readonly items: readonly PlacedItem[];
  readonly combos: readonly Combo<PlacedItem>[];
  /** The solid parts of the Map. Items add theirs at every step. */
  readonly solids: readonly Box[];
}

/** Everything that changes during a Run. It is plain data, because the server sends it as JSON. */
export interface RunState {
  /** How many steps have been simulated. */
  readonly step: number;
  readonly runners: Readonly<Record<PlayerId, Runner>>;
  /** What Items remember, by their id. Only for those that have a `startState`. */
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
   * The Item Owners of what killed the Player: one for a Trap, and one or two for a Combo. Missing if it
   * was the pit.
   */
  readonly trapOwnerIds?: readonly PlayerId[];
}

interface Danger {
  readonly box: Box;
  readonly ownerIds: readonly PlayerId[];
}

const RUN_STEPS = RUN_SECONDS * STEPS_PER_SECOND;

export function createWorld(map: GameMap, items: readonly PlacedItem[]): World {
  return { map, items, combos: findCombos(items), solids: [...map.terrain, ...edges(map)] };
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
    const { startState } = definitionOf(item);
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
  const dangers = dangersIn(world, step, momentOf);

  const runners: Record<PlayerId, Runner> = {};
  for (const [id, runner] of Object.entries(state.runners)) {
    const carried = runner.outcome?.type === 'died' ? runner : { ...runner, body: carryBody(runner.body, moving) };
    const body = moveRunner(world, carried, held[id] ?? NOTHING_HELD, solids, momentOf);
    runners[id] = { body, ...outcomeOf(world, runner, body, dangers, step) };
  }
  const running = Object.values(runners).flatMap(({ body, outcome }) => (outcome ? [] : [body]));
  const items: Record<string, unknown> = { ...state.items };
  for (const item of world.items) {
    const { nextState } = definitionOf(item);
    if (nextState) items[item.id] = nextState(running, item, momentOf(item));
  }
  return { step, runners, items };
}

/** Whether nobody is running any more, or the time is up. */
export function isRunOver({ step, runners }: RunState): boolean {
  return step >= RUN_STEPS || Object.values(runners).every((runner) => runner.outcome);
}

/** The time left in a Run, rounded up to whole seconds. */
export function secondsLeft({ step }: RunState): number {
  return Math.max(0, Math.ceil((RUN_STEPS - step) / STEPS_PER_SECOND));
}

/** Everything solid at one step, and where it was at another. */
export function followSolids(
  { solids, items }: World,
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
  return [...solids.map((box) => ({ from: box, to: box })), ...moving];
}

/** The dangerous boxes of all Items on the Map at one moment. */
function dangersOf(
  items: readonly PlacedItem[],
  momentOf: (item: PlacedItem) => Moment,
): { item: PlacedItem; box: Box }[] {
  return items.flatMap((item) => {
    const boxes = definitionOf(item).danger?.(momentOf(item)) ?? [];
    return boxes.map((box) => ({ item, box: onMap(item, box) }));
  });
}

/** Everything that kills at one moment, and who gets the Trap Kill. */
function dangersIn({ map, items, combos }: World, step: number, momentOf: (item: PlacedItem) => Moment): Danger[] {
  return [
    ...dangersOf(items, momentOf).map(({ item, box }) => {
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
  { items }: World,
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
    body,
  );
  return stepBody(affected, buttons, solids);
}

function outcomeOf(
  { map }: World,
  { outcome }: Runner,
  body: Body,
  dangers: readonly Danger[],
  step: number,
): Pick<Runner, 'outcome'> {
  if (outcome) return { outcome };
  if (body.y > map.height) return { outcome: { type: 'died', step } };
  const box = bodyBox(body);
  // Whoever touches several Traps at once dies to the one placed first.
  const danger = dangers.find((danger) => boxesOverlap(box, danger.box));
  if (danger) return { outcome: { type: 'died', step, trapOwnerIds: danger.ownerIds } };
  if (boxesOverlap(box, map.finish)) return { outcome: { type: 'finished', step } };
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
