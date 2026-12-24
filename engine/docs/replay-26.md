# Replay 26: the combo writes

**GUESS 65 passes the bar on the nineteen traces.**

## The question

At an attack combo the engine writes `iRegularAttack` and `bLeftHandAttack` as it enters the new
state; the game writes them about a blend later (`replay-21.md`, "Assignments at a combo blend").
All nineteen crossed traces informed this page; none is held out.

Sources: the stock XML and the nineteen crossed traces. Incident: a `pgrep -f` here printed other
agents' command lines; @skyrim read the output, found nothing about Skyrim's recordings or the real
game, and ruled that this stays clean-side work.

## The stock data

- Both variables are written only by `<variable> = <number>` entries of
  `hkbEvaluateExpressionModifier`s (`EVENT_MODE_SEND_ONCE`), in `1hm_behavior.xml`, in three states
  of `1HM_AttackBehavior`. `AttackRight_State` and `AttackLeft_State` assign both (different
  `iRegularAttack`, the same `bLeftHandAttack`); `LeftHandAttack_State` assigns `bLeftHandAttack`
  alone, the other value.
- The combo transitions between them use `attackComboTransition`: duration 0 bound to
  `blendAttackCombo`, `EVENT_MODE_DEFAULT`, no effect flags, `END_MODE_NONE`, no start-time offset,
  `SELF_TRANSITION_MODE_CONTINUE_IF_CYCLIC_BLEND_IF_ACYCLIC`. The transitions themselves carry the
  trigger and initiate intervals (GUESS 60-64) and `FLAG_DISABLE_CONDITION`. Nothing in the effect
  says when an assignment is made.
- The right and left attack states also pass into each other on `AttackStartH2HRight` and
  `AttackStartH2HLeft` through `DefaultBlendTransition` (0.2 s), which the rule reaches the same way.
- The graph's assignments reach eight variables in all. **What was searched:** every blending
  transition (a duration above 0 or a bound one, wildcards from every state) of every machine in
  `0_master.xml` and the files it references, comparing everything under the two states, nested
  machines and referenced files included, for a variable that a modifier under the first only and
  outside an event-driven gate writes and the second also assigns. It ignores conditions, intervals
  and which nested state is current, and nothing it found was replayed. It finds:
  - the attack states, as above;
  - `Default_Behavior`, weapon to magic: the weapon equip and unequip states (0) to
    `Magic_Equip_State` (1) on the `MagicForceEquip*` wildcards (`blendFast`);
  - `Default_Behavior`, magic to weapon: `Magic_Equip_State` and `Magic_Unequip_State` (1) to
    `Weap_Equip_State` (0) on `MagicWeap_ForceEquip`, `WeapOutLeftReplaceForceEquip` and
    `WeapOutRightReplaceForceEquip` (`blendDefault`, 0.2 s).

  `DragonRider_State` to `Default_State` also reaches `bAttached` when `Weap_Unequip_State` is the
  nested one (the reviewer forced that transition: the 0 was held for the blend). Both sides hold the
  same modifier node, so the search does not list it. The same with `Weap_Equip_State` nested showed
  no write in 20 steps, unexplained.

  `Default_State` to and from `PlayerStagger_State`, and `PlayerStaggerStanding` to and from
  `PlayerStagger_Moving` (`PlayerStagger_3rdPBehavior`, `blendDefault`), also blend with the same
  modifier nodes on both sides, so which one is dropped depends on the nested states that are
  current: the search does not settle it, and it was not run. So the data gives little to test a
  rule about the order of two assignments, and the traces give nothing beyond the combos.

## The timing in the traces

For each `out.var` of the two variables: the entry frame is the frame of the trace's last
`CastOKStop`; the blend's end is counted from it as the engine counts (GUESS 28, 41, 51: float32,
the entry frame's `dt` taken off at once where an input started it).

| trace | writes not after a combo | on the first modifier step after entry, after a combo | one step after the blend's end |
|---|---|---|---|
| `7313f2cc` | 7 | 0 | 15 |
| `d4028199` | 5 | 1 | 5 |
| `9e334864` | 1 | 1 | 1 |
| `91a8322e` | 2 | 0 | 1 |

Seven other traces (`07910b98`, `4df1f645`, `82423f40`, `c9b20381`, `d5a5cf50`, `f88384db`,
`fa30b3ff`) have one write each, none after a combo; the other eight have none.

All 22 late writes are one step after the end, both where an input started the transition and where a
held one did (GUESS 62, 63), 9 to 11 frames after `CastOKStop`. The two writes on the first modifier step
after entry after a combo are `iRegularAttack` on leaving the left-hand state, which does not assign it.

So: the wait is the blend's length; it applies to a variable the state being left assigns too, and
not to one it does not; and it ends one step after the step on which GUESS 28's deactivate events
fire. This is read off the trace's frames, not off a replay.

## Candidate rules

| rule | predicts | verdict |
|---|---|---|
| A. Reverse GUESS 50's order alone: the dropped modifier writes after the entered one | the entered value is never written | rejected: the 22 writes exist |
| B. A, and on the step after the blend ends what is on makes those assignments once more | all 22 on their step, the 2 on the first modifier step after entry unchanged | replayed: passes the bar |
| C. A, and the entered state's send-once entries write every step while a blend is out | as B on these traces | not replayed: changes GUESS 47 for every assignment |
| D. No entry writes a variable a blend-dropped modifier wrote until the step after the blend ends | as B on these traces | replayed: passes the bar; **GUESS 65** |
| E. No assignment is made while a dropped expression modifier's blend runs | `iRegularAttack` late on leaving the left-hand state | not replayed: the 2 writes on the first modifier step after entry |
| F. The entered state's modifiers do not run until the blend ends | as E, and every other modifier class is late too | not replayed: the 2 writes on the first modifier step after entry |
| B or D, on the step the blend ends instead of the one after | each of the 22 one frame early | not replayed: the timing table |

## GUESS 65

**While a blend that dropped an expression modifier runs, no `<variable> = <number>` entry writes a
variable that modifier had written; the entry writes on the step after the blend ends, if its
modifier is still active.** A variable the dropped modifier did not write is written on the first modifier
step after entry. It applies to every such entry in any graph.

- From the data: the entries, their send-once mode, which states assign what, the blend durations.
  Besides the combos it reaches `bAttached` in both equip directions (below), unconfirmed.
- From the traces: that the entered value waits for the blend, and follows one step after its end.

B was written first. D was then run beside it on a scratch copy and gave the same reports, byte for
byte, on all nineteen traces, plain and full. D is adopted because it is the smaller change (one
condition in GUESS 47; B needs a second assignment pass after the modifiers). **The traces do not
separate them.** They would differ where the entered modifier is dropped before the first blend
ends (D never writes its value; B, having written it on the first modifier step after
entry, writes it again as it drops it),
and where one combo follows another inside its blend.

Limits:

- It fits the combos and changes nothing else in the traces, so it is as weak as a rule that fits
  only the combos. It also changes `bAttached` in both directions of the equip blends, unconfirmed:
  weapon to magic used to read 1 on entry and now reads 0 for the blend, then 1; magic to weapon
  used to read 0 on entry and now reads 1 through the blend, then 0. **The entered state's write is
  lost if that state is left inside the blend**: going back to magic within the 0.2 s, the 0 is never
  written.
- A hold lasts the blend time of the transition that dropped the modifier, even where a later
  transition of zero length cuts that blend short. A state entered by such a cut waits too, the one
  just left included.
- Why the game writes a step after the deactivate events is not known.
- A second combo inside the first's blend, read from the code and not run: the second state's entry
  has not been made, so it holds nothing; the third state's entry writes on the
  step after the first blend ends, while the second blend may still run. No trace reaches it: two
  `CastOKStop`s (the exit of each attack state) are never closer than 15 frames against a blend of
  about 9, and a counter in the scratch run found no two dropped modifiers holding one variable.
- A dropped modifier behind an event-driven gate is still left out, as GUESS 50 has it, so it holds
  nothing.

Tests: `test/graph.test.ts`, "a variable a blend-dropped modifier wrote is not written again until
the step after the blend (GUESS 65)", on `test/fixtures/stepper-shared-flag`. It replaces the GUESS
50 test that held the opposite order. "a modifier dropped while its own entry waits holds only what
it had written (GUESS 65)" leaves the entered state before its entry is made. It fails where the hold counts every entry of a dropped
modifier, sent or not.

## Before, all nineteen traces

`heavy -- node engine/src/replay-all.ts <outdir>` on the code without GUESS 65 (later runs used
`nice -n 10` in place of `heavy`). Events are
same / engine / trace without footsteps; variables are ok / wrong.

| trace | plain events | plain vars | plain feet | full events | full vars | full feet |
|---|---|---|---|---|---|---|
| `02b0e384` | 163/163/164 | 449/0 | 0/0/273 | 163/163/164 | 449/0 | 9/272/273 |
| `07910b98` | 8/12/157 | 49/220 | 0/6/9 | 154/154/157 | 127/133 | 4/8/9 |
| `42e6dc52` | 90/90/90 | 200/0 | 0/0/118 | 90/90/90 | 200/0 | 14/116/118 |
| `4df1f645` | 9/9/54 | 144/64 | 0/7/6 | 53/53/54 | 179/27 | 2/6/6 |
| `58f6fdb4` | 65/65/103 | 230/26 | 0/19/47 | 103/103/103 | 248/0 | 4/46/47 |
| `7313f2cc` | 21/21/297 | 97/849 | 0/8/32 | 295/295/297 | 652/305 | 7/31/32 |
| `82423f40` | 36/38/117 | 367/106 | 3/12/11 | 115/115/117 | 428/38 | 7/12/11 |
| `8b84f0f0` | 29/29/76 | 167/34 | 1/29/112 | 75/76/76 | 189/0 | 7/114/112 |
| `91a8322e` | 37/39/215 | 357/141 | 0/40/109 | 212/214/215 | 452/35 | 10/107/109 |
| `9dfe1c91` | 30/30/32 | 50/0 | 0/0/45 | 31/32/32 | 50/0 | 0/45/45 |
| `9e334864` | 19/19/65 | 40/19 | 0/2/13 | 65/65/65 | 57/2 | 4/13/13 |
| `9fd281bb` | 8/8/118 | 33/75 | 0/2/8 | 116/116/118 | 107/0 | 5/8/8 |
| `bac6f175` | 40/43/63 | 144/2 | 0/0/20 | 51/55/63 | 144/2 | 3/22/20 |
| `c9b20381` | 51/51/96 | 165/15 | 2/2/73 | 88/88/96 | 180/0 | 28/73/73 |
| `cc37eda7` | 61/61/92 | 183/18 | 0/9/111 | 92/92/92 | 197/0 | 5/109/111 |
| `d4028199` | 9/9/186 | 14/56 | 0/2/9 | 186/186/186 | 64/10 | 5/9/9 |
| `d5a5cf50` | 18/21/172 | 479/176 | 2/28/28 | 170/170/172 | 579/64 | 8/28/28 |
| `f88384db` | 38/44/116 | 363/119 | 2/17/26 | 114/118/116 | 454/19 | 7/25/26 |
| `fa30b3ff` | 8/8/93 | 3/28 | 0/0/6 | 93/93/93 | 31/0 | 6/6/6 |
| total | 740/760/2306 | 3534/1948 | 10/183/1056 | 2266/2278/2306 | 4787/635 | 135/1050/1056 |

## Both rules against the bar

`node engine/src/replay-all.ts <outdir> <the nineteen prefixes> --compare <before>`. No trace's
events (same / engine / trace, footsteps apart) or footsteps differ from the table above, plain or
full, and every plain figure is unchanged, under B and under D. No variables-ok count falls. **The bar passes.** What
moves, full:

| trace | vars ok / wrong before | after B | after D |
|---|---|---|---|
| `7313f2cc` | 652 / 305 | 667 / 275 | 667 / 275 |
| `91a8322e` | 452 / 35 | 453 / 33 | 453 / 33 |
| `9e334864` | 57 / 2 | 58 / 0 | 58 / 0 |
| `d4028199` | 64 / 10 | 69 / 0 | 69 / 0 |
| total, nineteen | 4787 / 635 | 4809 / 591 | 4809 / 591 |

22 writes move to their frame, the 22 of the timing table.

## Checks

On the adopted code (D): `tsc` for engine and model exit 0; engine tests 98 of 98, model tests 10 of
10, `generate.ts --check` up to date. With `graph.ts` as it was before GUESS 65, the two GUESS 65 tests
alone of `graph.test.ts`'s 75 fail. The nineteen-trace run was repeated on the committed code and
matches the scratch run of D report for report.
