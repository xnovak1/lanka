import { CELL } from '../cells.ts';
import { dither, frames, picture } from '../pixels/Art.ts';
import { mix, P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const [WIDTH, HEIGHT] = [CELL, 2 * CELL];
const FRAMES = 8;
const STEPS_PER_FRAME = 5;
const ARMS = 2;

/** An oval ring with a whirl inside. It is grey and still while it leads nowhere. */
export const drawPortal: Drawing = (scene, figure, _, { isLinked = true }) => {
  const color = isLinked ? P.violet1 : P.stone2;
  const [dark, light] = [mix(color, P.ink, 0.65), mix(color, P.white, 0.6)];
  const whirl = frames(scene, `portal-${isLinked}`, FRAMES, WIDTH, HEIGHT, (art, frame) => {
    art.fill((x, y) => {
      const [dx, dy] = [(x - (WIDTH - 1) / 2) / (WIDTH / 2), (y - (HEIGHT - 1) / 2) / (HEIGHT / 2)];
      const distance = Math.hypot(dx, dy);
      if (distance > 1) return undefined;
      if (distance > 0.88) return P.ink;
      if (distance > 0.72) return dx + dy < -0.2 ? light : color;
      if (distance < 0.14) return P.white;
      const turn = (Math.atan2(dy, dx) / (2 * Math.PI)) * ARMS + distance * 1.6 + (frame / FRAMES);
      const arm = ((turn % 1) + 1) % 1;
      return arm < 0.28 ? light : arm < 0.5 ? color : dither(x, y, 0.35) ? color : dark;
    });
  });
  const image = picture(scene, whirl[0]!);
  figure.add(image);
  if (!isLinked) return;
  return ({ step }) => image.setTexture(whirl[Math.floor(step / STEPS_PER_FRAME) % FRAMES]!);
};
