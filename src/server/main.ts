import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { servePage } from './servePage.ts';
import { startServer } from './startServer.ts';
import { stopOnSignal } from './stopOnSignal.ts';

const page = fileURLToPath(new URL('../../dist/client', import.meta.url));
if (!existsSync(page)) throw new Error('The client is not built. Run "npm run build" first.');

const server = await startServer({
  port: Number(process.env.PORT ?? 3000),
  servePage: servePage(page),
});
stopOnSignal(server);
console.log(`Lanka is running on port ${server.port}`);
