import { SAW_TURN_STEPS } from '../../shared/items/definitions/saw.ts';
import { fireAt } from '../../shared/items/definitions/fireplace.ts';
import type { PlacedItem } from '../../shared/items/Item.ts';
import type { PlayerId } from '../../shared/protocol.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { lavaAt, pressAt, type Press } from '../../shared/simulation/machines.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import type { Outcome, Runner, RunState, World } from '../../shared/simulation/run.ts';
import { LASER, STEPS_PER_SECOND } from '../../shared/simulation/tuning.ts';

/** Something in a Run that is worth a sound or an effect. */
export type RunEvent =
  | { type: 'jumped' | 'finished' | 'warped'; playerId: PlayerId; body: Body }
  | { type: 'died'; playerId: PlayerId; body: Body; cause: 'trap' | 'pit' | 'disconnected' }
  /** A spring launched somebody. */
  | { type: 'sprang'; item: PlacedItem }
  /** Every fire on the Map lit up. */
  | { type: 'ignited' }
  /** Every saw on the Map reached an end of its track. */
  | { type: 'sawed' }
  /** Every laser on the Map fired. */
  | { type: 'fired' }
  /** A press of the Map hit the ground. */
  | { type: 'stamped'; press: Press };

/** A jump changes the speed by more than this at once, in cells per second. Fans and gravity take longer. */
const JUMP_CHANGE = 5;
const MIN_JUMP_SPEED = 4;
/** Steps without a touch after which a spring launches somebody anew. */
const SPRING_PAUSE = 10;
const LASER_STEPS = LASER.everySeconds * STEPS_PER_SECOND;

/**
 * Finds out what happened in a Run by comparing what is shown now with what was shown before, so that
 * sounds and effects match what the Player sees. Create a new one for every Run.
 */
export class RunEvents {
  readonly #map: GameMap;
  readonly #springs: readonly PlacedItem[];
  readonly #hasFire: boolean;
  readonly #hasSaw: boolean;
  readonly #hasLaser: boolean;
  #runners: Readonly<Record<PlayerId, Runner>> = {};
  #moment: Pick<RunState, 'step' | 'items'> | undefined;

  constructor({ map, items }: Pick<World, 'map' | 'items'>) {
    this.#map = map;
    this.#springs = items.filter(({ type }) => type === 'spring');
    this.#hasFire = items.some(({ type }) => type === 'fireplace');
    this.#hasSaw = items.some(({ type }) => type === 'saw');
    this.#hasLaser = items.some(({ type }) => type === 'laser');
  }

  /** What happened since the last call. */
  notice(runners: Readonly<Record<PlayerId, Runner>>, moment?: Pick<RunState, 'step' | 'items'>): RunEvent[] {
    const events: RunEvent[] = [];
    for (const [playerId, { body, outcome }] of Object.entries(runners)) {
      const before = this.#runners[playerId];
      if (!before || before.outcome) continue;
      if (outcome?.type === 'finished') events.push({ type: 'finished', playerId, body });
      else if (outcome) events.push({ type: 'died', playerId, body, cause: this.#causeOf(outcome, body) });
      else if (body.inPortal && !before.body.inPortal) events.push({ type: 'warped', playerId, body });
      else if (hasJumped(before.body, body)) events.push({ type: 'jumped', playerId, body });
    }
    if (moment && this.#moment) events.push(...this.#fromItems(this.#moment, moment));
    this.#runners = runners;
    this.#moment = moment;
    return events;
  }

  #causeOf({ step, trapOwnerIds }: Outcome, { y }: Body): 'trap' | 'pit' | 'disconnected' {
    if (trapOwnerIds) return 'trap';
    return y > lavaAt(this.#map, step) ? 'pit' : 'disconnected';
  }

  #fromItems(from: Pick<RunState, 'step' | 'items'>, to: Pick<RunState, 'step' | 'items'>): RunEvent[] {
    const events: RunEvent[] = [];
    for (const item of this.#springs) {
      const [before, now] = [from, to].map(({ items }) => items[item.id] as number | null | undefined);
      if (typeof now === 'number' && now > (before ?? -Infinity) + SPRING_PAUSE) events.push({ type: 'sprang', item });
    }
    if (this.#hasFire && fireAt(from.step) !== 'burning' && fireAt(to.step) === 'burning') {
      events.push({ type: 'ignited' });
    }
    const turnsAt = (step: number) => Math.floor(step / SAW_TURN_STEPS);
    if (this.#hasSaw && turnsAt(to.step) > turnsAt(from.step)) events.push({ type: 'sawed' });
    const shotsAt = (step: number) => Math.floor(step / LASER_STEPS);
    const isDown = (press: Press, step: number) => pressAt(press, step).motion === 'down';
    for (const press of this.#map.presses) {
      if (!isDown(press, from.step) && isDown(press, to.step)) events.push({ type: 'stamped', press });
    }
    if (this.#hasLaser && shotsAt(to.step) > shotsAt(from.step)) events.push({ type: 'fired' });
    return events;
  }
}

function hasJumped(before: Body, now: Body): boolean {
  if (before.launched || now.launched) return false;
  return now.vy < -MIN_JUMP_SPEED && before.vy - now.vy > JUMP_CHANGE;
}
