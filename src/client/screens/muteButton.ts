import { element } from '../element.ts';
import { onMuteChange, toggleMute } from '../sound/mutePreference.ts';

const SPEAKER = '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor" stroke-linejoin="round"/>';
const WAVES = '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none"/>';
const CROSS = '<path d="m16 9.5 5 5m0-5-5 5" fill="none"/>';

/** Turns all sounds off and on. It is on every screen. */
export function muteButton(): HTMLButtonElement {
  const button = element('button', { type: 'button', className: 'mute', ariaLabel: 'Mute' });
  button.addEventListener('click', (event) => {
    toggleMute();
    // Otherwise the space bar would press it again instead of only jumping. Keyboards click with detail 0.
    if (event.detail > 0) button.blur();
  });
  onMuteChange((isMuted) => {
    button.ariaPressed = String(isMuted);
    button.title = isMuted ? 'Turn the sound on' : 'Turn the sound off';
    button.innerHTML = `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${SPEAKER}${isMuted ? CROSS : WAVES}</svg>`;
  });
  return button;
}
