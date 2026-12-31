import { explodeBombs } from '../shared/items/bombs.ts';
import type { ItemType } from '../shared/items/catalogue.ts';
import type { PlacedItem } from '../shared/items/Item.ts';
import { MAPS, type MapId } from '../shared/maps/catalogue.ts';
import { SCENERIES, type PhaseView, type PlayerId, type RoundView, type Scenery, type Standing } from '../shared/protocol.ts';
import type { GameMap } from '../shared/simulation/GameMap.ts';
import type { RunState } from '../shared/simulation/run.ts';
import { FINAL_SECONDS, SCORES_SECONDS } from '../shared/simulation/tuning.ts';
import { STEPPING_STONES } from './drawOffer.ts';
import { BuildingPhase } from './phases/BuildingPhase.ts';
import { LobbyPhase, type MatchSettings } from './phases/LobbyPhase.ts';
import { ResultsPhase } from './phases/ResultsPhase.ts';
import { RunPhase, type RunOptions } from './phases/RunPhase.ts';
import { rank, scoreRun } from './scoring.ts';
import type { Session } from './Session.ts';
import { firstOf, isSuddenDeathOver, rankWinnersFirst, suddenDeathWinners } from './suddenDeath.ts';

/** Holds what lasts for a whole Match, and decides which phase follows which. */
export class Match {
  readonly #session: Session;
  readonly #settings: MatchSettings;
  readonly #mapId: MapId;
  readonly #map: GameMap;
  readonly #scenery: Scenery;
  readonly #points = new Map<PlayerId, number>();
  /** Stay on the Map from Round to Round. */
  #items: readonly PlacedItem[] = [];
  #round = 0;
  /** Who was in the Session when the Round began. Whoever joins later waits for the next one. */
  #inRound: readonly PlayerId[] = [];
  /** Whether nobody finished the Run before, so that a way through may have to be opened. */
  #needsBombs = false;
  /** Whether anybody has finished a Run of this Match yet. */
  #isCrossed = false;

  constructor(session: Session, settings: MatchSettings, mapId: MapId) {
    this.#session = session;
    this.#settings = settings;
    this.#mapId = mapId;
    this.#map = session.options.map ?? MAPS[mapId].map;
    this.#scenery = SCENERIES[Math.floor(session.options.random() * SCENERIES.length)]!;
  }

  startRound(): void {
    this.#round++;
    this.#inRound = this.#session.players.map((player) => player.id);
    this.#session.enter(
      new BuildingPhase(this.#session, {
        map: this.#map,
        playerIds: this.#inRound,
        view: this.#view(),
        offerOneOf: this.#neededItems(),
        ended: (items) =>
          this.#session.moveOn(() => {
            this.#items = explodeBombs(this.#map, items);
            this.#startRun();
          }),
      }),
    );
  }

  /** What every Offer needs one of, so that there is a way to the finish. */
  #neededItems(): readonly ItemType[] | undefined {
    // Before there has ever been a way, Bombs would only make it harder to build one.
    if (this.#map.needsPlatforms && !this.#isCrossed) return STEPPING_STONES;
    return this.#needsBombs ? ['bomb'] : undefined;
  }

  #startRun(): void {
    const present = this.#session.present.map((player) => player.id);
    this.#enterRun({
      playerIds: this.#inRound.filter((id) => present.includes(id)),
      ended: (state) => this.#showScores(state),
    });
  }

  /** Awards no points, so nothing that happens in it is scored. */
  #startSuddenDeath(playerIds: readonly PlayerId[]): void {
    this.#enterRun({
      playerIds,
      suddenDeath: true,
      startTogether: true,
      isOver: isSuddenDeathOver,
      ended: (state) =>
        this.#showFinal({
          standings: rankWinnersFirst(this.#standings(), suddenDeathWinners(state)),
          suddenDeath: true,
        }),
    });
  }

  /** Every Run of the Match starts here, so that Sudden Death has the same Map and Items as the others. */
  #enterRun({ suddenDeath, ended, ...options }: Omit<RunOptions, 'map' | 'view'> & { suddenDeath?: true }): void {
    const view = { name: 'run' as const, ...this.#view(), ...(suddenDeath && { suddenDeath }) };
    this.#session.enter(
      new RunPhase(this.#session, {
        ...options,
        map: this.#map,
        view,
        ended: (state) => this.#session.moveOn(() => ended(state)),
      }),
    );
  }

  #showScores(state: RunState): void {
    const results = scoreRun(state);
    this.#needsBombs = [...results.values()].every(({ place }) => place === undefined);
    this.#isCrossed ||= !this.#needsBombs;
    for (const [id, { gained }] of results) this.#points.set(id, (this.#points.get(id) ?? 0) + gained);
    const scores = this.#standings().map((standing) => ({
      ...standing,
      ...(results.get(standing.player.id) ?? { gained: 0, kills: 0 }),
    }));
    this.#session.enter(
      new ResultsPhase(
        this.#session,
        { name: 'scores', ...this.#view(), scores },
        SCORES_SECONDS,
        () => this.#session.moveOn(() => (this.#round < this.#settings.rounds ? this.startRound() : this.#endMatch())),
      ),
    );
  }

  #endMatch(): void {
    const standings = this.#standings();
    const first = firstOf(standings, (id) => this.#points.has(id));
    if (first.length > 1) this.#startSuddenDeath(first);
    else this.#showFinal({ standings: rankWinnersFirst(standings, first) });
  }

  #showFinal(results: Omit<Extract<PhaseView, { name: 'final' }>, 'name' | 'map' | 'scenery'>): void {
    const view = { name: 'final' as const, map: this.#mapId, scenery: this.#scenery, ...results };
    this.#session.enter(
      new ResultsPhase(this.#session, view, FINAL_SECONDS, () =>
        this.#session.moveOn(() => {
          this.#session.releasePlaces();
          this.#session.enter(new LobbyPhase(this.#session, this.#settings, this.#mapId));
        }),
      ),
    );
  }

  #view(): RoundView {
    const { rounds } = this.#settings;
    return { round: this.#round, rounds, items: this.#items, map: this.#mapId, scenery: this.#scenery };
  }

  #standings(): Standing[] {
    return rank(
      this.#session.players.map((player) => player.view()),
      this.#points,
    );
  }
}
