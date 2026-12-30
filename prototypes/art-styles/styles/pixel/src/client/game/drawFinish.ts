import Phaser from 'phaser';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { texture } from './pixels/Art.ts';
import { burst, chip } from './pixels/burst.ts';
import { P } from './pixels/palette.ts';

const PIECES = 40;
/** None of them is the colour of a Player. */
const COLORS = [P.white, 0xffa9d2, P.ember4, P.ice2, P.violet2];

/** Stars and confetti for a Player who has finished. */
export function drawFinish(scene: Phaser.Scene, body: Body): void {
  const star = texture(scene, 'star', 11, 11, (art) => {
    art.rows(
      ['....G....', '....G....', '...GGG...', 'GGGWWGGGG', '.GGWGGGO.', '..GGGGO..', '..GGGGO..', '.GGO.OGO.', '.GO...OO.'],
      { G: P.gold, W: P.ember5, O: P.ember3 },
      1,
      1,
    );
    art.outline(P.ink);
  });
  const pieces = Array.from({ length: PIECES }, (_, index) => {
    const direction = Phaser.Math.DegToRad(Phaser.Math.Between(225, 315));
    const speed = Phaser.Math.Between(180, 480);
    return {
      key: index % 7 === 0 ? star : chip(scene, COLORS[index % COLORS.length]!, 2),
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      ms: Phaser.Math.Between(900, 1500),
    };
  });
  burst(scene, body.x * CELL_SIZE, (body.y - BODY_HEIGHT / 2) * CELL_SIZE, pieces, 620, 6);
}
