import { definitionOf, type ItemType } from '../../shared/items/catalogue.ts';
import type { PlacedItem } from '../../shared/items/Item.ts';
import { canPlace, footprint } from '../../shared/items/placing.ts';
import { linkPortals } from '../../shared/items/portals.ts';
import type { Aim, ClientMessage, PhaseView, PlayerId, RoundView } from '../../shared/protocol.ts';
import { boxesOverlap } from '../../shared/simulation/collision.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { BUILDING_SECONDS } from '../../shared/simulation/tuning.ts';
import { drawOffers } from '../drawOffer.ts';
import type { Player } from '../Player.ts';
import type { Session } from '../Session.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

export interface BuildingOptions {
  map: GameMap;
  /** Who gets an Offer. Everyone else in the Session watches. */
  playerIds: readonly PlayerId[];
  /** The Round, with the Items that are already on the Map. */
  view: RoundView;
  /** Every Offer has to contain at least one of these. */
  offerOneOf?: readonly ItemType[] | undefined;
  /** Called once with every Item that is on the Map now. Moves the Session on. */
  ended(items: readonly PlacedItem[]): void;
}

/** Lets every Player place one Item from their Offer, until all have done so or the time is up. */
export class BuildingPhase implements Phase {
  readonly #session: Session;
  readonly #options: BuildingOptions;
  readonly #offers: Map<PlayerId, readonly ItemType[]>;
  readonly #placed = new Set<PlayerId>();
  /** Where those who hold an Item over the Map would place it. */
  readonly #aims = new Map<PlayerId, Aim>();
  readonly #endsAt: number;
  readonly #cancel: () => void;
  #items: readonly PlacedItem[];

  constructor(session: Session, options: BuildingOptions) {
    this.#session = session;
    this.#options = options;
    this.#items = options.view.items;
    const { clock, random, offerFor } = session.options;
    const { playerIds, view, offerOneOf: oneOf } = options;
    // Somebody else is first in every Round, because rare Items may run out.
    const first = (view.round - 1) % Math.max(1, playerIds.length);
    const order = [...playerIds.slice(first), ...playerIds.slice(0, first)];
    const drawn = offerFor ? order.map(offerFor) : drawOffers(order.length, { random, items: view.items, oneOf });
    this.#offers = new Map(order.map((id, index) => [id, drawn[index]!]));
    this.#endsAt = clock.now() + BUILDING_SECONDS * 1000;
    this.#cancel = clock.setTimeout(() => this.#end(), BUILDING_SECONDS * 1000);
  }

  view(): PhaseView {
    return {
      name: 'building',
      ...this.#options.view,
      items: this.#items,
      msLeft: this.#endsAt - this.#session.options.clock.now(),
      placed: [...this.#placed],
      aims: Object.fromEntries(this.#aims),
    };
  }

  begun(): void {
    for (const player of this.#session.players) this.#sendOffer(player);
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type === 'place') this.#place(player, message);
    if (message.type === 'aim') this.#aim(player, message.aim);
  }

  playerLeft(player: Player): void {
    this.#setAim(player, undefined);
    this.#endIfComplete();
  }

  playerReturned(player: Player): void {
    // Their new page has nothing in its hand yet.
    this.#setAim(player, undefined);
    if (!this.#placed.has(player.id)) this.#sendOffer(player);
    this.#endIfComplete();
  }

  stop(): void {
    this.#cancel();
  }

  #sendOffer(player: Player): void {
    const items = this.#offers.get(player.id);
    if (items) player.send({ type: 'offer', items });
  }

  #place(player: Player, { item: type, x, y, rotation }: Extract<ClientMessage, { type: 'place' }>): void {
    if (this.#placed.has(player.id)) return;
    if (!this.#isOffered(player, { type, rotation })) {
      player.send({ type: 'error', code: 'invalid-message' });
      return;
    }
    if (!canPlace(this.#options.map, this.#items, { type, x, y, rotation })) {
      player.send({ type: 'error', code: 'cells-not-free' });
      return;
    }
    // Nobody places more than one Item in a Round.
    const id = `${player.id}-${this.#options.view.round}`;
    this.#items = linkPortals([...this.#items, { id, type, x, y, rotation, ownerId: player.id }]);
    this.#placed.add(player.id);
    this.#aims.delete(player.id);
    this.#session.broadcastSession();
    this.#endIfComplete();
  }

  #aim(player: Player, aim: Aim | undefined): void {
    // May still be on its way when the Item has been placed.
    if (this.#placed.has(player.id)) return;
    if (aim && !this.#isOffered(player, aim)) {
      player.send({ type: 'error', code: 'invalid-message' });
      return;
    }
    const { width, height } = this.#options.map;
    const isOnMap = aim && boxesOverlap(footprint(aim), { x: 0, y: 0, width, height });
    this.#setAim(player, isOnMap ? aim : undefined);
  }

  #setAim(player: Player, aim: Aim | undefined): void {
    if (aim) this.#aims.set(player.id, aim);
    else if (!this.#aims.delete(player.id)) return;
    this.#session.broadcast({ type: 'aim', playerId: player.id, aim }, player);
  }

  #isOffered(player: Player, { type, rotation }: Pick<Aim, 'type' | 'rotation'>): boolean {
    return this.#offers.get(player.id)?.includes(type) === true && rotation < definitionOf({ type }).rotations;
  }

  /** Waits only for those who are connected. With nobody there, the time runs on for whoever returns. */
  #endIfComplete(): void {
    const { present } = this.#session;
    const isWaitedFor = ({ id }: Player) => this.#offers.has(id) && !this.#placed.has(id);
    if (present.length > 0 && !present.some(isWaitedFor)) this.#end();
  }

  #end(): void {
    this.#options.ended(this.#items);
  }
}
