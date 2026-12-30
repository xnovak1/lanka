import Phaser from 'phaser';
import { definitionOf, type ItemType } from '../../shared/items/catalogue.ts';
import { COMBOS, findCombos, type Combo } from '../../shared/items/combos/catalogue.ts';
import type { PlacedItem, Rotation } from '../../shared/items/Item.ts';
import { canPlace, footprint, onMap, type Placement } from '../../shared/items/placing.ts';
import type { Box } from '../../shared/simulation/collision.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE } from './cells.ts';
import { ComboFigure } from './items/ComboFigure.ts';
import { ItemFigure } from './items/ItemFigure.ts';
import { DISPLAY_FONT, whenFontLoads } from './paper.ts';

const ALLOWED = 0x1f9d4c;
const NOT_ALLOWED = 0xd0202f;
const COMBO = 0xf77f00;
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
    this.#pointer = undefined;
  }

  /** Draws the preview, given what is on the Map now. */
  update(items: readonly PlacedItem[]): void {
    this.#items = items;
    const placement = this.#placement();
    const isAllowed = placement !== undefined && canPlace(this.#options.map, items, placement);
    const combos = placement && isAllowed ? combosWith(placement, items) : [];
    const wanted = placement ? JSON.stringify([placement, isAllowed, combos]) : '';
    if (wanted === this.#drawnFor) return;
    this.#drawnFor = wanted;
    this.#preview?.destroy();
    this.#preview = placement && this.#draw(placement, isAllowed, combos);
  }

  #place(): void {
    const placement = this.#placement();
    if (placement && canPlace(this.#options.map, this.#items, placement)) this.#options.place(placement);
  }

  /** Where the Item would go, with its middle as close to the mouse as whole cells allow. */
  #placement(): Placement | undefined {
    const type = this.#type;
    if (!type || !this.#pointer) return undefined;
    const rotation = (this.#turns % definitionOf({ type }).rotations) as Rotation;
    const { width, height } = footprint({ type, x: 0, y: 0, rotation });
    // The canvas can have more pixels than the Map.
    const { x, y } = this.#scene.cameras.main.getWorldPoint(this.#pointer.x, this.#pointer.y);
    return {
      type,
      rotation,
      x: Math.round(x / CELL_SIZE - width / 2),
      y: Math.round(y / CELL_SIZE - height / 2),
    };
  }

  #draw(placement: Placement, isAllowed: boolean, combos: readonly Combo[]): Phaser.GameObjects.Container {
    const color = isAllowed ? ALLOWED : NOT_ALLOWED;
    const g = this.#scene.add.graphics();
    for (const box of definitionOf(placement).reach ?? []) outline(g, onMap(placement, box), color, 0.15, 2);
    const cells = footprint(placement);
    outline(g, cells, color, 0.35, 3);

    const figure = new ItemFigure(this.#scene, placement).containers;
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
      .text((x + width / 2) * CELL_SIZE, (isAtTop ? y + height : y) * CELL_SIZE, `${COMBOS[combo.type].name}!`, {
        fontFamily: DISPLAY_FONT,
        fontSize: 22,
        color: '#c43e00',
        stroke: '#fff8e8',
        strokeThickness: 6,
        resolution: 2,
      })
      .setOrigin(0.5, isAtTop ? -0.2 : 1.2);
    whenFontLoads(label);
    // Keeps it on the Map.
    const margin = label.width / 2 + 4;
    label.setX(Phaser.Math.Clamp(label.x, margin, this.#options.map.width * CELL_SIZE - margin));
    return [new ComboFigure(this.#scene, combo, this.#options.map).container, g, label];
  }

  /** So that nobody has to tell red from green. */
  #cross({ x, y, width, height }: Box): Phaser.GameObjects.Graphics {
    const g = this.#scene.add.graphics({ x: (x + width / 2) * CELL_SIZE, y: (y + height / 2) * CELL_SIZE });
    for (const [thickness, color] of [
      [9, 0xffffff],
      [5, NOT_ALLOWED],
    ] as const) {
      g.lineStyle(thickness, color).lineBetween(-9, -9, 9, 9).lineBetween(9, -9, -9, 9);
    }
    return g;
  }
}

/** The Combos that an Item would form if it were placed here. */
function combosWith(placement: Placement, items: readonly PlacedItem[]): Combo[] {
  return findCombos<Placement>([...items, placement]).filter(({ parts }) => parts.includes(placement));
}

/** See-through paper with a running stitch around it. */
function outline(g: Phaser.GameObjects.Graphics, box: Box, color: number, alpha: number, thickness: number): void {
  const [x, y] = [box.x * CELL_SIZE, box.y * CELL_SIZE];
  const [width, height] = [box.width * CELL_SIZE, box.height * CELL_SIZE];
  g.fillStyle(color, alpha).fillRect(x, y, width, height);
  const stitch = (fromX: number, fromY: number, dx: number, dy: number, length: number) => {
    const count = Math.round(length / 8);
    for (let i = 0; i < count; i++) {
      const [from, to] = [((i + 0.2) * length) / count, ((i + 0.8) * length) / count];
      g.lineBetween(fromX + dx * from, fromY + dy * from, fromX + dx * to, fromY + dy * to);
    }
  };
  for (const [wide, tone] of [
    [thickness + 2.5, 0xfff8e8],
    [thickness, color],
  ] as const) {
    g.lineStyle(wide, tone);
    stitch(x, y, 1, 0, width);
    stitch(x, y + height, 1, 0, width);
    stitch(x, y, 0, 1, height);
    stitch(x + width, y, 0, 1, height);
  }
}
