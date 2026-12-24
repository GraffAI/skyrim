# Replay 28: a state entering itself

006 M78. **GUESS 66.** The engine did not read a transition effect's `selfTransitionMode`, so a
state that entered itself kept its clips and blends running. All 25 crossed traces in
`~/skyrim-data-extracted/clean/` are used: **nothing on this page is a held-out result**, and the
rule rests on one transition of one trace.

Sources: the converted behavior XML under `meshes/actors/character/behaviors/0_master.xml` and the
files it references (the player's graph, 17 files in all), the animation and speed data, and the 25 traces.
Aggregate counts, names and frame numbers only (I152).

## The stock data

The XML's seven mode names are two fields:

- `hkbBlendingTransitionEffect.selfTransitionMode`, on the transition's effect: `BLEND`, `CONTINUE`,
  `CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC`, `RESET`. 230 effects: 36, 24, 153, 17.
- `hkbStateMachine.selfTransitionMode`, on the machine: `NO_TRANSITION` (1092),
  `TRANSITION_TO_START_STATE` (17), `FORCE_TRANSITION_TO_START_STATE` (27).

Pairs of a state and an enabled transition into that same state (the state's own list, or its
machine's wildcards), by the effect's mode. "Flag" is
`FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE`.

| effect's mode | own | wildcard with the flag | wildcard without |
|---|---|---|---|
| `BLEND` | 10 | 17 | 109 |
| `CONTINUE` | 5 | 0 | 5 |
| `CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC` | 1 | 22 | 480 |
| `RESET` | 0 | 6 | 133 |
| no effect | 0 | 0 | 13 |

## The traces

A trace does not record transitions. These are the self-transitions the engine takes while it
replays the 25 traces in full mode: 213.

| effect's mode | state | way in | times | traces |
|---|---|---|---|---|
| `BLEND` | `LeftHandAttack_State` | own | 1 | 1 (`c235c28d`) |
| `BLEND` | `TurnRight_Default` | wildcard without the flag | 2 | 1 (`c9b20381`) |
| `BLEND` | `Swim_State` | wildcard without the flag | 1 | 1 (`f88384db`) |
| `CONTINUE_IF_CYCLIC...` | `InitialIdleState` | wildcard without the flag | 203 | 24 |
| `CONTINUE_IF_CYCLIC...` | `JumpFallDirectionalBlend` | wildcard without the flag | 4 | 2 |
| `CONTINUE_IF_CYCLIC...` | `JumpFallState` | wildcard without the flag | 2 | 1 |

**Only the first tells restart from continue.** Restarting every self-transition changes the
engine's output on no other frame, so for the other 212 both readings give the same events and
variables. No trace tests `CONTINUE` (none occurs), `RESET` (none occurs),
`CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC` (6 go into the jump-fall states, whose fall
clips are single-play, on refused `JumpFall` inputs, with nothing to see either way), a flagged wildcard, or any mode of a machine.

At `c235c28d` an accepted `attackStartLeftHand` at frame 558 is held (GUESS 62, 63) and taken at
560, from `LeftHandAttack_State` into itself, duration 0.05 s (bound to `blendFast`, by its stock
default; the stored value is 0). The game's attack starts over: with the engine's running on, it
ends at 577 and `preHitFrame` at 574 is missing.

## GUESS 66

**A state that enters itself starts the clips and synchronised blends under it over, referenced
behaviors included, when the transition effect's `selfTransitionMode` is `BLEND` or `RESET`. A
wildcard transition does so only with `FLAG_ALLOW_SELF_TRANSITION_BY_TRANSITION_FROM_ANY_STATE`.**

- `BLEND`: from the name and one trace.
- `RESET`: from its name alone, untested.
- `CONTINUE`: nothing changes, which is its name; untested.
- `CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC`: **left as before** (runs on). The cyclic half is what the
  name says; the acyclic half (blend) is **not done**. No trace tests it, and the data does not say
  what makes a state with several clips "acyclic". 23 own or flagged pairs have this mode.
- **A flagged wildcard can restart the wrong clip.** 18 of the 23 flagged `BLEND`/`RESET` pairs
  name a nested state, which is not entered: the old nested state's clip starts over instead. No
  trace reaches it. Checked by stepping the stock graph: `IdleMT_DoorBang`, then
  `IdleDrinkPotion`, restarts the door-bang clip (before GUESS 66 it ran on), and no potion clip
  starts either way. Follow-up: enter `toNestedStateId` on a self-transition.
- The flag is read from its name, untested. The engine still takes an unflagged wildcard into its
  own state, with its notify events, as before; only the restart is withheld. (Since GUESS 71,
  `replay-34.md`, it is not taken at all, and the rule above needs no flag test of its own.)
- **Open question, not a rule: does the game take an unflagged wildcard into its own state at all?**
  7 of the 212 such self-transitions come from inputs with a recorded answer, and all 7 were refused
  (`ok: false`): `f88384db` `JumpFallDirectional` 1847-1849 and `SwimStart` 1850 (the second of the
  frame's two; the first was accepted); `87c29735` `JumpFall` 730 and 731 and
  `JumpFallDirectional` 1211. The other 205 come from `IdleStop`, which the graph raises itself, so no answer is recorded. (GUESS 71 answers no as a candidate, `replay-34.md`; the refusals are
  still the only recorded evidence.)
- Nested state machines keep their current state, and modifiers keep what they have. Nested
  machines also keep their open intervals and held inputs (GUESS 60-64) while their clips start
  over; only the machine making the transition clears its own. The machine's `selfTransitionMode`
  is **not read**.
- The engine makes no pose, so a `BLEND` with a duration above 0 restarts the same way at once; what
  the outgoing copy would still raise is not modelled. The one tested case is such a blend.
- A clip generator that is also active outside the state would start over too. Not looked for.

Tests: `test/graph.test.ts`, "(GUESS 66)", on `test/fixtures/stepper-self-transition`, one per mode plus the flagged wildcard (the unflagged one moved to GUESS 71's tests). Without the rule the `BLEND`, `RESET` and flagged-wildcard ones fail. The
restart of a synchronised blend and of a referenced behavior's clip was checked once with a
throwaway fixture, not committed.

## Alternatives

Each on a copy, all 25 traces, both modes. Every plain figure is the same under all of them, and
footsteps are the same everywhere.

| alternative | full events (same / engine / trace) | full vars ok / wrong | differs from the rule |
|---|---|---|---|
| today's engine | 3923 / 3969 / 4015 | 8201 / 1044 | 24 frames of `c235c28d` (the review's count) |
| restart every self-transition | 3942 / 3973 / 4015 | 8205 / 1031 | no frame |
| **GUESS 66** | 3942 / 3973 / 4015 | 8205 / 1031 | |
| GUESS 66 without the flag condition | 3942 / 3973 / 4015 | 8205 / 1031 | no frame |
| also the acyclic half: restart `CONTINUE_IF_...` where an active clip under the state does not loop | 3942 / 3973 / 4015 | 8205 / 1031 | no frame |
| also nested machines go back to their start state | 3942 / 3973 / 4015 | 8205 / 1031 | no frame |
| instead read the machine's `FORCE_TRANSITION_TO_START_STATE`: a self-transition goes to `startStateId` | 3926 / 3972 / 4015 | 8201 / 1042 | 28 frames of `c235c28d` |

So the traces separate the rule from today's engine and from that reading of the machine's mode
(`1HM_AttackBehavior` has it, and the game does not go to the attack's start state at 560), and
from nothing else.

## All 25 traces

`node engine/src/replay-all.ts <outdir>`, before and after. Events are same / engine / trace without
footsteps; variables are ok / wrong. **No trace falls.** `c235c28d` full goes from 36 unmatched
events and 13 wrong variables to 2 and 0; the 2 are one `BeginWeaponSheathe` at frame 1697 on another
frame than the trace's.

| trace | plain events | plain vars | plain feet | full events | full vars | full feet |
|---|---|---|---|---|---|---|
| `02b0e384` | 163/163/164 | 449/0 | 0/0/273 | 163/163/164 | 449/0 | 9/272/273 |
| `07910b98` | 8/12/157 | 49/220 | 0/6/9 | 154/154/157 | 127/133 | 4/8/9 |
| `42e6dc52` | 90/90/90 | 200/0 | 0/0/118 | 90/90/90 | 200/0 | 14/116/118 |
| `44ae2707` | 35/53/182 | 361/118 | 0/75/279 | 180/182/182 | 425/0 | 5/281/279 |
| `4df1f645` | 9/9/54 | 144/64 | 0/7/6 | 53/53/54 | 179/27 | 2/6/6 |
| `58f6fdb4` | 65/65/103 | 230/26 | 0/19/47 | 103/103/103 | 248/0 | 4/46/47 |
| `62086fda` | 146/164/295 | 736/138 | 2/51/93 | 289/291/295 | 807/0 | 5/81/93 |
| `7313f2cc` | 21/21/297 | 97/849 | 0/8/32 | 295/295/297 | 667/275 | 7/31/32 |
| `82423f40` | 36/38/117 | 367/106 | 3/12/11 | 115/115/117 | 428/38 | 7/12/11 |
| `87c29735` | 80/84/288 | 292/138 | 10/22/83 | 280/284/288 | 420/8 | 46/83/83 |
| `8b84f0f0` | 29/29/76 | 167/34 | 1/29/112 | 75/76/76 | 189/0 | 7/114/112 |
| `91a8322e` | 37/39/215 | 357/141 | 0/40/109 | 212/214/215 | 453/33 | 10/107/109 |
| `9c127790` | 27/27/625 | 321/1476 | 1/22/54 | 609/619/625 | 1360/432 | 7/53/54 |
| `9dfe1c91` | 30/30/32 | 50/0 | 0/0/45 | 31/32/32 | 50/0 | 0/45/45 |
| `9e334864` | 19/19/65 | 40/19 | 0/2/13 | 65/65/65 | 58/0 | 4/13/13 |
| `9fd281bb` | 8/8/118 | 33/75 | 0/2/8 | 116/116/118 | 107/0 | 5/8/8 |
| `bac6f175` | 40/43/63 | 144/2 | 0/0/20 | 51/55/63 | 144/2 | 3/22/20 |
| `c235c28d` | 8/8/121 | 3/31 | 0/0/4 | **101/117/121 -> 120/121/121** | **30/13 -> 34/0** | 4/4/4 |
| `c314eabc` | 29/39/198 | 282/100 | 1/43/239 | 198/198/198 | 350/0 | 13/240/239 |
| `c9b20381` | 51/51/96 | 165/15 | 2/2/73 | 88/88/96 | 180/0 | 28/73/73 |
| `cc37eda7` | 61/61/92 | 183/18 | 0/9/111 | 92/92/92 | 197/0 | 5/109/111 |
| `d4028199` | 9/9/186 | 14/56 | 0/2/9 | 186/186/186 | 69/0 | 5/9/9 |
| `d5a5cf50` | 18/21/172 | 479/176 | 2/28/28 | 170/170/172 | 579/64 | 8/28/28 |
| `f88384db` | 38/44/116 | 363/119 | 2/17/26 | 114/118/116 | 454/19 | 7/25/26 |
| `fa30b3ff` | 8/8/93 | 3/28 | 0/0/6 | 93/93/93 | 31/0 | 6/6/6 |
| total | 1065/1135/4015 | 5529/3949 | 24/396/1808 | **3923/3969/4015 -> 3942/3973/4015** | **8201/1044 -> 8205/1031** | 215/1792/1808 |
