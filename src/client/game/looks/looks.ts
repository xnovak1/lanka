import type { MapId } from '../../../shared/maps/catalogue.ts';
import { P } from '../pixels/palette.ts';
import { paintScenery } from '../pixels/scenery.ts';
import { carveSun, paintCanyon, paintFactory, paintJungle, paintMine, paintPeaks, paintSkyIslands, paintVolcano } from './backdrops.ts';
import type { Look, PitLook } from './Look.ts';

const LAVA: PitLook = {
  colors: [P.ember5, P.ember4, P.ember3, P.ember2, P.ember1, P.ember0],
  haze: P.ember2,
  hasBubbles: true,
};

const TURF = [P.leaf0, P.leaf1, P.leaf2, P.leaf3, P.leaf4] as const;
const STONE = [P.stone0, P.stone1, P.stone2, P.stone3] as const;

/** What every Map looks like, in the order of the catalogue. */
export const LOOKS: Record<MapId, Look> = {
  meadow: {
    terrain: {
      pattern: 'lumps',
      rock: [P.earth0, P.earth1, P.earth2, P.earth3, P.earth4],
      vein: STONE,
      cover: TURF,
      coverHeight: 4,
      isCoverUneven: true,
      edges: 'plants',
    },
    pit: LAVA,
    sign: 'right',
    paintBackdrop: paintScenery,
  },
  volcano: {
    terrain: {
      pattern: 'lumps',
      rock: [0x1d1230, 0x33203f, 0x4a2c4c, 0x643a55, 0x84505f],
      vein: [P.ember0, 0xb5452f, P.ember2, P.ember3],
      cover: [0x2f2a44, 0x4d4763, 0x77708b, 0xa39db0, 0xd3cdd6],
      coverHeight: 3,
      isCoverUneven: true,
      edges: 'none',
    },
    pit: LAVA,
    sign: 'up',
    paintBackdrop: paintVolcano,
  },
  mine: {
    terrain: {
      pattern: 'lumps',
      rock: [0x231a33, 0x3b2b45, 0x553d52, 0x6f5260, 0x8f6c6e],
      vein: [0x7a4a1c, 0xc98a2b, P.gold, P.ember5],
      cover: [P.wood0, P.wood1, P.wood2, P.wood3, P.wood4],
      coverHeight: 5,
      isCoverUneven: false,
      edges: 'none',
    },
    pit: LAVA,
    sign: 'right',
    paintBackdrop: paintMine,
  },
  sky: {
    terrain: {
      pattern: 'lumps',
      rock: [0x474a7a, 0x5f659a, 0x7f89b5, 0xa3aed2, 0xccd6ea],
      vein: [0x53339c, 0x7d5fc4, 0xa98be0, P.violet2],
      cover: [P.teal0, 0x1f7f68, 0x39ad7c, 0x79d68c, 0xd2f5a0],
      coverHeight: 4,
      isCoverUneven: true,
      edges: 'plants',
    },
    pit: { colors: [P.white, 0xf0f7fc, 0xdceaf6, 0xc6dbef, 0xb0cbe6, 0x9cbadb], haze: 0xf0f7fc, hasBubbles: false },
    sign: 'right',
    paintBackdrop: paintSkyIslands,
  },
  peak: {
    terrain: {
      pattern: 'lumps',
      rock: [0x1f2a55, 0x2f4075, 0x435a90, 0x5d79ad, 0x86a3cb],
      vein: [P.ice0, P.ice1, P.ice2, P.ice3],
      cover: [0x6f93c9, 0xa9c9e8, 0xd3e7f6, 0xeef8fd, P.white],
      coverHeight: 5,
      isCoverUneven: true,
      edges: 'icicles',
    },
    pit: { colors: [P.ice3, P.ice2, P.ice1, 0x3f86c8, P.ice0, 0x214f8c], haze: P.ice3, hasBubbles: false },
    sign: 'right',
    paintBackdrop: paintPeaks,
  },
  factory: {
    terrain: {
      pattern: 'plates',
      rock: [0x241f40, 0x3b3560, 0x56507f, 0x746ea0, 0x9f9ac4],
      vein: [0x14504f, 0x1f6f6c, 0x2f918a, 0x5cc0ae],
      cover: [0x6e4318, 0xb9782a, 0xe8a93a, P.gold, P.ember5],
      coverHeight: 4,
      isCoverUneven: false,
      edges: 'none',
    },
    pit: { colors: [P.violet2, 0xb48af0, P.violet1, 0x7048c0, P.violet0, 0x3c2478], haze: P.violet1, hasBubbles: true },
    sign: 'right',
    paintBackdrop: paintFactory,
  },
  temple: {
    terrain: {
      pattern: 'bricks',
      rock: [0x57304a, 0x7a4c45, 0xa87449, 0xcf9d5e, 0xefcf8e],
      vein: [0x5d5a4a, 0x7f8060, 0xa3a878, 0xc9cf9c],
      cover: TURF,
      coverHeight: 3,
      isCoverUneven: true,
      edges: 'plants',
    },
    pit: { colors: [P.teal3, 0x74d9b8, P.teal2, 0x2a9f8c, P.teal1, P.teal0], haze: P.teal2, hasBubbles: true },
    sign: 'both',
    paintBackdrop: paintJungle,
    decorate: carveSun,
  },
  canyon: {
    terrain: {
      pattern: 'bricks',
      rock: [0x4a2338, 0x7a3a3f, 0xa55745, 0xc9784f, 0xe6a066],
      vein: [0x6b4a52, 0x96706a, 0xbd9880, 0xdfc4a0],
      cover: [0x8a4a3c, 0xc98a55, 0xe9b873, 0xf7d897, P.cream],
      coverHeight: 3,
      isCoverUneven: true,
      edges: 'none',
    },
    pit: { colors: [P.ice3, P.ice2, 0x6cc3e4, P.ice1, 0x3f86c8, P.ice0], haze: P.ice3, hasBubbles: false },
    sign: 'up and down',
    paintBackdrop: paintCanyon,
  },
};
