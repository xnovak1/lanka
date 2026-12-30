import Phaser from 'phaser';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE, DANGER } from '../cells.ts';
import { baked, clip, css, dangerPlate, halo, tube, unlit } from '../neon.ts';
import type { Drawing } from './Drawing.ts';
import { FLAME_COLORS, FLICKER_STEPS, spark } from './fire.ts';

const MIDDLE = CELL_SIZE / 2;
const BOTTOM = 2 * CELL_SIZE;
const PLATE = 7;
/** Where the flames begin. */
const BURNER = BOTTOM - PLATE - 3;
const SPARKS = 4;

/**
 * A sign in the shape of a fire. While safe its tubes are dark, as a warning the smallest one stutters and
 * throws sparks, and then all of it burns.
 */
export const drawFireplace: Drawing = (scene, figure, background) => {
  const glow = scene.add
    .image(MIDDLE, CELL_SIZE * 1.1, halo(scene))
    .setTint(0xff6a2a)
    .setScale(1.25, 1.5)
    .setBlendMode(Phaser.BlendModes.ADD);
  background.add(glow);

  const cold = baked(scene, 'item-fire-cold', CELL_SIZE, BOTTOM, (ctx) => {
    for (const layer of [0, 1, 2] as const) unlit(ctx, FLAME_COLORS[layer], flame(layer, 0), 2.6);
  });
  const pilot = baked(scene, 'item-fire-pilot', CELL_SIZE, BOTTOM, (ctx) => {
    ctx.fillStyle = css(0xffc53d, 0.35);
    ctx.fill(new Path2D(flame(2, 0)));
    tube(ctx, 0xffc53d, flame(2, 0), { width: 3, glow: 9 });
  });
  const burning = [-1, 1].map((sway) =>
    baked(scene, `item-fire-${sway}`, CELL_SIZE, BOTTOM, (ctx) => {
      const fills = [0.55, 0.6, 0.85];
      FLAME_COLORS.forEach((color, layer) => {
        ctx.fillStyle = css(color, fills[layer]);
        ctx.fill(new Path2D(flame(layer, sway)));
        tube(ctx, color, flame(layer, sway), { width: 3 - layer * 0.4, glow: 10 - layer * 3 });
      });
    }),
  );
  const burner = baked(scene, 'item-fire-burner', CELL_SIZE, BOTTOM, (ctx) => {
    ctx.fillStyle = css(0x2b3a44);
    ctx.fillRect(4, BURNER - 1, CELL_SIZE - 8, 5);
    clip(ctx, 7, BURNER, 4, 5);
    clip(ctx, CELL_SIZE - 7, BURNER, 4, 5);
    dangerPlate(ctx, DANGER, 0, BOTTOM - PLATE, CELL_SIZE, PLATE);
  });
  const sparks = Array.from({ length: SPARKS }, () => spark(scene));
  figure.add([cold, pilot, ...burning, burner, ...sparks]);

  return ({ step }) => {
    const fire = fireAt(step);
    const frame = Math.floor(step / FLICKER_STEPS) % 2;
    burning.forEach((picture, index) => picture.setVisible(fire === 'burning' && index === frame));
    cold.setVisible(fire !== 'burning');
    pilot.setVisible(fire === 'warning').setAlpha(Math.sin(step * 0.9) > -0.3 ? 1 : 0.35);
    glow.setVisible(fire !== 'safe').setAlpha(fire === 'burning' ? 0.5 + frame * 0.07 : 0.16);
    sparks.forEach((picture, index) => {
      const risen = (step / 24 + index / SPARKS) % 1;
      picture
        .setVisible(fire === 'warning')
        .setPosition(MIDDLE + Math.sin(index * 2.4 + risen * 4) * 9, BURNER - 10 - risen * (BURNER - 20))
        .setRotation(risen * 3)
        .setScale(0.6 - risen * 0.25);
    });
  };
};

/** A drop on the burner. The outer one is as large as what kills. */
function flame(layer: number, sway: number): string {
  const [half, height] = [[12.5, 48] as const, [8, 32] as const, [4, 17] as const][layer]!;
  const base = BURNER - 2 - layer * 1.5;
  const [tip, lean] = [base - height, sway * (layer === 1 ? -2.5 : 2.5)];
  const wide = base - height * 0.3;
  return `M${MIDDLE} ${base}C${MIDDLE - half * 1.25} ${base} ${MIDDLE - half * 1.1} ${wide} ${MIDDLE - half * 0.6} ${base - height * 0.55}Q${MIDDLE - half * 0.1 + lean} ${base - height * 0.75} ${MIDDLE + lean} ${tip}Q${MIDDLE + half * 0.3 + lean} ${base - height * 0.75} ${MIDDLE + half * 0.7} ${base - height * 0.55}C${MIDDLE + half * 1.15} ${wide} ${MIDDLE + half * 1.2} ${base} ${MIDDLE} ${base}Z`;
}
