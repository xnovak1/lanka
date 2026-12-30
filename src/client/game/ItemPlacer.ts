import Phaser from 'phaser';
import { definitionOf, type ItemType } from '../../shared/items/catalogue.ts';
import { COMBOS, findCombos, type Combo } from '../../shared/items/combos/catalogue.ts';
import type { PlacedItem, Rotation } from '../../shared/items/Item.ts';
import { bothEnds, canPlace, footprint, onMap, type Placement } from '../../shared/items/placing.ts';
import { pathOf, type Path } from '../../shared/items/projectiles.ts';
import type { Box } from '../../shared/simulation/collision.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE, INK, PIXEL } from './cells.ts';
import { ComboFigure } from './items/ComboFigure.ts';
import { ItemFigure } from './items/ItemFigure.ts';
import { surroundingsOf } from './items/Surroundings.ts';
import { snap, texture } from './pixels/Art.ts';
import { P } from './pixels/palette.ts';
import { textPicture } from './pixels/text.ts';

const ALLOWED: number = P.mint;
const NOT_ALLOWED: number = P.danger;
const COMBO: number = P.ember3;
/** Above everything else on the Map. */
const DEPTH = 10;

export interface ItemPlacerOptions {
  map: GameMap;
  /** The Player clicked where the Item can go. */
  place(placement: Placement): void;
  /** The Player wants to choose again. */
  putBack(): void;
}

/** The Item in the Player's hand: it follows the mouse, turns, and is placed with a click. */
export class ItemPlacer {
  readonly #scene: Phaser.Scene;
  readonly #options: ItemPlacerOptions;
  #type: ItemType | undefined;
  #turns = 0;
  /** Unknown until the mouse moves over the Map, because it was on the Offer before. */
  #pointer: Phaser.Input.Pointer | undefined;
  #items: readonly PlacedItem[] = [];
  #preview: Phaser.GameObjects.Container | undefined;
  /** One end of a pair, while the other is still in the hand. */
  #first: Placement | undefined;
  /** What the preview was drawn for. */
  #drawnFor = '';

  constructor(scene: Phaser.Scene, options: ItemPlacerOptions) {
    this.#scene = scene;
    this.#options = options;
    const follow = (pointer: Phaser.Input.Pointer) => {
      if (this.#type) this.#pointer = pointer;
    };
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, follow);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      follow(pointer);
      if (pointer.button === 2) this.#turns++;
      else if (pointer.button === 0) this.#place();
    });
    const { KEY_DOWN } = Phaser.Input.Keyboard.Events;
    scene.input.keyboard!.on(`${KEY_DOWN}R`, (event: KeyboardEvent) => {
      if (!event.repeat) this.#turns++;
    });
    scene.input.keyboard!.on(`${KEY_DOWN}ESC`, () => {
      if (this.#type) options.putBack();
    });
  }

  /** Puts an Item in the Player's hand, or takes it away. */
  hold(type: ItemType | undefined): void {
    this.#type = type;
    this.#turns = 0;
    this.#first = undefined;
    this.#pointer = undefined;
  }

  /** Draws the preview, given what is on the Map now. */
  update(items: readonly PlacedItem[]): void {
    this.#items = items;
    // Somebody else was faster.
    if (this.#first && !canPlace(this.#options.map, items, this.#first)) this.#first = undefined;
    const placement = this.#placement();
    const isAllowed = placement !== undefined && this.#canPlace(placement);
    const combos = placement && isAllowed ? combosWith(placement, items) : [];
    const first = this.#first;
    const rerouted = placement && isAllowed ? this.#rerouted(placement) : [];
    const wanted = placement ? JSON.stringify([placement, first, isAllowed, combos, rerouted]) : '';
    if (wanted === this.#drawnFor) return;
    this.#drawnFor = wanted;
    this.#preview?.destroy();
    this.#preview = placement && this.#draw(placement, isAllowed, combos, rerouted);
  }

  /** The new ways of Projectiles that this Item would turn or stop. */
  #rerouted(placement: Placement): Path[] {
    const { map } = this.#options;
    // Bombs are gone before anything is fired.
    if (definitionOf(placement).category === 'bomb') return [];
    return this.#items.flatMap((item) => {
      const [before, after] = [pathOf(map, this.#items, item), pathOf(map, this.#with(placement), item)];
      return JSON.stringify(before) === JSON.stringify(after) ? [] : [after];
    });
  }

  #place(): void {
    const placement = this.#placement();
    if (!placement || !this.#canPlace(placement)) return;
    if (definitionOf(placement).isPair && !this.#first) {
      this.#first = placement;
      return;
    }
    const { x, y } = placement;
    this.#options.place(this.#first ? { ...this.#first, exit: { x, y } } : placement);
    this.#first = undefined;
  }

  #canPlace(placement: Placement): boolean {
    return canPlace(this.#options.map, this.#first ? [...this.#items, this.#first] : this.#items, placement);
  }

  /** Everything on the Map if the Player clicked now. The Item in the hand comes last. */
  #with(placement: Placement): Placement[] {
    if (!this.#first) return [...this.#items, placement];
    const { x, y } = placement;
    return [...this.#items, ...bothEnds({ ...this.#first, exit: { x, y } })];
  }

  /** Where the Item would go, with its middle as close to the mouse as whole cells allow. */
  #placement(): Placement | undefined {
    const type = this.#type;
    if (!type || !this.#pointer) return undefined;
    const rotation = (this.#turns % definitionOf({ type }).rotations) as Rotation;
    const { width, height } = footprint({ type, x: 0, y: 0, rotation });
    // The camera never moves, so the canvas and the Map have the same coordinates.
    const { x, y } = this.#pointer;
    return {
      type,
      rotation,
      x: Math.round(x / CELL_SIZE - width / 2),
      y: Math.round(y / CELL_SIZE - height / 2),
    };
  }

  #draw(placement: Placement, isAllowed: boolean, combos: readonly Combo[], rerouted: readonly Path[]): Phaser.GameObjects.Container {
    const color = isAllowed ? ALLOWED : NOT_ALLOWED;
    const g = this.#scene.add.graphics();
    for (const box of definitionOf(placement).reach ?? []) outline(g, onMap(placement, box), color, 0.15, 2);
    const cells = footprint(placement);
    outline(g, cells, color, 0.35, 3);

    for (const path of rerouted) drawWay(g, path);

    const all = this.#with(placement);
    const added = all.slice(this.#items.length);
    const figure = added.flatMap(
      (item) => new ItemFigure(this.#scene, item, surroundingsOf(this.#options.map, all, item)).containers,
    );
    for (const container of figure) container.setAlpha(isAllowed ? 0.85 : 0.5);
    const preview = this.#scene.add.container(0, 0, [g, ...figure]).setDepth(DEPTH);
    if (!isAllowed) preview.add(this.#cross(cells));
    for (const combo of combos) preview.add(this.#combo(combo, placement));
    return preview;
  }

  /** What an Item would become part of, together with an Item that is already on the Map. */
  #combo(combo: Combo, placement: Placement): Phaser.GameObjects.GameObject[] {
    const g = this.#scene.add.graphics();
    for (const part of combo.parts) if (part !== placement) outline(g, footprint(part), COMBO, 0.25, 4);
    const { x, y, width, height } = footprint(placement);
    const isAtTop = y < 2;
    const label = this.#scene.add
      .image((x + width / 2) * CELL_SIZE, (isAtTop ? y + height : y) * CELL_SIZE, textPicture(this.#scene, `${COMBOS[combo.type].name}!`, P.gold, 'large', P.ember0))
      .setScale(PIXEL)
      .setOrigin(0.5, isAtTop ? 0 : 1);
    // Keeps it on the Map.
    const margin = label.displayWidth / 2 + 4;
    label.setX(snap(Phaser.Math.Clamp(label.x, margin, this.#options.map.width * CELL_SIZE - margin)));
    return [new ComboFigure(this.#scene, combo, this.#options.map).container, g, label];
  }

  /** So that nobody has to tell red from green. */
  #cross({ x, y, width, height }: Box): Phaser.GameObjects.Image {
    const key = texture(this.#scene, 'cross', 15, 15, (art) => {
      for (let i = 1; i < 12; i++) {
        art.rect(i + 1, i + 1, 2, 2, P.dangerLight);
        art.rect(13 - i, i + 1, 2, 2, P.dangerLight);
      }
      art.erase(0, 0);
      art.outline(P.white, true);
      art.outline(INK);
    });
    return this.#scene.add
      .image(snap((x + width / 2) * CELL_SIZE) - 14, snap((y + height / 2) * CELL_SIZE) - 14, key)
      .setOrigin(0)
      .setScale(PIXEL);
  }
}

/** The Combos that an Item would form if it were placed here. */
function combosWith(placement: Placement, items: readonly PlacedItem[]): Combo[] {
  return findCombos<Placement>([...items, placement]).filter(({ parts }) => parts.includes(placement));
}

/** A line along the way that something will fly. */
function drawWay(g: Phaser.GameObjects.Graphics, path: Path): void {
  g.fillStyle(COMBO, 0.9);
  for (const { x, y, direction, length } of path) {
    for (let along = 0; along < length * CELL_SIZE; along += 4 * PIXEL) {
      const [left, top] = [x * CELL_SIZE + direction.x * along, y * CELL_SIZE + direction.y * along];
      g.fillRect(left - PIXEL, top - PIXEL, 2 * PIXEL, 2 * PIXEL);
    }
  }
}

/** Corner brackets and a dashed edge, with a tint inside. */
function outline(g: Phaser.GameObjects.Graphics, box: Box, color: number, alpha: number, thickness: number): void {
  const [x, y] = [box.x * CELL_SIZE, box.y * CELL_SIZE];
  const [width, height] = [box.width * CELL_SIZE, box.height * CELL_SIZE];
  g.fillStyle(color, alpha).fillRect(x, y, width, height);
  const line = thickness > 2 ? 2 * PIXEL : PIXEL;
  const dash = 4 * PIXEL;
  g.fillStyle(color);
  for (let along = 0; along < width; along += 2 * dash) {
    for (const edge of [y, y + height - line]) g.fillRect(x + along, edge, dash, line).fillRect(x + width - along - dash, edge, dash, line);
  }
  for (let along = 0; along < height; along += 2 * dash) {
    for (const edge of [x, x + width - line]) g.fillRect(edge, y + along, line, dash).fillRect(edge, y + height - along - dash, line, dash);
  }
}
