import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE, INK } from './cells.ts';

const EARTH = 0xb9774a;
const EARTH_SPOT = 0xa5673d;
const GRASS = 0x5cc85a;
const OUTLINE = 4;

/** Draws everything that never changes: the pit, the start, the finish and the terrain. */
export function drawMap(scene: Phaser.Scene, map: GameMap): void {
  const g = scene.add.graphics();
  drawPit(g, map);
  drawStart(g, map);
  drawFinish(g, map);
  drawTerrain(g, map);
}

function drawPit(g: Phaser.GameObjects.Graphics, { width, height }: GameMap): void {
  const top = (height - 1.25) * CELL_SIZE;
  g.fillStyle(0x8e3bb8);
  for (let x = 0; x < width; x += 2) g.fillCircle((x + 1) * CELL_SIZE, top + 6, CELL_SIZE * 0.85);
  g.fillStyle(0x6d2496);
  g.fillRect(0, top + CELL_SIZE * 0.4, width * CELL_SIZE, CELL_SIZE);
}

function drawStart(g: Phaser.GameObjects.Graphics, { start }: GameMap): void {
  const [x, floor] = [(start.x + 0.4) * CELL_SIZE, (start.y + start.height) * CELL_SIZE];
  g.fillStyle(INK).fillRect(x - 3, floor - 70, 6, 70);
  g.fillStyle(0xfffdf6).fillRoundedRect(x - 8, floor - 78, 62, 30, 6);
  g.lineStyle(OUTLINE, INK).strokeRoundedRect(x - 8, floor - 78, 62, 30, 6);
  // An arrow pointing along the route.
  g.fillStyle(0x2fb457).fillRect(x + 4, floor - 67, 24, 8);
  g.fillTriangle(x + 26, floor - 74, x + 26, floor - 52, x + 44, floor - 63);
}

function drawFinish(g: Phaser.GameObjects.Graphics, { finish }: GameMap): void {
  const [left, right] = [finish.x * CELL_SIZE, (finish.x + finish.width) * CELL_SIZE];
  const [top, floor] = [finish.y * CELL_SIZE, (finish.y + finish.height) * CELL_SIZE];
  g.fillStyle(0xffffff, 0.45).fillRect(left, top, right - left, floor - top);
  const square = (right - left) / 6;
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 6; column++) {
      g.fillStyle((row + column) % 2 === 0 ? INK : 0xffffff);
      g.fillRect(left + column * square, top + row * square, square, square);
    }
  }
  g.lineStyle(OUTLINE, INK).strokeRect(left, top, right - left, 3 * square);
  g.fillStyle(INK).fillRect(left - 3, top - 8, 6, floor - top + 8);
  g.fillRect(right - 3, top - 8, 6, floor - top + 8);
}

function drawTerrain(g: Phaser.GameObjects.Graphics, { terrain }: GameMap): void {
  const covered = (x: number, y: number) =>
    terrain.some((box) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height);

  // One outline around touching boxes: first everything slightly larger, then the insides on top.
  g.fillStyle(INK);
  for (const { x, y, width, height } of terrain) {
    g.fillRect(
      x * CELL_SIZE - OUTLINE / 2,
      y * CELL_SIZE - OUTLINE / 2,
      width * CELL_SIZE + OUTLINE,
      height * CELL_SIZE + OUTLINE,
    );
  }
  for (const box of terrain) {
    const [y, bottom] = [box.y * CELL_SIZE, (box.y + box.height) * CELL_SIZE];
    for (let cell = box.x; cell < box.x + box.width; cell++) {
      const x = cell * CELL_SIZE;
      const [left, right] = [covered(cell - 1, box.y) ? 0 : 2, covered(cell + 1, box.y) ? 0 : 2];
      const isTop = !covered(cell, box.y - 1);
      const isBottom = !covered(cell, box.y + box.height);
      g.fillStyle(EARTH);
      g.fillRect(x + left, y + (isTop ? 2 : 0), CELL_SIZE - left - right, bottom - y - (isTop ? 2 : 0) - (isBottom ? 2 : 0));
      g.fillStyle(EARTH_SPOT);
      g.fillCircle(x + 9 + ((cell * 7 + box.y * 5) % 14), y + 19 + ((cell * 3 + box.y) % 6), 3);
      if (isTop) g.fillStyle(GRASS).fillRect(x + left, y + 2, CELL_SIZE - left - right, 8);
    }
  }
}
