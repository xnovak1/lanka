import type { RunningServer } from './startServer.ts';

/** Shuts down cleanly on Ctrl+C or when the container is stopped. */
export function stopOnSignal(server: RunningServer): void {
  const stop = async () => {
    console.log('Stopping');
    await server.close();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
