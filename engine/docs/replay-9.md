# The ninth replay: a held-out trace

006 M78. A prediction test of GUESS 1-37 as of `main` 32f5fc61. The newly crossed trace
`d5a5cf50…` was not used to make or judge any engine rule, and is replayed here with **no engine
change** (`engine/` and `model/` are the same on the replayed commit, 8fe2e804). Clean side
(D289): sources are the converted behavior XML, `meshes/animationdatasinglefile.txt`,
`meshes/speeddatasinglefile.txt`, `engine/`, `docs/trace-format.md` and the seven crossed traces
in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, state ids and
node names, direction values, two clip trigger times from the stock data and a few durations
between events (I152). No traced variable value is repeated.

**Result.** With animation and speed data the engine puts 178 of 200 `out.evt` instances on the
trace's frame. The 22 trace instances it misses are `FootLeft` (11), `FootRight` (9) and
`PickNewIdle` (2), and the 22 it has elsewhere are all footsteps.

## How far "held out" goes

The trace is a third run of the scripted scenario of `82423f40` and `f88384db`
(`combat-1hm-directional`, same save). 40 of its 57 inputs are on the same frame with the same
name as in `f88384db`, and no event name in it is new. What it does add: three light attacks
instead of at most one, and 160 of the 348 distinct (`iState`, `Direction`, `Speed`) triples on
its `SpeedSampled` frames occur on no other crossed trace. So it tests the rules on new values and
a new mix of the same scripted actions, not on new behavior.

## Commands

As `replay-8.md` "after": `--speed-data` in both modes, `--anim-data` in "anim".

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/<trace>.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml \
  --speed-data ~/skyrim-data-extracted/raw/meshes/speeddatasinglefile.txt --speed-data-project DefaultMale.spd \
  [--anim-data ~/skyrim-data-extracted/raw/meshes/animationdatasinglefile.txt --anim-data-project DefaultMale.txt]
```

## Held out and fitted

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere. The six fitted rows were re-run here and equal `replay-8.md`'s "after".

| trace | | mode | same / engine / trace | names | var ok / wrong | first event divergence | first divergence of any kind |
|---|---|---|---|---|---|---|---|
| `d5a5cf50` | **held out** | plain | 20 / 49 / 200 | 43 | 476 / 167 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `d5a5cf50` | **held out** | anim | 178 / 200 / 200 | 3 | 516 / 127 | f843 `PickNewIdle` | f269 `out.var bIdleBeforeConversation` |
| `07910b98` | fitted | plain | 8 / 18 / 166 | 44 | 46 / 214 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `07910b98` | fitted | anim | 150 / 156 / 166 | 7 | 68 / 192 | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f269 `out.var bIdleBeforeConversation` |
| `c9b20381` | fitted | plain | 46 / 46 / 169 | 41 | 147 / 33 | f398 `FootLeft` | f398 `out.evt FootLeft` |
| `c9b20381` | fitted | anim | 108 / 153 / 169 | 9 | 147 / 33 | f395 `FootLeft` | f395 `out.evt FootLeft` |
| `4df1f645` | fitted | plain | 9 / 16 / 60 | 30 | 141 / 65 | f377 `BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` |
| `4df1f645` | fitted | anim | 51 / 56 / 60 | 7 | 155 / 51 | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f388 `out.var bIdleBeforeConversation` |
| `bac6f175` | fitted | plain | 34 / 37 / 83 | 9 | 119 / 26 | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` |
| `bac6f175` | fitted | anim | 45 / 69 / 83 | 8 | 119 / 26 | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` |
| `82423f40` | fitted | plain | 39 / 50 / 128 | 40 | 358 / 108 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `82423f40` | fitted | anim | 121 / 127 / 128 | 6 | 387 / 79 | f497 `FootLeft` | f270 `out.var bIdleBeforeConversation` |
| `f88384db` | fitted | plain | 40 / 61 / 142 | 36 | 351 / 119 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `f88384db` | fitted | anim | 121 / 143 / 142 | 6 | 410 / 60 | f845 `PickNewIdle` | f269 `out.var bIdleBeforeConversation` |

Plain, the clips have no lengths and the animation's own triggers are missing, on this trace as
on the others.

## By name (trace / engine / same)

"Fitted" is the sum over the six fitted traces.

| event | held out, plain | held out, anim | fitted, plain | fitted, anim |
|---|---|---|---|---|
| `PowerAttack_Start_end` | 8 / 0 / 0 | 8 / 8 / 8 | 17 / 2 / 2 | 17 / 17 / 17 |
| `preHitFrame` | 13 / 0 / 0 | 13 / 13 / 13 | 31 / 2 / 2 | 31 / 31 / 31 |
| `weaponSwing` | 8 / 0 / 0 | 8 / 8 / 8 | 15 / 2 / 2 | 15 / 15 / 15 |
| `HitFrame` | 8 / 0 / 0 | 8 / 8 / 8 | 15 / 2 / 2 | 15 / 15 / 15 |
| `AttackWinStart` | 7 / 0 / 0 | 7 / 7 / 7 | 20 / 4 / 4 | 20 / 20 / 20 |
| `AttackWinEnd` | 5 / 0 / 0 | 5 / 5 / 5 | 11 / 2 / 2 | 11 / 11 / 11 |
| `PowerAttackStop` | 5 / 0 / 0 | 5 / 5 / 5 | 7 / 0 / 0 | 7 / 7 / 7 |
| `attackStop` | 18 / 1 / 1 | 18 / 18 / 18 | 42 / 6 / 4 | 42 / 42 / 40 |
| `slowdownStart` | 2 / 0 / 0 | 2 / 2 / 2 | 10 / 2 / 2 | 10 / 10 / 10 |
| `HeadTrackingOff` | 8 / 0 / 0 | 8 / 8 / 8 | 17 / 2 / 2 | 17 / 17 / 17 |
| `HeadTrackingOn` | 9 / 0 / 0 | 9 / 9 / 9 | 33 / 13 / 11 | 33 / 31 / 31 |
| `InterruptCast` | 6 / 1 / 1 | 6 / 6 / 6 | 28 / 15 / 12 | 28 / 31 / 28 |
| `CastOKStart` | 4 / 0 / 0 | 4 / 4 / 4 | 3 / 0 / 0 | 3 / 3 / 3 |
| `CastOKStop` | 8 / 0 / 0 | 8 / 8 / 8 | 17 / 2 / 2 | 17 / 17 / 17 |
| `tailCombatState` | 9 / 0 / 0 | 9 / 9 / 9 | 24 / 2 / 2 | 24 / 24 / 24 |
| `tailSprint` | 1 / 1 / 1 | 1 / 1 / 1 | 3 / 3 / 3 | 3 / 3 / 3 |
| `FootSprintLeft` | 1 / 0 / 0 | 1 / 1 / 1 | 8 / 0 / 0 | 8 / 8 / 5 |
| `FootSprintRight` | 1 / 0 / 0 | 1 / 1 / 1 | 8 / 0 / 0 | 8 / 8 / 8 |
| `StartAnimatedCameraDelta` | 1 / 1 / 1 | 1 / 1 / 1 | 4 / 3 / 3 | 4 / 3 / 3 |
| `EndAnimatedCameraDelta` | 1 / 1 / 0 | 1 / 1 / 1 | 3 / 3 / 3 | 3 / 3 / 3 |
| `EnableBumper` | 1 / 0 / 0 | 1 / 1 / 1 | 7 / 2 / 2 | 7 / 7 / 7 |
| `DisableBumper` | 1 / 0 / 0 | 1 / 1 / 1 | 6 / 2 / 2 | 6 / 6 / 6 |
| `FootLeft` | 12 / 13 / 1 | 12 / 12 / 1 | 59 / 22 / 4 | 59 / 57 / 8 |
| `FootRight` | 10 / 15 / 1 | 10 / 12 / 1 | 52 / 22 / 3 | 52 / 53 / 8 |
| `PickNewIdle` | 2 / 0 / 0 | 2 / 0 / 0 | 6 / 0 / 0 | 6 / 0 / 0 |

| variable (ok / wrong) | held out, plain | held out, anim | fitted, plain | fitted, anim |
|---|---|---|---|---|
| `SpeedSampled` | 476 / 0 | 476 / 0 | 1133 / 0 | 1133 / 0 |
| `SpeedDamped` | 0 / 104 | 40 / 64 | 29 / 335 | 153 / 211 |

## Light attacks

The light attacks (`attackRelease` 2 or 3 frames after `attackStart`) are at f2501, f2702 and
f2901. With animation data the engine has all 13 non-footstep events of each on the trace's frame,
with none extra; plain, none. "Fitted" is the one light attack each of `07910b98` and `c9b20381`.

| event, in the 78 frames from each light attack | held out, plain | held out, anim | fitted, plain | fitted, anim |
|---|---|---|---|---|
| `PowerAttack_Start_end` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `HeadTrackingOff` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `preHitFrame` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `weaponSwing` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `HitFrame` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `CastOKStart` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `CastOKStop` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `AttackWinStart` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `AttackWinEnd` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `attackStop` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `HeadTrackingOn` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `tailCombatState` | 3 / 0 / 0 | 3 / 3 / 3 | 2 / 0 / 0 | 2 / 2 / 2 |
| `tailCombatIdle` | 3 / 0 / 0 | 3 / 3 / 3 | 1 / 0 / 0 | 1 / 1 / 1 |

They are not the first light attacks on a crossed trace: `07910b98` (f2728) and `c9b20381`
(f2120) have one each, with the same events at the same offsets give or take a frame, and the
engine has those too. `replay-4.md`'s rules were chosen with them in view, so this confirms
repeats of a fitted case. The variables the trace writes there (`i1HMState`, `IsAttackReady`) the
engine never writes.

## Speed

`SpeedSampled` is bit for bit on all 476 frames; relaying `Speed` would give 395. With animation
data `SpeedDamped` is written on exactly the trace's 104 frames, and the 64 "wrong" values differ
by at most 0.000016, the float order `replay-8.md` left open. Plain, the engine writes none.

## Where it fails

### Footsteps: the rate holds, the phase does not

2 of 22 steps are on the frame, 4 within one frame, 18 within eight. Engine frame minus the
trace's:

| stretch | offsets |
|---|---|
| long walk, `Direction` 0.25 (from f1207) | -8 on eight steps, -7 on two |
| walk, `Direction` 0.75 (from f1527) | +8, +7, after an extra `FootRight` 2 frames after `moveStart` |
| walk, `Direction` 0.5 (from f2346) | -5, then -18, -16, -18 |
| into the sprint (from f3107) | -1, then 0 on both sprint steps, after an extra `FootRight` 2 frames before the first |

Elsewhere: -2 on the step of the move at f895 and -1 on the first step of the move at f1795.

On the long walk the engine's step intervals are the trace's to within a frame or two, so the
cycle's length (GUESS 34) is right and where the cycle stood when the walk began is not. The
offset differs per start and mostly holds. Nothing in the data read so far says where a blend
starts or how it carries over. The engine changes state at once, without the blending transition
(GUESS 3); whether that is the cause was not checked.

At the edges of a move: the engine raises a step 2 frames after `moveStart` at f2195, where the
trace has none in the whole stretch, and it misses a `FootLeft` the trace has at f1921, 15 frames
after `moveStop`. A blend that is not cut at the stop would raise it; not checked.

The moves up to f1527 have `f88384db`'s inputs and give about its offsets, so they are not a second
independent measurement. Of the later ones only the walk at f2346 is absent from `f88384db`, which
has the sprint from f3138 too; `82423f40` also walks into a sprint, at f2738. No rule was fitted.

### `PickNewIdle`: a random start state, and an empty list in the animation data

The trace has it at f843 and f2163, about 4.3 s after `tailCombatIdle`; the engine never
raises it, on this or any fitted trace. From the stock data:

- `1HM_IdlePickIdle_Behavior` (`1hm_behavior.xml`) has `startStateMode`
  `START_STATE_MODE_RANDOM` over two states. State 1 plays clip `1HM_Idle`, whose XML trigger
  raises `PickNewIdle` at 4.308 s; state 0 plays `1HM_PickIdle`, at 8.933 s.
- The engine does not read the random mode and always takes `startStateId` 0.
- `animationdatasinglefile.txt` lists `1HM_Idle` with no triggers, and GUESS 19 lets that list
  replace the XML's array, so state 1 would be silent too.

A diagnosis, not the result: with throwaway scripts that start that machine in state 1 and drop
the empty list entry, this trace gets 2 of 2 on the frame and nothing else changes against it.
Either change alone gives none. On the fitted traces it gets 4 of 6, with extra ones where the
game presumably drew the other state. So GUESS 19 is wrong at least for this clip if the random
reading is right. The draw itself cannot be predicted from the data.

This look used the held-out trace, so a rule made from it is no longer tested by it.

### Variables never written

Of the 127 wrong `out.var` with animation data, 64 are `SpeedDamped`'s rounding and 63 are fifteen
variables the engine never writes: `i1HMState` (16), `bInMoveState` (11), `IsAttackReady` (9),
`IsAttacking` (8), `bAllowRotation` (5), `bAttached` (4), `bVoiceReady` (2), and one each of
`bEquipUnequip`, `bIdleBeforeConversation`, `bIsInMT`, `iRegularAttack`, `IsEquipping`,
`IsSprinting`, `IsUnequipping`, `PitchManualOverride`. In the character behaviors most of them are
bound to a state machine's `isActive` or `currentStateId`, or a `BSIsActiveModifier`'s
`bIsActive`: by the names of those members, they report the graph's state into a variable, which the engine does not
implement; not checked one by one. `bAttached` and `iRegularAttack` are not explained that way. The
first divergence of any kind (f269) is one of these variables.
