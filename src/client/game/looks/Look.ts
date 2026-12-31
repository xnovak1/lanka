import type { Scenery } from '../../../shared/protocol.ts';
import type { Art } from '../pixels/Art.ts';

/** What makes one Map look different from the others. It changes nothing about how the Map plays. */
export interface Look {
  readonly terrain: TerrainLook;
  readonly pit: PitLook;
  /** Which way the sign at the start points. */
  readonly sign: 'right' | 'up' | 'up and down' | 'both';
  /**
   * What is far behind the Map. Only a Map under the open sky shows the Scenery. All of it is flat colour with
   * few shapes and little contrast, so that Players and Traps stand out.
   */
  paintBackdrop(art: Art, scenery: Scenery): void;
  /** Something carved into the finished terrain. */
  decorate?(art: Art): void;
}

export type Shades<Count extends number> = readonly number[] & { readonly length: Count };

/** Colours are from dark to light. */
export interface TerrainLook {
  /** Round lumps of earth, hewn blocks, or steel plates with rivets. */
  readonly pattern: 'lumps' | 'bricks' | 'plates';
  /** The first is for gaps, and for whatever is deep inside. */
  readonly rock: Shades<5>;
  /** A few of the lumps or blocks are of something else. */
  readonly vein: Shades<4>;
  /** What lies on top of the ground. */
  readonly cover: Shades<5>;
  /** How many pixels thick that is, and whether it is as uneven as turf. */
  readonly coverHeight: number;
  readonly isCoverUneven: boolean;
  /** What sticks out above and below. */
  readonly edges: 'plants' | 'icicles' | 'none';
}

export interface PitLook {
  /** From the surface down. */
  readonly colors: Shades<6>;
  /** What rises above the surface. */
  readonly haze: number;
  readonly hasBubbles: boolean;
}
