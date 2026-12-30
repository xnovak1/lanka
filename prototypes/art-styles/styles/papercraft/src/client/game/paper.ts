import Phaser from 'phaser';

/**
 * The paper everything is made of. All shapes are cut out once on 2D canvases, and used as textures from
 * then on. Coordinates are in pixels of the Map, as elsewhere.
 */

/** Texture pixels per pixel of the Map. */
export const RES = 2;
/** Room around each cut-out, for whatever sticks out. */
const PAD = 6;
const SHADOW_BLUR = 2.2;
const SHADOW_ALPHA = 0.3;

export const CREAM = '#fff6e2';
export const CRAYON = '#4a3428';
export const RED = '#d8324a';
export const DISPLAY_FONT = '"Chelsea Market", "Patrick Hand", "Trebuchet MS", sans-serif';

export type Ctx = CanvasRenderingContext2D;
export type Point = readonly [x: number, y: number];

/** Always the same numbers for the same seed, so that nothing changes shape between two games. */
export function randomFrom(seed: number): () => number {
  let a = (seed * 0x9e3779b9) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// ---------------------------------------------------------------- Shapes. All go clockwise.

export const rect = (x: number, y: number, w: number, h: number): Point[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A rectangle with its corners snipped or rounded. */
export function rounded(x: number, y: number, w: number, h: number, r: number, detail = 4): Point[] {
  const corners = [
    [x + w - r, y + r, -90],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, 90],
    [x + r, y + r, 180],
  ] as const;
  return corners.flatMap(([cx, cy, from]) =>
    Array.from({ length: detail + 1 }, (_, i): Point => {
      const angle = ((from + (i / detail) * 90) * Math.PI) / 180;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    }),
  );
}

export const disc = (x: number, y: number, rx: number, ry = rx, sides = 18): Point[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * 2 * Math.PI;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });

export const star = (x: number, y: number, points: number, inner: number, outer: number, turn = -Math.PI / 2): Point[] =>
  Array.from({ length: points * 2 }, (_, i) => {
    const angle = turn + (i * Math.PI) / points;
    const radius = i % 2 === 0 ? outer : inner;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** Makes edges slightly crooked, as cut by hand. Only inwards, so that nothing gets larger than it is. */
export function handCut(shape: readonly Point[], seed: number, by = 1, every = 13): Point[] {
  const random = randomFrom(seed);
  return shape.flatMap(([x, y], index): Point[] => {
    const [toX, toY] = shape[(index + 1) % shape.length]!;
    const [dx, dy] = [toX - x, toY - y];
    const length = Math.hypot(dx, dy);
    if (length < every) return [[x, y]];
    const count = Math.round(length / every);
    const points: Point[] = [[x, y]];
    for (let i = 1; i < count; i++) {
      const along = (i + (random() - 0.5) * 0.5) / count;
      const inwards = random() * by;
      points.push([x + dx * along - (dy / length) * inwards, y + dy * along + (dx / length) * inwards]);
    }
    return points;
  });
}

// ---------------------------------------------------------------- Drawing

let grainTile: HTMLCanvasElement | undefined;

/** Fibres and specks, dark and light, on a transparent tile. */
function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const size = 256;
  grainTile = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = grainTile.getContext('2d')!;
  const random = randomFrom(7);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = random();
    const isLight = value > 0.5;
    image.data.fill(isLight ? 255 : 60, i, i + 3);
    image.data[i + 3] = Math.abs(value - 0.5) * 50;
  }
  ctx.putImageData(image, 0, 0);
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const [x, y, angle, length] = [random() * size, random() * size, random() * 7, 4 + random() * 12];
    ctx.strokeStyle = i % 2 === 0 ? 'rgb(255 255 255 / 22%)' : 'rgb(70 40 20 / 11%)';
    ctx.lineWidth = 0.8 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length, x + Math.cos(angle + 0.9) * length, y + Math.sin(angle + 0.9) * length);
    ctx.stroke();
  }
  return grainTile;
}

export function trace(ctx: Ctx, points: readonly Point[], close = true): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (close) ctx.closePath();
}

export interface Paper {
  fill: string;
  /** The pale edge where the paper was cut. */
  rim?: string;
  rimWidth?: number;
  /** How rough the paper is, from 0. */
  grain?: number;
  /** A shadow on what lies below, for papers glued on top of each other. */
  shadow?: number;
  /** Lights the paper from the top left. */
  light?: number;
  /** Drawn onto the paper, and cut off at its edge. */
  inside?(ctx: Ctx): void;
}

/** Glues a piece of paper with this shape onto the canvas. */
export function paper(ctx: Ctx, shape: readonly Point[], options: Paper): void {
  const { fill, rim = CREAM, rimWidth = 1.6, grain: roughness = 1, shadow = 0, light = 0.12, inside } = options;
  ctx.save();
  trace(ctx, shape);
  ctx.save();
  if (shadow > 0) {
    // Shadows ignore the scale of the canvas.
    ctx.shadowColor = 'rgb(60 35 20 / 38%)';
    ctx.shadowBlur = shadow * 1.6 * RES;
    ctx.shadowOffsetX = shadow * 0.6 * RES;
    ctx.shadowOffsetY = shadow * RES;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.clip();
  const [xs, ys] = [shape.map(([x]) => x), shape.map(([, y]) => y)];
  const [left, top, right, bottom] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  if (light > 0) {
    const gradient = ctx.createLinearGradient(left, top, left + (right - left) * 0.3, bottom);
    gradient.addColorStop(0, `rgb(255 255 255 / ${light})`);
    gradient.addColorStop(0.5, 'rgb(255 255 255 / 0%)');
    gradient.addColorStop(1, `rgb(80 40 20 / ${light})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, right - left, bottom - top);
  }
  inside?.(ctx);
  if (roughness > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, roughness);
    ctx.scale(1 / RES, 1 / RES);
    ctx.fillStyle = ctx.createPattern(grain(), 'repeat')!;
    ctx.fillRect(left * RES, top * RES, (right - left) * RES, (bottom - top) * RES);
    ctx.restore();
  }
  if (rimWidth > 0) {
    trace(ctx, shape);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rim;
    ctx.lineWidth = rimWidth * 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function line(ctx: Ctx, points: readonly Point[], color: string, width: number, dash: number[] = []): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  trace(ctx, points, false);
  ctx.stroke();
  ctx.restore();
}

/** A wax crayon: a few thin strokes that don't quite meet. */
export function crayon(ctx: Ctx, points: readonly Point[], color: string, width: number, seed = 1): void {
  const random = randomFrom(seed);
  ctx.save();
  ctx.globalAlpha *= 0.62;
  for (let i = 0; i < 3; i++) {
    const wobble = () => (random() - 0.5) * width * 0.7;
    line(ctx, points.map(([x, y]): Point => [x + wobble(), y + wobble()]), color, width * 0.62);
  }
  ctx.restore();
}

/** The brass head of a split pin. */
export function pin(ctx: Ctx, x: number, y: number, radius: number): void {
  ctx.save();
  ctx.shadowColor = 'rgb(60 35 20 / 45%)';
  ctx.shadowBlur = 2 * RES;
  ctx.shadowOffsetY = RES;
  const shine = ctx.createRadialGradient(x - radius * 0.4, y - radius * 0.4, 0, x, y, radius);
  shine.addColorStop(0, '#fff3bf');
  shine.addColorStop(0.45, '#e3b34a');
  shine.addColorStop(1, '#a87420');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Tape with red and white stripes. Only what kills has it. */
export function dangerTape(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 3): void {
  paper(ctx, handCut(rect(x, y, w, h), seed, 0.5, 6), {
    fill: '#fffaf0',
    rimWidth: 0,
    grain: 0.5,
    light: 0,
    shadow: 1,
    inside() {
      ctx.fillStyle = RED;
      for (let at = x - h; at < x + w + h; at += 8) {
        trace(ctx, [[at, y + h], [at + h, y], [at + h + 4.6, y], [at + 4.6, y + h]]);
        ctx.fill();
      }
    },
  });
}

/** See-through sticky tape with ragged ends. */
export function clearTape(ctx: Ctx, x: number, y: number, w: number, h: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const ragged = (side: number): Point[] =>
    Array.from({ length: 7 }, (_, i) => [side * (w / 2 - (i % 2) * 1.5), side * (-h / 2 + (i / 6) * h)]);
  trace(ctx, [...ragged(1), ...ragged(-1)]);
  ctx.fillStyle = 'rgb(255 248 214 / 62%)';
  ctx.fill();
  ctx.fillStyle = 'rgb(255 255 255 / 35%)';
  ctx.fillRect(-w / 2 + 2, -h / 2 + 1, w - 4, h * 0.25);
  ctx.restore();
}

// ---------------------------------------------------------------- Textures

const sizes = new Map<string, readonly [number, number]>();
const shadowOf = (key: string) => `${key}:shadow`;

/** Draws a texture, unless the game has it already. (0, 0) of the drawing is the top left of its cells. */
export function bake(scene: Phaser.Scene, name: string, w: number, h: number, draw: (ctx: Ctx) => void, hasShadow = true): string {
  const key = `paper:${name}`;
  if (scene.textures.exists(key)) return key;
  sizes.set(key, [w, h]);
  const [width, height] = [Math.ceil((w + 2 * PAD) * RES), Math.ceil((h + 2 * PAD) * RES)];
  const texture = scene.textures.createCanvas(key, width, height)!;
  const ctx = texture.context;
  ctx.scale(RES, RES);
  ctx.translate(PAD, PAD);
  draw(ctx);
  texture.refresh();
  if (hasShadow) {
    const shadow = scene.textures.createCanvas(shadowOf(key), width, height)!;
    // The drawing itself is outside, and only its shadow is on the canvas.
    shadow.context.shadowColor = 'rgb(56 32 20)';
    shadow.context.shadowBlur = SHADOW_BLUR * 2 * RES;
    shadow.context.shadowOffsetX = 2 * width;
    shadow.context.drawImage(texture.canvas, -2 * width, 0);
    shadow.refresh();
  }
  return key;
}

/** An image of a texture from `bake`. This point of the drawing is its origin. */
export function image(scene: Phaser.Scene, key: string, x = 0, y = 0): Phaser.GameObjects.Image {
  const [w, h] = sizes.get(key.replace(/:shadow$/, ''))!;
  return scene.add
    .image(x, y, key)
    .setOrigin((x + PAD) / (w + 2 * PAD), (y + PAD) / (h + 2 * PAD))
    .setScale(1 / RES);
}

/** A cut-out that floats a little above what is behind it. Both move together. */
export class CutOut {
  readonly image: Phaser.GameObjects.Image;
  readonly #shadow: Phaser.GameObjects.Image;
  #lift: Point;

  /** `lift` is where the shadow falls, seen from the figure. */
  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, key: string, lift: Point, x = 0, y = 0) {
    this.#lift = lift;
    this.#shadow = image(scene, shadowOf(key), x, y).setAlpha(SHADOW_ALPHA);
    this.image = image(scene, key, x, y);
    parent.add([this.#shadow, this.image]);
    this.place(x, y);
  }

  place(x: number, y: number): this {
    this.image.setPosition(x, y);
    this.#shadow.setPosition(x + this.#lift[0], y + this.#lift[1]);
    return this;
  }

  /** For a figure that turned around, while the light didn't. */
  lift(x: number, y: number): this {
    this.#lift = [x, y];
    return this.place(this.image.x, this.image.y);
  }

  turn(angle: number): this {
    this.image.setRotation(angle);
    this.#shadow.setRotation(angle);
    return this;
  }

  stretch(x: number, y: number): this {
    this.image.setScale(x / RES, y / RES);
    this.#shadow.setScale(x / RES, y / RES);
    return this;
  }

  fade(alpha: number): this {
    this.image.setAlpha(alpha);
    this.#shadow.setAlpha(alpha * SHADOW_ALPHA);
    return this;
  }

  show(isVisible: boolean): this {
    this.image.setVisible(isVisible);
    this.#shadow.setVisible(isVisible);
    return this;
  }

  use(key: string): this {
    if (this.image.texture.key !== key) {
      this.image.setTexture(key);
      this.#shadow.setTexture(shadowOf(key));
    }
    return this;
  }
}

/** Where shadows fall in the figure of an Item, which may be turned while the light stays where it is. */
export function liftIn(figure: Phaser.GameObjects.Container, distance = 3): Point {
  const angle = -(figure.parentContainer?.rotation ?? 0);
  const [x, y] = [distance * 0.6, distance];
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
}

/** For Items that don't move: one cut-out from the top left of its cells. */
export function still(scene: Phaser.Scene, figure: Phaser.GameObjects.Container, key: string): CutOut {
  return new CutOut(scene, figure, key, liftIn(figure));
}

/** Text is measured with whatever font there is, so it is measured again once the right one has loaded. */
export function whenFontLoads(text: Phaser.GameObjects.Text, then?: () => void): Phaser.GameObjects.Text {
  const font = `16px ${DISPLAY_FONT}`;
  if (document.fonts.check(font, text.text)) return text;
  void document.fonts.load(font, text.text).then(() => {
    if (!text.active) return;
    text.setFontFamily(DISPLAY_FONT);
    then?.();
  });
  return text;
}
