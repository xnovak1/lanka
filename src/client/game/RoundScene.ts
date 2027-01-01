import Phaser from 'phaser';
import { blastAreas } from '../../shared/items/bombs.ts';
import type { ItemType } from '../../shared/items/catalogue.ts';
import type { PlacedItem } from '../../shared/items/Item.ts';
import { MAPS, type MapId } from '../../shared/maps/catalogue.ts';
import type { PlayerId, SessionView } from '../../shared/protocol.ts';
import type { Button, Buttons } from '../../shared/simulation/buttons.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { createWorld, type Runner, type RunState, type World } from '../../shared/simulation/run.ts';
import { AimSender } from '../netcode/AimSender.ts';
import { PredictedRunner } from '../netcode/PredictedRunner.ts';
import { ReplayedRunners } from '../netcode/ReplayedRunners.ts';
import { rideAlong } from '../netcode/rideAlong.ts';
import { SendAhead } from '../netcode/SendAhead.ts';
import type { SessionContext } from '../screens/Screen.ts';
import { GameSounds } from '../sound/GameSounds.ts';
import type { SoundName } from '../sound/sounds.ts';
import { AimFigures } from './AimFigures.ts';
import { Character } from './Character.ts';
import { drawBuildingGuides } from './drawBuildingGuides.ts';
import { drawDeath } from './drawDeath.ts';
import { drawExplosion } from './drawExplosion.ts';
import { drawFinish } from './drawFinish.ts';
import { drawMachines } from './drawMachines.ts';
import { drawMap } from './drawMap.ts';
import { ItemPlacer } from './ItemPlacer.ts';
import { ItemFigures } from './items/ItemFigures.ts';
import { takeItemPictures } from './items/itemPictures.ts';
import { LOOKS } from './looks/looks.ts';
import { readButtons } from './readButtons.ts';
import { RunEvents, type RunEvent } from './RunEvents.ts';

/** How loud others jump, die and finish, compared with the Player at this screen. */
const OTHERS_VOLUME = 0.4;

export interface GameContext extends SessionContext {
  /** The Map is shown, and takes keys and clicks. */
  ready(): void;
  /** The Player wants to choose another Item than the one in their hand. */
  putBack(): void;
  /** A picture of an Item is ready. */
  addPicture(type: ItemType, url: string): void;
}

/** Shows a Round on the Map, and sends what the Player at this screen does. */
export class RoundScene extends Phaser.Scene {
  /** The same for the whole Match, and with that for as long as this Scene exists. */
  readonly map: GameMap;
  readonly #mapId: MapId;
  readonly #playerId: PlayerId;
  readonly #context: GameContext;
  #held: ItemType | undefined;
  #placer: ItemPlacer | undefined;
  #items!: ItemFigures;
  #aims!: AimFigures;
  #showMachines!: (step?: number) => void;
  #guides!: Phaser.GameObjects.Container;
  #world!: World;
  /** Lasts for all Runs, because the delay does. */
  readonly #ahead: SendAhead;
  #own!: PredictedRunner;
  #others!: ReplayedRunners;
  #events!: RunEvents;
  #sounds: GameSounds | undefined;
  #isMuted = false;
  /** What the server said last. */
  #latest: RunState | undefined;
  readonly #characters = new Map<PlayerId, Character>();
  #session: SessionView;
  #buttons!: () => Buttons;
  #updatedAt = 0;

  constructor(context: GameContext) {
    super('Round');
    this.#playerId = context.playerId;
    this.#session = context.session;
    this.#context = context;
    const { phase } = context.session;
    // Only the Lobby has none, and it isn't shown here.
    this.#mapId = 'map' in phase && phase.map !== 'random' ? phase.map : 'meadow';
    this.map = MAPS[this.#mapId].map;
    this.#ahead = new SendAhead(context.roundTrip);
    this.#prepareRun();
  }

  /** Every Run starts again at step 0, so nothing may be left of the one before. */
  #prepareRun(): void {
    this.#world = createWorld(this.map, this.#placedItems);
    const send = (step: number, held: Button[]) => this.#context.send({ type: 'input', step, held });
    this.#own = new PredictedRunner(this.#playerId, this.#world, send, this.#ahead);
    this.#others = new ReplayedRunners();
    this.#events = new RunEvents(this.#world);
    this.#latest = undefined;
  }

  create(): void {
    this.#sounds = new GameSounds(this.sound, this.cache);
    this.#sounds.mute(this.#isMuted);
    const { phase } = this.#session;
    const look = LOOKS[this.#mapId];
    if ('scenery' in phase) drawMap(this, this.map, look, phase.scenery);
    this.#showMachines = drawMachines(this, this.map, look.pit);
    this.#guides = drawBuildingGuides(this, this.map);
    this.#items = new ItemFigures(this, this.map);
    this.#aims = new AimFigures(this, this.map, this.#playerId);
    const aims = new AimSender((aim) => this.#context.send({ type: 'aim', aim }));
    this.#placer = new ItemPlacer(this, {
      map: this.map,
      aim: (aim) => aims.update(aim, performance.now()),
      place: ({ type: item, x, y, rotation }) => this.#context.send({ type: 'place', item, x, y, rotation }),
      putBack: this.#context.putBack,
    });
    this.#placer.hold(this.#held);
    takeItemPictures(this, this.#context.addPicture);
    this.#buttons = readButtons(this.input.keyboard!);
    this.#updatedAt = performance.now();

    // Phaser stops updating a hidden page, so the keys would seem to be held until it is back.
    const release = () => {
      if (this.#session.phase.name === 'run') this.#own.release();
    };
    this.game.events.on(Phaser.Core.Events.HIDDEN, release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, release);
    });
    this.#context.ready();
  }

  show(session: SessionView): void {
    const { name } = session.phase;
    const isNewPhase = name !== this.#session.phase.name;
    // The Run begins without the Bombs, and without what they removed.
    if (name === 'run' && isNewPhase && this.#placer) {
      for (const area of blastAreas(this.#placedItems)) {
        drawExplosion(this, area);
        this.#play('explosion', area.x + area.width / 2);
      }
    }
    this.#session = session;
    // While building, nobody is on the Map.
    if (isNewPhase && (name === 'building' || name === 'run')) this.#prepareRun();
  }

  mute(isMuted: boolean): void {
    this.#isMuted = isMuted;
    this.#sounds?.mute(isMuted);
  }

  hold(type: ItemType | undefined): void {
    this.#held = type;
    this.#placer?.hold(type);
  }

  get #placedItems(): readonly PlacedItem[] {
    const { phase } = this.#session;
    return 'items' in phase ? phase.items : [];
  }

  receive(state: RunState, newestInput: number): void {
    this.#latest = state;
    this.#own.receive(state, newestInput);
    this.#others.receive(state, performance.now());
  }

  override update(): void {
    // Phaser's own delta is smoothed, but the server's steps follow real time.
    const now = performance.now();
    const isRunning = this.#session.phase.name === 'run';
    const ms = now - this.#updatedAt;
    if (isRunning) this.#own.update(ms, this.#buttons());
    this.#updatedAt = now;

    const { name } = this.#session.phase;
    // The Items stay where they are behind the final standings.
    if (name !== 'final') this.#items.update(this.#placedItems);
    const others = this.#others.at(now);
    const shown = isRunning ? (this.#own.moment ?? others?.moment) : this.#latest;
    this.#items.show(shown);
    this.#showMachines(shown?.step);
    this.#guides.setVisible(name === 'building');
    this.#placer!.update(this.#placedItems);
    this.#aims.update(this.#session);

    // Once the Run is over, there is nothing left to predict.
    const own = isRunning ? this.#own.runner : this.#latest?.runners[this.#playerId];
    const onItems = others && shown && rideAlong(others.runners, this.#world, others.moment, shown.step);
    const runners = { ...onItems, ...(own && { [this.#playerId]: own }) };
    this.#draw(runners);
    for (const event of this.#events.notice(runners, shown)) this.#react(event);
  }

  /** Sounds and effects for what has just been shown. */
  #react(event: RunEvent): void {
    switch (event.type) {
      case 'jumped':
        return this.#playFor(event, 'jump');
      case 'finished':
        drawFinish(this, event.body);
        return this.#playFor(event, 'finish');
      case 'died': {
        const player = this.#session.players.find(({ id }) => id === event.playerId);
        if (player) drawDeath(this, player, event.body);
        if (event.cause === 'trap') this.#playFor(event, 'trap');
        return this.#playFor(event, event.cause === 'pit' ? 'fall' : 'death');
      }
      case 'warped':
        return this.#playFor(event, 'portal');
      case 'sprang':
        return this.#play('spring', event.item.x, 0.7);
      case 'ignited':
        return this.#sounds?.play('fire');
      case 'sawed':
        return this.#sounds?.play('saw');
      case 'stamped':
        return this.#play('press', event.press.x + event.press.width / 2, 0.5);
      case 'swung':
        return this.#sounds?.play('axe');
      case 'fired':
        return this.#sounds?.play('laser');
    }
  }

  #playFor({ playerId, body }: { playerId: PlayerId; body: Body }, name: SoundName): void {
    this.#play(name, body.x, playerId === this.#playerId ? 1 : OTHERS_VOLUME);
  }

  /** Plays a sound from the side of the Map where it comes from. `x` is in cells. */
  #play(name: SoundName, x: number, volume = 1): void {
    this.#sounds?.play(name, { volume, side: (2 * x) / this.map.width - 1 });
  }

  #draw(runners: Readonly<Record<PlayerId, Runner>>): void {
    for (const player of this.#session.players) {
      const runner = runners[player.id];
      if (!runner) continue;
      let character = this.#characters.get(player.id);
      if (runner.outcome?.type === 'died') {
        character?.destroy();
        this.#characters.delete(player.id);
        continue;
      }
      if (!character) {
        character = new Character(this, player, player.id === this.#playerId);
        this.#characters.set(player.id, character);
      }
      character.show(runner.body);
    }
    for (const [id, character] of this.#characters) {
      // Whoever has left for good is still part of the Run.
      if (runners[id] && this.#session.players.some((player) => player.id === id)) continue;
      character.destroy();
      this.#characters.delete(id);
    }
  }
}
