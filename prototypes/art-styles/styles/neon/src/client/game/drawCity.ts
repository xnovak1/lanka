import { css, FONT, light, mix, tube } from './neon.ts';

/** Always the same city. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A district of signs at night, far enough back to stay out of the way of the Map. */
export function drawCity(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, css(0x040a13));
  sky.addColorStop(0.55, css(0x08202d));
  sky.addColorStop(1, css(0x103442));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Streets glow from below, warm in one place and cold in another.
  light(ctx, 0xd9803a, width * 0.3, height * 0.95, 520, 0.16);
  light(ctx, 0x2fb7a8, width * 0.74, height * 0.8, 620, 0.17);

  row(ctx, width, height, { seed: 11, color: 0x0d2a38, from: 0.26, to: 0.52, narrow: 46, wide: 92, windows: 0.035 });
  haze(ctx, width, height, 0.3);
  row(ctx, width, height, { seed: 47, color: 0x0a202d, from: 0.42, to: 0.7, narrow: 70, wide: 130, windows: 0.06 });
  billboard(ctx, 1110, 214);
  hotel(ctx, 212, 262);
  haze(ctx, width, height, 0.28);
  row(ctx, width, height, { seed: 83, color: 0x071823, from: 0.62, to: 0.84, narrow: 90, wide: 170, windows: 0.05 });
}

interface Row {
  seed: number;
  color: number;
  /** Where roofs are, as shares of the height. */
  from: number;
  to: number;
  narrow: number;
  wide: number;
  /** The share of windows that are lit. */
  windows: number;
}

function row(ctx: CanvasRenderingContext2D, width: number, height: number, look: Row): void {
  const random = dice(look.seed);
  for (let x = -20; x < width; ) {
    const size = look.narrow + random() * (look.wide - look.narrow);
    const top = height * (look.from + random() * (look.to - look.from));
    ctx.fillStyle = css(look.color);
    ctx.fillRect(x, top, size + 1, height - top);
    roof(ctx, look.color, x, top, size, random());
    ctx.fillStyle = css(mix(look.color, 0x4fa3a8, 0.13));
    ctx.fillRect(x, top, size, 1.5);
    for (let row = top + 14; row < height - 60; row += 17) {
      for (let column = x + 9; column < x + size - 12; column += 13) {
        const roll = random();
        if (roll < look.windows) ctx.fillStyle = css(roll < look.windows * 0.7 ? 0xc98f4e : 0x58a9a6, 0.34);
        else ctx.fillStyle = css(mix(look.color, 0x000000, 0.22));
        ctx.fillRect(column, row, 6, 9);
      }
    }
    x += size + (random() < 0.3 ? 14 : 0);
  }
}

function roof(ctx: CanvasRenderingContext2D, color: number, x: number, top: number, size: number, roll: number): void {
  ctx.fillStyle = ctx.strokeStyle = css(color);
  ctx.lineWidth = 2;
  const middle = x + size * 0.5;
  ctx.beginPath();
  if (roll < 0.3) {
    // A water tank on legs.
    ctx.fillRect(middle - 12, top - 32, 24, 20);
    ctx.moveTo(middle - 14, top - 32);
    ctx.lineTo(middle, top - 42);
    ctx.lineTo(middle + 14, top - 32);
    ctx.fill();
    for (const leg of [-9, 0, 9]) ctx.fillRect(middle + leg - 1, top - 12, 2, 12);
  } else if (roll < 0.6) {
    ctx.moveTo(middle, top);
    ctx.lineTo(middle, top - 46);
    ctx.moveTo(middle - 9, top - 30);
    ctx.lineTo(middle + 9, top - 30);
    ctx.moveTo(middle - 6, top - 38);
    ctx.lineTo(middle + 6, top - 38);
    ctx.stroke();
  } else if (roll < 0.8) {
    ctx.fillRect(x + size * 0.15, top - 13, size * 0.4, 13);
  }
}

function haze(ctx: CanvasRenderingContext2D, width: number, height: number, alpha: number): void {
  const fill = ctx.createLinearGradient(0, height * 0.35, 0, height);
  fill.addColorStop(0, css(0x1a4a58, 0));
  fill.addColorStop(1, css(0x1a4a58, alpha));
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
}

/** The name of the game over the roofs, on a scaffold. */
function billboard(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = css(0x0b2230);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let at = 0; at <= 260; at += 52) {
    ctx.moveTo(x + at, y - 84);
    ctx.lineTo(x + at, y + 190);
    if (at < 260) {
      ctx.moveTo(x + at, y + 60);
      ctx.lineTo(x + at + 52, y);
    }
  }
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 268, y);
  ctx.moveTo(x - 8, y - 84);
  ctx.lineTo(x + 268, y - 84);
  ctx.stroke();
  ctx.globalAlpha = 0.34;
  ctx.font = `92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = css(0x35c9bd);
  ctx.shadowBlur = 34;
  ctx.fillStyle = css(0x35a9a4);
  ctx.fillText('Lanka', x + 130, y - 10);
  ctx.restore();
}

function hotel(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = css(0x061520);
  ctx.fillRect(x, y, 34, 158);
  ctx.fillRect(x + 34, y + 20, 26, 4);
  ctx.fillRect(x + 34, y + 130, 26, 4);
  ctx.globalAlpha = 0.3;
  tube(ctx, 0xc98f4e, `M${x + 4} ${y + 4}h26v150h-26z`, { width: 1.5, glow: 5 });
  ctx.font = `25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = css(0xd99a50);
  ctx.shadowBlur = 14;
  ctx.fillStyle = css(0xd99a50);
  [...'HOTEL'].forEach((letter, index) => ctx.fillText(letter, x + 17, y + 31 + index * 28));
  ctx.restore();
}
