import type Phaser from 'phaser';

/** Animates something once, and then removes it. */
export function fade(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Shape,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets' | 'onComplete'>,
): void {
  scene.tweens.add({ ...config, targets: target, onComplete: () => target.destroy() });
}
