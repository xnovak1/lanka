import type { PlacedItem } from '../../src/shared/items/Item.ts';
import { NOTHING_HELD, type Buttons } from '../../src/shared/simulation/buttons.ts';
import { boxesOverlap, type Box } from '../../src/shared/simulation/collision.ts';
import type { GameMap } from '../../src/shared/simulation/GameMap.ts';
import { bodyBox } from '../../src/shared/simulation/movement.ts';
import { createWorld, startRun, stepRun, type RunState } from '../../src/shared/simulation/run.ts';
import { RUN_SPEED, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';

/** How long each choice of buttons is held, about as quick as a good Player. */
const STEPS_PER_CHOICE = 6;
/** The higher, the sooner it finds a way, and the longer that takes to run. */
const HASTE = 2;
/** For Maps where things move, how many moments of their motion count as different. */
const STEPS_PER_MOMENT = 24;
const MOMENTS = 12;

const CHOICES: readonly Buttons[] = [
  ...[true, false].flatMap((jump) => [{ right: true }, { left: true }, {}].map((side) => ({ ...NOTHING_HELD, ...side, jump }))),
  ...[{ right: true }, { left: true }, {}].map((side) => ({ ...NOTHING_HELD, ...side, crouch: true })),
];

interface Node {
  readonly state: RunState;
  /** How many places of the route have been visited. */
  readonly visited: number;
  readonly cost: number;
  readonly before?: Node;
}

export interface Way {
  readonly seconds: number;
  /** Where the feet are after each choice. */
  readonly points: readonly { readonly x: number; readonly y: number }[];
}

/**
 * Plays a Map with the real simulation until it finds a way to a finish that touches all of these places in
 * this order. Returns undefined if it can't find one, which with enough tries means that there is none.
 */
export function findWay(map: GameMap, places: readonly Box[] = [], { items = [], tries = 60_000 }: { items?: readonly PlacedItem[]; tries?: number } = {}): Way | undefined {
  const world = createWorld(map, items);
  // The finish nearest to where the places lead.
  const last = places.at(-1) ?? map.start;
  const distance = (finish: Box) => Math.hypot(finish.x - last.x, finish.y - last.y);
  const goals = [...places, [...map.finishes].sort((a, b) => distance(a) - distance(b))[0]!];
  const isMoving = map.lifts.length + map.presses.length > 0 || items.some(({ type }) => type === 'movingPlatform');
  const seen = new Set<string>();
  const queue = new Queue();

  const add = (state: RunState, visitedBefore: number, before?: Node) => {
    const { body, outcome } = state.runners.p!;
    if (outcome?.type === 'died') return;
    let visited = visitedBefore;
    while (visited < places.length && boxesOverlap(bodyBox(body), places[visited]!)) visited++;
    if (outcome && visited < places.length) return;
    const key = [
      visited,
      // Finer for those who crawl, or a choice would seem to change nothing.
      Math.floor(body.x * (body.crouched ? 4 : 2)),
      Math.floor(body.y * 2),
      Math.round(body.vx / 4),
      Math.round(body.vy / 5),
      body.grounded,
      body.jumpHeld,
      isMoving ? Math.floor(state.step / STEPS_PER_MOMENT) % MOMENTS : '',
      ...Object.values(state.items).map((remembered) => (typeof remembered === 'number' ? 1 : 0)),
    ].join();
    if (seen.has(key)) return;
    seen.add(key);
    let left = 0;
    let [x, y] = [body.x, body.y];
    for (const goal of goals.slice(visited)) {
      const [toX, toY] = [goal.x + goal.width / 2, goal.y + goal.height / 2];
      left += Math.hypot(toX - x, toY - y);
      [x, y] = [toX, toY];
    }
    queue.add({ state, visited, before, cost: state.step + (HASTE * left * STEPS_PER_SECOND) / RUN_SPEED });
  };

  add(startRun(world, ['p']), 0);
  for (let i = 0; i < tries; i++) {
    const node = queue.take();
    if (!node) return undefined;
    if (node.state.runners.p!.outcome?.type === 'finished') return wayTo(node);
    for (const held of CHOICES) {
      let { state } = node;
      for (let step = 0; step < STEPS_PER_CHOICE && !state.runners.p!.outcome; step++) state = stepRun(world, state, { p: held });
      add(state, node.visited, node);
    }
  }
  return undefined;
}

function wayTo(end: Node): Way {
  const points = [];
  for (let node: Node | undefined = end; node; node = node.before) {
    const { x, y } = node.state.runners.p!.body;
    points.unshift({ x, y });
  }
  return { seconds: end.state.runners.p!.outcome!.step / STEPS_PER_SECOND, points };
}

/** Gives back the cheapest node first. */
class Queue {
  readonly #heap: Node[] = [];

  add(node: Node): void {
    const heap = this.#heap;
    let index = heap.push(node) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (heap[parent]!.cost <= node.cost) break;
      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = node;
  }

  take(): Node | undefined {
    const heap = this.#heap;
    const [first] = heap;
    const last = heap.pop();
    if (!last || heap.length === 0) return first;
    let index = 0;
    for (;;) {
      let child = 2 * index + 1;
      if (child >= heap.length) break;
      if (child + 1 < heap.length && heap[child + 1]!.cost < heap[child]!.cost) child++;
      if (heap[child]!.cost >= last.cost) break;
      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = last;
    return first;
  }
}
