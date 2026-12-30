import type { ServerMessage, SessionView } from '../../shared/protocol.ts';

/** The Session after a Player's Aim has changed. */
export function withAim(session: SessionView, { playerId, aim }: Extract<ServerMessage, { type: 'aim' }>): SessionView {
  const { phase } = session;
  if (phase.name !== 'building') return session;
  const { [playerId]: _, ...aims } = phase.aims;
  return { ...session, phase: { ...phase, aims: aim ? { ...aims, [playerId]: aim } : aims } };
}
