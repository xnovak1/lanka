import type Phaser from 'phaser';
import { type Art, texture } from './Art.ts';
import { mix, P } from './palette.ts';

/**
 * A small eared creature with a scarf. B is exactly the colour of the Player, L and D are its light and
 * shadow, and the figure fills just the space that the Player collides with.
 */
const HEAD = [
  '..KK.....KK..',
  '.KLBK...KBDK.',
  '.KLBBKKKBBDK.',
  'KLLBBBBBBBBDK',
  'KLBBBBBBBBBDK',
  'KLBBWWWBWWWDK',
  'KLBBWPPBWPPDK',
  'KBBBWPPBWPPDK',
  'KBBBWWWBWWWDK',
  'KBCCBBBBBBCDK',
  'KBBBBBKKBBDDK',
];
const SURPRISED = [
  ...HEAD.slice(0, 5),
  'KLBWWWWWWWWDK',
  'KLBWWPPWWPPDK',
  'KBBWWPPWWPPDK',
  'KBBBWWWBWWWDK',
  'KBCCBBKKBBCDK',
  'KBBBBBKKBBDDK',
];
const TORSO = [
  '.KSSSSSSSSTK.',
  '.KKTSSSTTTKK.',
  'KBKLBBBBBDKDK',
  'KBKLLLBBBDKDK',
  'KBKLLLBBBDKDK',
  'KKKBLLBBBDKKK',
  '..KBBBBBDDK..',
  '..KBDDDDDDK..',
];
const ARMS_UP = [
  'KKSSSSSSSSTKK',
  'KBTTSSSTTTKDK',
  '.KKLBBBBBDKK.',
  '..KLLLBBBDK..',
  '..KLLLBBBDK..',
  '..KBLLBBBDK..',
  '..KBBBBBDDK..',
  '..KBDDDDDDK..',
];

const LEGS = {
  stand: ['..KBDK.KBDK..', '..KBDK.KBDK..', '..KEEKKKEEKK.', '..KEEEKKEEEK.', '..KKKKKKKKKK.'],
  stepA: ['..KBDKKBDK...', '.KBDK..KBDK..', 'KEEK....KEEK.', 'KEEEK...KEEEK', '.KKK.....KKK.'],
  pass: ['..KBBDDDDK...', '...KBDKDDK...', '...KEEKEEK...', '...KEEEKEEK..', '...KKKKKKK...'],
  stepB: ['..KBDKKBDDK..', '..KBDK..KDKK.', '..KEEK..KEEEK', '..KEEEK..KKK.', '..KKKKK......'],
  jump: ['..KBDKKBDDK..', '..KEEK.KBDK..', '..KEEEK.KEEK.', '...KKK..KEEEK', '.........KKK.'],
  fall: ['..KBDK..KBDK.', '.KBDK...KBDK.', '.KEEK...KEEK.', '.KEEEK..KEEEK', '..KKK....KKK.'],
} as const;

const LOW_HEAD = [
  '.KKK.....KKK.',
  'KLBBKKKKKBBDK',
  'KLLBBBBBBBBDK',
  'KLBBWWWBWWWDK',
  'KLBBWPPBWPPDK',
  'KBBBWWWBWWWDK',
  'KBCCBBBBBBCDK',
  'KBBBBBKKBBDDK',
  '.KSSSSSSSSTK.',
  'KBKTTSSTTTKDK',
];
const LOW_LEGS = {
  crouchA: ['KBKLLBBBDDKDK', '.KKBBDDDDDKK.', 'KEEEKKKKKEEEK', '.KKKK...KKKK.'],
  crouchB: ['KBKLLBBBDDKDK', '.KKBBDDDDDKK.', '.KEEEKKKEEEK.', '..KKKK.KKKK..'],
  dive: ['KBKLLBBBDDKDK', '.KKBBDDDDDKK.', '..KEEEKEEEK..', '...KKKKKKK...'],
} as const;

/** Both feet and a hand hold on to the wall on the left. */
const SLIDE = [
  '...KK.....KK.',
  '..KLBK...KBDK',
  '..KLBBKKKBBDK',
  '.KLLBBBBBBBDK',
  '.KLBBBBBBBBDK',
  '.KLBWWWBWWWDK',
  '.KLBWPPBWPPDK',
  '.KBBWPPBWPPDK',
  '.KBBWWWBWWWDK',
  '.KCCBBBBBBCDK',
  'KKKBBBKKBBDDK',
  'KBBKSSSSSSTK.',
  'KKBBKSSTTTKK.',
  '.KKKLBBBBBDDK',
  '...KLLLBBBDDK',
  '...KBLLBBBDK.',
  'KKKKBBBBBDDK.',
  'KEEBBBBBDDK..',
  'KEEKBDDDDDK..',
  'KKKKKKBDDK...',
  'KEEKBBDKK....',
  'KEEBBDK......',
  'KEEKKK.......',
  'KKK..........',
];

export type Pose = 'stand' | 'stepA' | 'pass' | 'stepB' | 'jump' | 'fall' | 'crouchA' | 'crouchB' | 'dive' | 'slide';

export const HERO = { width: 13, height: 24 };
/** Room for the scarf and the outline on every side. */
export const HERO_MARGIN = 5;

function rowsOf(pose: Pose): readonly string[] {
  switch (pose) {
    case 'slide':
      return SLIDE;
    case 'crouchA':
    case 'crouchB':
    case 'dive':
      return [...LOW_HEAD, ...LOW_LEGS[pose]];
    case 'fall':
      return [...SURPRISED, ...ARMS_UP, ...LEGS.fall];
    default:
      return [...HEAD, ...TORSO, ...LEGS[pose]];
  }
}

/** One pose in the colour of a Player. The own Player has a light line around, to be found in a crowd. */
export function heroPicture(scene: Phaser.Scene, hex: string, pose: Pose, flutter: 0 | 1, isLocal: boolean): string {
  const base = Number.parseInt(hex.slice(1), 16);
  const [width, height] = [HERO.width + 2 * HERO_MARGIN, HERO.height + 2 * HERO_MARGIN];
  return texture(scene, `hero-${hex}-${pose}-${flutter}-${isLocal}`, width, height, (art) => {
    const rows = rowsOf(pose);
    const top = HERO_MARGIN + HERO.height - rows.length;
    paintScarf(art, pose, flutter, top);
    art.rows(
      rows,
      {
        K: P.ink,
        B: base,
        L: mix(base, 0xfff3c4, 0.42),
        D: mix(base, 0x2a1050, 0.36),
        W: P.white,
        P: P.ink,
        C: mix(base, 0xff5a7a, 0.45),
        S: P.cream,
        T: 0xd9b08a,
        E: 0x7a4638,
      },
      HERO_MARGIN,
      top,
    );
    if (isLocal) art.outline(P.white);
  });
}

/** The end of the scarf blows behind. */
function paintScarf(art: Art, pose: Pose, flutter: number, top: number): void {
  const isLow = pose.startsWith('crouch') || pose === 'dive';
  const neck = top + (isLow ? 8 : 11);
  const rises = pose === 'fall' || pose === 'dive' || pose === 'slide';
  for (let i = 0; i < 5; i++) {
    const x = HERO_MARGIN + 1 - i;
    const wave = i < 2 ? 0 : (i + flutter * 2) % 4 < 2 ? 0 : 1;
    const y = neck + (rises ? -i : 0) + wave;
    art.dot(x, y, P.cream);
    art.dot(x, y + 1, 0xd9b08a);
    if (i === 4) art.dot(x, y + 2, P.ink);
  }
  art.outline(P.ink);
}
