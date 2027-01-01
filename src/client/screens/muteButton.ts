import { element } from '../element.ts';
import { onMuteChange, toggleMute } from '../sound/mutePreference.ts';
import { pixelIcon } from './pixelIcon.ts';

const SPEAKER = ['....K.....', '...KK.....', 'KKKKK.....', 'KKKKK.....', 'KKKKK.....', 'KKKKK.....', '...KK.....', '....K.....'];
const WAVES = ['.......K..', '........K.', '......K..K', '.......K.K', '.......K.K', '......K..K', '........K.', '.......K..'];
const CROSS = ['..........', '..........', '......K..K', '.......KK.', '.......KK.', '......K..K', '..........', '..........'];

/** Turns all sounds off and on. It is on every screen. */
export function muteButton(): HTMLButtonElement {
  const button = element('button', { type: 'button', className: 'corner mute', ariaLabel: 'Mute' });
  button.addEventListener('click', (event) => {
    toggleMute();
    // Otherwise the space bar would press it again instead of only jumping. Keyboards click with detail 0.
    if (event.detail > 0) button.blur();
  });
  onMuteChange((isMuted) => {
    button.ariaPressed = String(isMuted);
    button.title = isMuted ? 'Turn the sound on' : 'Turn the sound off';
    button.innerHTML = pixelIcon(SPEAKER, isMuted ? CROSS : WAVES);
  });
  return button;
}
