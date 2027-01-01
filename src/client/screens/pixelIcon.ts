/** An icon of 10 by 8 pixels, each of which is filled where its row has a K. */
export function pixelIcon(...layers: (readonly string[])[]): string {
  const pixels = layers
    .flat()
    .flatMap((row, index) => [...row].flatMap((letter, x) => (letter === 'K' ? [`M${x} ${index % 8}h1v1h-1z`] : [])))
    .join('');
  return `<svg viewBox="0 0 10 8" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${pixels}"/></svg>`;
}
