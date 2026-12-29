import { element } from '../element.ts';

/** Covers the page while there is no connection to the Session. */
export function reconnecting(message: string, giveUp: () => void): HTMLElement {
  const button = element('button', { type: 'button' }, 'Go to the home page');
  button.addEventListener('click', giveUp);
  return element(
    'div',
    { className: 'reconnecting' },
    element('section', { className: 'card' }, element('p', { role: 'alert' }, message), button),
  );
}
