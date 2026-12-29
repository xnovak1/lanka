import Phaser from 'phaser';
import { blastAreas } from '../../shared/items/bombs.ts';
import type { ItemType } from '../../shared/items/catalogue.ts';
import type { PlacedItem } from '../../shared/items/Item.ts';
import type { PlayerId, SessionView } from '../../shared/protocol.ts';
import type { Buttons } from '../../shared/simulation/buttons.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { createWorld, type Runner, type RunState, type World } from '../../shared/simulation/run.ts';
import { PredictedRunner } from '../netcode/PredictedRunner.ts';
import { ReplayedRunners } from '../netcode/ReplayedRunners.ts';
import { rideAlong } from '../netcode/rideAlong.ts';
import type { SessionContext } from '../screens/Screen.ts';
import { Character } from './Character.ts';
import { drawBuildingGuides } from './drawBuildingGuides.ts';
import { drawDeath } from './drawDeath.ts';
import { drawExplosion } from './drawExplosion.ts';
import { drawMap } from './drawMap.ts';
import { ItemPlacer } from './ItemPlacer.ts';
import { ItemFigures } from './items/ItemFigures.ts';
import { takeItemPictures } from './items/itemPictures.ts';
import { readButtons } from './readButtons.ts';

export interface GameContext extends SessionContext {
  /** The Player wants to choose another Item than the one in their hand. */
  putBack(): void;
  /** A picture of an Item is ready. */
  addPicture(type: ItemType, url: string): void;
}

/** Shows a Round on the Map, and sends what the Player at this screen does. */
export class RunScene extends Phaser.Scene {
  readonly #playerId: PlayerId;
  readonly #context: GameContext;
  #held: ItemType | undefined;
  #placer: ItemPlacer | undefined;
  #items!: ItemFigures;
  #guides!: Phaser.GameObjects.Container;
  #world!: World;
  #own!: PredictedRunner;
  #others!: ReplayedRunners;
  /** What the server said last. */
  #latest: RunState | undefined;
  readonly #characters = new Map<PlayerId, Character>();
  #session: SessionView;
  #buttons!: () => Buttons;
  #updatedAt = 0;

  constructor(context: GameContext) {
    super('Run');
    this.#playerId = context.playerId;
    this.#session = context.session;
    this.#context = context;
    this.#prepareRun();
  }

  /** Every Run starts again at step 0, so nothing may be left of the one before. */
  #prepareRun(): void {
    this.#world = createWorld(FIRST_MAP, this.#placedItems);
    this.#own = new PredictedRunner(this.#playerId, this.#world, (step, held) =>
      this.#context.send({ type: 'input', step, held }),
    );
    this.#others = new ReplayedRunners();
    this.#latest = undefined;
  }

  create(): void {
    drawMap(this, FIRST_MAP);
    this.#guides = drawBuildingGuides(this, FIRST_MAP);
    this.#items = new ItemFigures(this, FIRST_MAP);
    this.#placer = new ItemPlacer(this, {
      map: FIRST_MAP,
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
  }

  show(session: SessionView): void {
    const { name } = session.phase;
    const isNewPhase = name !== this.#session.phase.name;
    // The Run begins without the Bombs, and without what they removed.
    if (name === 'run' && isNewPhase && this.#placer) {
      for (const area of blastAreas(this.#placedItems)) drawExplosion(this, area);
    }
    this.#session = session;
    // While building, nobody is on the Map.
    if (isNewPhase && (name === 'building' || name === 'run')) this.#prepareRun();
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
    if (isRunning) this.#own.update(now - this.#updatedAt, this.#buttons());
    this.#updatedAt = now;

    const { name } = this.#session.phase;
    // The Items stay where they are behind the final standings.
    if (name !== 'final') this.#items.update(this.#placedItems);
    const past = this.#others.momentAt(now);
    const shown = isRunning ? (this.#own.moment ?? past) : this.#latest;
    this.#items.show(shown);
    this.#guides.setVisible(name === 'building');
    this.#placer!.update(this.#placedItems);

    // Once the Run is over, there is nothing left to predict.
    const own = isRunning ? this.#own.runner : this.#latest?.runners[this.#playerId];
    const others = this.#others.at(now);
    const onItems = past && shown ? rideAlong(others, this.#world, past, shown.step) : others;
    this.#draw({ ...onItems, ...(own && { [this.#playerId]: own }) });
  }

  #draw(runners: Readonly<Record<PlayerId, Runner>>): void {
    for (const player of this.#session.players) {
      const runner = runners[player.id];
      if (!runner) continue;
      let character = this.#characters.get(player.id);
      if (runner.outcome?.type === 'died') {
        if (character) drawDeath(this, player, runner.body);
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
      // Who finished and then left is still part of the Run, but not here any more.
      if (runners[id] && this.#session.players.some((player) => player.id === id)) continue;
      character.destroy();
      this.#characters.delete(id);
    }
  }
}
