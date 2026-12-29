# The server runs the physics

The server simulates all player movement, items and deaths, using a deterministic simulation written by us and shared with the browser, which predicts only the local player and corrects itself from server state. We chose this so that every player sees one agreed result and clients cannot cheat, accepting considerably more work and visible corrections on bad connections.

## Considered Options

- **Each browser simulates its own player and reports the result.** Simpler and instant at any ping, and workable because players don't collide, but a client could lie about its position, deaths and finishes.

## Consequences

- Phaser's physics engines are not used. Phaser only draws, reads input and plays sound.
- The shared simulation must not depend on the browser, Phaser, wall-clock time or unseeded randomness.
