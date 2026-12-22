# The sixth replay: two traces the rules never saw

006 M78. A prediction test of GUESS 20–30 (`engine/docs/replay-4.md`), which were chosen against
four traces. Two further crossed traces, `82423f40…` and `f88384db…` (one-handed combat with
directional power attacks, sprinting, swimming; one also falls), are replayed with **no engine
change** (`engine/src` as at `53ac2a59`). Clean side (D289): sources are the converted behavior
XML, `meshes/animationdatasinglefile.txt` and the six crossed traces in
`~/skyrim-data-extracted/clean/`. Aggregate counts and names, plus frame numbers, clip lengths,
transition blend durations and a few of the traces' `Direction` values (I152).

**Result.** As the engine stands it reproduces 73 of 128 and 75 of 142 `out.evt` instances, well
below the fitted combat traces (150/166, 50/60). One cause, outside GUESS 20–30, accounts for
most of the gap: both traces send `swimStop` where the graph declares `SwimStop`, so the engine
never leaves swimming. With that one name respelled in a copy of the trace (diagnosis, not the
result) it reaches 119/128 and 119/142.

## Commands

As `replay-4.md`, per trace, plain and with `--anim-data`:

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/<trace>.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml \
  [--anim-data ~/skyrim-data-extracted/raw/meshes/animationdatasinglefile.txt --anim-data-project DefaultMale.txt]
```

The respelled copy (a throwaway file outside git):

```sh
sed 's/"n":"swimStop"/"n":"SwimStop"/' <trace>.jsonl > <copy>.jsonl
```

## `out.evt`, fitted and unseen

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere; `var` is `out.var` matches / mismatches, the same in both modes. The four fitted rows
were re-run here and equal `replay-4.md`.

| trace | | mode | trace / engine / same | names | var | first event divergence |
|---|---|---|---|---|---|---|
| `07910b98` | fitted | plain | 166 / 17 / 8 | 44 | 26 / 234 | f258 `BeginWeaponDraw` |
| `07910b98` | fitted | anim | 166 / 157 / 150 | 7 | | f352 `SoundPlay.NPCHumanCombatShieldBlock` |
| `c9b20381` | fitted | plain | 169 / 46 / 46 | 41 | 28 / 152 | f398 `FootLeft` |
| `c9b20381` | fitted | anim | 169 / 152 / 109 | 9 | | f398 `FootLeft` |
| `4df1f645` | fitted | plain | 60 / 15 / 9 | 30 | 126 / 80 | f377 `BeginWeaponDraw` |
| `4df1f645` | fitted | anim | 60 / 54 / 50 | 8 | | f500 `SoundPlay.NPCHumanCombatShieldBlock` |
| `bac6f175` | fitted | plain | 83 / 26 / 23 | 15 | 10 / 135 | f650 `IdleOffsetStop` |
| `bac6f175` | fitted | anim | 83 / 52 / 34 | 15 | | f650 `IdleOffsetStop` |
| `82423f40` | **unseen** | plain | 128 / 23 / 11 | 48 | 273 / 194 | f258 `BeginWeaponDraw` |
| `82423f40` | **unseen** | anim | 128 / 87 / 73 | 43 | | f497 `FootLeft` |
| `f88384db` | **unseen** | plain | 142 / 35 / 16 | 47 | 258 / 213 | f258 `BeginWeaponDraw` |
| `f88384db` | **unseen** | anim | 142 / 100 / 75 | 43 | | f499 `FootLeft` |
| `82423f40` | respelled | anim | 128 / 124 / 119 | 6 | 273 / 194 | f497 `FootLeft` |
| `f88384db` | respelled | anim | 142 / 135 / 119 | 7 | 258 / 213 | f499 `FootLeft` |
| `bac6f175` | respelled | anim | 83 / 61 / 44 | 8 | 10 / 135 | |

The first divergence of any kind is, on the unseen traces, `out.evt BeginWeaponDraw` at f258 in
plain mode and `out.var bIdleBeforeConversation` (f270, f269; never written by the engine) with
animation data.

## Attack inputs

`attackStart` and `attackPowerStart*` are `in.evt`, fed to the engine as they are. "Accepted" is
the record's `ok`.

| input | `82423f40` | `f88384db` | clip the engine then plays (respelled) |
|---|---|---|---|
| `attackStart` | 4 accepted | 4 accepted | `1HM_AttackRight` |
| `attackPowerStartForward` | 2 accepted | 2 accepted | `1HM_AttackPowerFwdUncropped`, then `…Fwd_Outro` in three of the four |
| `attackPowerStartBackward` | 1 accepted | 1 refused | `1HM_AttackPowerBwdUncropped` |
| `attackPowerStartLeft` | 1 accepted | 1 accepted | `1HM_AttackPowerLeftUncropped` |
| `attackPowerStartRight` | 1 refused | 1 accepted | `1HM_AttackPowerRightUncropped` |

All eight accepted direction inputs start the clip of their own direction, and the two refused
ones (both while swimming) start nothing. The fitted traces held only forward, backward and
in-place power attacks: left and right are new and come out.

## Attack, sprint and swim events (trace / engine / same, with animation data)

| name | `07910b98` | `c9b20381` | `4df1f645` | `bac6f175` | `82423f40` | `f88384db` | `82423f40` respelled | `f88384db` respelled |
|---|---|---|---|---|---|---|---|---|
| `weaponSwing` | 6/6/6 | 1/1/1 | 2/2/2 | | 3/2/2 | 3/2/2 | 3/3/3 | 3/3/3 |
| `preHitFrame` | 11/11/11 | 1/1/1 | 4/4/4 | | 8/6/6 | 7/5/5 | 8/8/8 | 7/7/7 |
| `HitFrame` | 6/6/6 | 1/1/1 | 2/2/2 | | 3/2/2 | 3/2/2 | 3/3/3 | 3/3/3 |
| `PowerAttack_Start_end` | 6/6/6 | 1/1/1 | 2/2/2 | | 4/3/3 | 4/3/3 | 4/4/4 | 4/4/4 |
| `PowerAttackStop` | | | 1/1/1 | | 3/2/2 | 3/2/2 | 3/3/3 | 3/3/3 |
| `AttackWinStart` | 11/11/11 | 1/1/1 | 2/2/2 | | 4/2/2 | 2/0/0 | 4/4/4 | 2/2/2 |
| `AttackWinEnd` | 6/6/6 | 1/1/1 | 1/1/1 | | 2/1/1 | 1/0/0 | 2/2/2 | 1/1/1 |
| `attackStop` | 15/15/15 | 4/4/4 | 4/3/3 | | 10/4/3 | 9/4/3 | 10/7/6 | 9/6/5 |
| `FootSprintLeft` | | 6/6/5 | | | 1/0/0 | 1/0/0 | 1/1/0 | 1/1/0 |
| `FootSprintRight` | | 6/6/6 | | | 1/0/0 | 1/0/0 | 1/1/1 | 1/1/1 |
| `tailSprint` | | 1/1/1 | | | 1/0/0 | 1/0/0 | 1/1/1 | 1/1/1 |
| `StartAnimatedCameraDelta` | | 2/1/1 | | | 1/0/0 | 1/0/0 | 1/1/1 | 1/1/1 |
| `EndAnimatedCameraDelta` | | 1/1/1 | | | 1/0/0 | 1/0/0 | 1/1/1 | 1/1/1 |
| `SoundPlay.FSTSwimSwim` | | | | 8/4/0 | 1/2/0 | 1/2/0 | 1/0/0 | 1/0/0 |
| `SoundPlay` | | | | 11/12/11 | 12/17/12 | 11/16/11 | 12/12/12 | 11/11/11 |

In plain mode `weaponSwing`, `preHitFrame`, `HitFrame`, `attackStop`, `PowerAttack_Start_end`,
`PowerAttackStop` and both `AttackWin*` are 0 on the engine's side on both unseen traces: the
draw never ends without the animation data. The fitted traces are the same, except that
`c9b20381` has `attackStop` 4/1/1.

## Where prediction fails

1. **Event names that differ only in case.** `0_master.xml` declares `SwimStop`; the traces send
   `swimStop`, accepted. `docs/trace-format.md` ("Case") says names match without regard to
   case; the engine matches exactly (GUESS 9). The engine stays in the swim state, so sprint,
   the sprint power attack and sheathing are lost, and its swim sounds go on on dry land.
   This also held on the fitted `bac6f175` (34 → 44 same) and was not seen then. `TurnLeft` and
   `TurnRight` also differ only in case from the declared `turnLeft` and `turnRight`, on two
   fitted traces (`c9b20381`, `bac6f175`); respelling those changed no totals, in either mode.
2. **The second `attackStop` of a directional power attack** (3 on each unseen trace). The trace
   has one on the frame of `PowerAttackStop` and another 12 frames (0.2 s) later; the engine has
   one. `1hm_behavior.xml`'s `PowerAttackStop` transitions out of the attack state have a blend
   of 0, so GUESS 28 does not delay the deactivate event, and GUESS 27 merges it with the state's
   notify. Attacks that leave by an `attackStop` transition carry a blend (0.2 or 0.4 s); the ones seen come out.
   This is the "one short" of `4df1f645` in `replay-4.md`: seen once when fitting, six times
   here. Where the 0.2 s comes from is not known.
3. **`attackStop` when swimming starts** (1 each). `82423f40`: the trace's comes 12 frames after
   `SwimStart`, the engine's on it. `f88384db` (a fall, then swimming): the engine's is 15
   frames late.
4. **Refused events are still delivered.** The harness feeds every `in.evt` whatever its `ok`.
   `f88384db` has three refused `JumpFallDirectional` after the accepted one; the engine raises
   `InterruptCast` for each (3 extra).
5. **Footsteps while walking: the direction is not selected** (`f88384db`: `FootLeft` 11/10/2,
   `FootRight` 9/5/2, respelled). In the walking stretches the trace's `Direction` is 0.25 or
   0.75 (to either side), and the engine plays `1HM_WalkForward` for both. That clip comes from
   `1hm_locomotion.xml`: `H2H_1HM_BSCyclicBlendTransitionGenerator` binds `fBlendParameter` to
   `Direction` and holds the blender `H2H_1HM_Direction_Blend`, whose own `blendParameter` is
   unbound and 0. The engine reads only the latter (GUESS 25), so it always picks the forward
   child, `1HM_ForwardBlend`. This cause is read from the data and the engine's source and is
   **untested**: no engine change was made. The trace's `FootLeft` comes about every 57 frames
   (0.95 s). The `1HM_Walk*` clips are 1.47–2.07 s and the `1HM_Run*` clips 0.63–0.73 s, so no
   single clip has that period, which suggests a blend of walk and run (inference).
   The engine's first `FootLeft` after a `moveStart` is not generally early: `82423f40`'s is one
   frame before the trace's (f497, f498), `f88384db`'s at f1799 is on the frame. `FootSprintLeft`
   is one frame early on both unseen traces.
6. **Swim strokes and `PickNewIdle`.** `SoundPlay.FSTSwimSwim` (1 each) is never on the trace's
   frame, as on `bac6f175`. `PickNewIdle` (1 each) is never raised, as before.
7. **Variables.** Only `SpeedSampled` ever matches (273 of 342 and 258 of 340). No instance of
   any other does: `SpeedDamped` (84 each) and the attack and state flags (`IsAttacking`,
   `IsAttackReady`, `i1HMState`, `bAllowRotation`, `bInMoveState` and others). The same gap as
   on the fitted traces.

Every attack clip the engine played has its events in the animation data. The sprint power attack here is
sent as `attackStart` then `attackPowerStartForward`, and the engine's forward clip puts its
events on the trace's frames (respelled): `AttackPowerForwardSprint` is not exercised.
