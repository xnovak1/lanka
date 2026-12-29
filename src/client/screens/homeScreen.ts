import { CODE_LENGTH, MAX_NAME_LENGTH, type ClientMessage } from '../../shared/protocol.ts';
import { element } from '../element.ts';

export interface HomeScreen {
  readonly root: HTMLElement;
  /** Shows why entering a Session failed, and lets the Player try again. */
  fail(message: string): void;
}

/** Where a Player types a name, then creates a Session or joins one. */
export function homeScreen(options: {
  code: string;
  message: string;
  enter(message: ClientMessage): void;
}): HomeScreen {
  const invited = options.code !== '';

  const name = element('input', {
    id: 'name',
    maxLength: MAX_NAME_LENGTH,
    autocomplete: 'off',
    autofocus: true,
  });
  const code = element('input', {
    id: 'code',
    value: options.code,
    maxLength: Math.max(CODE_LENGTH, options.code.length),
    placeholder: 'ABCD',
    autocomplete: 'off',
    spellcheck: false,
  });
  const message = element('p', { className: 'message', role: 'alert' }, options.message);

  const createButton = element(
    'button',
    { type: 'button', className: invited ? '' : 'primary' },
    'Create a Session',
  );
  const joinButton = element('button', { type: 'button', className: invited ? 'primary' : '' }, 'Join');
  const buttons = [createButton, joinButton];

  const enter = (entry: ClientMessage) => {
    message.textContent = '';
    for (const button of buttons) button.disabled = true;
    options.enter(entry);
  };
  const create = () => enter({ type: 'create', name: name.value });
  const join = () => enter({ type: 'join', code: code.value, name: name.value });
  createButton.addEventListener('click', create);
  joinButton.addEventListener('click', join);

  const form = element(
    'form',
    {},
    element('label', { htmlFor: 'name' }, 'Your name'),
    name,
    createButton,
    element('p', { className: 'or' }, 'or join a friend'),
    element('label', { htmlFor: 'code' }, 'Session code'),
    element('div', { className: 'join' }, code, joinButton),
  );
  // Enter joins once there is a code, and creates a Session otherwise.
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (createButton.disabled) return;
    if (code.value.trim() === '') create();
    else join();
  });
  form.addEventListener('submit', (event) => event.preventDefault());

  return {
    root: element(
      'section',
      { className: 'card home' },
      element('h1', {}, 'Lanka'),
      element('p', {}, 'Race your friends across a Map you fill with Traps.'),
      message,
      form,
    ),
    fail(text) {
      message.textContent = text;
      for (const button of buttons) button.disabled = false;
    },
  };
}
