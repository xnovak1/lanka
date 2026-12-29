/** What leads back to a Player's place in a Session. The token is secret, so never show or send it elsewhere. */
export interface Place {
  code: string;
  token: string;
  name: string;
}

const KEY = 'lanka.place';

/** Remembers the place even when the browser is closed. All tabs share it, and only the latest is kept. */
export function savePlace(place: Place): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Some browsers forbid storage. Then only this page can reconnect.
  }
}

export function savedPlace(): Place | undefined {
  try {
    const place = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Place> | null;
    const { code, token, name } = place ?? {};
    return typeof code === 'string' && typeof token === 'string' && typeof name === 'string'
      ? { code, token, name }
      : undefined;
  } catch {
    return undefined;
  }
}

/** Forgets this place, unless another tab has saved a different one since. */
export function forgetPlace({ token }: Place): void {
  if (savedPlace()?.token === token) localStorage.removeItem(KEY);
}

/** Codes can be typed in any case and with spaces around them. */
export function isSameCode(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}
