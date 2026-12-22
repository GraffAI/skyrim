# The sixth replay: event names by case, the direction blend and bound start times

006 M78. The two causes `engine/docs/replay-5.md` named: event names that differ only in case
(its item 1) and the unread `fBlendParameter` of the cyclic blend generator (its item 5, then
untested), plus a third that the second exposed: a clip's bound `startTime` was not read. Clean side (D289): sources are the converted behavior XML,
`meshes/animationdatasinglefile.txt`, `docs/trace-format.md` and the six crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers, clip lengths, blender child
weights and clip `startTime`s from the data, one attack clip's trigger times, and a few of the
traces' `Direction`, `SpeedSampled` and footstep-interval values (I152).

**`82423f40` and `f88384db` are no longer unseen.** They were used to judge these changes, so
their numbers here show fit, not prediction. The case rule comes from the format spec and the
direction and start-time rules from the data's own bindings, not from these counts.

## Result

- **Case (GUESS 31) is a clear gain.** `same` with animation data: `82423f40` 73 → 119,
  `f88384db` 75 → 119, `bac6f175` 34 → 44. The other three traces do not change.
- **Direction (GUESS 32) does not fix the sideways footsteps.** The engine now plays the strafe
  clips, but `FootLeft`/`FootRight` on `f88384db` match 2 and 1 (2 and 2 before it), and it raises
  more of them than the trace has. The likely cause, a walk/run blend weighted by speed, is
  **untested**.
- **Bound start times (GUESS 33) remove what Direction alone lost.** Without it four traces
  score lower with animation data than with the case change alone: `same` −2 (`07910b98`), −1
  (`4df1f645`), −2 (`82423f40`), −2 (`f88384db`). With all three, no trace's `same` total is
  below the case change alone, in either mode.
- **Still worse than case alone:** the extra footsteps (`bac6f175` `FootRight` 6 → 13 raised, 9 in
  the trace), and `f88384db` matches one `FootRight` fewer in both modes (2 → 1).

## Commands

As `replay-5.md`, per trace, plain and with `--anim-data`. "Before" is `origin/main` at
`b2124bfc`, "case" adds GUESS 31, "+ direction" adds GUESS 32, "+ startTime" adds GUESS 33 (the
engine as it now is).

## `out.evt`

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere. `out.var` is the same in all four states. "new in 5" marks the two traces
`replay-5.md` introduced.

| trace |  | mode | before: same / engine / trace, names | case: same / engine / trace, names | + direction: same / engine / trace, names | + startTime: same / engine / trace, names | var ok / wrong |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `07910b98` | fitted | plain | 8 / 17 / 166, 44 | 8 / 17 / 166, 44 | 8 / 18 / 166, 44 | 8 / 18 / 166, 44 | 26 / 234 |
| `07910b98` | fitted | anim | 150 / 157 / 166, 7 | 150 / 157 / 166, 7 | 148 / 160 / 166, 10 | 151 / 157 / 166, 7 | 26 / 234 |
| `c9b20381` | fitted | plain | 46 / 46 / 169, 41 | 46 / 46 / 169, 41 | 46 / 46 / 169, 41 | 46 / 46 / 169, 41 | 28 / 152 |
| `c9b20381` | fitted | anim | 109 / 152 / 169, 9 | 109 / 152 / 169, 9 | 109 / 152 / 169, 9 | 109 / 152 / 169, 9 | 28 / 152 |
| `4df1f645` | fitted | plain | 9 / 15 / 60, 30 | 9 / 15 / 60, 30 | 9 / 16 / 60, 30 | 9 / 16 / 60, 30 | 126 / 80 |
| `4df1f645` | fitted | anim | 50 / 54 / 60, 8 | 50 / 54 / 60, 8 | 49 / 56 / 60, 11 | 50 / 55 / 60, 8 | 126 / 80 |
| `bac6f175` | fitted | plain | 23 / 26 / 83, 15 | 33 / 36 / 83, 9 | 34 / 37 / 83, 9 | 34 / 37 / 83, 9 | 10 / 135 |
| `bac6f175` | fitted | anim | 34 / 52 / 83, 15 | 44 / 61 / 83, 8 | 45 / 68 / 83, 8 | 45 / 68 / 83, 8 | 10 / 135 |
| `82423f40` | new in 5 | plain | 11 / 23 / 128, 48 | 40 / 50 / 128, 40 | 40 / 51 / 128, 40 | 40 / 51 / 128, 40 | 273 / 194 |
| `82423f40` | new in 5 | anim | 73 / 87 / 128, 43 | 119 / 124 / 128, 6 | 117 / 125 / 128, 9 | 119 / 123 / 128, 6 | 273 / 194 |
| `f88384db` | new in 5 | plain | 16 / 35 / 142, 47 | 42 / 59 / 142, 37 | 42 / 63 / 142, 36 | 42 / 63 / 142, 36 | 258 / 213 |
| `f88384db` | new in 5 | anim | 75 / 100 / 142, 43 | 119 / 135 / 142, 7 | 117 / 148 / 142, 9 | 119 / 146 / 142, 6 | 258 / 213 |

## First divergence

| trace | mode | first event divergence: before | case | + direction | + startTime | first divergence of any kind: before | case | + direction | + startTime |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `07910b98` | anim | f352 `blockStartOut` | f352 `blockStartOut` | f352 `blockStartOut` | f352 `blockStartOut` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |
| `c9b20381` | plain | f398 `FootLeft` | f398 `FootLeft` | f398 `FootLeft` | f398 `FootLeft` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` |
| `c9b20381` | anim | f398 `FootLeft` | f398 `FootLeft` | f398 `FootLeft` | f398 `FootLeft` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` |
| `4df1f645` | plain | f377 `BeginWeaponDraw` | f377 `BeginWeaponDraw` | f377 `BeginWeaponDraw` | f377 `BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` |
| `4df1f645` | anim | f500 `blockStartOut` | f500 `blockStartOut` | f500 `blockStartOut` | f500 `blockStartOut` | f388 `out.var bIdleBeforeConversation` | f388 `out.var bIdleBeforeConversation` | f388 `out.var bIdleBeforeConversation` | f388 `out.var bIdleBeforeConversation` |
| `bac6f175` | plain | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `bac6f175` | anim | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `82423f40` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `82423f40` | anim | f497 `FootLeft` | f497 `FootLeft` | f497 `FootLeft` | f497 `FootLeft` | f270 `out.var bIdleBeforeConversation` | f270 `out.var bIdleBeforeConversation` | f270 `out.var bIdleBeforeConversation` | f270 `out.var bIdleBeforeConversation` |
| `f88384db` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `f88384db` | anim | f499 `FootLeft` | f499 `FootLeft` | f504 `HitFrame` | f598 `attackStop` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |

## Footsteps (trace / engine / same)

| trace | mode | `FootLeft` before | case | + direction | + startTime | `FootRight` before | case | + direction | + startTime |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | 3/3/0 | 3/3/0 | 3/3/0 | 3/3/0 | 2/2/0 | 2/2/0 | 2/3/0 | 2/3/0 |
| `07910b98` | anim | 3/4/0 | 3/4/0 | 3/4/1 | 3/4/1 | 2/1/0 | 2/1/0 | 2/1/0 | 2/1/0 |
| `c9b20381` | plain | 29/1/1 | 29/1/1 | 29/1/1 | 29/1/1 | 28/1/1 | 28/1/1 | 28/1/1 | 28/1/1 |
| `c9b20381` | anim | 29/29/6 | 29/29/6 | 29/29/6 | 29/29/6 | 28/26/7 | 28/26/7 | 28/26/7 | 28/26/7 |
| `4df1f645` | plain | 2/3/0 | 2/3/0 | 2/4/0 | 2/4/0 | 2/3/0 | 2/3/0 | 2/3/0 | 2/3/0 |
| `4df1f645` | anim | 2/2/0 | 2/2/0 | 2/3/0 | 2/3/0 | 2/1/0 | 2/1/0 | 2/1/0 | 2/1/0 |
| `bac6f175` | plain | 11/0/0 | 11/0/0 | 11/0/0 | 11/0/0 | 9/0/0 | 9/0/0 | 9/0/0 | 9/0/0 |
| `bac6f175` | anim | 11/7/0 | 11/7/0 | 11/7/0 | 11/7/0 | 9/6/0 | 9/6/0 | 9/13/0 | 9/13/0 |
| `82423f40` | plain | 3/6/0 | 3/8/2 | 3/7/2 | 3/7/2 | 2/2/0 | 2/3/1 | 2/5/1 | 2/5/1 |
| `82423f40` | anim | 3/3/0 | 3/5/2 | 3/3/2 | 3/3/2 | 2/0/0 | 2/1/1 | 2/2/1 | 2/2/1 |
| `f88384db` | plain | 11/9/1 | 11/10/2 | 11/7/2 | 11/7/2 | 9/4/1 | 9/5/2 | 9/11/1 | 9/11/1 |
| `f88384db` | anim | 11/9/1 | 11/10/2 | 11/12/2 | 11/12/2 | 9/4/1 | 9/5/2 | 9/13/1 | 9/13/1 |

## The case change

The inputs that differed only in case were `swimStop` (`bac6f175`, `82423f40`, `f88384db`) and
`TurnLeft`/`TurnRight` (`c9b20381`, `bac6f175`). All the gain is `swimStop`, as `replay-5.md`'s
respelled copy showed. No `out.evt` name in the six traces differs from the data's spelling only
in case, so the harness's exact comparison of outputs needed no change. Nor did any variable or
animation-data trigger name; variable names still match exactly.

## The direction change

The generator has 45 instances in the character behaviors, all binding `fBlendParameter` to
`Direction`, each over a cyclic parametric blender.

**Clip choice is fixed.** `f88384db`'s walking stretches at `Direction` 0.25 and 0.75 played
`1HM_WalkForward` before; they now play the `1HM_RightBlend` and `1HM_LeftBlend` clips
(`1HM_RunStrafeRight`/`Left` for most of each stretch). This confirms `replay-5.md`'s reading of
why the forward clip played. It was not enough for the footsteps: the extra sideways ones remain
with all three changes.

**Likely why the footsteps still miss (untested): the speed blend.** GUESS 25 plays only the child nearest the
speed, so the engine walks or runs, never between. At `SpeedSampled` 122.9 (child weights 52.8
walk, 154.5 strafe run) it plays the run, 0.733 s a cycle, while the trace's `FootLeft` comes
every 0.961 s. Interpolating the two clips' cycle lengths by the speed's place between their
weights gives:

| side | `SpeedSampled` | walk / run cycle, s | interpolated, s | trace, s |
|---|---|---|---|---|
| right | 122.9 | 1.467 / 0.733 | 0.961 | 0.961 |
| left | 123.5 | 1.500 / 0.733 | 0.967 | 0.965 |

So the trace's period is that of a synchronized blend of walk and run. **Not implemented, and
read off these traces**: it is the next thing to test, not a result.

Two other things add the engine's extra footsteps (`bac6f175` sneaking backward, `Direction`
0.5): a trigger listed at a looping clip's full length (`SneakWalk_Backward`'s `FootRight`, at
2.1 s of 2.1) fires as soon as the clip starts, and each change of speed child starts the new
clip from 0.

## The start-time change

The character behaviors bind `hkbClipGenerator.startTime` on 21 clips: 17 to
`attackIntroLength` (stored 0.333) and 4 to `attackPowerStartTime`. The six traces hold 0 and
0.367 for the two. The strafe attack clips (for example `1HM_WalkRightAttackRight`) are among
the first group. Reading the stored value, the engine started them past `preHitFrame` (0.233 s)
and reached `HitFrame` (0.367 s) and `CastOKStart` early. The forward blend had hidden this: it
holds a clip with a stored 0, and GUESS 26 takes the smallest.

With the binding read, `same` with animation data is 151 (`07910b98`), 50 (`4df1f645`), 119
(`82423f40`) and 119 (`f88384db`), from 148, 49, 117 and 117. Footstep counts are the same with
and without it.
