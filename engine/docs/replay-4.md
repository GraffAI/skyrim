# The fifth replay: the attack events

006 M78, follow-up. `engine/docs/replay-3.md` replayed the full combat trace (`07910b98…`)
with no attack events on the engine's side. This pass finds why and fixes it (GUESS 20–30,
`engine/README.md`). Clean side (D289): sources are the converted behavior XML,
`meshes/animationdatasinglefile.txt` and the four crossed traces in
`~/skyrim-data-extracted/clean/`. Every number is an aggregate count.

## Why no attack events came out

1. **Events the graph raised itself went nowhere.** Clip triggers and notify events were
   written to `out.evt` and never delivered to a machine, so `00NextClip` and `attackStop`
   could not move the attack states on, and the weapon draw never reached `WeapEquip_Out`.
2. **Referenced behaviors never saw a variable write.** Each child graph kept its own copy at
   the initial values, so selectors picked the wrong branch and conditions were wrong.
3. **Conditions with `&&`/`||` counted as true.**
4. **Nothing was ever deactivated.** A machine, clip or behavior once found kept running.
5. **Every child of a blender played**, so each attack trigger fired once per direction clip.
6. **The triggers in the behavior XML are not the whole set.** End-of-clip ones (most
   `attackStop`s) were never fired, and `BeginWeaponDraw`/`weaponDraw` of the one-handed equip
   clip are only in the animation data. Clip lengths are there too.

## Commands

As `replay-3.md` ("plain") and `blend-1.md` ("with animation data": adds `--anim-data
~/skyrim-data-extracted/raw/meshes/animationdatasinglefile.txt --anim-data-project
DefaultMale.txt`). "Before" is `origin/main` at `1f3c6dbd`.

## All four traces, `out.evt`

`same` counts instances the trace and the engine have on the same frame. "Names" is the number
of event names that differ anywhere. `out.var` is unchanged on every trace in both modes
(`07910b98` 26 matches / 234 mismatches, `c9b20381` 28/152, `4df1f645` 126/80, `bac6f175`
10/135).

| trace | mode | before: trace / engine / same, names | after: trace / engine / same, names | first event divergence, before → after |
|---|---|---|---|---|
| `07910b98` combat | plain | 166 / 78 / 4, 44 | 166 / 17 / 8, 44 | f258 `IdleOffsetStop` → f258 `BeginWeaponDraw` |
| `07910b98` | anim | 166 / 148 / 4, 44 | 166 / 157 / 150, 7 | f258 `IdleOffsetStop` → f352 `SoundPlay.NPCHumanCombatShieldBlock` |
| `c9b20381` loco | plain | 169 / 12 / 11, 45 | 169 / 46 / 46, 41 | f385 `tailMTLocomotion` → f398 `FootLeft` |
| `c9b20381` | anim | 169 / 82 / 11, 45 | 169 / 152 / 109, 9 | f385 `FootLeft` → f398 `FootLeft` |
| `4df1f645` combat | plain | 60 / 63 / 4, 33 | 60 / 15 / 9, 30 | f377 `IdleOffsetStop` → f377 `BeginWeaponDraw` |
| `4df1f645` | anim | 60 / 125 / 4, 33 | 60 / 54 / 50, 8 | f377 `IdleOffsetStop` → f500 `SoundPlay.NPCHumanCombatShieldBlock` |
| `bac6f175` sneak/turn | plain | 83 / 21 / 10, 17 | 83 / 26 / 23, 15 | f627 `tailSneakLocomotion` → f650 `IdleOffsetStop` |
| `bac6f175` | anim | 83 / 141 / 12, 17 | 83 / 52 / 34, 15 | f627 `FootLeft` → f650 `IdleOffsetStop` |

The first divergence of any kind is now a variable on two traces in anim mode (`07910b98`
f269 and `4df1f645` f388, `out.var bIdleBeforeConversation`, never written by the engine) and
is unchanged on `c9b20381` (f385, `SpeedSampled`) and `bac6f175` (f390).

**The attack events need the animation data.** In plain mode `weaponSwing`, `HitFrame`,
`preHitFrame`, `PowerAttack_Start_end` and `attackStop` are still 0 on the engine's side on both
combat traces: the draw's `weaponDraw` is not in the equip clip's XML triggers and its
`WeapEquip_Out` is an end-of-clip one, so plain mode never gets past the draw.

## By key name, with animation data (trace / engine / same)

| name | `07910b98` before → after | `4df1f645` before → after | `c9b20381` before → after | `bac6f175` before → after |
|---|---|---|---|---|
| `weaponSwing` | 6/0/0 → 6/6/6 | 2/0/0 → 2/2/2 | 1/0/0 → 1/1/1 | none |
| `HitFrame` | 6/0/0 → 6/6/6 | 2/0/0 → 2/2/2 | 1/0/0 → 1/1/1 | none |
| `preHitFrame` | 11/0/0 → 11/11/11 | 4/0/0 → 4/4/4 | 1/0/0 → 1/1/1 | none |
| `attackStop` | 15/0/0 → 15/15/15 | 4/0/0 → 4/3/3 | 4/0/0 → 4/4/4 | none |
| `PowerAttack_Start_end` | 6/0/0 → 6/6/6 | 2/0/0 → 2/2/2 | 1/0/0 → 1/1/1 | none |
| `weaponDraw` | 1/1/0 → 1/1/1 | 1/1/0 → 1/1/1 | 1/1/0 → 1/1/1 | none |
| `FootLeft` | 3/69/0 → 3/4/0 | 2/63/0 → 2/2/0 | 29/35/0 → 29/29/6 | 11/59/0 → 11/7/0 |
| `FootRight` | 2/69/0 → 2/1/0 | 2/56/0 → 2/1/0 | 28/35/0 → 28/26/7 | 9/59/0 → 9/6/0 |

## What got worse

- **Plain mode loses `BeginWeaponDraw` (1/1/1 → 1/0/0) and `weaponDraw` (engine 1 → 0) on the
  two combat traces and the loco trace.** The one-handed equip clip has neither trigger in the
  behavior XML. Before, the engine matched `BeginWeaponDraw` only because its child graph read
  the default right-hand type and played the bare-handed equip clip. With the animation data
  both match.
- **Plain mode, `07910b98`: `tailCombatLocomotion` 2/0 → 2/5.** An attack that never ends
  without the end-of-clip triggers leaves the graph where the trace is not.
- **`bac6f175`: `SoundPlay.FSTSwimSwim` engine count 7 → 3 (plain) and 4 (anim)**, matching
  none before or after; swimming footsteps stay unexplained.

## Still missing on the combat traces

`blockStartOut`, `blockStop` (on the wrong frame) and the two shield sounds: the block raise and
lower. `PickNewIdle` (3, never raised). `FootLeft`/`FootRight` during an attack: counts are
close, frames are not. `attackStop` on `4df1f645` is one short.

## What each rule is worth

`same` / engine count with animation data, leaving one rule out. **These rules were chosen
against these four traces, `07910b98` first: the numbers show fit, not prediction.** A new
trace of another scenario is the test.

| left out | `07910b98` | `c9b20381` | `4df1f645` | `bac6f175` |
|---|---|---|---|---|
| nothing | 150 / 157 | 109 / 152 | 50 / 54 | 34 / 52 |
| 20 feedback | 14 / 25 | 74 / 117 | 15 / 25 | 34 / 52 |
| 21 shared variables | 52 / 130 | 51 / 78 | 17 / 52 | 27 / 41 |
| 23 nested start state | 150 / 157 | 109 / 152 | 50 / 54 | 34 / 52 |
| 24 `&&`/`\|\|` | 62 / 85 | 102 / 151 | 35 / 45 | 34 / 52 |
| 25 one blender child | 147 / 346 | 129 / 1259 | 54 / 193 | 40 / 423 |
| 26 synchronised start | 133 / 160 | 97 / 150 | 48 / 56 | 34 / 52 |
| 27 once per step | 150 / 167 | 110 / 175 | 50 / 55 | 34 / 59 |
| 28 delayed deactivate | 144 / 151 | 108 / 151 | 50 / 54 | 34 / 52 |
| 29 synced start state | 150 / 157 | 109 / 152 | 50 / 54 | 27 / 57 |
| 30 clip lengths | 150 / 156 | 89 / 104 | 50 / 54 | 31 / 42 |

GUESS 25 is the weakest: playing every child matches a few more instances on three traces, by
producing far more events. It is kept for the engine count, not the matches.
