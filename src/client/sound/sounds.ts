/** A sound as a function of the time in seconds. It is scaled to the right loudness afterwards. */
interface Sound {
  readonly seconds: number;
  /** From 0 to 1, compared with the other sounds. */
  readonly volume: number;
  readonly wave: (t: number) => number;
}

const TURN = 2 * Math.PI;

/** What each sound is made of. */
const SOUNDS = {
  /** A short chirp upwards. */
  jump: { seconds: 0.16, volume: 0.3, wave: (t) => soft(sweep(280, 640, 0.16, t)) * fade(t, 0.16) },
  /** A splat: a tone that drops quickly, with a pop at the start. */
  death: {
    seconds: 0.4,
    volume: 0.6,
    wave: (t) => soft(sweep(520, 70, 0.4, t)) * fade(t, 0.4) + 0.8 * noise(t) * decay(t, 0.03),
  },
  /** A whistle into the pit. */
  fall: {
    seconds: 0.6,
    volume: 0.4,
    wave: (t) => Math.sin(sweep(1100, 160, 0.6, t) + 0.6 * Math.sin(TURN * 11 * t)) * fade(t, 0.6),
  },
  /** The clang of a Trap that has killed somebody. */
  trap: {
    seconds: 0.35,
    volume: 0.45,
    wave: (t) =>
      [1870, 2630, 3490].reduce((sum, pitch) => sum + Math.sin(TURN * pitch * t), 0) * decay(t, 0.07) +
      1.5 * noise(t) * decay(t, 0.015),
  },
  /** Four rising notes. */
  finish: {
    seconds: 0.75,
    volume: 0.5,
    wave: (t) =>
      [523, 659, 784, 1047].reduce((sum, pitch, index) => {
        const since = t - index * 0.09;
        return since < 0 ? sum : sum + soft(TURN * pitch * since) * decay(since, 0.14);
      }, 0),
  },
  /** A deep thump that rumbles on. */
  explosion: {
    seconds: 0.9,
    volume: 0.8,
    wave: (t) => 1.2 * Math.sin(sweep(130, 32, 0.9, t)) * decay(t, 0.25) + rumble(t, 900) * decay(t, 0.2),
  },
  /** A tone that wobbles like the coil. */
  spring: {
    seconds: 0.45,
    volume: 0.45,
    wave: (t) => soft(sweep(170, 420, 0.45, t) + 5 * Math.sin(TURN * 17 * t) * decay(t, 0.2)) * decay(t, 0.16),
  },
  /** The dull stamp of a heavy press. */
  press: {
    seconds: 0.22,
    volume: 0.3,
    wave: (t) => Math.sin(sweep(150, 45, 0.22, t)) * decay(t, 0.07) + 0.4 * rumble(t, 2500) * decay(t, 0.025),
  },
  /** Flames shooting up. */
  fire: {
    seconds: 0.7,
    volume: 0.3,
    wave: (t) => rumble(t, 1500) * Math.min(1, t / 0.08) * fade(t, 0.7),
  },
  /** A blade scraping past the end of its track. */
  saw: {
    seconds: 0.25,
    volume: 0.1,
    wave: (t) => (((t * 210) % 1) * 2 - 1 + 0.6 * noise(t)) * Math.sin((Math.PI * t) / 0.25),
  },
  /** Something heavy that rushes past. */
  axe: {
    seconds: 0.4,
    volume: 0.14,
    wave: (t) => rumble(t, 1100) * Math.sin((Math.PI * t) / 0.4) ** 2,
  },
  /** A bolt that shoots away. */
  laser: {
    seconds: 0.18,
    volume: 0.12,
    wave: (t) => soft(sweep(1500, 220, 0.18, t)) * fade(t, 0.18),
  },
  /** Down into one end, and up out of the other. */
  portal: {
    seconds: 0.32,
    volume: 0.3,
    wave: (t) => {
      const tone = t < 0.14 ? sweep(700, 240, 0.14, t) : sweep(300, 980, 0.18, t - 0.14);
      return Math.sin(tone + 2 * Math.sin(TURN * 28 * t)) * fade(t, 0.32);
    },
  },
} satisfies Record<string, Sound>;

export type SoundName = keyof typeof SOUNDS;

export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

/** The samples of a sound, as loud as it should be when it plays alone. */
export function samplesOf(name: SoundName, sampleRate: number): Float32Array<ArrayBuffer> {
  const { seconds, volume, wave }: Sound = SOUNDS[name];
  const samples = Float32Array.from({ length: Math.ceil(seconds * sampleRate) }, (_, i) => wave(i / sampleRate));
  const peak = samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
  // Begins and ends at zero, because a sound that is cut off clicks.
  const [head, tail] = [0.003 * sampleRate, 0.01 * sampleRate];
  return samples.map(
    (sample, i) => (sample / peak) * volume * Math.min(1, i / head, (samples.length - 1 - i) / tail),
  );
}

/** The phase of a tone that slides from one pitch to another. */
function sweep(from: number, to: number, seconds: number, t: number): number {
  const ratio = Math.log(to / from);
  return ((TURN * from * seconds) / ratio) * (Math.exp((ratio * t) / seconds) - 1);
}

/** A sine with a few overtones: fuller, but not as harsh as a square. */
function soft(phase: number): number {
  return Math.sin(phase) + Math.sin(3 * phase) / 5 + Math.sin(5 * phase) / 15;
}

/** Down to nothing after this many seconds. */
function fade(t: number, seconds: number): number {
  return Math.max(0, 1 - t / seconds) ** 1.5;
}

/** Down to a third after this many seconds. */
function decay(t: number, seconds: number): number {
  return Math.exp(-t / seconds);
}

/** Hiss: a different value from -1 to 1 for every moment, but the same ones every time. */
function noise(t: number): number {
  const value = Math.sin(Math.round(t * 22_050) * 12.9898) * 43_758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

/** Noise without the frequencies far above this pitch. */
function rumble(t: number, pitch: number): number {
  const at = t * pitch;
  const [from, to] = [Math.floor(at), Math.floor(at) + 1];
  const [before, after] = [noise(from / 22_050), noise(to / 22_050)];
  return before + (after - before) * (at - from);
}
