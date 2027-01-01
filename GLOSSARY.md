# Lanka

A browser party platformer in which up to 10 friends race across a shared map that they fill with traps between runs.

## Language

### Playing together

**Session**:
A gathering of players under one join code. It outlives a single **Match**. It is private, so that only those with the code can join, unless the **Host** makes it a **Public Session**.
_Avoid_: Room, game, server

**Public Session**:
A **Session** that anybody can find in a list and join without its code, for as long as it has a free place. Its code still works, but isn't shown.
_Avoid_: Public lobby, open game

**Host**:
The **Player** who controls the settings and start of a **Session**, and who can remove other **Players** from it.
_Avoid_: Owner, admin

**Player**:
A named participant in a **Session**.
_Avoid_: User, client

**Lobby**:
The state of a **Session** when no **Match** is being played.
_Avoid_: Waiting room

**Match**:
A fixed number of **Rounds** that produces a winner, with a **Sudden Death** if first place is tied.
_Avoid_: Game

**Round**:
One **Building Phase** followed by one **Run** and its scoring.
_Avoid_: Turn, level

**Building Phase**:
The part of a **Round** in which every **Player** chooses and places one **Item**.
_Avoid_: Edit phase, party box

**Run**:
The part of a **Round** in which **Players** race from the start to any finish with one life each. It has no time limit, and ends once everyone has finished or died. An **Idle** **Player** dies.
_Avoid_: Playing phase, race

**Idle**:
Having pressed and released nothing for 30 seconds of a **Run**.
_Avoid_: AFK, inactive

**Sudden Death**:
One extra **Run**, without a **Building Phase**, between the **Players** tied for first.
_Avoid_: Overtime, tiebreak

### The map

**Map**:
The original level: its terrain, pit, start, one finish or more, **Safe Zones**, **Fixtures** and **Machines**, without any **Items**. The **Host** chooses one of eight for a **Match**, or leaves it to chance.
_Avoid_: Level, stage

**Fixture**:
A part of the **Map** that works like an **Item**, such as a conveyor belt that is already there. Nobody owns it, no **Bomb** removes it, and it is part of no **Combo**.
_Avoid_: Built-in item

**Machine**:
A part of the **Map** that moves, or that moves **Players**: a lift, a press, an updraft or rising lava. Lava kills whoever it reaches, and a press only those it comes down on: **Players** can stand on it. Nobody gets points for either.
_Avoid_: Mechanism, hazard

**Scenery**:
The time of day behind the **Map**: day, dusk or night. It is chosen at random for each **Match** and has no effect on play. Only **Maps** under the open sky show it.
_Avoid_: Background, theme

**Safe Zone**:
An area around the start or a finish where no **Item** may be placed, and into which no **Trap**, **Platform** or **Combo** may reach.

**Item**:
Anything a **Player** can place during a **Building Phase**: a **Trap**, a **Helper**, a **Platform** or a **Bomb**.
_Avoid_: Part, object, block

**Offer**:
The three random **Items** from which one **Player** picks in a **Building Phase**. On a **Map** that nobody can cross without building, each one has a **Platform** until somebody finishes for the first time.
_Avoid_: Hand, choices

**Aim**:
An **Item** that a **Player** holds over the **Map** but hasn't placed yet. Everyone sees it move and turn, with that **Player**'s name.
_Avoid_: Cursor, ghost, preview

**Trap**:
An **Item** that can kill.
_Avoid_: Hazard

**Helper**:
An **Item** that changes how **Players** move but cannot kill.

**Platform**:
An **Item** that **Players** can stand on.

**Projectile**:
What a **Trap** fires, such as the bolt of a laser. It kills until something solid stops it, and never enters a **Safe Zone**.
_Avoid_: Bullet, shot

**Path**:
The way that everything a **Trap** fires takes, around mirrors, through **Portals**, and up to the first **Item** or terrain that never moves or vanishes.
_Avoid_: Beam, trajectory

**Portal**:
A **Helper** that is linked with the next one that any **Player** places. **Players** and **Projectiles** that go into one come out of the other. Alone, it does nothing, and there are never more than two on the **Map**.
_Avoid_: Teleporter

**Coating**:
A **Helper** that lies on floors and walls that are already there, instead of taking up cells: ice or honey.
_Avoid_: Layer, glue

**Bomb**:
An **Item** that removes placed **Items** around it and then disappears.

**Combo**:
The new effect produced by particular **Items** placed side by side, whoever owns them.
_Avoid_: Combination, combined trap, upgrade

**Item Owner**:
The **Player** who placed an **Item**.

### Outcomes

**Trap Kill**:
A death caused by a **Trap** or **Combo** that belongs to someone other than the **Player** who died.
_Avoid_: Frag

**Place Bonus**:
Extra points for being among the first three to finish a **Run**.
_Avoid_: Time bonus
