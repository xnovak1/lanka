import type { PublicSessionView } from '../shared/protocol.ts';
import type { Session } from './Session.ts';

type Watcher = (sessions: readonly PublicSessionView[]) => void;

/** The list of public Sessions, for everyone who is looking at it. */
export class PublicSessions {
  /** In the order in which they were listed, so that rows don't move for no reason. */
  readonly #listed = new Map<string, PublicSessionView>();
  readonly #watchers = new Set<Watcher>();

  /** Passes on the list now and whenever it changes. Returns a function that ends this. */
  watch(watcher: Watcher): () => void {
    this.#watchers.add(watcher);
    watcher(this.#sorted());
    return () => this.#watchers.delete(watcher);
  }

  /** Call after any change to a Session. Most of them don't show in the list, and are kept from it. */
  update(session: Session): void {
    const { code } = session;
    const view = session.publicView();
    if (JSON.stringify(view) === JSON.stringify(this.#listed.get(code))) return;
    if (view) this.#listed.set(code, view);
    else this.#listed.delete(code);
    const sessions = this.#sorted();
    for (const watcher of this.#watchers) watcher(sessions);
  }

  /** Those that wait for a Match first. */
  #sorted(): PublicSessionView[] {
    const all = [...this.#listed.values()];
    return [...all.filter(({ playing }) => !playing), ...all.filter(({ playing }) => playing)];
  }
}
