# Replay 36: machines in a state that is blending out (study, no engine change)

006 M78. The proposal, GUESS 73: a state machine under a state that is still blending out also hears
input events. `replay-30.md` run 4 tried it crudely and gained 2 `IdleStop`. **A proper version needs
a large rebuild of how states are kept, so nothing is built here.** This page says what the engine
does today, what a proper version must do, what is unknown, what the traces can test, and the
options. Nothing was replayed.

## How the engine keeps a state that is blending out

**It does not keep it.** What is active is re-derived from the current states (`sync`, `walk`). At a
transition the left state's machines, with their current state, open intervals and held input, its
clips and its referenced behaviors are dropped at once. What the game is taken to keep running is
imitated kind by kind:

| what | GUESS | kept as |
|---|---|---|
| deactivate events | 28, 41 | a list of events to raise when the blend ends |
| interpolating, event-driven and timer modifiers | 37, 40, 55 | stepped on their own (`fading`); they hear no event |
| a synchronised blend | 38 | its clock only, silent |
| bound variables of what was on | 48, 49 | held (`lingering`) |
| expression modifiers' variables | 50, 65 | held, then assigned again (`leaving`) |
| `BSModifyOnceModifier`'s deactivate assignments | 69 | made when the blend ends (`restoring`) |

A dropped state's clips raise nothing, its nested machines' exit notifies go out at the transition,
and none of it hears an event.

## What a machine there would have to do

| need | today | what it takes |
|---|---|---|
| hear an event, take a transition | gone | keep its `MachineState` |
| raise notify events | `fireTransition` works on any `MachineState` | little |
| activate the new state | `walk` reaches only what is under current states | walk it as a second root |
| run the new state's clips and modifiers | only what `walk` lists | the same, and a choice whether its clip triggers are raised |
| open and close intervals | intervals open mostly on clip triggers | the old state's clips must still run |
| hold and release an input | `releaseHeld` reads the active list | the same, and the intervals above |
| stop when the blend ends | | a time left per left subtree, a blend inside a blend included |

## How much blends

In `DefaultMale`, counting each pair of a state and an enabled transition out of it (wildcards once
per other state), 31,812 of 32,392 pairs blend (a `hkbBlendingTransitionEffect` with a duration above
0 or bound). In 26,555 the left state holds a machine, and in all a clip. By `eventMode`: 26,608
`DEFAULT`, 5,060 `PROCESS_ALL`, 144 `IGNORE_FROM_GENERATOR`. In 424 the two states share a machine. These counts leave out 16 transitions of a state into itself.
So a change to what a left state does is a change to nearly every transition.

## What stays unknown

1. Whether the game's left state hears inputs at all, or only some of it does.
2. Whether active or left machines hear an event first, and whether one taking it keeps it from the
   other. (Today every active machine is offered every event, whatever the others did.)
3. Whether a left state's clips still raise their triggers, and what each `eventMode` means for that.
4. Whether what a left machine raises is heard by the rest of the graph.
5. Whether a transition inside a left state, with its own blend, outlasts the outer blend.
6. What a left machine's state does to bound variables (GUESS 44-46, 48).
7. A state entered again during its own blend: one instance or two. The engine keys state by node.

## What the traces can test

**Not blind.** The idea comes from 10 accepted inputs of `replay-30.md` that arrive just after their
state was left, and from the 2 `IdleStop`.

- **4 of the 10 are `CyclicFreeze` and `CyclicCrossBlend`** (`d5a5cf50` and `f88384db` 1525, 1526).
  A generator hears them, not a machine, so GUESS 73 cannot take them.
- The other 6 are turns: `bac6f175` 1409, 1419, 1420, 1769 and `c9b20381` 1526, 1528. They follow a
  `moveStart` closely, inside `blendMoveStart` (stock default 0.3 s), while `MT_Standing_State`'s
  turn machines blend out. Run 4 took all of them, and the only output it changed was one `IdleStop`
  each in `bac6f175` and `c9b20381`. **These are the only inputs known to speak for it**, and they are
  the ones it was made from.
- **Against:** refused inputs that arrive while a state is still blending out. The nearest found from
  trace names are the refused `moveStart` and `moveStop` of `07910b98` around 506, 906, 1306 and
  1706, 5 to 7 frames after an accepted `attackStart`, whose ready state's locomotion machines would
  hear them. **They do not count:** the blend is `blendFast`, and by the trace's own value and frame
  times it has ended at all 8. So no refused input is known to speak against it.
- The refused `JumpFallDirectional` at `f88384db` 1847-1849 arrive 1 to 3 frames after one that left
  `Default_State` through a long blend, but only a wildcard of the root machine hears that event, and
  the root machine is not left.
- The refused turns on land come 35 frames or more after `moveStart`, past that blend
  (`replay-30.md`); the swimming ones are in a state with no turn machine.

Other refused inputs could be heard by a left machine. Only a run that logs it can list them.

## Options

Sizes are estimates from reading; nothing was prototyped.

| option | what it does | size | what it leaves out |
|---|---|---|---|
| **A. The left state stays live** | the whole left subtree is walked as a second root until its blend ends: clips, modifiers, machines | large: `walk`, `sync`, `deactivate`, the drop and linger code, `deliver`, `releaseHeld`, `step`; some 200-300 lines of 1,693, replacing the imitations of GUESS 28, 37, 38, 40, 41, 48, 55, 65, 69 and touching 70 | nothing by design, but unknown 3 must be chosen, and it moves events and footsteps on every trace for reasons other than hearing inputs |
| **B. Left machines, and what they enter** | the subtree is dropped as today; each left machine's record is kept until the blend ends and offered inputs after the active machines; a state it enters is walked as a second root until then, its clip triggers silent | medium: some 80-120 lines and a fixture | the old state's clips do not run, so its intervals and held inputs work only from events raised elsewhere; a second kind of active thing beside the first |
| **C. Hear and notify** | run 4, tidied: the machine changes state and raises its notifies, nothing is activated | small: some 20 lines | the new state never runs, which the proposal asks for |

**What I would do.** B, if the aim is the input rule: it does what the traces can see and keeps the
ten imitations as they are. On these traces I expect B and C to give the same reports, since the
only output known to change is a notify; not verified. A is worth it only as its own piece of work on
what a blend keeps running, with the choice about left clips' triggers made first, and recordings
that can show it.

Whichever is built: active machines hear an event first, then left ones, and neither takes it from
the other, as among active machines today.

## Decision: nothing is built

@skyrim, 2026-12-24: none of A, B or C is built now. The only inputs that can show a gain are the
ones the idea came from, and they cannot tell the options apart. GUESS 73 stays a proposal.

## What a recording must contain to decide

**What it can decide:** whether a left state hears inputs at all, and whether the state entered in the
blend runs. It cannot settle unknowns 3 to 7, so it cannot choose A over B.

From the stock data; nothing here was tried. Third person, weapon sheathed, so that
`MT_Behavior`'s machines are the ones that hear. `blendMoveStart` and `blendMoveStop` are 0.3 s by
default (18 frames at 60 per second); record each input several times, at about 2, 6, 12 and, after
the blend, 30 frames after the input that starts it.

| what it decides | first input | then | why |
|---|---|---|---|
| does a left state's machine hear at all | `moveStart` from standing | `turnLeft` or `turnRight`, then `turnStop` | only the turn machines under the left `MT_Standing_State` hear them |
| the same, the other way | `moveStop` from walking | `SprintStart`, with `bSprintOK == 1` (record it) | only the left `MT_LocomotionType_State` hears it |
| who takes what both could | `moveStart`, or `moveStop` | `SneakStart` (and `SneakStop`) | machines under both the left and the entered state hear it |
| does the state entered in the blend run | `moveStart`, and `turnLeft` within 2 frames | nothing | `MT_TurnLeft_State`'s turn clips raise footsteps of their own: the 360 left-turn clips and `MT_TurnLeftFast` have `FootLeft` at 0; the 60-degree ones and `MT_TurnLeftSlow` have it at 0.539 s, too late for a 0.3 s blend |
| the same, with a surer mark | `moveStop`, and `SprintStart` within 2 frames | nothing | the sprint state's entry raises `StartAnimatedCameraDelta`; `tailSprint` comes only from the nested `SprintState`, so it shows that state ran; its clips raise footsteps if it runs on |

Each row is also wanted with the second input after the blend, as the control.

