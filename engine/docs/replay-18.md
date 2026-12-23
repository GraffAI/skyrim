# The eighteenth pass: the block and bash causes

006 M78. `replay-17.md` found four causes behind the block and bash misses on `9fd281bb…`. This
pass fixes all four as engine rules, GUESS 39 to 42 (`engine/README.md`). **All thirteen crossed
traces informed the rules; none is held out**, so nothing here tests them.

Clean side (D289): sources are the converted behavior XML, the animation and speed data, `model/`,
`engine/`, `docs/trace-format.md` and the thirteen crossed traces in
`~/skyrim-data-extracted/clean/`.

Besides aggregate counts and names, this page holds frame numbers, node, clip generator and
behavior file names, the form of expressions and the names of their send modes and of a
transition's mode from the stock data, blend durations and clip trigger times from the stock
data, and sums of frame times between an input and an event (I152). No traced variable value is
repeated.

**Result.** On `9fd281bb` the engine puts 120 of 126 `out.evt` instances on the trace's frame,
from 82. No trace's same-frame total falls, no `FootLeft` or `FootRight` count moves, and no
variable comparison changes. Left are three block sounds and three footsteps.

## The bar

Fixed before the rules were scored: each rule needs evidence from the data and applies by class;
with all rules in, no trace's same-frame total may fall, apart from footstep-only changes; a rule
that lowers any trace's other events is left out. All four pass, alone and together.

## Commands

As `replay-9.md` "Commands": "plain" has no data file, "full" has `--speed-data` and
`--anim-data`. "Before" is the engine without these four rules. Each rule's effect alone, and
the variants below, were measured with switches in a scratch copy, not committed.

## The rules

### GUESS 39: `<event> if <condition>`

191 expressions have this form, on 117 `hkbEvaluateExpressionModifier` nodes in 52 behavior files,
none with an `assignmentEventIndex` or `assignmentVariableIndex`. Their `eventMode` is
`EVENT_MODE_SEND_ON_FALSE_TO_TRUE` on 172, `EVENT_MODE_SEND_ON_TRUE` on 11 and
`EVENT_MODE_SEND_ONCE` on 8. The engine now sends the named event while the condition holds, as
the mode says. A number alone is a condition, true unless 0 (`blockStartOut if (1)`); no
transition condition is a bare number.

The condition grammar reads 165 of the 191. Six test a bare integer variable
(`SoundPlay.WPNBowZoomIn if (iWantBlock)` and two in the dragon's behavior); the other 20 have
arithmetic, a comparison of two variables, a function or `!(…)`. An unread condition never holds.

The traces need a mode: sending every time the condition holds raises
`SoundPlay.NPCHumanCombatShieldRelease` 69 times against 6 on `9fd281bb`, 23 against 2 on
`07910b98` and 11 against 1 on `4df1f645`. **They do not separate once from false-to-true:**
either mode for every entry gives the same counts.

### GUESS 40: an event-driven modifier runs through the blend that leaves it

`blockStop` switches `BlockStop_EDM` on and leaves the block state in the same step, through a
blending transition whose `eventMode` is `EVENT_MODE_PROCESS_ALL`
(`DefaultBlendProcessAllTransition`). The trace has the release sound on the input's frame. An
`hkbEventDrivenModifier` left through such a blend is now stepped, its gate and state kept, as
long as the blend's deactivate events wait. Reached again in that time, it starts over.

**The condition on the transition's mode is not tested:** without it the counts are the same. So
are they when the modifier is run only once more.
"Starts over" is untested too: removing it changes no trace. What the traces show is that it runs on the
input's frame; the rest is the mode's name and GUESS 28's duration.

### GUESS 41: a blend an input starts counts that frame

**The timing is taken from the traces; the data does not give it.** After a `blockStop` or
`bashStart` input, the 11 `blockStop` outputs come on the first frame whose frame times, the
input's included, add up to the blend's duration: 0.2 s nine times, 0.05 s twice. Without the
input's frame the sum is under the duration every time. One `attackStop` on `82423f40` (f1354,
after `SwimStart`) is the same. So for a transition an input starts, deactivate events, and what
GUESS 40 keeps running, wait the duration less that frame.

The frame counts for more than the input's own transitions: blends started by events the graph
raises while it handles an input count it too. Restricting it to the input's own transitions gives
the same counts, so this is untested.

A broader reading fits worse. Counting the frame for every transition, whatever starts it, lowers
the totals against the engine with all four rules on `07910b98` (157 to 151), `4df1f645` (55 to
54), `82423f40`, `c9b20381`, `d5a5cf50`, `f88384db` and `fa30b3ff`. Shortening GUESS
37's interpolation and GUESS 38's kept blend as well loses `SpeedDamped` matches on four traces,
so neither is shortened. Shortening the kept blend alone adds
one `FootRight` on `d5a5cf50` (10 to 11 from the engine, 1 on the frame either way): weak evidence
against it.

### GUESS 42: a shared list belongs to the generator whose triggers it holds

The animation data has one trigger list per clip generator name. Where a list holds all the XML
triggers of one generator of a name and not all of another's, the other now keeps its own XML
array, end-of-clip times placed by the clip's length. `1HM_BlockBashIntro`'s list holds
`bashRelease` at 0.133 s, `blockbehavior.xml`'s; `bashbehavior.xml`'s raises it at the clip's end,
and is the one the bash state plays.

A project's behavior files were found by looking for a directory of the converted XML that holds
`<project name>.xml` and every behavior file the animation data lists for the project (the first,
where 19 had more than one). 410 projects matched and 19 did not; the review of this change,
matching by base name, found all 429, some ambiguously. Over the 410, 877 shared names have a
generator with XML triggers: on 476 the list holds them all, on 142 none (the list is kept), and
on 259 it splits them, 295 generators taking their own array. The counts are the same for a time
tolerance of 0.0005 to 0.01 s (they move at 0.05 s). `1HM_Idle` and `BowLowered` (`replay-14.md`)
have empty lists, which hold no generator's triggers: they keep the list, so the rule neither
contradicts nor solves that page.

**Limits.** A generator with no XML triggers is skipped: 15 of them (5 each in `DefaultMale`,
`DefaultFemale` and `FirstPerson`) share a name whose list holds another generator's triggers, and
still take that list. For a name with one generator, where the list is that generator's by construction,
it holds all its XML triggers on 6078 of 6340, not all: a list that misses a trigger is not proof
that it is another's. A generator that drops the list also loses the events only the list had:
in `DefaultMale`, 2 of the 119 generators that take their own array lose a `weaponDraw`.

## All thirteen traces

`same / engine / trace`; "names" is the number of event names that differ anywhere. Variables are
ok / wrong, the same before and after.

| trace | plain, before and after | full before | full after | names, full | var, plain | var, full |
|---|---|---|---|---|---|---|
| `02b0e384` | 132 / 132 / 437 | 141 / 404 / 437 | the same | 4 | 36 / 413 | 385 / 64 |
| `07910b98` | 8 / 18 / 166 | 150 / 156 / 166 | **157 / 161 / 166** | 7 → 4 | 26 / 234 | 68 / 192 |
| `4df1f645` | 9 / 16 / 60 | 51 / 56 / 60 | **55 / 59 / 60** | 7 → 3 | 126 / 80 | 155 / 51 |
| `82423f40` | 39 / 50 / 128 | 121 / 127 / 128 | **122 / 127 / 128** | 6 → 5 | 290 / 177 | 387 / 79 |
| `8b84f0f0` | 30 / 51 / 188 | 80 / 188 / 188 | the same | 4 | 14 / 175 | 160 / 29 |
| `9dfe1c91` | 24 / 24 / 77 | 25 / 71 / 77 | the same | 4 | 6 / 44 | 38 / 12 |
| `9fd281bb` | 8 / 11 / 126 | 82 / 105 / 126 | **120 / 123 / 126** | 17 → 3 | 1 / 106 | 30 / 77 |
| `bac6f175` | 34 / 37 / 83 | 48 / 71 / 83 | the same | 8 | 10 / 135 | 119 / 26 |
| `c9b20381` | 46 / 46 / 169 | 109 / 154 / 169 | the same | 9 | 28 / 152 | 147 / 33 |
| `cc37eda7` | 51 / 60 / 203 | 87 / 191 / 203 | the same | 3 | 14 / 183 | 160 / 37 |
| `d5a5cf50` | 21 / 48 / 200 | 178 / 198 / 200 | the same | 3 | 391 / 253 | 516 / 127 |
| `f88384db` | 41 / 62 / 142 | 121 / 143 / 142 | the same | 6 | 270 / 201 | 410 / 60 |
| `fa30b3ff` | 8 / 8 / 99 | 99 / 99 / 99 | the same | 0 | 0 / 31 | 0 / 31 |

## Each rule alone

Same-frame totals, full; the other nine traces do not move under any rule.

| rule | `07910b98` | `4df1f645` | `82423f40` | `9fd281bb` |
|---|---|---|---|---|
| none | 150 | 51 | 121 | 82 |
| 39 | 153 | 53 | 121 | 94 |
| 40 | 150 | 51 | 121 | 82 |
| 39 and 40 | 155 | 54 | 121 | 100 |
| 41 | 152 | 52 | 122 | 90 |
| 42 | 150 | 51 | 121 | 93 |
| all | 157 | 55 | 122 | 120 |

GUESS 40 does nothing on these traces without 39: the modifier it keeps running for
the release sound holds only such an expression.

## By name on `9fd281bb` (trace / engine / same)

Full. "Others" is the sum over the twelve other traces.

| event | before | 39 | 40 | 41 | 42 | all | others, before → all |
|---|---|---|---|---|---|---|---|
| `blockStartOut` | 8 / 0 / 0 | 8 / 8 / 7 | 8 / 0 / 0 | 8 / 0 / 0 | 8 / 0 / 0 | 8 / 8 / 8 | 3 / 0 / 0 → 3 / 3 / 3 |
| `blockStop` | 8 / 8 / 0 | 8 / 8 / 0 | 8 / 8 / 0 | 8 / 8 / 8 | 8 / 8 / 0 | 8 / 8 / 8 | 3 / 3 / 0 → 3 / 3 / 3 |
| `SoundPlay.NPCHumanCombatShieldBlock` | 8 / 0 / 0 | 8 / 5 / 5 | 8 / 0 / 0 | 8 / 0 / 0 | 8 / 0 / 0 | 8 / 5 / 5 | 3 / 0 / 0 → 3 / 2 / 2 |
| `SoundPlay.NPCHumanCombatShieldRelease` | 6 / 0 / 0 | 6 / 0 / 0 | 6 / 0 / 0 | 6 / 0 / 0 | 6 / 0 / 0 | 6 / 6 / 6 | 3 / 0 / 0 → 3 / 3 / 3 |
| `bashRelease` | 0 / 1 / 0 | 0 / 1 / 0 | 0 / 1 / 0 | 0 / 1 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | – |
| `SoundPlay.NPCHumanCombatShieldBash` | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 2 | 2 / 2 / 2 | – |
| `InitiateWinBegin`, `InitiateWinEnd`, `bashExit`, `bashStop` (each) | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 2 | 2 / 2 / 2 | – |
| `preHitFrame` | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 2 | 2 / 2 / 2 | 49 / 49 / 49, unchanged |
| `HitFrame` | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 1 | 2 / 2 / 2 | 2 / 2 / 2 | 27 / 27 / 27, unchanged |

Plain, none of these is raised, before or after.

## What is left

- Three block sounds on `9fd281bb` (f1624, f1822, f1901) and one of the two on `07910b98`
  (f2501): the engine holds `bAllowRotation` set, so the condition is false. `replay-17.md`
  explains f1822 by the graph's write-back and leaves f1624 and f1901 open. Neither the two open
  sounds nor the write-back is touched here.
- Footsteps on `9fd281bb`: 3 `FootLeft` with 1 on the frame, 1 `FootRight` with none.
