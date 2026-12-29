type Child = Node | string;

/**
 * Creates an HTML element. Strings become text nodes, never HTML, so anything a Player typed is safe
 * to pass in.
 */
export function element<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  properties: Partial<HTMLElementTagNameMap[T]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[T] {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}
