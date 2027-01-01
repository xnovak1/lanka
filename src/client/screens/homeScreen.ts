import { CODE_LENGTH, MAX_NAME_LENGTH, type EntryMessage } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import type { Place } from '../savedPlace.ts';
import type { EntryScreen } from './EntryScreen.ts';

/** Where a Player types a name, then creates a Session or joins one, or returns to the one they were in. */
export function homeScreen(options: {
  name: string;
  code: string;
  message: string;
  enter(message: EntryMessage): void;
  /** The place that this browser has in a Session, if any. */
  savedPlace(): Place | undefined;
  returnTo(place: Place): void;
  /** Shows the public Sessions, to join one with this name. */
  findPublic(name: string): void;
}): EntryScreen {
  const invited = options.code !== '';

  const name = element('input', {
    id: 'name',
    value: options.name,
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
  const returnButton = element('button', { type: 'button', className: 'return' });
  const findButton = element('button', { type: 'button' }, 'Find a public Session');
  const buttons = [createButton, findButton, joinButton, returnButton];

  /** The place can go while this page is shown. */
  const showReturn = () => {
    const place = options.savedPlace();
    returnButton.hidden = !place;
    if (place) returnButton.textContent = `Return to Session ${place.code} as ${place.name}`;
  };
  showReturn();

  const wait = () => {
    message.textContent = '';
    for (const button of buttons) button.disabled = true;
  };
  const enter = (entry: EntryMessage) => {
    wait();
    options.enter(entry);
  };
  const create = () => enter({ type: 'create', name: name.value });
  const join = () => enter({ type: 'join', code: code.value, name: name.value });
  createButton.addEventListener('click', create);
  joinButton.addEventListener('click', join);
  findButton.addEventListener('click', () => options.findPublic(name.value));
  returnButton.addEventListener('click', () => {
    const place = options.savedPlace();
    if (!place) return showReturn();
    wait();
    options.returnTo(place);
  });

  const form = element(
    'form',
    {},
    element('label', { htmlFor: 'name' }, 'Your name'),
    name,
    createButton,
    findButton,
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
      returnButton,
      form,
    ),
    fail(text) {
      message.textContent = text;
      for (const button of buttons) button.disabled = false;
      showReturn();
    },
  };
}
