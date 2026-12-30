import { type Art, chance, dither } from './Art.ts';
import { P } from './palette.ts';

const SKY = [0x211a4d, 0x2c215c, 0x3d2a6c, 0x53347a, 0x6d4186, 0x8a4f8c, 0xa9618d, 0xc97a8a, 0xe59a85, 0xf5bd8a];
const SUN = { x: 540, y: 262, radius: 34 };
/** Where the sky ends behind the mountains. */
const HORIZON = 318;

/** A valley at sunset, far behind the Map. It has less contrast than everything that matters. */
export function paintScenery(art: Art): void {
  paintSky(art);
  paintClouds(art);
  paintMountains(art);
  paintHills(art);
  paintForest(art, 330, 0x5a3a78, 0x6b4584, 26, 1);
  paintMist(art, 346, 0x6b4688);
  paintForest(art, 372, 0x3f2a60, 0x4d326c, 38, 2);
  paintGlow(art);
}

function paintSky(art: Art): void {
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      const distance = Math.hypot(x - SUN.x, (y - SUN.y) * 1.25);
      const glow = Math.max(0, 1 - distance / 230) ** 1.5 * 2.6;
      const level = Math.min(SKY.length - 1.01, (Math.min(1, y / HORIZON) ** 1.15) * (SKY.length - 2.4) + glow);
      const whole = Math.floor(level);
      // Bands of flat colour, dithered only where they meet.
      const blend = (level - whole - 0.5) * 2.2 + 0.5;
      art.dot(x, y, SKY[whole + (dither(x, y, blend) ? 1 : 0)]!);
    }
  }
  for (let i = 0; i < 90; i++) {
    const [x, y] = [Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) ** 1.6 * 120)];
    const color = chance(i, 3) < 0.3 ? 0xb9a5e0 : 0x6f5fa6;
    art.dot(x, y, color);
    if (i % 15 === 0) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) art.dot(x + dx, y + dy, 0x6f5fa6);
      art.dot(x, y, 0xf0e6ff);
    }
  }
  const { x: sunX, y: sunY, radius } = SUN;
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (x * x + y * y > radius * radius) continue;
      art.dot(sunX + x, sunY + y, y < -6 ? 0xffe3a3 : dither(x + 64, y + 64, (y + 10) / 30) ? 0xfbbf83 : 0xffd392);
    }
  }
}

/** Each is a few flattened puffs on a straight bottom, lit from below by the low sun. */
function paintClouds(art: Art): void {
  const clouds = [
    [90, 92, 1.5], [262, 58, 1], [420, 112, 1.3], [660, 84, 1.7], [735, 176, 1], [190, 186, 1.1], [352, 218, 0.8], [30, 236, 1],
  ] as const;
  clouds.forEach(([left, bottom, scale], index) => {
    const puffs = Array.from({ length: 7 }, (_, i) => ({
      x: left + (i - 3) * 13 * scale + chance(index, i) * 6,
      r: (6 + chance(i, index, 4) * 7 + (3 - Math.abs(i - 3)) * 2.4) * scale * 0.8,
    }));
    for (let y = Math.floor(bottom - 26 * scale); y <= bottom; y++) {
      for (let x = Math.floor(left - 62 * scale); x < left + 66 * scale; x++) {
        const up = bottom - y;
        const inside = puffs.some((puff) => Math.hypot((x - puff.x) / 1.35, up * 1.25) < puff.r);
        if (!inside) continue;
        const isTop = !puffs.some((puff) => Math.hypot((x - puff.x) / 1.35, (up + 2) * 1.25) < puff.r);
        const light = 1 - up / (16 * scale);
        const warm = bottom > 150;
        const [dark, middle, lit] = warm ? [0x9a5a90, 0xb96f92, 0xe0918c] : [0x4c3278, 0x643f84, 0x935892];
        art.dot(x, y, isTop ? middle : dither(x, y, light * 1.5 - 0.6) ? lit : dither(x, y, light * 2) ? middle : dark);
      }
    }
    // Wisps below it.
    for (let x = Math.floor(left - 40 * scale); x < left + 52 * scale; x++) art.dot(x, bottom + 2, bottom > 150 ? 0xe0918c : 0x7a4a8a);
  });
}

function paintMountains(art: Art): void {
  const peaks = [
    [738, 168, 118], [212, 172, 118], [40, 186, 104], [640, 206, 92], [318, 218, 90], [128, 232, 84], [446, 236, 78],
  ] as const;
  for (const [px, top, half] of peaks) {
    for (let x = Math.max(0, Math.floor(px - half * 1.4)); x < px + half * 1.4; x++) {
      const jag = Math.round((chance(x >> 2, px) - 0.5) * 5 + (chance(x >> 4, px, 1) - 0.5) * 10);
      const start = Math.round(top + (Math.abs(x - px) / half) ** 0.9 * (HORIZON - top) + jag * Math.min(1, Math.abs(x - px) / 12));
      for (let y = start; y < 350; y++) {
        // The ridge winds down from the peak. The side towards the sun is lit.
        const ridge = px + Math.sin((y - top) / 9) * 5 + (chance(y >> 2, px) - 0.5) * 8;
        const toRidge = px < SUN.x ? x - ridge : ridge - x;
        const isLit = toRidge > 0;
        // Gullies on the lit side, and lit ledges on the dark one.
        const isRock = chance((x + y) >> 3, (x - y) >> 2, px) < 0.07;
        const haze = (y - 230) / 110;
        const snow = y - top < 22 + chance(x >> 1, px, 2) * 14 - Math.abs(x - px) * 0.15;
        if (snow) art.dot(x, y, isLit ? 0xd0939c : 0x8a6099);
        else if (dither(x, y, haze)) art.dot(x, y, isLit !== isRock ? 0xa86a90 : 0x8d5a90);
        else art.dot(x, y, isLit !== isRock ? 0x94608f : 0x6e4888);
      }
    }
  }
}

function paintHills(art: Art): void {
  const ridge = (x: number) => 296 + Math.sin(x / 47) * 9 + Math.sin(x / 19 + 2) * 3;
  for (let x = 0; x < art.width; x++) {
    const top = Math.round(ridge(x));
    for (let y = top; y < 350; y++) {
      art.dot(x, y, y < top + 2 ? 0x9b6192 : dither(x, y, (y - top) / 60) ? 0x7d5490 : 0x71498a);
    }
  }
  // A castle that nobody has reached yet.
  const [left, base] = [330, Math.round(ridge(345)) + 4];
  const [stone, light, roof] = [0x5c3d7e, 0x7c5090, 0x4b3172];
  for (const [x, width, height] of [[0, 9, 34], [9, 16, 18], [25, 7, 27], [15, 7, 44]] as const) {
    art.rect(left + x, base - height, width, height, stone);
    art.rect(left + x + width - 2, base - height, 2, height, light);
    if (width < 10) {
      for (let i = 0; i <= width + 2; i++) {
        const half = Math.floor(((i + 1) * (width / 2 + 1)) / (width + 3));
        art.rect(left + x + (width >> 1) - half, base - height - width - 2 + i, half * 2 + 1, 1, roof);
      }
    } else for (let i = 0; i < width; i += 4) art.rect(left + x + i, base - height - 2, 2, 2, stone);
  }
  for (const [x, y] of [[4, 26], [18, 36], [18, 28], [28, 20], [12, 10]] as const) art.rect(left + x, base - y, 1, 2, 0xf3c07f);
}

/** A row of fir trees, down to the bottom of the picture. */
function paintForest(art: Art, floor: number, color: number, light: number, size: number, seed: number): void {
  for (let x = 0; x < art.width; x++) for (let y = floor; y < art.height; y++) art.dot(x, y, color);
  for (let i = -1; i < art.width / (size / 3); i++) {
    const middle = Math.round(i * (size / 3) + chance(i, seed) * 6);
    const height = Math.round(size * (0.65 + chance(i, seed, 1) * 0.6));
    for (let down = 0; down < height + 6; down++) {
      const step = 6;
      const half = Math.floor((down % step) * 0.55 + Math.floor(down / step) * 1.3);
      for (let dx = -half; dx <= half; dx++) {
        const isLit = middle < SUN.x ? dx >= half - 1 : dx <= 1 - half;
        art.dot(middle + dx, floor - height + down, isLit && down % step > 1 ? light : color);
      }
    }
  }
}

function paintMist(art: Art, middle: number, color: number): void {
  for (let y = middle - 14; y < middle + 16; y++) {
    for (let x = 0; x < art.width; x++) {
      const share = 0.5 - Math.abs(y - middle - Math.sin(x / 31) * 3) / 26;
      if (dither(x, y, share)) art.dot(x, y, color);
    }
  }
}

/** The light of the lava on whatever is just above it. */
function paintGlow(art: Art): void {
  for (let y = 340; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      if (dither(x, y, (y - 352) / 90)) art.dot(x, y, 0x6e2a58);
      if (dither(x + 1, y + 2, (y - 382) / 60)) art.dot(x, y, 0xa03650);
    }
  }
}

/** One moment of the lava, on a strip as wide as the Map. */
export function paintLava(art: Art, frame: number, frameCount: number, surface: number): void {
  const phase = (frame / frameCount) * Math.PI * 2;
  for (let x = 0; x < art.width; x++) {
    const top = Math.round(surface + Math.sin(x / 7 + phase) * 1.4 + Math.sin(x / 17 - phase) * 1.6);
    for (let y = top; y < art.height; y++) {
      const depth = y - top;
      const flow = Math.sin(x / 9 + Math.sin(y / 3 + phase) * 1.2) + Math.sin(x / 23 + y / 2 - phase);
      const level = depth + flow * 2.2;
      art.dot(
        x,
        y,
        depth === 0 ? P.ember5 : depth === 1 ? P.ember4 : level < 4 ? P.ember3 : level < 8 ? P.ember2 : level < 15 ? P.ember1 : P.ember0,
      );
    }
    for (let y = top - 12; y < top; y++) if (dither(x, y, 0.55 - (top - y) / 18)) art.dot(x, y, P.ember2, 0.55);
  }
  // Bubbles grow and burst, each at its own time.
  for (let i = 0; i < 26; i++) {
    const age = (frame + Math.floor(chance(i, 5) * frameCount)) % frameCount;
    const x = Math.round(chance(i, 6) * art.width);
    const y = surface + 2;
    if (age < 2) art.rect(x - 1, y - age, 3, 2 + age, P.ember4);
    else if (age === 2) {
      art.rect(x - 2, y - 3, 5, 4, P.ember3);
      art.dot(x - 1, y - 2, P.ember5);
    } else for (const dx of [-3, 0, 3]) art.dot(x + dx, y - 5 - (dx === 0 ? 2 : 0), P.ember4);
  }
}
