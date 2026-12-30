import type Phaser from 'phaser';
import { RES } from './paper.ts';

/** Pixels of the canvas per pixel of the Map. Everything else goes on counting in pixels of the Map. */
export function sharpness(): number {
  return Math.min(RES, Math.max(1, window.devicePixelRatio));
}

/** Shows the whole Map on a canvas that has more pixels than it. */
export function showWholeMap(scene: Phaser.Scene, width: number, height: number): void {
  const camera = scene.cameras.main;
  camera.setZoom(camera.width / width).centerOn(width / 2, height / 2);
}
