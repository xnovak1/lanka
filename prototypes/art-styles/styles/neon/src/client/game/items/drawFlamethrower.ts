import Phaser from 'phaser';
import { flameLength } from '../../../shared/items/combos/flamethrower.ts';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE, DANGER } from '../cells.ts';
import { baked, clip, css, dangerPlate, halo, tube, unlit } from '../neon.ts';
import type { ComboDrawing } from './comboDrawings.ts';
import { FLAME_COLORS, FLICKER_STEPS, spark } from './fire.ts';

const MIDDLE = CELL_SIZE / 2;

/** A nozzle on the fan, and a long flame of tubes that shows the same as the fireplace: dark, sparks, or lit. */
export const drawFlamethrower: ComboDrawing = (scene, figure, [fan], map) => {
  const length = flameLength(fan, map) * CELL_SIZE;
  const turned = scene.add
    .container((fan.x + 0.5) * CELL_SIZE, (fan.y + 0.5) * CELL_SIZE)
    .setAngle(fan.rotation * 90);
  figure.add(turned);
  // Painted with the flames going up to y = 0, and the nozzle at their bottom.
  const at = [-MIDDLE, -MIDDLE - length] as const;
  const nozzle = baked(
    scene,
    'item-nozzle',
    CELL_SIZE,
    10,
    (ctx) => {
      dangerPlate(ctx, DANGER, 2, 2, CELL_SIZE - 4, 7);
      clip(ctx, 5, 5, 4, 8);
      clip(ctx, CELL_SIZE - 5, 5, 4, 8);
    },
    -MIDDLE,
    -MIDDLE - 2,
  );
  if (length <= 0) {
    turned.add(nozzle);
    return () => {};
  }
  const cold = baked(scene, `item-jet-cold-${length}`, CELL_SIZE, length, (ctx) => {
    for (const layer of [0, 1] as const) unlit(ctx, FLAME_COLORS[layer], jet(layer, length, 0), 2.6);
  }, ...at);
  const burning = [0, 1].map((frame) =>
    baked(scene, `item-jet-${length}-${frame}`, CELL_SIZE, length, (ctx) => {
      const fills = [0.5, 0.6, 0.85];
      FLAME_COLORS.forEach((color, layer) => {
        const path = jet(layer, length, frame);
        ctx.fillStyle = css(color, fills[layer]);
        ctx.fill(new Path2D(path));
        tube(ctx, color, path, { width: 3 - layer * 0.5, glow: 10 - layer * 3 });
      });
    }, ...at),
  );
  const glow = scene.add
    .image(0, -MIDDLE - length / 2, halo(scene))
    .setTint(0xff6a2a)
    .setScale(0.9, (length + 60) / 128)
    .setBlendMode(Phaser.BlendModes.ADD);
  const sparks = Array.from({ length: Math.ceil(length / 24) }, () => spark(scene));
  turned.add([glow, cold, ...burning, ...sparks, nozzle]);

  return (step) => {
    const fire = fireAt(step);
    const frame = Math.floor(step / FLICKER_STEPS) % 2;
    cold.setVisible(fire !== 'burning');
    glow.setVisible(fire === 'burning').setAlpha(0.42 + frame * 0.06);
    burning.forEach((picture, index) => picture.setVisible(fire === 'burning' && index === frame));
    sparks.forEach((picture, index) => {
      const along = (step / 40 + index / sparks.length) % 1;
      picture
        .setVisible(fire === 'warning')
        .setPosition(Math.sin(index * 2.4 + along * 7) * 8, -MIDDLE - 6 - along * (length - 10))
        .setRotation(along * 5)
        .setScale(0.6 - along * 0.2);
    });
  };
};

/** Narrow at the nozzle, then as wide as what kills, with waves along its edges. */
function jet(layer: number, length: number, frame: number): string {
  const [half, reach] = [[11.2, length - 2] as const, [7, length * 0.82] as const, [3, length * 0.56] as const][layer]!;
  const count = 16;
  const side = (sign: -1 | 1) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const along = i / count;
      const opening = Math.min(1, 0.45 + along * 2.4) * Math.sqrt(Math.max(0, 1 - along ** 6));
      const wave = 1 - 0.16 * (1 + Math.sin(along * reach * 0.13 + frame * Math.PI + sign + layer));
      return `${(MIDDLE + sign * half * opening * wave * 1.12).toFixed(1)} ${(length - along * reach).toFixed(1)}`;
    });
  return `M${[...side(-1), ...side(1).reverse()].join('L')}Z`;
}
