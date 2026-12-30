const KEY = 'lanka-muted';

let isMuted = read();
const listeners = new Set<(isMuted: boolean) => void>();

/** Calls back with whether the Player wants silence, now and whenever that changes. Returns a stop function. */
export function onMuteChange(listener: (isMuted: boolean) => void): () => void {
  listeners.add(listener);
  listener(isMuted);
  return () => listeners.delete(listener);
}

/** Remembered in this browser for the next visit. */
export function toggleMute(): void {
  isMuted = !isMuted;
  try {
    localStorage.setItem(KEY, String(isMuted));
  } catch {
    // Storage can be blocked. Then it only lasts until the page is closed.
  }
  for (const listener of listeners) listener(isMuted);
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}
