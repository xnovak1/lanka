import { CODE_LENGTH, CODE_LETTERS } from '../shared/protocol.ts';
import { cleanCode } from '../shared/sessionCode.ts';
import type { GameOptions } from './GameOptions.ts';
import { PublicSessions } from './PublicSessions.ts';
import { Session } from './Session.ts';

/** Every Session on this server, by code. They exist only in memory. */
export class Sessions {
  readonly #options: GameOptions;
  readonly #byCode = new Map<string, Session>();
  /** Those that anybody can find. */
  readonly public = new PublicSessions();

  constructor(options: GameOptions) {
    this.#options = options;
  }

  create(isPublic = false): Session {
    let code: string;
    do code = this.#randomCode();
    while (this.#byCode.has(code));
    const listener = {
      changed: (session: Session) => this.public.update(session),
      ended: () => this.#byCode.delete(code),
    };
    const session = new Session(code, this.#options, listener, isPublic);
    this.#byCode.set(code, session);
    return session;
  }

  find(code: string): Session | undefined {
    return this.#byCode.get(cleanCode(code));
  }

  /** Ends every Session, because the server is stopping. */
  end(): void {
    for (const session of this.#byCode.values()) session.end();
  }

  #randomCode(): string {
    return Array.from(
      { length: CODE_LENGTH },
      () => CODE_LETTERS[Math.floor(this.#options.random() * CODE_LETTERS.length)],
    ).join('');
  }
}
