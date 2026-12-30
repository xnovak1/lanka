import type Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, PIXEL } from './cells.ts';
import { burst, chip } from './pixels/burst.ts';
import { frames, snap } from './pixels/Art.ts';
import { mix, P } from './pixels/palette.ts';

const PIECES = 14;
const DEPTH = 5;
const RING_FRAMES = 5;
const RING_MS = 320;
const SOUL_MS = 1100;

/** Where a Player died: a flash, chips in their colour, and a small ghost that floats away. */
export function drawDeath(scene: Phaser.Scene, player: PlayerView, body: Body): void {
  const x = body.x * CELL_SIZE;
  // Never below the edge of the Map, where nobody would see it.
  const y = Math.min(body.y - BODY_HEIGHT / 2, scene.scale.height / CELL_SIZE - 1) * CELL_SIZE;
  const color = Number.parseInt(player.color.slice(1), 16);
  const colors = [color, mix(color, 0xfff3c4, 0.42), mix(color, 0x2a1050, 0.36)];
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    // From straight left over the top to straight right.
    const direction = Math.PI * (1 + index / (PIECES - 1));
    const speed = 170 + (index % 3) * 70;
    return {
      key: chip(scene, colors[index % 3]!, 2 + (index % 3)),
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed - 60,
      ms: 650 + (index % 4) * 90,
    };
  });
  burst(scene, x, y, pieces, 760, DEPTH);

  const ring = frames(scene, 'ring', RING_FRAMES, 48, 48, (art, frame) => {
    const [outer, inner] = [8 + frame * 3.6, frame * 5.2 - 1];
    art.fill((px, py) => {
      const distance = Math.hypot(px - 23.5, py - 23.5);
      const spike = Math.abs(((Math.atan2(py - 23.5, px - 23.5) / Math.PI) * 4 + 8) % 1 - 0.5) * 6;
      return distance < outer + spike - 2 && distance > inner ? (frame < 2 ? P.white : P.cream) : undefined;
    });
  });
  const flash = scene.add.image(snap(x), snap(y), ring[0]!).setScale(PIXEL).setDepth(DEPTH);
  scene.tweens.addCounter({
    from: 0,
    to: RING_FRAMES - 0.01,
    duration: RING_MS,
    onUpdate: (tween) => flash.setTexture(ring[Math.floor(tween.getValue() ?? 0)]!),
    onComplete: () => flash.destroy(),
  });

  const ghost = frames(scene, `ghost-${player.color}`, 2, 15, 16, (art, frame) => {
    art.rows(
      [
        '...WWWWW...',
        '..WWWWWWWC.',
        '.WWWWWWWWCC',
        '.WWKKWKKWCC',
        '.WWKKWKKWCC',
        '.WWWWWWWWCC',
        '.WWWWKKWWCC',
        '.WWWWWWWWCC',
        '.WWWWWWWWCC',
        frame === 0 ? '.WW.WWW.WCC' : '.WWWW.WWCC.',
        frame === 0 ? '.W...W...C.' : '..WW...WC..',
      ],
      { W: P.white, C: mix(color, 0xffffff, 0.35), K: P.ink },
      1,
      2,
    );
    art.outline(P.ink);
  });
  const soul = scene.add.image(0, 0, ghost[0]!).setScale(PIXEL).setDepth(DEPTH);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: SOUL_MS,
    onUpdate: (tween) => {
      const age = tween.getValue() ?? 0;
      soul
        .setTexture(ghost[Math.floor(age * 8) % 2]!)
        .setPosition(snap(x + Math.sin(age * 9) * 8), snap(y - age * 80))
        .setVisible(age < 0.75 || Math.floor(age * 30) % 2 === 0);
    },
    onComplete: () => soul.destroy(),
  });
}
