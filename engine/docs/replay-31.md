# Replay 31: causes for the errors replay-27 left open

Research only: no change to `engine/src` or `model/`, and **no replay**. The evidence is the
traces' records, the stock data, the engine's code, `replay-27-raw.txt`'s counts, and arithmetic
on the traces' `dt`. "Shown" here means those four agree; no fix below has been run. All 25 traces
are used traces, so none of this is held out.

| item | cause | how sure |
|---|---|---|
| 1 block sound out of a bash | the engine finds the sound's condition false | that shown; why the game's is true: likely |
| 2 `BlendJump` | `BSModifyOnceModifier` is not implemented | shown |
| 2 `bInJumpState`, `bHumanoidFootIKDisable` | follows from `BlendJump`, plus a blend counting the input's frame (GUESS 41) | the first shown; the second likely, one blend |
| 2 `bHeadTrackSpine`, `bIsInMT`, `bVoiceReady`, one frame | the engine writes them in the landing's step, the game after it | the difference shown, the rule likely |
| 3 `FootSprintLeft` early | the animation data's printed time is too early | that shown; the time being `k / 30`: likely |
| 3 second `StartAnimatedCameraDelta` | two states' enter notifies, merged by GUESS 27 | cause shown, the rule to replace it likely |
| 4 `BeginWeaponSheathe` early | the same as `FootSprintLeft` | as that |

## 1. The block sound

**Trace.** The engine lacks `SoundPlay.NPCHumanCombatShieldBlock` on the frame of `blockStartOut`
on `87c29735` 5001, 5365, 5662 and 6025, `9fd281bb` 1624 and 1901, and `91a8322e` 5183
(`replay-21.md`). These are all the block starts that come straight out of a bash. At each,
`bAllowRotation` is still set (the bash set it; the graph clears it 2 or 3 frames later). Every
other block start in the traces has it clear.

**Data.** `blockbehavior`, `BlockStart_SoundPlay_EEM` behind `BlockStart_EDM`, sends the sound once,
on a condition of two terms joined at one level: not `bAllowRotation`, and a comparison of
`iBlockState`. `blockbehavior` has its own `bAllowRotation`, read only in this expression and never
written there.

**Engine.** `evalExpression` (`graph.ts`) binds the comparison first, and reads the one
`bAllowRotation` all graphs share (GUESS 21), so the set flag makes the condition false.
`replay-18.md`'s "open two" and `replay-27.md`'s four are this.

**Cause.** One for all seven. The game sends the sound with the flag set, so either it reads the
condition differently, or its block graph sees another value of `bAllowRotation`. Both fit all
seven. A different reading could be that the comparison applies to everything before it, not to
`iBlockState` alone, or that the comparison gates nothing; no trace tells these apart.

**Fix**, if the reading is the cause: at one parenthesis level, a comparison `name op n` that
follows `&&` compares the result of everything before it, `&&` the truth of `name`, with `n`.
Parenthesised terms and `||` stay as they are. In the stock data's `expression` and
`conditionString` fields, this expression (first and third person) is the only one that mixes `&&`
or `||` with a comparison at one level, so nothing else changes. The other cause would instead give
the block graph's `bAllowRotation` a value of its own, against GUESS 21, and needs its own look.

**Settling it** takes a recording: no used trace can. A block start where the comparison is false,
once with `bAllowRotation` set and once with it clear.

**Could break:** where the comparison is false, this reading sends the sound only while
`bAllowRotation` is set, which looks odd and is unconfirmed.

**Ruled out:** reading the write-back (it is 2 or 3 frames after the sound).

## 2. The jump

`87c29735` has two jumps: a standing one (679 to 783) and a directional one (1159 to 1248).

**Data.** `0_master`: every jump state runs `Jump_BSIsActiveModifier` (`bIsActive0` is
`bInJumpState`, `bIsActive1` is `bHumanoidFootIKDisable`). The landing states leave by a wildcard
on `JumpLandEnd` through `JumpBlendTransitionEffect`, whose `duration` is **bound to `BlendJump`**.
Only the standing `JumpLandState` also runs `SetBlendJump_Standing`, a `BSModifyOnceModifier`: on
activate it assigns `BlendJump` a longer value, on deactivate it assigns the shorter default back.
The directional landing state has no such modifier.

**Engine.** `BSModifyOnceModifier` is a no-op (`README.md` "Not done"; `stepModifier`). The longer
value reaches the engine as the trace's `in.var` at 732, but nothing ever assigns the default back:
the trace's `out.var` at 783 is the miss, and the engine keeps the longer value.

**The 11 frames.** The directional landing's blend starts at 1212. Summing the trace's `dt`:

| `BlendJump` | input's frame counted (GUESS 41) | not counted |
|---|---|---|
| the default (the game's) | ends 1247 | **ends 1248: the trace** |
| the longer one, left over | **ends 1259: the engine**, 11 late | ends 1260 |

So there are two faults. The stale `BlendJump` gives 11 frames, and fixing it alone would leave the
flags 1 frame early. At 1212 the transition is not on the input's own event: the input
`JumpLandDirectional` enters `JumpLandDirectionalBlend`, whose **enter notify** raises
`JumpLandEnd`, which leaves it. GUESS 41 counts the input's frame for such a blend too, and its
limit says restricting it to the input's own transitions was untested by any count. This trace
tests it, on one blend.

At the standing landing `JumpLandEnd` comes from a clip trigger (the state's enter notify lacks
it), so neither rule counts a frame and 783 is right.

**The three flags at 1212.** The engine writes `bHeadTrackSpine`, `bIsInMT` and `bVoiceReady` in
step 1212; the trace has no `out.var` there, and the new values show up as `in.var` at 1213: the
game set them after its update. At the standing landing (735, 736) the trace looks the same, and
the engine agrees there, because a clip trigger's transition comes after `writeActive` in `step`.
At 1212 the transition is inside the input loop, before it. The two landings differ in other ways
too (the landing state, what it enters, one flag, the stale `BlendJump`); the difference that
matters in the engine is who raised `JumpLandEnd`.

**The timer too.** `replay-27.md` has `IdleOffsetStop` a frame early at `87c29735` 1236.
`IdleOffsetStopTimer` (0.4 s) starts again with the landing. Summed from 1212 it fires at 1235,
from 1213 at 1236, the trace's frame, and neither is near a tie. So the blend (1248), the timer
(1236) and the three flags (1213) all fit **one rule: what `JumpLandEnd` enters inside the input
loop counts from the next step.** That is the alternative to fixes 2 and 3 below, which would leave
1236 wrong.

**Other notify chains behind an input.** Events that a state's enter **or exit** notify raises, and
that some transition in the data hears, fall on an accepted input's frame often: `IdleStop` (on `moveStop` 181 times, on
`turnStop` and `SneakStop`), `IdleOffsetStop` (on `WeapEquip` 24 times, where `mt_behavior`'s
`MT_State` raises it on exit; the jump starts and `SwimStart` look the same), `attackStop` (on
`blockStop`, `SprintStart`, `swimStop`), and `JumpLandEnd` once. Reading finds none that speaks
against the rule, and none that supports it: which of them fire a transition depends on the active
states, and their frames mostly show no write to time it by. The walk timer counts its activating
step on `moveStart` (GUESS 53; 86 of 86 in `replay-22.md`, 70 of them new with the timer), so the
rule cannot reach an input's own transitions.

**Exit notifies.** Score the single rule as covering them: enter or exit, both are events the graph
raises while it handles an input, and the engine delivers them alike. The one frame behind the rule
is an enter notify, so nothing shows that exit notifies belong. The 24 `WeapEquip` frames can't test
it: the only states that hear `IdleOffsetStop` are under `MT_State`, which is being left. Nobody has
checked whether any other exit notify in the traces fires a transition. Stated for every notify it is a much wider rule than that frame shows.

**Fix.**

1. Implement `BSModifyOnceModifier`: run `pOnActivateModifier` once when it becomes active and
   `pOnDeactivateModifier` once when it is dropped, **at the end of the blend that drops it**
   (where GUESS 48's flags are written; 783 is that frame). There are two in the character
   behaviors: this one and `mt_behavior`'s `SetSneakFalse` (activate only, on two furniture and
   chair lists).
2. Narrow GUESS 41: count the input's frame only for a transition on the input's own event, not on
   an event the graph raised while handling it (deliver those with `inputDt` 0). Build with 1.
3. For the three flags: what a transition on a graph-raised event enters during the input loop is
   written (GUESS 44-46) from the next step, not this one.

**Or, in place of 2 and 3:** the single rule above, for what an enter or exit notify's event enters
inside the input loop: blends, timers and bound writes all count from the next step.

**Settling it:** `87c29735` with `BSModifyOnceModifier` and (a) the narrowing alone, (b) the
narrowing and fix 3, (c) the single rule, read at 1213, 1236 and 1248; then the best on all 25.

**Could break:** 1: a later blend bound to `BlendJump` gets the default, which is the point; an
activate assignment must not move `bInJumpState`'s timing. 2: GUESS 41's other cases, the 11
`blockStop` and one `attackStop`; `replay-18.md` says they count the same either way, on the
traces of then. 3: the widest. It rests on this one frame, and notify chains behind an input are
common (attacks, equips): build it only if a replay of all traces shows no new wrong write.

## 3. The sprint

### `FootSprintLeft` a frame early (`87c29735` 2336, 6426, 6856)

**Data.** The sprint clips' first `FootSprintLeft`, in `DefaultMale`'s animation data, is at one
30 Hz frame, printed to six digits: **below** 1/30 as a float32.

**Engine.** `parseClipBlocks` (`animdata.ts`) takes the printed number; `advanceClip` sums `dt`
and `countCrossings` fires once the sum passes it. Two steps after `SprintStart`, the two `dt` at
these three starts sum to a hair under 1/30 but over the printed number. The engine fires; the
game fires a step later. At 2764 the two `dt` sum past 1/30, and both fire on 2765.

The traces have 8 sprint starts with a `FootSprintLeft` within 8 frames. One `SprintStart`
(`f88384db` 3138) was refused, and its sprint starts at 3143 on the accepted `swimStop`; from there
the print gives 3144 and the float32 of 1/30 gives 3145, the trace's frame. In all: the print is
right on 2 and early on 6 (replay-27's three, `82423f40` 2738, `c9b20381` 1727 and this one), the
float32 of 1/30 right on 8.

So the printed time is shown too early. That the time is `k / 30` is likely, not shown: any time
from just above 0.0333333 to about 0.0335 s fits every case here and in section 4, so the print
plus a small tolerance does too.

**Ruled out:** summing in float32 with the printed time (it still passes it).

### The second `StartAnimatedCameraDelta` (`87c29735` 2334, 2764)

**Data.** Two sprint states raise it on entry, with the same payload (other states raise it
too): `mt_behavior`'s `Sprint_State`
(after `IdleOffsetStop` and `OffsetStop`) and `sprintbehavior`'s `SprintState` (with `tailSprint`).

**Trace.** Where both are entered (2334, 2764, `c9b20381` 1727: `IdleOffsetStop` and `OffsetStop`
show the first was) the frame has the name twice. Where only the second is (6424, 6854), once.
These three are the only frames of the 25 traces with any event name twice.

**Engine.** GUESS 27 (`step`'s `raised` set) keeps one per name.

**Fix.** Report a repeat of an event **that has a payload**; still feed back only the first. No
other rule of GUESS 27 changes.

**Could break:** two blended clips raising one payload event (sounds, anim objects) on the same
frame would be reported twice, and no trace says the game does. If a replay shows such extras,
narrow it to state notifies from different behavior files.

## 4. `BeginWeaponSheathe` a frame early

**The four** of `replay-27.md`: `44ae2707` 8751, `9c127790` 9740, `62086fda` 6855, `c235c28d`
1697 (each the engine's frame; the trace's is the next). `91a8322e` 2850 (`replay-21.md`) and
`8b84f0f0` 6080 are the same.

**Data.** `1HM_Unequip` and `1HM_Dual_Unequip` raise it at one 30 Hz frame, the same six printed
digits as the sprint step.

**Cause.** The same. Over all 23 `Unequip` inputs that raise it: the printed time gives the
trace's frame on 17 and one early on 6, the six above; the float32 of 1/30 gives it on all 23. The
six are exactly those whose first two `dt` sum to under 1/30.

## The fix for 3 and 4

In `parseClipBlocks`: where a trigger time is the six-significant-digit print of `k / 30` for an
integer `k`, use `Math.fround(k / 30)`. `Math.fround` of the printed number is **not** enough: it
stays below.

**Could break:** 3,149 of `DefaultMale`'s 7,383 trigger lines are such prints, not counting 348
times of zero; float32 moves 1,392 up and 1,144 down, each by no more than the print's last digit. Only a step that lands that close
changes, but a time on a frame boundary does, and only the two above have been checked.
Synchronised blends use `time / length` (GUESS 35), and clip lengths are printed the same way and
are not touched here. Score every event's on-frame count, before and after, on all traces.

The alternative to score beside it is the print plus a small tolerance, which these cases cannot tell
from it.

## Build order

1. Trigger times (3 and 4): smallest, best evidenced; 3 sprint steps and 4 sheathes on replay-27's
   six.
2. The condition (1): 4 sounds on the six, 3 on older traces.
3. `BSModifyOnceModifier` with the GUESS 41 narrowing (2): 5 variable writes. Or with the single
   rule, which would take 5 with it and also move the 1236 timer.
4. Payload events repeated (3): 2 events.
5. The three flags' step (2): 3 writes, one frame of evidence; not apart from 3 if the single rule
   wins.

## Not verified

- No fix was run, on a copy or otherwise; the "engine's frame" figures are `dt` arithmetic that
  reproduces the errors in `replay-27-raw.txt`.
- That no fix breaks another frame: it needs a replay of all 25 traces for each.
- First person's copies of these nodes (no trace reaches them).
