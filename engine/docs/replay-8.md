# The eighth replay: the speed variables

006 M78. `SpeedSampled` now comes from the game's own speed tables and `SpeedDamped` from the
interpolating modifier (GUESS 17 and 28 revised, GUESS 37 in `engine/README.md`), in place of
`replay-7.md`'s relay of `Speed` and no write at all. Clean side (D289): sources are the converted
behavior XML, `meshes/speeddatasinglefile.txt`, `meshes/animationdatasinglefile.txt`,
`docs/trace-format.md`, `engine/`, and the six crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, state ids,
direction values and the damping modifier's `gain` (I152). No table point and no traced value is
repeated.

## Where the speed comes from

- **The file.** `meshes/speeddatasinglefile.txt` is a list of 49 project names, then binary: per
  project, per `iState` value, 19 curves at directions 0 to 0.9 of (sampled speed, goal speed)
  points. Read this way it is consumed to its last byte.
- **The match.** `BSSpeedSamplerModifier` binds `iState`, `Direction`, `Speed` and
  `SpeedSampled`. With `DefaultMale.spd` and the rules of GUESS 17, the lookup gives all **1,133**
  traced `SpeedSampled` values bit for bit from the trace's own inputs. The relay of `Speed`
  matches 729.
- **What each inferred rule is worth**, of 1,133, from the trace's own `iState`, `Direction` and
  `Speed`, one rule changed at a time:

| instead of | bit for bit |
|---|---|
| the first curve at or above the direction: the nearest | 1,124 |
| ...: the last at or below | 1,054 |
| ...: a mix of the two around it | 1,058 (1,117 within 0.001) |
| from (0, 0) to the first point: the first point's value | 1,097 |
| past the last point the goal speed passes: the last value holds | 1,087 |
| `out0 * w + out1 * (1 - w)`: `out0 + (out1 - out0) * t` | 1,006 (1,133 within 0.001) |

- **`SpeedDamped`** is `1hm_behavior.xml`'s `SpeedDamped_BSInterpValueModifier` (`gain` 0.1,
  from `SpeedDamped` toward `Speed`). It sits on the attack states
  (and in a first-person locomotion list). In the traces each frame's
  step is `0.1 * dt * 30` of the gap (inferred), and it goes on for a few frames after a power
  attack leaves the state: the transition's `duration` is bound to `blendAttackPowerFast`, where
  the engine read the stored 0.
- `magicbehavior.xml` also damps `Speed` into `SpeedDamped`, with `hkbDampingModifier`, under a
  first-person name; it is not implemented and no trace reaches it.

## Commands

As `replay-4.md`, per trace, plain and with `--anim-data`; "after" adds, in both modes:

```sh
  --speed-data ~/skyrim-data-extracted/raw/meshes/speeddatasinglefile.txt --speed-data-project DefaultMale.spd
```

"Before" is `origin/main` at `731a3581`.

## `out.evt` and `out.var`

**No trace judges this change.** The rules of GUESS 17 and 37 were inferred from all six, so the
"fitted"/"judging" column only keeps `replay-4.md`'s labels; a new trace would be the first test.

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere.

| trace |  | mode | before: same / engine / trace, names | after: same / engine / trace, names | var ok / wrong before | after |
| --- | --- | --- | --- | --- | --- | --- |
| `07910b98` | fitted | plain | 8 / 18 / 166, 44 | 8 / 18 / 166, 44 | 26 / 234 | 46 / 214 |
| `07910b98` | fitted | anim | 150 / 155 / 166, 7 | 150 / 156 / 166, 7 | 26 / 234 | 68 / 192 |
| `c9b20381` | fitted | plain | 46 / 46 / 169, 41 | 46 / 46 / 169, 41 | 28 / 152 | 147 / 33 |
| `c9b20381` | fitted | anim | 112 / 152 / 169, 9 | 108 / 153 / 169, 9 | 28 / 152 | 147 / 33 |
| `4df1f645` | fitted | plain | 9 / 16 / 60, 30 | 9 / 16 / 60, 30 | 126 / 80 | 141 / 65 |
| `4df1f645` | fitted | anim | 50 / 55 / 60, 8 | 51 / 56 / 60, 7 | 126 / 80 | 155 / 51 |
| `bac6f175` | fitted | plain | 34 / 37 / 83, 9 | 34 / 37 / 83, 9 | 10 / 135 | 119 / 26 |
| `bac6f175` | fitted | anim | 47 / 65 / 83, 8 | 45 / 69 / 83, 8 | 10 / 135 | 119 / 26 |
| `82423f40` | judging | plain | 40 / 51 / 128, 40 | 39 / 50 / 128, 40 | 273 / 194 | 358 / 108 |
| `82423f40` | judging | anim | 118 / 124 / 128, 6 | 121 / 127 / 128, 6 | 273 / 194 | 387 / 79 |
| `f88384db` | judging | plain | 42 / 63 / 142, 36 | 40 / 61 / 142, 36 | 258 / 213 | 351 / 119 |
| `f88384db` | judging | anim | 119 / 139 / 142, 6 | 121 / 143 / 142, 6 | 258 / 213 | 410 / 60 |

### Totals that fall

The same-frame totals rise on `4df1f645` (anim 50 → 51), `82423f40` (anim 118 → 121) and
`f88384db` (anim 119 → 121), all from the bound blend time. **Four fall:**

| trace, mode | total | what is lost | from |
|---|---|---|---|
| `c9b20381`, anim | 112 → 108 | `FootLeft` 8 → 6, `FootRight` 8 → 6 | the table |
| `bac6f175`, anim | 47 → 45 | `FootLeft` 2 → 0 | the table |
| `82423f40`, plain | 40 → 39 | one `preHitFrame` | the damped speed |
| `f88384db`, plain | 42 → 40 | one `FootLeft` (table), one `preHitFrame` (damped speed) | both |

The footsteps matched where drifting steps crossed the trace's. `replay-7.md`, fed the trace's
own speed, already gave 108 and 45. The `preHitFrame` losses are in plain mode only and go away
without the modifier. Likely cause, not checked frame by frame: there a synchronised blend has no
clip lengths and plays the nearer child alone, and the attack blends read `SpeedDamped`, which now
moves (still mostly unlike the trace's in plain mode), so another child can play.

## The two variables (ok / wrong)

| trace | mode | `SpeedSampled` before | after | `SpeedDamped` before | after |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | 26 / 20 | 46 / 0 | 0 / 155 | 0 / 155 |
| `07910b98` | anim | 26 / 20 | 46 / 0 | 0 / 155 | 22 / 133 |
| `c9b20381` | plain | 28 / 119 | 147 / 0 | none | none |
| `c9b20381` | anim | 28 / 119 | 147 / 0 | none | none |
| `4df1f645` | plain | 126 / 15 | 141 / 0 | 0 / 41 | 0 / 41 |
| `4df1f645` | anim | 126 / 15 | 141 / 0 | 0 / 41 | 14 / 27 |
| `bac6f175` | plain | 10 / 109 | 119 / 0 | none | none |
| `bac6f175` | anim | 10 / 109 | 119 / 0 | none | none |
| `82423f40` | plain | 273 / 69 | 341 / 0 | 0 / 84 | 17 / 67 |
| `82423f40` | anim | 273 / 69 | 341 / 0 | 0 / 84 | 46 / 38 |
| `f88384db` | plain | 258 / 82 | 339 / 0 | 0 / 84 | 12 / 72 |
| `f88384db` | anim | 258 / 82 | 339 / 0 | 0 / 84 | 71 / 13 |

- A "wrong" `SpeedDamped` with `--anim-data` is rounding: the largest difference on a frame both
  sides write is 0.000031, and the count is of exact float32 values. One frame, on `07910b98`
  (f2817), the trace writes and the engine does not.
- Plain, `SpeedDamped` stays mostly wrong. Likely because without clip lengths the attacks do
  not run their course; not checked frame by frame.

## First divergence

| trace | mode | first event divergence: before | after | first divergence of any kind: before | after |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `07910b98` | anim | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |
| `c9b20381` | plain | f398 `FootLeft` | f398 `FootLeft` | f385 `out.var SpeedSampled` | f398 `out.evt FootLeft` |
| `c9b20381` | anim | f408 `IdleOffsetStop` | f395 `FootLeft` | f385 `out.var SpeedSampled` | f395 `out.evt FootLeft` |
| `4df1f645` | plain | f377 `BeginWeaponDraw` | f377 `BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` |
| `4df1f645` | anim | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f388 `out.var bIdleBeforeConversation` | f388 `out.var bIdleBeforeConversation` |
| `bac6f175` | plain | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `bac6f175` | anim | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `82423f40` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `82423f40` | anim | f497 `FootLeft` | f497 `FootLeft` | f270 `out.var bIdleBeforeConversation` | f270 `out.var bIdleBeforeConversation` |
| `f88384db` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `f88384db` | anim | f598 `attackStop` | f845 `PickNewIdle` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |

## Footsteps (trace / engine / same)

| trace | mode | `FootLeft` before | after | `FootRight` before | after |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | 3 / 3 / 0 | 3 / 3 / 0 | 2 / 3 / 0 | 2 / 3 / 0 |
| `07910b98` | anim | 3 / 2 / 0 | 3 / 2 / 0 | 2 / 1 / 0 | 2 / 2 / 0 |
| `c9b20381` | plain | 29 / 1 / 1 | 29 / 1 / 1 | 28 / 1 / 1 | 28 / 1 / 1 |
| `c9b20381` | anim | 29 / 29 / 8 | 29 / 30 / 6 | 28 / 26 / 8 | 28 / 26 / 6 |
| `4df1f645` | plain | 2 / 4 / 0 | 2 / 4 / 0 | 2 / 3 / 0 | 2 / 3 / 0 |
| `4df1f645` | anim | 2 / 2 / 0 | 2 / 2 / 0 | 2 / 2 / 0 | 2 / 2 / 0 |
| `bac6f175` | plain | 11 / 0 / 0 | 11 / 0 / 0 | 9 / 0 / 0 | 9 / 0 / 0 |
| `bac6f175` | anim | 11 / 9 / 2 | 11 / 10 / 0 | 9 / 8 / 0 | 9 / 11 / 0 |
| `82423f40` | plain | 3 / 7 / 2 | 3 / 7 / 2 | 2 / 5 / 1 | 2 / 5 / 1 |
| `82423f40` | anim | 3 / 4 / 1 | 3 / 4 / 1 | 2 / 2 / 1 | 2 / 2 / 1 |
| `f88384db` | plain | 11 / 7 / 2 | 11 / 7 / 1 | 9 / 11 / 1 | 9 / 10 / 1 |
| `f88384db` | anim | 11 / 9 / 1 | 11 / 9 / 1 | 9 / 9 / 2 | 9 / 10 / 1 |

## Where the steps land now

**Still not on the trace's frames, but no longer drifting.** Engine frame minus the trace's, with
`--anim-data`:

| trace, stretch | before | after |
|---|---|---|
| `f88384db`, `Direction` 0.25 (`FootLeft`) | −4, +3, +9, +16, +23 | −8, −7, −8, −8, −8 |
| `f88384db`, `Direction` 0.75 (`FootLeft`) | +12, +19 | +7, +8 |
| `c9b20381`, a long forward run (`FootLeft`) | −8, −7, −7, −7, −7 | −9, −9, −8, −8, −8 |

This is what `replay-7.md` showed when fed the trace's speed, now from the engine's own. Late in
`c9b20381`'s run steps are on the frame on both sides, before and after. What is left is the
offset per stretch, 7 to 9 frames on the long ones and up to about 20 on some of `bac6f175`'s (and
single steps at −16 on `07910b98` and `4df1f645`, −27 at the end of a run on `c9b20381`):
where a blended cycle starts, or how it carries over a change of speed or direction. No phase
rule was fitted.

## What the parts are worth

Each undone alone:

- **GUESS 37, the modifier.** Every `SpeedDamped` value is wrong again; same-frame totals go back
  up by one on `82423f40` and `f88384db`, plain.
- **GUESS 37, running on through the blend.** `SpeedDamped` ok with `--anim-data`: `4df1f645` 14
  → 10, `82423f40` 46 → 28, `f88384db` 71 → 47. No event total moves.
- **GUESS 28, the bound blend time.** The same `SpeedDamped` losses, and same-frame totals fall
  with `--anim-data`: `4df1f645` 51 → 50, `82423f40` 121 → 118, `f88384db` 121 → 118.

## Not settled

- The phase of a cycle (above).
- The float order of the damping: the best order found gives 303 of the 364 traced steps bit for
  bit from the traced previous value; the rest differ in the last bits.
- Nearly every traced `Direction` is within float error of a curve's own, so "at or above"
  against "the nearest" rests on 9 of the 1,133 values.
