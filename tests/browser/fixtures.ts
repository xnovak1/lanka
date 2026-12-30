import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { realClock } from '../../src/server/Clock.ts';
import { servePage } from '../../src/server/servePage.ts';
import { TestServer } from '../support/TestServer.ts';

const page = fileURLToPath(new URL('../../dist/client', import.meta.url));

interface PageOptions {
  /** Without it the game draws on a 2D canvas, which is several times faster on a machine with no graphics card. */
  webGL?: boolean;
}

interface Fixtures {
  server: TestServer;
  /** Opens a page as a separate Player. The test fails if any of these pages has an error. */
  openPage(url?: string, options?: PageOptions): Promise<Page>;
}

export const test = base.extend<Fixtures>({
  server: async ({}, use) => {
    const server = await TestServer.start({ clock: realClock, servePage: servePage(page), offerFor: () => ['plank', 'block', 'spikes'] });
    await use(server);
    await server.stop();
  },
  openPage: async ({ browser, server }, use) => {
    const errors: string[] = [];
    await use(async (url = server.httpUrl, { webGL = true } = {}) => {
      const context = await browser.newContext();
      if (!webGL) await context.addInitScript(turnOffWebGL);
      const opened = await context.newPage();
      opened.on('pageerror', (error) => errors.push(error.message));
      opened.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await opened.goto(url);
      return opened;
    });
    expect(errors).toEqual([]);
  },
});

/** Runs in the page, before the game looks for WebGL. */
function turnOffWebGL(): void {
  const getContext = HTMLCanvasElement.prototype.getContext as (type: string, ...rest: unknown[]) => unknown;
  Object.assign(HTMLCanvasElement.prototype, {
    getContext(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.includes('webgl') ? null : getContext.call(this, type, ...rest);
    },
  });
}

export { expect };
