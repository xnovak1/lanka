import type Phaser from 'phaser';
import { canPlace, footprint, type Placement } from '../../shared/items/placing.ts';
import { linkPortals } from '../../shared/items/portals.ts';
import type { Aim, PhaseView, PlayerId, PlayerView, SessionView } from '../../shared/protocol.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { labelAbove, outline } from './drawMarks.ts';
import { ItemFigure } from './items/ItemFigure.ts';
import { surroundingsOf } from './items/Surroundings.ts';
import { textPicture } from './pixels/text.ts';

/** Right behind the Item in the own hand. */
const DEPTH = 9;

/** The Items that the other Players hold over the Map, each with a frame and a name in its Player's colour. */
export class AimFigures {
  readonly #scene: Phaser.Scene;
  readonly #map: GameMap;
  readonly #ownId: PlayerId;
  readonly #figures = new Map<PlayerId, Phaser.GameObjects.Container>();
  /** What each figure was drawn for. */
  readonly #drawnFor = new Map<PlayerId, string>();
  #phase: PhaseView | undefined;

  constructor(scene: Phaser.Scene, map: GameMap, ownId: PlayerId) {
    this.#scene = scene;
    this.#map = map;
    this.#ownId = ownId;
  }

  update({ phase, players }: SessionView): void {
    if (phase === this.#phase) return;
    this.#phase = phase;
    const aims: Readonly<Record<PlayerId, Aim>> = phase.name === 'building' ? phase.aims : {};
    const items = phase.name === 'building' ? phase.items : [];
    for (const id of this.#figures.keys()) if (!aims[id]) this.#remove(id);
    for (const player of players) {
      const aim = aims[player.id];
      if (!aim || player.id === this.#ownId) continue;
      // Another Item on the Map can change what this one looks like, and whether it can go there.
      const wanted = JSON.stringify([aim, items.map(({ id }) => id)]);
      if (this.#drawnFor.get(player.id) === wanted) continue;
      this.#remove(player.id);
      this.#drawnFor.set(player.id, wanted);
      this.#figures.set(player.id, this.#draw(player, aim, items));
    }
  }

  #remove(id: PlayerId): void {
    this.#figures.get(id)?.destroy();
    this.#figures.delete(id);
    this.#drawnFor.delete(id);
  }

  #draw(player: PlayerView, aim: Aim, items: readonly Placement[]): Phaser.GameObjects.Container {
    const color = Number.parseInt(player.color.slice(1), 16);
    const all = linkPortals<Placement>([...items, aim]);
    const item = all.at(-1)!;
    const figure = new ItemFigure(this.#scene, item, surroundingsOf(this.#map, all, item)).containers;
    const alpha = canPlace(this.#map, items, aim) ? 0.75 : 0.4;
    for (const container of figure) container.setAlpha(alpha);
    // In front of the Item, so that nobody takes it for one that is placed.
    const g = this.#scene.add.graphics();
    outline(g, footprint(aim), color, 0.2, 3);
    const name = labelAbove(this.#scene, this.#map, footprint(aim), textPicture(this.#scene, player.name, color));
    return this.#scene.add.container(0, 0, [...figure, g, name]).setDepth(DEPTH);
  }
}
