import { existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const SOURCE = fileURLToPath(new URL('../../src', import.meta.url));

/**
 * PROTOTYPE. Swaps files of `src/` for those at the same path in `styles/<style>/src/`. Imports in there are
 * written as if the file were in `src/`, and may also lead to files that only the style has.
 */
export function styleOverlay(style: string): Plugin {
  const overlay = fileURLToPath(new URL(`./styles/${style}/src`, import.meta.url));
  if (!existsSync(overlay)) throw new Error(`There is no art style "${style}"`);
  const isFile = (path: string) => existsSync(path) && statSync(path).isFile();
  return {
    name: 'style-overlay',
    enforce: 'pre',
    resolveId(source, importer) {
      const [path = '', query] = source.split('?');
      let target: string;
      if (path.startsWith('.') && importer) {
        const from = importer.split('?')[0]!;
        const original = from.startsWith(overlay) ? join(SOURCE, relative(overlay, from)) : from;
        target = resolve(dirname(original), path);
      } else if (path.startsWith(SOURCE)) target = path;
      else if (path.startsWith('/')) target = join(SOURCE, 'client', path);
      else return null;
      if (!target.startsWith(SOURCE)) return null;
      const found = [join(overlay, relative(SOURCE, target)), target].find(isFile);
      return found ? found + (query === undefined ? '' : `?${query}`) : null;
    },
  };
}
