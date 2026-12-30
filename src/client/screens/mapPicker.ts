import { MAP_IDS, MAPS, type MapId } from '../../shared/maps/catalogue.ts';
import type { MapChoice } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { mapPicture } from '../game/pixels/mapPicture.ts';

export interface MapPicker {
  readonly root: HTMLElement;
  /** Shows what is chosen. Only the Host can change it. */
  update(chosen: MapChoice, isHost: boolean): void;
}

const RANDOM = { name: 'Random', description: 'A surprise. Never the same Map twice in a row.' };
const CHOICES: readonly MapChoice[] = [...MAP_IDS, 'random'];

/** They are the same in every Lobby. */
const pictures = new Map<MapId, HTMLCanvasElement>();

/** One card with a picture for every Map, and one that leaves it to chance. */
export function createMapPicker(choose: (map: MapChoice) => void): MapPicker {
  const cards = CHOICES.map((choice) => {
    const picture = element('span', { className: 'picture' });
    if (choice === 'random') picture.append('?');
    else showPicture(picture, choice);
    const card = element('button', { type: 'button' }, picture, element('span', {}, entryOf(choice).name));
    card.addEventListener('click', () => choose(choice));
    return { choice, card };
  });
  const description = element('p', { className: 'description' });
  const root = element(
    'div',
    { className: 'maps', role: 'group', ariaLabel: 'Map' },
    element('h2', {}, 'Map'),
    element('div', { className: 'cards' }, ...cards.map(({ card }) => card)),
    description,
  );
  return {
    root,
    update(chosen, isHost) {
      for (const { choice, card } of cards) {
        card.ariaPressed = String(choice === chosen);
        card.disabled = !isHost;
      }
      description.textContent = entryOf(chosen).description;
    },
  };
}

function entryOf(choice: MapChoice): { readonly name: string; readonly description: string } {
  return choice === 'random' ? RANDOM : MAPS[choice];
}

/** Painting one takes a moment, so each gets its own turn and the Lobby can already be used. */
function showPicture(target: HTMLElement, id: MapId): void {
  const painted = pictures.get(id);
  if (painted) target.append(painted);
  else {
    setTimeout(() => {
      const picture = pictures.get(id) ?? mapPicture(id);
      pictures.set(id, picture);
      target.append(picture);
    });
  }
}
