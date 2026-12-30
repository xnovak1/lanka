/** Pixels per cell of the Map, before scaling to the window. */
export const CELL_SIZE = 32;

/** The night: unlit glass, and what is behind the tubes. */
export const INK = 0x050c14;

/** Every Trap has tubes in this colour, and nothing else does. */
export const DANGER = 0xff2a48;

/** Drawn at up to twice the size on dense screens, because thin tubes blur when they are enlarged. */
export const RENDER_SCALE = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
