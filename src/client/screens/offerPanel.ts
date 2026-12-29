import { definitionOf, type ItemType } from '../../shared/items/catalogue.ts';
import type { PhaseView, PlayerId, SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';

export interface OfferPanel {
  readonly root: HTMLElement;
  update(session: SessionView): void;
  /** Takes what the Player can choose from. */
  offer(items: readonly ItemType[]): void;
  /** Lets the Player choose again. */
  putBack(): void;
  /** The Item didn't go where the Player wanted. */
  refused(message: string): void;
  /** Adds a picture to the Offers, now and from now on. */
  addPicture(type: ItemType, url: string): void;
}

/**
 * What to do in the Building Phase, and the Offer. `hold` is called with the Item that the Player has in
 * their hand, or with undefined once it is empty.
 */
export function createOfferPanel(playerId: PlayerId, hold: (type: ItemType | undefined) => void): OfferPanel {
  const status = element('p', { className: 'instruction', role: 'status' });
  const cards = element('div', { className: 'offer' });
  const root = element('div', { className: 'building', hidden: true }, status, cards);
  const pictures = new Map<ItemType, string>();
  let phase: PhaseView | undefined;
  let offer: readonly ItemType[] = [];
  let held: ItemType | undefined;
  let problem = '';

  const show = () => {
    root.hidden = phase?.name !== 'building';
    if (phase?.name !== 'building') return;
    const hasPlaced = phase.placed.includes(playerId);
    status.textContent = problem || instruction(hasPlaced, offer, held);
    status.classList.toggle('problem', problem !== '');
    // Others placing their Items shouldn't rebuild the card that this Player is about to click.
    const choices = held || hasPlaced ? [] : offer;
    if (cards.dataset.shown === choices.join()) return;
    cards.dataset.shown = choices.join();
    cards.replaceChildren(...choices.map((type) => card(type, pictures.get(type), choose)));
  };

  const choose = (type: ItemType | undefined) => {
    held = type;
    problem = '';
    hold(type);
    show();
  };

  return {
    root,
    update(session) {
      phase = session.phase;
      if (phase.name !== 'building') offer = [];
      const isDone = phase.name !== 'building' || phase.placed.includes(playerId);
      if (held && isDone) choose(undefined);
      else show();
    },
    offer(items) {
      offer = items;
      problem = '';
      show();
    },
    putBack: () => choose(undefined),
    refused(message) {
      problem = message;
      show();
    },
    addPicture(type, url) {
      pictures.set(type, url);
      for (const image of cards.querySelectorAll<HTMLImageElement>(`img[data-item="${type}"]`)) image.src = url;
    },
  };
}

function instruction(hasPlaced: boolean, offer: readonly ItemType[], held: ItemType | undefined): string {
  if (hasPlaced) return 'Placed! Waiting for the others.';
  if (offer.length === 0) return 'The others are building.';
  if (!held) return 'Choose an Item to place on the Map.';
  const { name, rotations } = definitionOf({ type: held });
  const turning = rotations > 1 ? ' R or right-click rotates it.' : '';
  return `${name}: click to place it.${turning} Esc to choose again.`;
}

function card(type: ItemType, picture: string | undefined, choose: (type: ItemType) => void): HTMLElement {
  const { name, description } = definitionOf({ type });
  const image = element('img', { alt: '' });
  image.dataset.item = type;
  if (picture) image.src = picture;
  const button = element(
    'button',
    { type: 'button' },
    element('span', { className: 'picture' }, image),
    element('strong', {}, name),
    element('span', { className: 'description' }, description),
  );
  button.addEventListener('click', () => choose(type));
  return button;
}
