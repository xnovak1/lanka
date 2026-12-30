/** The colours of everything but the Players. Shadows lean towards violet, and lights towards gold. */
export const P = {
  ink: 0x1b1430,
  night: 0x2b1d4a,
  plum: 0x4a2a63,
  mauve: 0x7a3f78,
  cream: 0xfff1c9,
  gold: 0xffd36b,
  white: 0xffffff,

  earth0: 0x37203c,
  earth1: 0x57304a,
  earth2: 0x7d4650,
  earth3: 0xa5664f,
  earth4: 0xcf9361,

  leaf0: 0x1d4b4a,
  leaf1: 0x2c7a4b,
  leaf2: 0x54a944,
  leaf3: 0x9bd048,
  leaf4: 0xe6f07e,

  stone0: 0x35355c,
  stone1: 0x565d88,
  stone2: 0x8893b5,
  stone3: 0xbccbdd,
  stone4: 0xf0f7fa,

  wood0: 0x4c2635,
  wood1: 0x844a38,
  wood2: 0xbd7a42,
  wood3: 0xe8ae62,
  wood4: 0xffdf9c,

  // Every Trap has some of these, and nothing else does.
  blood: 0x7d1238,
  danger: 0xe0263f,
  dangerLight: 0xff7a6b,

  ember0: 0x8a1838,
  ember1: 0xd93a2b,
  ember2: 0xf76f26,
  ember3: 0xffa935,
  ember4: 0xffe07a,
  ember5: 0xfffbd8,

  teal0: 0x14504f,
  teal1: 0x1f8a80,
  teal2: 0x3fc4a8,
  teal3: 0xa8f3d0,

  ice0: 0x2f6bb0,
  ice1: 0x55a8e0,
  ice2: 0x93dcf7,
  ice3: 0xd6f7ff,

  violet0: 0x53339c,
  violet1: 0x8b62e0,
  violet2: 0xc9a8ff,

  mint: 0x7dffb0,
} as const;

/** Mixes two colours. At 0 it is the first. */
export function mix(a: number, b: number, t: number): number {
  const channel = (shift: number) => {
    const [from, to] = [(a >> shift) & 255, (b >> shift) & 255];
    return Math.round(from + (to - from) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}
