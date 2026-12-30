import type { PlayerView } from '../../shared/protocol.ts';
import { element } from '../element.ts';

/** A Player's colour and name, with a tag for each thing to know about them. */
export function playerLabel(player: PlayerView, ...tags: string[]): HTMLElement[] {
  const swatch = element('span', { className: 'swatch' });
  swatch.style.background = player.color;
  return [
    swatch,
    element('span', { className: 'name' }, player.name),
    ...tags.map((tag) => element('span', { className: 'tag' }, tag)),
  ];
}
