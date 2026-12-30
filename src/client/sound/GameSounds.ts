import Phaser from 'phaser';
import { samplesOf, SOUND_NAMES, type SoundName } from './sounds.ts';

/** The same sound again within this time would only be louder. */
const MIN_GAP_MS = 60;
/** More at once than this can't be told apart. */
const MAX_PLAYING = 10;
/** How far to the side something at the edge of the Map is heard, from 0 to 1. */
const WIDTH = 0.6;

/** Plays the sounds of a Match. Without Web Audio, there are none. */
export class GameSounds {
  readonly #manager: Phaser.Sound.WebAudioSoundManager | undefined;
  readonly #playedAt = new Map<SoundName, number>();

  constructor(manager: Phaser.Scene['sound'], cache: Phaser.Cache.CacheManager) {
    if (!(manager instanceof Phaser.Sound.WebAudioSoundManager)) return;
    this.#manager = manager;
    const { context, masterVolumeNode } = manager;
    for (const name of SOUND_NAMES) {
      const samples = samplesOf(name, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples, 0);
      cache.audio.add(name, buffer);
    }
    // Turns down whatever gets too loud when many sounds play at once.
    const limiter = new DynamicsCompressorNode(context, { threshold: -12, knee: 6, ratio: 20, attack: 0.002, release: 0.2 });
    masterVolumeNode.disconnect();
    masterVolumeNode.connect(limiter).connect(context.destination);
  }

  mute(isMuted: boolean): void {
    this.#manager?.setMute(isMuted);
  }

  /** `volume` is from 0 to 1, and `side` from -1, the left edge of the Map, to 1. */
  play(name: SoundName, { volume = 1, side = 0 } = {}): void {
    const manager = this.#manager;
    // Before the first click or key, the browser would save up all sounds and then play them together.
    if (!manager || manager.context.state !== 'running') return;
    const now = performance.now();
    if (now - (this.#playedAt.get(name) ?? -Infinity) < MIN_GAP_MS) return;
    if (manager.getAllPlaying().length >= MAX_PLAYING) return;
    this.#playedAt.set(name, now);
    manager.play(name, { volume, pan: Math.max(-1, Math.min(1, side)) * WIDTH });
  }
}
