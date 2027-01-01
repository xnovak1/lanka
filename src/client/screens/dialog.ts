import { element } from '../element.ts';

/** A window in front of everything else, which also closes with Esc. Keys pressed in it don't reach the game. */
export function dialog(label: string, ...children: (Node | string)[]): HTMLDialogElement {
  const created = element('dialog', { className: 'card', ariaLabel: label }, ...children);
  const pressed = new Set<string>();
  created.addEventListener('keydown', (event) => {
    pressed.add(event.code);
    event.stopPropagation();
  });
  created.addEventListener('keyup', (event) => {
    // The game has to hear about keys that were already held when this opened.
    if (pressed.delete(event.code)) event.stopPropagation();
  });
  return created;
}

/** Asks before something that can't be undone. */
export function confirm(parent: HTMLElement, question: string, action: string, confirmed: () => void): void {
  const yes = element('button', { type: 'button', className: 'primary' }, action);
  const no = element('button', { type: 'button' }, 'Cancel');
  const asking = dialog(question, element('p', {}, question), element('div', { className: 'actions' }, no, yes));
  no.addEventListener('click', () => asking.close());
  yes.addEventListener('click', () => {
    asking.close();
    confirmed();
  });
  asking.addEventListener('close', () => asking.remove());
  parent.append(asking);
  asking.showModal();
}
