import type Phaser from 'phaser';

/** Text on the Map, with a pale edge so that it can be read in front of anything. `color` is a CSS colour. */
export function mapLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  { color, size, edge = 5 }: { color: string; size: number; edge?: number },
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: '"Trebuchet MS", sans-serif',
    fontSize: size,
    fontStyle: 'bold',
    color,
    stroke: '#fffdf6',
    strokeThickness: edge,
    resolution: 2,
  });
}
