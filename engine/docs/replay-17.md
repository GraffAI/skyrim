# The seventeenth pass: behavior no rule was made from

006 M78. Two crossed traces record moves no engine rule was made from: `9fd281bb…` (sword
blocking, standing and walking, and two block bashes) and `fa30b3ff…` (left-hand light attacks
and one left-hand power attack, a one-handed weapon in each hand). Both are replayed with **no
engine change** (`engine/` and `model/` as on `main` `dbd0a960`), and no page in `engine/docs/`
named either before this one. Standing blocks are not new: `07910b98` and `4df1f645` hold three.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the thirteen crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, node, clip
and state names, clip trigger times and the form of two expressions from the stock data,
durations between events and the one event payload of the left-hand trace (I152). No traced
variable value is repeated.

**Result.** The left hand is right: with both data files all 99 `out.evt` instances are on the
trace's frame and nothing is extra. Block and bash are not: 82 of 126. The misses come from four
things the engine does not do or does wrong, and from footsteps a frame or two off. No rule is
adopted here.

## Commands

As `replay-9.md` "Commands": "plain" has no data file, "full" has `--speed-data` and
`--anim-data`. There is no other flag.

## All thirteen traces

`same` counts instances on the same frame; "names" is the number of event names that differ
anywhere. The eleven earlier rows are this run, on the same engine.

| trace | mode | same / engine / trace | names | var ok / wrong | first event divergence | first divergence of any kind |
|---|---|---|---|---|---|---|
| `9fd281bb` | plain | 8 / 11 / 126 | 40 | 1 / 106 | f259 `BeginWeaponDraw` | f259 `out.evt BeginWeaponDraw` |
| `9fd281bb` | full | 82 / 105 / 126 | 17 | 30 / 77 | f442 `SoundPlay.NPCHumanCombatShieldBlock` | f270 `out.var bIdleBeforeConversation` |
| `fa30b3ff` | plain | 8 / 8 / 99 | 37 | 0 / 31 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `fa30b3ff` | full | 99 / 99 / 99 | 0 | 0 / 31 | none | f270 `out.var bIdleBeforeConversation` |
| `02b0e384` | plain | 132 / 132 / 437 | 4 | 36 / 413 | f393 `FootLeft` | f388 `out.var SpeedSampled` |
| `02b0e384` | full | 141 / 404 / 437 | 4 | 385 / 64 | f391 `FootLeft` | f391 `out.evt FootLeft` |
| `07910b98` | plain | 8 / 18 / 166 | 44 | 26 / 234 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `07910b98` | full | 150 / 156 / 166 | 7 | 68 / 192 | f352 `SoundPlay.NPCHumanCombatShieldBlock` | f269 `out.var bIdleBeforeConversation` |
| `4df1f645` | plain | 9 / 16 / 60 | 30 | 126 / 80 | f377 `BeginWeaponDraw` | f377 `out.evt BeginWeaponDraw` |
| `4df1f645` | full | 51 / 56 / 60 | 7 | 155 / 51 | f500 `SoundPlay.NPCHumanCombatShieldBlock` | f388 `out.var bIdleBeforeConversation` |
| `82423f40` | plain | 39 / 50 / 128 | 40 | 290 / 177 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `82423f40` | full | 121 / 127 / 128 | 6 | 387 / 79 | f496 `FootLeft` | f270 `out.var bIdleBeforeConversation` |
| `8b84f0f0` | plain | 30 / 51 / 188 | 27 | 14 / 175 | f393 `FootLeft` | f388 `out.var SpeedSampled` |
| `8b84f0f0` | full | 80 / 188 / 188 | 4 | 160 / 29 | f391 `FootLeft` | f391 `out.evt FootLeft` |
| `9dfe1c91` | plain | 24 / 24 / 77 | 4 | 6 / 44 | f204 `PickNewIdle` | f204 `out.evt PickNewIdle` |
| `9dfe1c91` | full | 25 / 71 / 77 | 4 | 38 / 12 | f204 `PickNewIdle` | f204 `out.evt PickNewIdle` |
| `bac6f175` | plain | 34 / 37 / 83 | 9 | 10 / 135 | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` |
| `bac6f175` | full | 48 / 71 / 83 | 8 | 119 / 26 | f650 `IdleOffsetStop` | f390 `out.var bIdleBeforeConversation` |
| `c9b20381` | plain | 46 / 46 / 169 | 41 | 28 / 152 | f398 `FootLeft` | f385 `out.var SpeedSampled` |
| `c9b20381` | full | 109 / 154 / 169 | 9 | 147 / 33 | f396 `FootLeft` | f396 `out.evt FootLeft` |
| `cc37eda7` | plain | 51 / 60 / 203 | 27 | 14 / 183 | f392 `FootLeft` | f387 `out.var SpeedSampled` |
| `cc37eda7` | full | 87 / 191 / 203 | 3 | 160 / 37 | f390 `FootLeft` | f390 `out.evt FootLeft` |
| `d5a5cf50` | plain | 21 / 48 / 200 | 43 | 391 / 253 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `d5a5cf50` | full | 178 / 198 / 200 | 3 | 516 / 127 | f843 `PickNewIdle` | f269 `out.var bIdleBeforeConversation` |
| `f88384db` | plain | 41 / 62 / 142 | 36 | 270 / 201 | f258 `BeginWeaponDraw` | f258 `out.evt BeginWeaponDraw` |
| `f88384db` | full | 121 / 143 / 142 | 6 | 410 / 60 | f845 `PickNewIdle` | f269 `out.var bIdleBeforeConversation` |

Plain, clips have no length and the animation's own triggers are missing, on the new traces as
on the old. Everything below is "full".

## By name (trace / engine / same)

"Earlier" is the sum over the eleven other traces. `blockStart`, `bashStart`,
`attackStartLeftHand` and `attackPowerStartInPlaceLeftHand` are inputs and no trace has them as
`out.evt`: `9fd281bb` feeds 6 `blockStart`, 6 `blockStop`, 2 `bashStart` and 2 `bashRelease`,
`fa30b3ff` 4 `attackStartLeftHand` and 1 `attackPowerStartInPlaceLeftHand`.

| event | `9fd281bb` plain | `9fd281bb` full | `fa30b3ff` plain | `fa30b3ff` full | earlier, plain | earlier, full |
|---|---|---|---|---|---|---|
| `blockStartOut` | 8 / 0 / 0 | 8 / 0 / 0 | – | – | 3 / 0 / 0 | 3 / 0 / 0 |
| `blockStop` | 8 / 0 / 0 | 8 / 8 / 0 | – | – | 3 / 0 / 0 | 3 / 3 / 0 |
| `SoundPlay.NPCHumanCombatShieldBlock` | 8 / 0 / 0 | 8 / 0 / 0 | – | – | 3 / 0 / 0 | 3 / 0 / 0 |
| `SoundPlay.NPCHumanCombatShieldRelease` | 6 / 0 / 0 | 6 / 0 / 0 | – | – | 3 / 0 / 0 | 3 / 0 / 0 |
| `bashRelease` | – | 0 / 1 / 0 | – | – | – | – |
| `SoundPlay.NPCHumanCombatShieldBash` | 2 / 0 / 0 | 2 / 2 / 1 | – | – | – | – |
| `InitiateWinBegin` | 2 / 0 / 0 | 2 / 2 / 1 | – | – | – | – |
| `InitiateWinEnd` | 2 / 0 / 0 | 2 / 2 / 1 | – | – | – | – |
| `bashExit` | 2 / 0 / 0 | 2 / 2 / 1 | – | – | – | – |
| `bashStop` | 2 / 0 / 0 | 2 / 2 / 1 | – | – | – | – |
| `preHitFrame` | 2 / 0 / 0 | 2 / 2 / 1 | 5 / 0 / 0 | 5 / 5 / 5 | 44 / 2 / 2 | 44 / 44 / 44 |
| `HitFrame` | 2 / 0 / 0 | 2 / 2 / 1 | 4 / 0 / 0 | 4 / 4 / 4 | 23 / 2 / 2 | 23 / 23 / 23 |
| `attackStop` | 7 / 0 / 0 | 7 / 7 / 7 | 9 / 0 / 0 | 9 / 9 / 9 | 62 / 7 / 5 | 62 / 62 / 60 |
| `weaponLeftSwing` | – | – | 4 / 0 / 0 | 4 / 4 / 4 | – | – |
| `AttackWinStart` | – | – | 3 / 0 / 0 | 3 / 3 / 3 | 27 / 4 / 4 | 27 / 27 / 27 |
| `AttackWinStartLeft` | – | – | 3 / 0 / 0 | 3 / 3 / 3 | – | – |
| `AttackWinEnd` | – | – | 3 / 0 / 0 | 3 / 3 / 3 | 16 / 2 / 2 | 16 / 16 / 16 |
| `AttackWinEndLeft` | – | – | 3 / 0 / 0 | 3 / 3 / 3 | – | – |
| `SoundPlay.WPNLeftHandDraw` | – | – | 1 / 1 / 1 | 1 / 1 / 1 | – | – |
| `SoundPlay.WPNLeftHandSheathe` | – | – | 1 / 0 / 0 | 1 / 1 / 1 | – | – |

## The engine reaches the states

The trace writes `i1HMState`, which the stock data binds to the current state of `1HM_Behavior`.
The engine never writes the variable, but its machine is in the state the trace names at all 16
writes of `9fd281bb` (`BlockState`, `Bash_State` and back) and all 8 of `fa30b3ff` (`AttackState`
and back). Block, bash and left-hand states are all in the stock graph, and the inputs' own
transitions reach them.

## Left hand

Light attacks go to `LeftHandAttack_State` and play `DW_AttackRight_Blend`, a synchronised
direction blend (the node names say "Right"; the state above them is the left hand's). Its clips
are in the animation data with `preHitFrame` 0.233 s, `weaponLeftSwing` 0.333 s, `HitFrame`
0.367 s, `AttackWinStart`/`AttackWinStartLeft` 0.967 s and both ends at 1.267 s. The power attack
goes to `LeftHand_AttackPowerInPlace` and plays `DW1HM1HM_PowerAttackStab`, listed too. So the
rules made for the right hand carry over as they are, including the fourth light attack that the
power attack cuts off 14 frames after it starts.

`iLeftHandType` matters: selectors bound to it pick the equip, unequip and power-attack
branches. With that one `in.var` withheld (a throwaway) the trace scores 85 / 98 / 99: both
left-hand sounds are gone and the power attack's events fall on other frames.

One miss the counts do not show: one `HitFrame` carries a payload naming the left hand (the XML
trigger of `DW1HM1HM_PowerAttackStab` has it; the animation data's list that replaces it
carries none). The engine emits every payload empty, and the replay compares names only.

None of the 31 `out.var` is written: `i1HMState`, `IsAttackReady`, `IsAttacking`, `bAttached`,
`bLeftHandAttack` and others, the unimplemented reports of `replay-9.md` "Variables never
written".

## Block and bash

Four causes, each checked on a throwaway copy of the engine.

1. **Events written inside an expression are never raised.** `blockbehavior.xml` raises
   `SoundPlay.NPCHumanCombatShieldBlock`, `blockStartOut` and
   `SoundPlay.NPCHumanCombatShieldRelease` from `hkbEvaluateExpressionModifier` expressions of
   the form `<event> if (<condition>)`, with no `assignmentEventIndex`. The engine's expression
   grammar does not have the form, so the entry is a no-op. This also loses the three standing
   blocks of the earlier traces.
2. **The release sound's modifier is dropped before it runs.** `BlockStop_EDM` is switched on by
   `blockStop`, the input that also leaves the block state in the same step; the engine steps
   modifiers after the inputs. The trace has the sound on the input's frame. With cause 1 fixed
   and the modifier run once as it is dropped, all 6 are on the frame.
3. **`blockStop` is one frame late**, all 8 here and all 3 earlier. It is the deactivate event of
   what a blend leaves (GUESS 28), and the engine starts counting the blend on the step after the
   input. The trace raises it on the first frame whose `dt`s, the input's included, reach the
   blend's time. Counting the input's frame for every transition moves `attackStop` off the frame
   on other traces; counting it only for transitions an input makes does not.
4. **The first bash runs 16 to 19 frames early**, because the engine releases it itself.
   `1HM_BlockBashIntro` is a name with two generators: `blockbehavior.xml`'s raises `bashRelease`
   at 0.133 s, `bashbehavior.xml`'s at the clip's end. The animation data has one list per name,
   with 0.133 s, and GUESS 19 gives it to both. The bash state plays the second. In the trace
   `bashRelease` is only an input, 27 frames after `bashStart`. The second bash's input comes 2
   frames after its start, so it is right. This is `replay-14.md`'s shared-name problem, here
   with a trace that tells the two apart.

A fifth, seen only once cause 1 is fixed: 3 of the 8 block sounds are still missing, at f1624,
f1822 and f1901, because `bAllowRotation` is set by the bash and stays set, so the sound's
condition is false. The graph writes it back in the trace and the engine does not. That explains
the f1822 sound only. The write-backs are at f1627 and f1904, 3 frames after the sounds at f1624
and f1901, so **those two are open**: storing the trace's own write-back on its frame brings back
neither.

**Walking while blocking** is footsteps only: of 3 `FootLeft` and 1 `FootRight`, 1 is on the
frame and the others 2 early (the walk's first step) or 1 late.

## The throwaway changes, scored

Not committed: cause 1's form parsed; a dropped, switched-on `hkbEventDrivenModifier` run once
when a blend drops it; the input's frame counted as in cause 3; the trace's `bAllowRotation`
writes withheld; `bashRelease` removed from the animation data. The last two are crude stand-ins,
not proposed rules. All five together, `same / engine / trace`, full:

| trace | now | with all five | write-back test |
|---|---|---|---|
| `9fd281bb` | 82 / 105 / 126 | 123 / 126 / 126 | 121 / 124 / 126 |
| `07910b98` | 150 / 156 / 166 | 158 / 162 / 166 | – |
| `4df1f645` | 51 / 56 / 60 | 55 / 59 / 60 | – |
| `82423f40` | 121 / 127 / 128 | 122 / 127 / 128 | – |

"Write-back test" is all five with one difference: the trace's `bAllowRotation` writes are not
withheld, and its `out.var` write-back is stored in the engine on its own frame. It copies an
output of the trace into the engine, so it is a test of the explanation, not a candidate rule.
The two block sounds it lacks are the open ones above; the 123 of "with all five" has them only
because the variable is never set there.

The other nine do not change. What is left on `9fd281bb` with all five is the three footsteps.

These changes were chosen with both new traces in view, so a rule made from them is not tested by
these two.
