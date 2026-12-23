# The nineteenth pass: payloads and bound variables

006 M78. `replay-17.md` found two gaps on `fa30b3ff…`, where every event is on its frame: one
`HitFrame` lacks its `Left` payload, and none of the trace's 31 `out.var` is written. This pass
fills both as engine rules, GUESS 43 to 48 (`engine/README.md`). **All thirteen crossed traces
informed the rules; none is held out**, so nothing here tests them.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, the stock
animation files (searched for strings only), `model/`, `engine/`, `docs/trace-format.md` and the
thirteen crossed traces in `~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers and frame offsets, event payload
strings, node, variable, clip and behavior file names, and the form of expressions from the stock
data (I152). No traced variable value is repeated.

**Result.** On `fa30b3ff` the variables go from 0 ok / 31 wrong to 28 / 5 with both data files.
Over all thirteen traces the full var-ok count rises on every trace. Events: `07910b98` and
`9fd281bb` each gain one same-frame block sound; no other total moves. The `Left` payload and five
camera payloads now match; 34 `SoundPlay` payloads and one camera payload still do not.

## The bar

Fixed before any change: each rule needs evidence from the data and applies by class; with all
rules in, no trace's same-frame `out.evt` total and no trace's var-ok count may fall, apart from
footstep-only changes; a rule that lowers either on any trace is left out. All six rules pass,
together and alone.

## Commands

As `replay-9.md` "Commands": "plain" has no data file, "full" has `--speed-data` and
`--anim-data`. "Before" is the engine of `replay-18.md`. Each rule's effect alone, and the
variants below, were measured with switches in a scratch copy, not committed.

## All thirteen traces

`same / engine / trace`, names that differ anywhere, variables ok / wrong.

| trace | plain before | plain after | full before | full after |
|---|---|---|---|---|
| `02b0e384` | 132 / 132 / 437, 4, 36 / 413 | 132 / 132 / 437, 4, 98 / 353 | 141 / 404 / 437, 4, 385 / 64 | 141 / 404 / 437, 4, 447 / 4 |
| `07910b98` | 8 / 18 / 166, 44, 26 / 234 | 8 / 18 / 166, 44, 29 / 240 | 157 / 161 / 166, 4, 68 / 192 | 158 / 162 / 166, 3, 120 / 142 |
| `4df1f645` | 9 / 16 / 60, 30, 126 / 80 | 9 / 16 / 60, 30, 129 / 79 | 55 / 59 / 60, 3, 155 / 51 | 55 / 59 / 60, 3, 174 / 34 |
| `82423f40` | 39 / 50 / 128, 40, 290 / 177 | 39 / 50 / 128, 40, 299 / 175 | 122 / 127 / 128, 5, 387 / 79 | 122 / 127 / 128, 5, 425 / 42 |
| `8b84f0f0` | 30 / 51 / 188, 27, 14 / 175 | 30 / 51 / 188, 27, 21 / 180 | 80 / 188 / 188, 4, 160 / 29 | 80 / 188 / 188, 4, 187 / 3 |
| `9dfe1c91` | 24 / 24 / 77, 4, 6 / 44 | 24 / 24 / 77, 4, 18 / 32 | 25 / 71 / 77, 4, 38 / 12 | 25 / 71 / 77, 4, 50 / 0 |
| `9fd281bb` | 8 / 11 / 126, 40, 1 / 106 | 8 / 11 / 126, 40, 4 / 104 | 120 / 123 / 126, 3, 30 / 77 | 121 / 124 / 126, 3, 86 / 31 |
| `bac6f175` | 34 / 37 / 83, 9, 10 / 135 | 34 / 37 / 83, 9, 26 / 125 | 48 / 71 / 83, 8, 119 / 26 | 48 / 71 / 83, 8, 135 / 16 |
| `c9b20381` | 46 / 46 / 169, 41, 28 / 152 | 46 / 46 / 169, 41, 45 / 136 | 109 / 154 / 169, 9, 147 / 33 | 109 / 154 / 169, 9, 177 / 5 |
| `cc37eda7` | 51 / 60 / 203, 27, 14 / 183 | 51 / 60 / 203, 27, 37 / 164 | 87 / 191 / 203, 3, 160 / 37 | 87 / 191 / 203, 3, 195 / 3 |
| `d5a5cf50` | 21 / 48 / 200, 43, 391 / 253 | 21 / 48 / 200, 43, 394 / 262 | 178 / 198 / 200, 3, 516 / 127 | 178 / 198 / 200, 3, 573 / 71 |
| `f88384db` | 41 / 62 / 142, 36, 270 / 201 | 41 / 62 / 142, 36, 282 / 201 | 121 / 143 / 142, 6, 410 / 60 | 121 / 143 / 142, 6, 447 / 29 |
| `fa30b3ff` | 8 / 8 / 99, 37, 0 / 31 | 8 / 8 / 99, 37, 3 / 28 | 99 / 99 / 99, 0, 0 / 31 | 99 / 99 / 99, 0, 28 / 5 |

A variable instance is wrong where either side writes it and the other does not, or the values
differ, so ok and wrong do not add to a fixed number. Plain, wrong rises on `07910b98`,
`8b84f0f0` and `d5a5cf50` while ok rises too; the extra writes were not followed up.

## The rules

### GUESS 43: a string payload goes out with its event

An event property (a clip trigger, a notify event, a modifier's event) may name an
`hkbStringEventPayload`. The engine now emits its `data`. The animation data's trigger lists, which
replace the XML's arrays (GUESS 19), are `name:time` lines with no payload, so a list entry takes
the payload of the generator's own XML trigger of the same event at the same time (1 ms).

`HitFrame`'s `Left` is such a trigger field, on `DW1HM1HM_PowerAttackStab` among others. In the
files `0_master.xml` reaches, 59 clip triggers have a string payload; the list holds 46 at the
same event and time. The other 13 are on generators that do not take their name's list (GUESS 42):
they keep their XML array, so they go out with their payload. Where two
XML triggers share event and time and one has a payload, every list entry there takes it.

The replay compares names only. A throwaway comparison of payloads over the thirteen traces:

| trace payload | instances | before | after |
|---|---|---|---|
| `HitFrame` `Left` | 1 (`fa30b3ff`) | empty | match |
| `StartAnimatedCameraDelta`, `EndAnimatedCamera` `AnimObjectA` | 6 | empty | 5 match, 1 not emitted |
| `SoundPlay` `FSTSwimTread` | 34 (`82423f40`, `bac6f175`, `f88384db`) | empty | empty |

The one not emitted is the second of the same event on `c9b20381` f1727: a name is raised once a
step (GUESS 27). No trace has a payload on another instance of an event, and the engine puts none
where the trace's is empty. The swim sound's payload is in no XML field and no animation-data line: the list has
`SoundPlay` alone. `SoundPlay.FSTSwimTread` is a string in `swimidle.hkx` and `swim_getup.hkx`, so
it looks like the animation's own annotation, which the engine does not load.

### GUESS 44 to 46: bound members that follow their node

- **44**: an `hkbStateMachine`'s bound `isActive` is true while the machine is active (525
  bindings in the character behaviors).
- **45**: its bound `currentStateId` is the current state's id, written on entry and on every
  change, and kept after (6 bindings, `i1HMState` among them).
- **46**: a `BSIsActiveModifier`'s bound `bIsActive0` to `4` are true while it is active, the
  opposite where the slot's `bInvertActiveN` is set (138 bindings, all of slots 0 to 3; `bIsActive4` is
  bound only outside the character behaviors). It is active as any modifier
  is, inside an `hkbEventDrivenModifier` only while that gate is open, and while `enable` holds.

The values are written when a node starts, changes state or stops, not every step, after the
modifiers and before the clips advance, one `out.var` per variable per step (the value at its end
against the value at its start). What the graph starts in writes nothing (GUESS 22). Writing after
the clips instead scores lower (`fa30b3ff` 24 / 22, `07910b98` 114 / 166 full). Keeping a flag set
while any other active node also binds it was tried and left out: it lowers var-ok on four traces
against this (full: `4df1f645`, `9fd281bb`, `bac6f175`), with no trace higher.

The traces show the rising edge of most of these flags as `in.var`, which the replay stores before
the graph steps, so the engine's own rise is no change there. The falls are `out.var`.

### GUESS 47: `<variable> = <number>`

15 expressions have this form with no assignment index, all `EVENT_MODE_SEND_ONCE`
(`bAttached = 0`, `bLeftHandAttack = 1`). The engine now writes the variable, once while the
modifier stays active. Writing every step gives the same counts. Other right-hand sides (2 names,
11 longer expressions) are still not read.

### GUESS 48: what a blend leaves stays on until it ends

A machine or modifier dropped by a blending transition keeps its variables until the blend's
deactivate events fire (GUESS 28, 41). **The timing is taken from the traces; the data does not
give it.** Without this rule the same writes score 2678 ok / 1099 wrong over the thirteen traces
(full), against 3044 / 385 with it; no trace's var-ok is below "before" either way.

## Each rule alone

Full, variables ok / wrong. 43 moves no count. 48 only delays 44 to 46, so it does nothing alone;
the columns of 44 to 46 each have it on.

| trace | before | 44 | 45 | 46 | 47 | all |
|---|---|---|---|---|---|---|
| `02b0e384` | 385 / 64 | 385 / 64 | 385 / 64 | 447 / 4 | 385 / 64 | 447 / 4 |
| `07910b98` | 68 / 192 | 87 / 173 | 84 / 176 | 84 / 177 | 71 / 190 | 120 / 142 |
| `4df1f645` | 155 / 51 | 162 / 45 | 160 / 46 | 160 / 48 | 157 / 49 | 174 / 34 |
| `82423f40` | 387 / 79 | 405 / 61 | 394 / 72 | 397 / 69 | 390 / 77 | 425 / 42 |
| `8b84f0f0` | 160 / 29 | 179 / 10 | 160 / 29 | 166 / 23 | 162 / 28 | 187 / 3 |
| `9dfe1c91` | 38 / 12 | 38 / 12 | 38 / 12 | 50 / 0 | 38 / 12 | 50 / 0 |
| `9fd281bb` | 30 / 77 | 55 / 57 | 46 / 61 | 47 / 65 | 32 / 76 | 86 / 31 |
| `bac6f175` | 119 / 26 | 130 / 20 | 119 / 26 | 124 / 22 | 119 / 26 | 135 / 16 |
| `c9b20381` | 147 / 33 | 156 / 24 | 149 / 31 | 163 / 18 | 150 / 31 | 177 / 5 |
| `cc37eda7` | 160 / 37 | 171 / 26 | 160 / 37 | 182 / 15 | 162 / 36 | 195 / 3 |
| `d5a5cf50` | 516 / 127 | 539 / 104 | 532 / 111 | 531 / 112 | 519 / 125 | 573 / 71 |
| `f88384db` | 410 / 60 | 426 / 47 | 417 / 53 | 420 / 52 | 413 / 58 | 447 / 29 |
| `fa30b3ff` | 0 / 31 | 11 / 20 | 8 / 23 | 6 / 26 | 3 / 29 | 28 / 5 |

Events, full: only 46 moves a total, alone or with the rest, `07910b98` 157 / 161 to 158 / 162 and
`9fd281bb` 120 / 123 to 121 / 124, one `SoundPlay.NPCHumanCombatShieldBlock` each (f2501 and
f1822). The engine now writes `bAllowRotation` back, the gap `replay-18.md` "What is left" names;
f1624 and f1901 on `9fd281bb` stay missing.

## The 31 variables of `fa30b3ff`

13 names, 31 `out.var`. Each has a writer in the stock graph. Full, ok / wrong; plain, only
`bIdleBeforeConversation` (1 / 0), `bIsInMT` (1 / 0) and `bVoiceReady` (1 / 1) move.

| variable | in the trace | writer in the data | rule | before | after |
|---|---|---|---|---|---|
| `i1HMState` | 8 | `1HM_Behavior` `currentStateId` | 45 | 0 / 8 | 8 / 0 |
| `IsAttackReady` | 5 | `AttackReadyActiveModifier`; `isActive` of a block and a mounted machine | 46, 44 | 0 / 5 | 4 / 2 |
| `IsAttacking` | 4 | `isActive` of the attack machines | 44 | 0 / 4 | 4 / 0 |
| `bAttached` | 4 | `bAttached = 1` and `= 0` expressions | 47 | 0 / 4 | 2 / 3 |
| `bVoiceReady` | 2 | `isActive` of three machines; `bVoiceReady_IsActiveModifier` | 44, 46 | 0 / 2 | 2 / 0 |
| `IsEquipping` | 1 | `isActive` of the equip machines; `weaponDrawEDM.enable` | 44 | 0 / 1 | 1 / 0 |
| `IsUnequipping` | 1 | `isActive` of the unequip machines | 44 | 0 / 1 | 1 / 0 |
| `PitchManualOverride` | 1 | `Weap_Unequip_Behavior` `isActive` | 44 | 0 / 1 | 1 / 0 |
| `bEquipUnequip` | 1 | `Weap_UnequipLowerBody` `isActive` | 44 | 0 / 1 | 1 / 0 |
| `bIsInMT` | 1 | `MT_LeftHandOverride` `isActive` | 44 | 0 / 1 | 1 / 0 |
| `bAllowRotation` | 1 | `BSIsActiveModifier` nodes; `isActive` of four machines | 46, 44 | 0 / 1 | 1 / 0 |
| `bIdleBeforeConversation` | 1 | `bIdleBeforeConversationIsActive` | 46 | 0 / 1 | 1 / 0 |
| `bLeftHandAttack` | 1 | `bLeftHandAttack = 1` and `= 0` expressions | 47 | 0 / 1 | 1 / 0 |

`weaponDrawEDM` and `weaponSheatheEDM` bind their `enable` to `IsEquipping` and `IsUnequipping`:
the gate reads them, it does not write them. The engine
does not apply that binding.

## What is left

- **Two `bAttached` writes are missing**, f344 and f1639: the frame after `WeapEquip_Out` and after
  `Unequip_Out`. The `bAttached` assignment that would fit is sent once, as its state is entered, so
  the data read this way gives no write there. It is left unwritten rather than fitted. f1518 is
  then an engine write the trace lacks, the engine not having made the earlier one.
- **`IsAttackReady`** on the fourth attack: the engine writes at f1224, the trace at f1225. Not
  followed up.
- **No variable of the 31 is without a graph source.**
- Over the thirteen traces, full, the largest remainders are `SpeedDamped` (unchanged by this
  pass), `IsAttackReady` (47 ok / 38 wrong), `bAttached` (19 / 28), `IsSneaking` (6 / 14) and
  `bInMoveState` (36 / 12; 44 / 4 after the follow-up below). Their causes were not looked into here;
  the follow-up explains eight of `bInMoveState`'s.

## Follow-up: what a clip trigger enters and the next input leaves

A review found a hole in GUESS 44 and 48. The writes come before the clips advance, so a node a
clip trigger enters is written on the next step. Where that step's input left it again first, the
engine never counted it as on: it wrote nothing when it stopped, at once or after its blend. As a
trace delivers the matching rise as `in.var` on that frame, the stop's `out.var` was missing.

The engine now notes what is on at the end of each step. Where some of it is gone by the next write,
it has a write pass of its own first, stops before starts as any pass, and then stops or lingers like
any other writer. What is on at the end of a step is also no longer held by an earlier blend. No new
guess, and no rule changes. A second review found those two orderings; hand-made fixtures test them,
and no trace shows either.

Eight `bInMoveState` writes of the traces are now made, all on their frame: `82423f40` f1034,
`d5a5cf50` f603, f1013, f1923 and f2333, `f88384db` f604, f1013 and f3293 (full). No other write
or event changes: over the thirteen traces `bInMoveState` goes from 36 ok / 12 wrong to 44 / 4.
**All thirteen traces informed this; none is held out.** As above, this section
holds frame numbers, a variable name, aggregate counts and no traced value (I152).

`same / engine / trace` `out.evt`, names that differ anywhere, variables ok / wrong. "Before" is
this page's engine; "Commands" as above.

| trace | plain before | plain after | full before | full after |
|---|---|---|---|---|
| `02b0e384` | 132 / 132 / 437, 4, 98 / 353 | 132 / 132 / 437, 4, 98 / 353 | 141 / 404 / 437, 4, 447 / 4 | 141 / 404 / 437, 4, 447 / 4 |
| `07910b98` | 8 / 18 / 166, 44, 29 / 240 | 8 / 18 / 166, 44, 29 / 240 | 158 / 162 / 166, 3, 120 / 142 | 158 / 162 / 166, 3, 120 / 142 |
| `4df1f645` | 9 / 16 / 60, 30, 129 / 79 | 9 / 16 / 60, 30, 129 / 79 | 55 / 59 / 60, 3, 174 / 34 | 55 / 59 / 60, 3, 174 / 34 |
| `82423f40` | 39 / 50 / 128, 40, 299 / 175 | 39 / 50 / 128, 40, 299 / 175 | 122 / 127 / 128, 5, 425 / 42 | 122 / 127 / 128, 5, 426 / 41 |
| `8b84f0f0` | 30 / 51 / 188, 27, 21 / 180 | 30 / 51 / 188, 27, 21 / 180 | 80 / 188 / 188, 4, 187 / 3 | 80 / 188 / 188, 4, 187 / 3 |
| `9dfe1c91` | 24 / 24 / 77, 4, 18 / 32 | 24 / 24 / 77, 4, 18 / 32 | 25 / 71 / 77, 4, 50 / 0 | 25 / 71 / 77, 4, 50 / 0 |
| `9fd281bb` | 8 / 11 / 126, 40, 4 / 104 | 8 / 11 / 126, 40, 4 / 104 | 121 / 124 / 126, 3, 86 / 31 | 121 / 124 / 126, 3, 86 / 31 |
| `bac6f175` | 34 / 37 / 83, 9, 26 / 125 | 34 / 37 / 83, 9, 26 / 125 | 48 / 71 / 83, 8, 135 / 16 | 48 / 71 / 83, 8, 135 / 16 |
| `c9b20381` | 46 / 46 / 169, 41, 45 / 136 | 46 / 46 / 169, 41, 45 / 136 | 109 / 154 / 169, 9, 177 / 5 | 109 / 154 / 169, 9, 177 / 5 |
| `cc37eda7` | 51 / 60 / 203, 27, 37 / 164 | 51 / 60 / 203, 27, 37 / 164 | 87 / 191 / 203, 3, 195 / 3 | 87 / 191 / 203, 3, 195 / 3 |
| `d5a5cf50` | 21 / 48 / 200, 43, 394 / 262 | 21 / 48 / 200, 43, 394 / 262 | 178 / 198 / 200, 3, 573 / 71 | 178 / 198 / 200, 3, 577 / 67 |
| `f88384db` | 41 / 62 / 142, 36, 282 / 201 | 41 / 62 / 142, 36, 282 / 201 | 121 / 143 / 142, 6, 447 / 29 | 121 / 143 / 142, 6, 450 / 26 |
| `fa30b3ff` | 8 / 8 / 99, 37, 3 / 28 | 8 / 8 / 99, 37, 3 / 28 | 99 / 99 / 99, 0, 28 / 5 | 99 / 99 / 99, 0, 28 / 5 |

No same-frame total and no var-ok count falls, in either mode.
