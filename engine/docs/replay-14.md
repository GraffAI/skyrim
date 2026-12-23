# The fourteenth pass: `PickNewIdle` and a drawn state no input records

006 M78. `replay-9.md` found two things between the engine and the one-handed `PickNewIdle`: the
machine that raises it starts in a random state, and the animation data lists one of its clips with
no triggers. This pass asked whether the data settles either.

Clean side (D289): sources are the converted behavior XML (`meshes/`, all actors),
`meshes/animationdatasinglefile.txt`, `meshes/speeddatasinglefile.txt`, `model/`, `engine/`,
`docs/trace-format.md` and the ten crossed traces in `~/skyrim-data-extracted/clean/`. All ten
have been used before; none is held out. An eleventh reached that directory during the pass and was
not replayed (only its record kinds and `randomStartTime` record count were read, in a loop over
the directory).

Besides aggregate counts and names, this page holds frame numbers, state ids and node names, clip
trigger times from the stock data and durations between events (I152). No traced variable value
is repeated.

**Result. No engine code changes.** A replay cannot know which state the game drew: no trace
record it may read says so. An empty list against XML triggers is no evidence that it replaces
them: that happens only where one name is shared by several clips.

## The random start

**Data.** `1HM_IdlePickIdle_Behavior` (`1hm_behavior.xml`) has `startStateMode`
`START_STATE_MODE_RANDOM`, no variable binding, no `syncVariableIndex`, no `startStateChooser` and
no transitions. Its two states both have `probability` 1. State 0 plays `1HM_PickIdle`
(`PickNewIdle` at 8.933 s), state 1 `1HM_Idle` (at 4.308 s).

**What a replay may read** (`trace-format.md`). `in.var` and `in.evt` are what goes into a graph;
`out.evt` and `out.var` are what it is compared on.

- `run.seed` is `null` on all ten traces.
- No crossed trace holds a `state`, `nodes` or `clip` record; the format rejects the names they
  would carry until a dictionary exists (open question 18).
- No variable tells the draws apart. On `07910b98` no `out.var` falls on the machine's entry
  frames, early or late; elsewhere the ones that do (`SpeedSampled`, `i1HMState`) say nothing
  about the machine's state. `randomStartTime` has one `in.var` per trace and no other write.
- The only record that shows the draw is `PickNewIdle` itself, an output. Taking the state from
  it would copy the answer into the input.

**The draw shows in the outputs.** Entry frames are the engine's (inference: that the game enters
the machine on the same frames). `07910b98` enters it at f977, f1377 and f1777 after the same input
events at the same times (to 0.01 s). `PickNewIdle` follows the first two by 4.31 s. After the
third it does not, though the machine is held 5.43 s. The three also write the same variables,
in and out; only values of `Speed`, `Direction` and what follows from them differ in the short move
before, and the machine reads none of them. So nothing recorded going in decides the state.

Over all traces, `PickNewIdle` follows an entry by 4.29 to 4.31 s seven times (state 1's time).
Four entries held past 4.31 s have none then. One of those, `07910b98` f2179, is followed 8.934 s
later (state 0's time) at f2714, although a block of 3 frames left and re-entered the machine in
between; the engine starts both clips over there, and has left the machine by f2714, 7 frames
after a `moveStart`. Why the clip would run on was not looked into.

**For the replay.** With no seed and no record of the state, a deterministic replay can only fix
a state, and either choice is wrong some of the time. Nothing in the data prefers state 1, so the
engine keeps `startStateId` (0). These `PickNewIdle` instances are not predictable from what a
trace holds. A trace that recorded the entered state or the playing clip would settle it.

## The empty list

`animationdatasinglefile.txt` holds one trigger list per clip generator name in a project. The
behavior files can hold several generators of one name. Joined by name over the 49 projects that
have clips (a project's behavior files found in the converted XML by path):

| clip entries | count | with an empty list |
|---|---|---|
| all | 10,597 | 1,470 |
| name not found in the XML | 33 | 1 |
| one XML generator, with triggers | 6,326 | **0** |
| several generators, all with triggers | 847 | **0** |
| several generators, some with and some without | 30 | **6** |
| no XML generator has triggers | 3,361 | 1,463 |

The 6 are two names in each of `DefaultMale`, `DefaultFemale` and `FirstPerson`: `1HM_Idle`
(three generators, only `1hm_behavior.xml`'s has a trigger) and `BowLowered` (two, only
`0_master.xml`'s has triggers).

So where a name belongs to one generator, the list never drops all of its XML triggers: an empty
list against XML triggers is found only under a shared name. **Inference:** the one list is then
a bare generator's and says nothing about the other. But the data does not say which generator a
shared name's list describes. The order the project lists its behavior files does not give it: a
first-wins reading fits `1HM_Idle` and not `BowLowered`, a last-wins reading the reverse.

The trace side is one-sided: the seven intervals of 4.29 to 4.31 s above match `1HM_Idle`'s XML
trigger, which GUESS 19 removes. That is evidence the trigger fires in the game, but a rule for it
changes nothing until the state is known, so none is made.

Wider than this event: in `DefaultMale`, 513 clip names have more than one generator across the
character behaviors, and in 133 of them the XML trigger arrays differ. GUESS 19 gives all of them
the same list.

## A throwaway, not committed

The machine forced into state 1, and an empty list treated as unlisted. Run over the ten traces,
plain and with both data files. Plain, nothing changes. Either change alone changes nothing. With
both changes and both data files (same / engine / trace):

| trace | `out.evt` now | with both | `PickNewIdle` with both |
|---|---|---|---|
| `07910b98` | 150/156/166 | 152/161/166 | 2/5/3 |
| `82423f40` | 121/127/128 | 122/129/128 | 1/2/1 |
| `d5a5cf50` | 178/198/200 | 180/200/200 | 2/2/2 |
| `f88384db` | 121/143/142 | 122/144/142 | 1/1/1 |

The other six do not change. Of the eight instances this machine accounts for, it puts 6 on the
frame and adds 4 the traces do not have, as a fixed guess of a draw would. It misses `4df1f645`
f815, after a `moveStart` where the engine has already left the idle, and `07910b98` f2714, the
8.934 s instance above.

`PickNewIdle` on `02b0e384` and `9dfe1c91` is not this machine's: on `9dfe1c91` the engine raises
it from `MT_Idle.HKX`, once on the frame and once 5 frames late; on `02b0e384` it does not raise
it. Not looked into here.
