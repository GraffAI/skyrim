# The seventh replay: the speed blend

006 M78. The engine now blends the two children either side of a parametric blender's parameter,
on one common cycle where the blender is synchronised (GUESS 25 revised, GUESS 34–36 in
`engine/README.md`), in place of playing only the nearest child. `engine/docs/replay-6.md` named
this as the likely cause of the footstep misses, untested. Clean side (D289): sources are the
converted behavior XML, `meshes/animationdatasinglefile.txt`, `docs/trace-format.md`, the earlier
replay pages and the six crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers, frame offsets, clip lengths,
trigger places in a clip's cycle and a few of the traces' `Direction`, `SpeedSampled` and
footstep-period values (I152).

`82423f40` and `f88384db` judge the change; they are not unseen (`replay-6.md`).

## Result

- **Footsteps still do not land on the trace's frames.** With animation data, footstep matches
  rise on `c9b20381` (`FootLeft` 6 → 8, `FootRight` 7 → 8), `bac6f175` (`FootLeft` 0 → 2) and
  `f88384db` (`FootRight` 1 → 2), and fall on `07910b98` (`FootLeft` 1 → 0), `82423f40`
  (`FootLeft` 2 → 1) and `f88384db` (`FootLeft` 2 → 1).
- **Two same-frame totals fall, both with animation data:** `07910b98` 151 → **150** (one
  `FootLeft`, f2811, walking backward) and `82423f40` 119 → **118** (one `FootLeft`, f2728,
  which the engine now raises a frame later, f2729). Plain totals do not change. The second fall
  comes with GUESS 36 (below); without it `82423f40` stays at 119.
- With animation data, `c9b20381` rises 109 → 112 and `bac6f175` 45 → 47; `f88384db` (119) and
  `4df1f645` (50) do not move.
- **The extra footsteps shrink:** raised `FootRight` on `bac6f175` 13 → 8 (9 in the trace), on
  `f88384db` 13 → 9 (9); raised `FootLeft` on `f88384db` 12 → 9 (11).
- **The step period is now the trace's, but only given the trace's speed.** At the trace's steady
  `SpeedSampled` 122.9 and 123.5 the blended cycle is 0.961 s and 0.967 s (trace 0.961 s,
  0.965 s). The engine's own `SpeedSampled` is GUESS 17's relay of `Speed`, 107.8 there, which
  gives 1.070 s and 1.086 s, so its steps drift.

## Commands

As `replay-4.md`, per trace, plain and with `--anim-data`. "Before" is `origin/main` at
`80b4e9fb`.

```sh
node engine/src/replay.ts --trace ~/skyrim-data-extracted/clean/<trace>.jsonl \
  --data-root ~/skyrim-data-extracted/xml --behavior meshes/actors/character/behaviors/0_master.xml \
  [--anim-data ~/skyrim-data-extracted/raw/meshes/animationdatasinglefile.txt --anim-data-project DefaultMale.txt]
```

## `out.evt`

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere. `out.var` is the same before and after.

| trace |  | mode | before: same / engine / trace, names | after: same / engine / trace, names | var ok / wrong |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | fitted | plain | 8 / 18 / 166, 44 | 8 / 18 / 166, 44 | 26 / 234 |
| `07910b98` | fitted | anim | 151 / 157 / 166, 7 | 150 / 155 / 166, 7 | 26 / 234 |
| `c9b20381` | fitted | plain | 46 / 46 / 169, 41 | 46 / 46 / 169, 41 | 28 / 152 |
| `c9b20381` | fitted | anim | 109 / 152 / 169, 9 | 112 / 152 / 169, 9 | 28 / 152 |
| `4df1f645` | fitted | plain | 9 / 16 / 60, 30 | 9 / 16 / 60, 30 | 126 / 80 |
| `4df1f645` | fitted | anim | 50 / 55 / 60, 8 | 50 / 55 / 60, 8 | 126 / 80 |
| `bac6f175` | fitted | plain | 34 / 37 / 83, 9 | 34 / 37 / 83, 9 | 10 / 135 |
| `bac6f175` | fitted | anim | 45 / 68 / 83, 8 | 47 / 65 / 83, 8 | 10 / 135 |
| `82423f40` | judging | plain | 40 / 51 / 128, 40 | 40 / 51 / 128, 40 | 273 / 194 |
| `82423f40` | judging | anim | 119 / 123 / 128, 6 | 118 / 124 / 128, 6 | 273 / 194 |
| `f88384db` | judging | plain | 42 / 63 / 142, 36 | 42 / 63 / 142, 36 | 258 / 213 |
| `f88384db` | judging | anim | 119 / 146 / 142, 6 | 119 / 139 / 142, 6 | 258 / 213 |

## First divergence

| trace | mode | first event divergence: before | after | first divergence of any kind: before | after |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `07910b98` | anim | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |
| `c9b20381` | plain | f398 `FootLeft` | f398 `FootLeft` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` |
| `c9b20381` | anim | f398 `FootLeft` | f408 `IdleOffsetStop` | f385 `out.var SpeedSampled` | f385 `out.var SpeedSampled` |
| `4df1f645` | plain | f377 `BeginWeaponDraw` | f377 `BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` |
| `4df1f645` | anim | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f388 `out.var bIdleBeforeConversation` | f388 `out.var bIdleBeforeConversation` |
| `bac6f175` | plain | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `bac6f175` | anim | f650 `IdleOffsetStop` | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` | f390 `out.var bIdleBeforeConversation` |
| `82423f40` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `82423f40` | anim | f497 `FootLeft` | f497 `FootLeft` | f270 `out.var bIdleBeforeConversation` | f270 `out.var bIdleBeforeConversation` |
| `f88384db` | plain | f258 `BeginWeaponDraw` | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `f88384db` | anim | f598 `attackStop` | f598 `attackStop` | f269 `out.var bIdleBeforeConversation` | f269 `out.var bIdleBeforeConversation` |

## Footsteps (trace / engine / same)

| trace | mode | `FootLeft` before | after | `FootRight` before | after |
| --- | --- | --- | --- | --- | --- |
| `07910b98` | plain | 3 / 3 / 0 | 3 / 3 / 0 | 2 / 3 / 0 | 2 / 3 / 0 |
| `07910b98` | anim | 3 / 4 / 1 | 3 / 2 / 0 | 2 / 1 / 0 | 2 / 1 / 0 |
| `c9b20381` | plain | 29 / 1 / 1 | 29 / 1 / 1 | 28 / 1 / 1 | 28 / 1 / 1 |
| `c9b20381` | anim | 29 / 29 / 6 | 29 / 29 / 8 | 28 / 26 / 7 | 28 / 26 / 8 |
| `4df1f645` | plain | 2 / 4 / 0 | 2 / 4 / 0 | 2 / 3 / 0 | 2 / 3 / 0 |
| `4df1f645` | anim | 2 / 3 / 0 | 2 / 2 / 0 | 2 / 1 / 0 | 2 / 2 / 0 |
| `bac6f175` | plain | 11 / 0 / 0 | 11 / 0 / 0 | 9 / 0 / 0 | 9 / 0 / 0 |
| `bac6f175` | anim | 11 / 7 / 0 | 11 / 9 / 2 | 9 / 13 / 0 | 9 / 8 / 0 |
| `82423f40` | plain | 3 / 7 / 2 | 3 / 7 / 2 | 2 / 5 / 1 | 2 / 5 / 1 |
| `82423f40` | anim | 3 / 3 / 2 | 3 / 4 / 1 | 2 / 2 / 1 | 2 / 2 / 1 |
| `f88384db` | plain | 11 / 7 / 2 | 11 / 7 / 2 | 9 / 11 / 1 | 9 / 11 / 1 |
| `f88384db` | anim | 11 / 12 / 2 | 11 / 9 / 1 | 9 / 13 / 1 | 9 / 9 / 2 |

## With the trace's own speed (diagnosis, not the result)

To separate the blend from GUESS 17: a throwaway copy of each trace gets an `in.var SpeedSampled`
on every frame where the trace has that `out.var`, and a throwaway copy of the engine (before and
after) does not let `BSSpeedSamplerModifier` overwrite it. `var` counts mean nothing here.

| trace (anim) | same / engine / trace: before | after | `FootLeft` before | after | `FootRight` before | after |
| --- | --- | --- | --- | --- | --- | --- |
| `07910b98` | 151 / 157 / 166 | 150 / 156 / 166 | 3 / 4 / 1 | 3 / 2 / 0 | 2 / 1 / 0 | 2 / 2 / 0 |
| `c9b20381` | 110 / 153 / 169 | 108 / 153 / 169 | 29 / 29 / 7 | 29 / 30 / 6 | 28 / 27 / 7 | 28 / 26 / 6 |
| `4df1f645` | 51 / 55 / 60 | 50 / 55 / 60 | 2 / 3 / 1 | 2 / 2 / 0 | 2 / 1 / 0 | 2 / 2 / 0 |
| `bac6f175` | 45 / 71 / 83 | 45 / 69 / 83 | 11 / 10 / 0 | 11 / 10 / 0 | 9 / 13 / 0 | 9 / 11 / 0 |
| `82423f40` | 119 / 124 / 128 | 118 / 124 / 128 | 3 / 4 / 2 | 3 / 4 / 1 | 2 / 2 / 1 | 2 / 2 / 1 |
| `f88384db` | 118 / 146 / 142 | 118 / 140 / 142 | 11 / 12 / 1 | 11 / 9 / 1 | 9 / 13 / 1 | 9 / 10 / 1 |

**Even so, same-frame totals do not rise.** The period is right and the steps are still off by a
roughly constant offset per stretch of walking. Engine frame minus trace frame, first steps of a
stretch:

| trace, stretch | engine's own speed | the trace's speed |
|---|---|---|
| `f88384db`, `Direction` 0.25 (`FootLeft`) | −4, +3, +9, +16, +23 (drifting) | −8, −7, −8, −8, −8 |
| `f88384db`, `Direction` 0.75 (`FootLeft`) | +12, +19 | +7, +8 |
| `c9b20381`, a long forward run (`FootLeft`) | −7, −7, −7, −7, −8 | −9, −9, −8, −8, −8 |

Late in that run `c9b20381` has six steps in a row on each side on the frame, in both. **Where a blended cycle
starts, or how it carries over a change of speed or direction, is the open question.** Here a
cycle starts at 0 when its blender becomes active (on these walks, at `moveStart`); the data
gives no rule either way. No phase rule was fitted to these offsets.

## What the parts are worth

Each undone alone, with animation data:

- **GUESS 36 (an event's place is followed as the mix changes).** Without it `c9b20381` and
  `bac6f175` raise 149 and 68 events for 152 and 65, and the same-frame totals are `82423f40`
  119, `f88384db` 120: it costs one match on each judging trace. It is kept because without it an
  event the mix moves over the clock is lost or doubled, which `test/graph.test.ts` shows.
- **The place of a mixed event (GUESS 35).** Taking the heavier child's place instead of the
  linear mix gives `07910b98` 151 (one up) and `c9b20381` 111 (one down).
- **Unsynchronised parametric blenders** playing both children or the nearer one: no count moves.

## Not settled

- The phase of a cycle (above).
- `SpeedSampled` (GUESS 17), which now decides the step period.
- `indexOfSyncMasterChild`, `referencePoseWeightThreshold`, `worldFromModelWeight` and
  `FLAG_SYNC_POINT` as anything but evidence for GUESS 35 are not read.
