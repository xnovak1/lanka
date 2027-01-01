import { MAPS } from '../../shared/maps/catalogue.ts';
import { MAX_NAME_LENGTH, MAX_PLAYERS, type EntryMessage, type PublicSessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { CONNECTION_FAILED } from '../messages.ts';
import type { EntryScreen } from './EntryScreen.ts';

/** Every public Session with a free place, as they come and go, and a way to open one if there is none. */
export function publicSessionsScreen(options: {
  name: string;
  enter(message: EntryMessage): void;
  /** Back to the home page, with the name as it is now. */
  goBack(name: string): void;
}): EntryScreen {
  const name = element('input', {
    id: 'name',
    value: options.name,
    maxLength: MAX_NAME_LENGTH,
    autocomplete: 'off',
    autofocus: options.name === '',
  });
  const message = element('p', { className: 'message', role: 'alert' });
  const status = element('p', { className: 'status', role: 'status' }, 'Looking for public Sessions…');
  const rows = element('ul', { className: 'sessions' });
  const createButton = element('button', { type: 'button', className: 'primary', hidden: true }, 'Create a public Session');
  const backButton = element('button', { type: 'button' }, 'Back');
  let sessions: readonly PublicSessionView[] = [];
  let isEntering = false;

  const enter = (entry: EntryMessage) => {
    message.textContent = '';
    isEntering = true;
    enableButtons();
    options.enter(entry);
  };
  const enableButtons = () => {
    createButton.disabled = isEntering;
    for (const button of rows.querySelectorAll('button')) button.disabled = isEntering;
  };
  const show = () => {
    rows.replaceChildren(
      ...sessions.map((session) => row(session, () => enter({ type: 'join', code: session.code, name: name.value }))),
    );
    enableButtons();
  };
  createButton.addEventListener('click', () => enter({ type: 'create', name: name.value, isPublic: true }));
  backButton.addEventListener('click', () => options.goBack(name.value));

  return {
    root: element(
      'section',
      { className: 'card wide public' },
      element('h1', {}, 'Public Sessions'),
      element('label', { htmlFor: 'name' }, 'Your name'),
      name,
      message,
      status,
      rows,
      element('div', { className: 'actions' }, backButton, createButton),
    ),
    fail(text) {
      message.textContent = text;
      isEntering = false;
      if (text === CONNECTION_FAILED) {
        // Nothing on the list can be trusted until there is a new one.
        sessions = [];
        status.textContent = '';
        createButton.hidden = true;
      }
      show();
    },
    list(current) {
      if (message.textContent === CONNECTION_FAILED) message.textContent = '';
      sessions = current;
      status.textContent = sessions.length === 0 ? 'There is no public Session right now. Create one, and others can join you.' : '';
      createButton.hidden = sessions.length > 0;
      show();
    },
  };
}

function row({ hostName, players, map, playing }: PublicSessionView, join: () => void): HTMLLIElement {
  const button = element('button', { type: 'button', ariaLabel: `Join ${hostName}` }, 'Join');
  button.addEventListener('click', join);
  const state = playing ? `Round ${playing.round} of ${playing.rounds}` : 'Waiting';
  return element(
    'li',
    {},
    element('strong', { className: 'name' }, hostName),
    element('span', { className: 'tag' }, state),
    element(
      'span',
      { className: 'details' },
      `${players} of ${MAX_PLAYERS} Players · ${map === 'random' ? 'Random Map' : MAPS[map].name}`,
    ),
    button,
  );
}
