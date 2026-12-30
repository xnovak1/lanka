import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { PIXEL } from './cells.ts';
import { snap, texture } from './pixels/Art.ts';
import { P } from './pixels/palette.ts';
import { textPicture } from './pixels/text.ts';

/** Width of the gem, in Map pixels. */
const GEM = 7 * PIXEL;
const GAP = -PIXEL;
/** Room above the own Player for the arrow. */
const ARROW = 5 * PIXEL;
/** How much of the way to its place a tag moves in 60 milliseconds. */
const EASING = 0.5;
/** Empty rows below and above the letters, in Map pixels. */
const [BELOW, ABOVE] = [3 * PIXEL, 3 * PIXEL];

/** The name above a Player, with a gem in their colour for when tags are stacked. */
export class NameTag {
  readonly #text: Phaser.GameObjects.Image;
  readonly #gem: Phaser.GameObjects.Image;
  readonly #arrow: Phaser.GameObjects.Image | undefined;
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
    const depth = isLocal ? 4 : 3;
    const add = (key: string) => scene.add.image(0, 0, key).setOrigin(0, 1).setScale(PIXEL).setDepth(depth);
    this.#text = add(textPicture(scene, player.name, isLocal ? P.gold : P.white));
    this.#gem = add(gemPicture(scene, color));
    if (isLocal) this.#arrow = add(arrowPicture(scene));
  }

  /** Puts it above this point. `arrange` then moves it there. */
  setAnchor(x: number, y: number): void {
    this.#x = x;
    this.#y = this.#isLocal ? y - ARROW : y;
    this.#arrow?.setPosition(snap(x - 3.5 * PIXEL), snap(y + PIXEL));
  }

  destroy(): void {
    this.#text.destroy();
    this.#gem.destroy();
    this.#arrow?.destroy();
  }

  /**
   * Stacks tags that would cover each other, and keeps them on the Map. The Player at this screen has
   * theirs at the bottom, and the others keep their order so that they don't swap places.
   */
  static arrange(tags: readonly NameTag[], mapWidth: number, ms: number): void {
    const placed: Phaser.Geom.Rectangle[] = [];
    for (const tag of [...tags].sort((a, b) => Number(b.#isLocal) - Number(a.#isLocal))) {
      const width = GEM + GAP + tag.#text.displayWidth;
      const height = tag.#text.displayHeight - BELOW - ABOVE;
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
    const bottom = snap(Math.max(this.#text.displayHeight, this.#y - this.#raised + BELOW));
    this.#gem.setPosition(snap(left), bottom - 4 * PIXEL);
    this.#text.setPosition(snap(left) + GEM + GAP, bottom);
  }
}

function gemPicture(scene: Phaser.Scene, color: number): string {
  return texture(scene, `gem-${color}`, 7, 7, (art) => {
    art.rows(['.GG.', 'GWGG', 'GGGG', '.GG.'], { G: color, W: P.white }, 1, 1);
    art.outline(P.ink);
  });
}

function arrowPicture(scene: Phaser.Scene): string {
  return texture(scene, 'own-arrow', 7, 5, (art) => {
    art.rows(['GGGGG', '.GGG.', '..G..'], { G: P.gold }, 1, 1);
    art.outline(P.ink);
  });
}
