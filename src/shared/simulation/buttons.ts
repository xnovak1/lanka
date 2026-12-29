/** Everything a Player can hold down during a Run. */
export const BUTTONS = ['left', 'right', 'jump', 'crouch'] as const;

export type Button = (typeof BUTTONS)[number];

export type Buttons = Readonly<Record<Button, boolean>>;

export function holding(held: readonly Button[]): Buttons {
  return Object.fromEntries(BUTTONS.map((button) => [button, held.includes(button)])) as Record<Button, boolean>;
}

export const NOTHING_HELD = holding([]);
