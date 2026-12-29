import Phaser from 'phaser';
import type { Button, Buttons } from '../../shared/simulation/buttons.ts';

const KEYS: Record<Button, readonly string[]> = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  jump: ['SPACE'],
  crouch: ['DOWN', 'S'],
};

/** Returns a function that tells what the Player holds down now. */
export function readButtons(keyboard: Phaser.Input.Keyboard.KeyboardPlugin): () => Buttons {
  const keysFor = (button: Button) => KEYS[button].map((name) => keyboard.addKey(name));
  const keys = {
    left: keysFor('left'),
    right: keysFor('right'),
    jump: keysFor('jump'),
    crouch: keysFor('crouch'),
  };
  const isHeld = (button: Button) => keys[button].some((key) => key.isDown);
  return () => ({
    left: isHeld('left'),
    right: isHeld('right'),
    jump: isHeld('jump'),
    crouch: isHeld('crouch'),
  });
}
