import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { INK } from './cells.ts';
import { FONT, mix } from './neon.ts';

const DOT = 5;
/** Pixels between the dot and the name. */
const GAP = 4;
/** How much of the way to its place a tag moves in 60 milliseconds. */
const EASING = 0.5;

/** The name above a Player, with a dot in their colour for when tags are stacked. */
export class NameTag {
  readonly #text: Phaser.GameObjects.Text;
  readonly #dot: Phaser.GameObjects.Arc;
  readonly #isLocal: boolean;
  /** Where its middle is, and its bottom without any tags in the way. */
  #x = 0;
  #y = 0;
  /** Pixels moved up to make room. */
  #raised = 0;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    // Slightly brighter, because the smoke test finds a Player's body by its exact colour.
    const { color } = Phaser.Display.Color.HexStringToColor(player.color).brighten(6);
    this.#isLocal = isLocal;
    this.#text = scene.add
      .text(0, 0, player.name, {
        fontFamily: FONT,
        fontSize: isLocal ? 21 : 18,
        // Light in the Player's own colour, which stays readable for all ten of them.
        color: `#${mix(color, 0xffffff, isLocal ? 0.85 : 0.68).toString(16).padStart(6, '0')}`,
        stroke: '#040a11',
        strokeThickness: 5,
        resolution: 2,
      })
      .setOrigin(0, 1)
      .setDepth(isLocal ? 4 : 3);
    this.#dot = scene.add.circle(0, 0, DOT, color).setStrokeStyle(1.5, isLocal ? 0xffffff : INK).setDepth(isLocal ? 4 : 3);
  }

  /** Puts it above this point. `arrange` then moves it there. */
  setAnchor(x: number, y: number): void {
    this.#x = x;
    this.#y = y;
  }

  destroy(): void {
    this.#text.destroy();
    this.#dot.destroy();
  }

  /**
   * Stacks tags that would cover each other, and keeps them on the Map. The Player at this screen has
   * theirs at the bottom, and the others keep their order so that they don't swap places.
   */
  static arrange(tags: readonly NameTag[], mapWidth: number, ms: number): void {
    const placed: Phaser.Geom.Rectangle[] = [];
    for (const tag of [...tags].sort((a, b) => Number(b.#isLocal) - Number(a.#isLocal))) {
      const width = 2 * DOT + GAP + tag.#text.width;
      // The stroke needs some room, but lines may be close together.
      const height = tag.#text.height - 5;
      const left = Phaser.Math.Clamp(tag.#x - width / 2, 2, mapWidth - width - 2);
      const box = new Phaser.Geom.Rectangle(left, tag.#y - height, width, height);
      for (;;) {
        const other = placed.find((other) => Phaser.Geom.Intersects.RectangleToRectangle(box, other));
        if (!other) break;
        box.y = other.y - height - 0.5;
      }
      placed.push(box);
      tag.#moveTo(left, tag.#y - box.bottom, ms);
    }
  }

  #moveTo(left: number, raised: number, ms: number): void {
    this.#raised += (raised - this.#raised) * (1 - EASING ** (ms / 60));
    const bottom = Math.max(this.#text.height, this.#y - this.#raised);
    this.#dot.setPosition(left + DOT, bottom - this.#text.height / 2);
    this.#text.setPosition(left + 2 * DOT + GAP, bottom);
  }
}
