import { createServer } from 'vite';
import viteConfig from '../../vite.config.ts';
import { startServer } from './startServer.ts';
import { stopOnSignal } from './stopOnSignal.ts';

/** Development: the same server, with Vite building the client on the fly. */
const vite = await createServer({
  ...viteConfig,
  // Vite would load the config through a temporary file, which makes `node --watch` restart forever.
  configFile: false,
  server: { middlewareMode: true },
});
const server = await startServer({
  port: Number(process.env.PORT ?? 3000),
  servePage: vite.middlewares,
});
stopOnSignal(server);
console.log(`Lanka is running on http://localhost:${server.port}`);
