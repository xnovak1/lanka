import { definitionOf, type ItemType } from '../../shared/items/catalogue.ts';
import type { PlacedItem } from '../../shared/items/Item.ts';
import { bothEnds, canPlace } from '../../shared/items/placing.ts';
import type { ClientMessage, PhaseView, PlayerId, RoundView } from '../../shared/protocol.ts';
import { BUILDING_SECONDS } from '../../shared/simulation/tuning.ts';
import { drawOffer } from '../drawOffer.ts';
import type { Player } from '../Player.ts';
import type { Session } from '../Session.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

export interface BuildingOptions {
  /** Who gets an Offer. Everyone else in the Session watches. */
  playerIds: readonly PlayerId[];
  /** The Round, with the Items that are already on the Map. */
  view: RoundView;
  /** Whether every Offer has to contain a Bomb. */
  offersBomb: boolean;
  /** Called once with every Item that is on the Map now. Moves the Session on. */
  ended(items: readonly PlacedItem[]): void;
}

/** Lets every Player place one Item from their Offer, until all have done so or the time is up. */
export class BuildingPhase implements Phase {
  readonly #session: Session;
  readonly #options: BuildingOptions;
  readonly #offers: Map<PlayerId, readonly ItemType[]>;
  readonly #placed = new Set<PlayerId>();
  readonly #endsAt: number;
  readonly #cancel: () => void;
  #items: readonly PlacedItem[];

  constructor(session: Session, options: BuildingOptions) {
    this.#session = session;
    this.#options = options;
    this.#items = options.view.items;
    const { clock, random, offerFor = () => drawOffer(random, options.offersBomb) } = session.options;
    this.#offers = new Map(options.playerIds.map((id) => [id, offerFor(id)]));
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
    };
  }

  begun(): void {
    for (const player of this.#session.players) this.#sendOffer(player);
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type === 'place') this.#place(player, message);
  }

  playerLeft(): void {
    this.#endIfComplete();
  }

  playerReturned(player: Player): void {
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

  #place(player: Player, { item: type, x, y, rotation, exit }: Extract<ClientMessage, { type: 'place' }>): void {
    if (this.#placed.has(player.id)) return;
    const { rotations, isPair = false } = definitionOf({ type });
    if (!this.#offers.get(player.id)?.includes(type) || rotation >= rotations || isPair !== (exit !== undefined)) {
      player.send({ type: 'error', code: 'invalid-message' });
      return;
    }
    // Nobody places more than one Item in a Round, or one pair.
    const id = `${player.id}-${this.#options.view.round}`;
    let items = this.#items;
    for (const [index, end] of bothEnds({ type, x, y, rotation, ...(exit && { exit }) }).entries()) {
      if (!canPlace(this.#session.options.map, items, end)) {
        player.send({ type: 'error', code: 'cells-not-free' });
        return;
      }
      items = [...items, { id: index === 0 ? id : `${id}-exit`, ...end, ownerId: player.id }];
    }
    this.#items = items;
    this.#placed.add(player.id);
    this.#session.broadcastSession();
    this.#endIfComplete();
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
