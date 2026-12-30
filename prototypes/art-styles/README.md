# Prototype: art styles

Throwaway code that answers one question: **what should Lanka look like?** Each folder in `styles/` replaces files of `src/` with its own, and changes nothing about how the game plays. Styles: `papercraft`, `pixel` and `neon`.

```sh
LANKA_STYLE=pixel npm run dev                          # play in a style
node prototypes/art-styles/screenshots.ts pixel        # the same five screenshots for every style, or `current`
npx tsc -p prototypes/art-styles/styles/pixel          # type check a style
```

Once a style is chosen, move it into `src/` properly, and remove this folder and `LANKA_STYLE` from `vite.config.ts`.
