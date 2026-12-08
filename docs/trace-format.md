# Trace format

A clean specification for Skyrim Special Edition animation-graph traces: what a trace means,
never how it was captured or how the game computes it. Written under the project's
clean-room rule.

## Where a clean-side trace is found

A trace a clean-side reader may use is a file under `~/skyrim-data-extracted/clean/`, named
`<sha256>.jsonl` by the trace's own sha256. That is the only place clean-side work reads traces
from.

A trace records, per actor, a sequence of named variables and named events belonging to that
actor's animation graph, plus the active state and clip information the graph exposes, frame
by frame.

## File shape

A trace is **JSON Lines**: one JSON object per line, UTF-8, `\n` line endings. Every record
is an object. The first record is always a `run` record (below), whose `k` key, `"run"`, is
also its first key (shown by the project's trace checker's own fixture). Every other
record carries a common set of keys plus keys specific to its kind. A record's `k` must be
one of the kinds this spec lists, matched exactly (`k` is case-sensitive); the project's
trace checker rejects any other `k`, rather than skipping the record.

The project's trace checker and its synthetic fixtures are themselves clean-side material: a
clean-side reader may read `tools/trace/check` and the trace files under `tools/trace/fixtures/`
in this repository. Where this spec cites either, it cites what they are shown to
do or to accept, never how they work.

### Common keys

Every record other than `run` carries:

- `f` — the frame number: an integer, counting up from 0 at the start of the trace, one per
  step of the scenario's input script. Not a count of rendered video frames. Whether every
  frame covers the same span of time is open — see "Open questions".
- `t` — the time, in seconds, since frame 0, as a JSON number, printed as the stated exception
  to the float format below: a decimal with 6 fixed places. `t` is game time, not wall-clock
  time. How `t`, `dt.dt` and `run.dt_fixed` relate to one another is open — see "Open
  questions".
- `a` — the actor: an 8-hex-digit, upper-case form ID string (`"00000014"` identifies the
  player in every trace), except for a runtime-created actor — see "Open questions" for what
  identifies one of those.
- `g` — the graph: an integer identifying which of an actor's animation graphs the record
  belongs to. `0` is an actor's primary graph; an actor can have more than one graph at once
  (for example, while mounted). See "Open questions" for whether `g` stays the same across a
  `graph` replacement.
- `k` — the record's kind, one of the kinds below, a string.

`f` never decreases as the file is read, and each actor-and-graph's own `frame` records
strictly increase. What "strictly increase" requires beyond that (whether two equal values or
a skipped value are failures) is open — see "Open questions".

### Value formatting

- A floating-point number is printed with `%.9g`: this round-trips a float32 value exactly, and
  two writers of the same value always print the same text. `t` is the stated exception,
  printed with 6 fixed decimal places instead (see "Common keys"). Numbers are never
  locale-formatted (always `.`, never `,`, no thousands separator). NaN, infinity and `-0` are
  open — see "Open questions"; **under `--strict` a trace never carries NaN, Infinity or
  -Infinity** regardless (the project's trace checker parses JSON with those literals rejected
  outright, under `--strict` only — JSON itself has no token for them, so this is the
  narrowest position until "Open questions" is settled otherwise, not a widening of the open
  question; the base checker, unchanged, accepts whatever `json.loads` accepts, NaN/Infinity
  included, since that question stays open outside `--strict`).
- Booleans are `true`/`false`; integers are plain JSON integers, never quoted. **Under
  `--strict`, every number, everywhere in a record — an int or a float, in any key, at any
  depth (vector items, `v`, `prev`, `seed`, `dt_fixed`, `dt.dt` included, not only the keys
  named below) — is finite and under 1e9 in magnitude if a float, or under 2**31 in magnitude
  if an int; `t` is additionally under 1e7 seconds; an `esm`/`bsa` entry's `bytes` is
  additionally a non-negative int under 2**40; `f`, `s` (on `in.evt`/`action`/`out.evt`),
  `dt.n` and `state.id` are additionally non-negative (moot for `state.id` today — see below);
  `bytes` itself keeps its own 2**40 cap regardless of the float/int cap above, as already
  stated — the two caps are separate, not one shared number, so a `bytes` value over 2**31 but
  under 2**40 still passes.** `%.9g` prints a magnitude under 1e-4 in exponent form (for
  example `1e-05`), and that form is itself canonical — it is what the one correct
  re-serialisation of that value looks like, not a deviation from it. A *large* magnitude
  never reaches exponent form in a trace this spec accepts: the float cap above rejects
  anything at or over 1e9 before `%.9g` would ever need to print one in that range. `pos`/`rot` (on `frame`), `dp`/`dr` (on `motion`)
  and a `vector4`/`quaternion`-typed variable's `v`/`prev` are each a fixed-length list of
  capped, finite numbers: `pos`/`rot`/`dp` length 3, `dr` and a `vector4`/`quaternion`
  variable's own value length 4. `v`/`prev` (on `in.var`/`out.var`) must have the JSON type
  the variable's own `graph.vars` entry declares: `real` is a finite, capped number (never a
  bool), `bool` is a JSON bool, `int32` is a capped int (|x| < 2**31), `int8` is a capped int
  (|x| < 2**7), and `vector4`/`quaternion` is the fixed-length-4 list above — `v`/`prev` is
  never a string, regardless of the declared type. An integral value (one `%.9g` prints with no
  decimal point or exponent) must be written as a JSON int, never as a float with a trailing
  `.0`: the canonical-bytes rule below already enforces this, since the canonical form of an
  integral float and the equivalent int is the same digit string either way, and only the int
  spelling is ever that string's canonical form.
  `seed`/`dt_fixed` are a number or `null`. `action.idle` is an 8-digit upper-case hex
  form ID, or `null`; `action.evt` is a string or `null`. `i` is an int. `ok` is a bool.
  `in.var.via` is one of `"init"`/`"diff"` where present. `graph.vars`' values are one of a
  closed set of type-name strings: `real`, `bool`, `int32`, `int8`, `vector4`, `quaternion` —
  widened from the fixtures' original `real`/`bool` with the first real oracle trace's own
  evidence (2026-12-07-loco, 7,787 lines), which declares all six; this spec still states no
  `string` or `ptr` type, since no trace or fixture shows either. `run.esm`/`run.bsa` entries
  are exactly `{n: <name>, bytes: <non-negative int below 2**40>}`, plus an optional hash key
  (seen as `hash` in the synthetic fixtures and as `sha256` in the real trace) whose value is
  `null` or a 32–128 digit hex string. `run.scenario`, where an object, carries only `name`
  (a name-shaped string, the fixtures' own key) and, widened with the real trace's own
  evidence, the scalar scenario settings it also carries: `save` (a name-shaped string),
  `duration_s` (a number), `third_person`/`quit` (a bool each), `quit_via`/`look_via` (a
  name-shaped string each) — each optional, since the fixtures show none of them. `run.oracle`,
  where an object, carries only `version` (a name-shaped string, the fixtures' own key); the
  real trace's own `commit`/`ng` keys are dirty-side capture provenance, not part of this
  spec's `run.oracle` shape; a trace carrying them still passes `check`'s own default mode (the
  key check is `--strict`-only), and `tools/trace/cross`'s projection step drops them before a
  trace crosses (see `tools/trace/cross`'s own docstring).
  `run.game` is a dotted version string (`^\d+(\.\d+){1,3}$`), the fixtures' own shape.
- Every string matches exactly one pattern, by which key holds it, under `--strict`, and is
  capped at 256 characters regardless of which: `action.idle`'s own form-ID shape (above) or
  `null`; **`a` matches that same form-ID shape too, required (an 8-hex-digit upper-case form
  ID, never `null`), as the spec's own "Common keys" already states**; `run.game`'s own
  version shape (above); an `esm`/`bsa` entry's hash key, its own hex shape (above) or `null`;
  every other string — every other dict key included — matches one name pattern: letters,
  digits, `_ . - / \` and space, 1 to 128 characters, with none of `::`, `;`, `[`, `@`, `+` or
  `0x` appearing in it, no control character and no lone surrogate. `out.evt.p` may
  additionally be the empty string ("no payload", stated in "Record kinds"), the one field
  this spec allows to be empty under the name pattern. A `\r` anywhere in a line fails: the
  format is `\n`-terminated lines ("File shape"), so a line carrying a `\r` — a stray `\r\n`
  terminator, or a `\r` inside a value — is already malformed before anything else about it is
  checked.
- **Canonical bytes, under `--strict`.** A line's bytes must equal its own canonical
  re-serialisation: a record's own keys in the fixed order given above (common keys first,
  `i` last; `run`'s fixed order, `k` first), **a nested object's own keys sorted** — an
  `esm`/`bsa` entry, `scenario`, `oracle`, `graph.vars` — since none of those has a key order
  of its own this spec states, sorting is the one order two independent writers agree on
  without first agreeing with each other, compact separators (no space after `:` or `,`), a
  float as `%.9g` (`t` as 6 fixed decimal places), an int as plain digits with no exponent
  form and no extra digits beyond what round-trips, and no duplicate key (checked by parsing
  with `object_pairs_hook` and failing a repeat outright, before re-serialising at all). A
  line that differs from its own canonical form — extra whitespace, a float written with an
  exponent or more digits than `%.9g` needs, a repeated key, a record's own keys or a nested
  object's keys out of order — fails. This one rule is what "Canonical form", below, means by
  "numbers are formatted canonically" and by "keys within each record appear in the fixed
  order given above": a line that already matches its own canonical re-serialisation needs no
  separate whitespace/exponent/duplicate-key/key-order rule, since all four are just ways a
  line can differ from it.
- A record's keys appear in a fixed order (the common keys first, then the kind's own keys in
  the order listed below): two traces of the same thing diff textually, line for line. The
  position of the optional keys `i` and `same` in that order is open — see "Open questions".
- **None of the rules in this section change the checker's base behaviour (without
  `--strict`): they hold only under `--strict`.** The base checker is exactly I187 as before
  this clean spec's value-shape rules were added: the common/kind keys, the names, the plain
  address and decimal guards (see "Naming"), and the frame-ordering rule, none of them any
  stricter than they were.

### Order within a frame

Within one frame, records are grouped first by actor, then by graph, then by kind, in this
fixed order:

```
frame < dt < in.var < in.evt < action < out.evt < out.var < state < nodes < clip < motion
```

`action`'s place in this order is an inference from the project's trace checker's key list,
not something a fixture demonstrates directly. (`graph` records are not part of this per-frame
ordering; where a `graph` record falls relative to it is open — see "Open questions".) The
direction of the grouping by actor, and by graph within an actor, and the order of several
records of the same kind within one frame (for example, several `in.var` records, several
`state` records), are open — see "Open questions".

The project's trace checker's own fixture shows `in.evt` and `out.evt` each carrying their own
per-frame sequence number `s`, each starting at 0, as evidence, not a stated rule — whether
`action` shares one of these sequences with `in.evt` and `out.evt`, or keeps its own, is open.
Event order is meaningful.

An optional secondary key `i` may appear on any record except `run`. It carries no meaning for
comparing traces; a reader that diffs or checks traces ignores it. Its type is open — see
"Open questions".

## Record kinds

Where a cell below states something the sources do not settle, it is marked "(assumed; see
Open questions)".

The **Req.** column marks which of the kind's own keys the project's trace checker's `--strict`
mode (the crossing allowlist, D653 condition 5) requires: **required** or **optional**. Where
neither the record-kind table nor the fixtures settle the question, the key is optional, and
that is noted in its cell. The common keys `f t a g k` are always required (`run` has only `k`).

| `k` | what it records | its own keys | Req. |
|---|---|---|---|
| `run` | the trace's header; always the first line | `game` (the game version), `esm`/`bsa` (the data files loaded: each entry names the file (`n`) and its size in bytes (`bytes`); may also carry a hash, `hash` or `sha256`), `scenario` (`name`, required; `save`/`duration_s`/`third_person`/`quit`/`quit_via`/`look_via`, optional scalar settings), `seed`, `dt_fixed`, `oracle` (`version` only — the capture tool's own version; the first real trace's own `commit`/`ng` keys are dirty-side capture provenance, not part of this shape, and `tools/trace/cross` trims them before a trace crosses) | all keys required, fail-closed: the one fixture carries every one (`seed`/`dt_fixed` as `null`) — see OQ2 |
| `graph` | an actor's graph: either it came into being, or it was replaced by a different one (for example, a shape change or mounting) | `project` (a name identifying which animation project the graph is), `behavior` (which file within that project defines the graph's root behavior), `vars` (a dictionary: every variable name the graph declares, mapped to its type), `evts` (every event name the graph declares) | all required, `evts` included: every fixture carries it, and a trace reader cannot check `in.evt`/`out.evt` names without it |
| `frame` | a frame marker for one actor and graph: where the actor is | `pos`, `rot` (position and orientation, for context only — not compared when judging two traces), `cell` (the name of the location) | all required (every fixture carries all three) |
| `dt` | the time step the graph was advanced by this frame | `dt` (seconds), `n` (how many update steps the graph took this frame) | both required |
| `in.var` | the value of a variable going into this frame's graph update | `n` (the variable's name), `v` (its value), `via` (`"init"` when this is the variable's value at its graph's first update; `"diff"` when it is a change from the value at the end of the previous frame — see "Variable writes") | `n`/`v` required; `via` optional (not settled whether every `in.var` carries one — see Open questions) |
| `in.evt` | an event delivered to the graph this frame | `s` (sequence number within the frame, starting at 0 — assumed; see Open questions), `n` (the event's name), `ok` (whether the graph accepted it) | all required (every fixture carries all three) |
| `action` | a named action handed to the graph this frame | `s`, `act` (the action's name, an editor ID), `idle` (an idle chosen for it, by form ID, or `null` when none was), `evt` (the event the action produced), `ok` | `s`/`act`/`ok` required (`action`'s place in the per-frame order is already only an inference, and no fixture shows an `action` record); `idle`/`evt` optional (not settled whether they are ever absent beyond `idle: null` — see Open questions) |
| `out.evt` | an event the graph emitted this frame | `s`, `n` (the event's tag), `p` (its payload, `""` if none) | all required (every fixture carries all three) |
| `out.var` | a variable whose value at the end of this frame's graph update differs from its value at the start | `n`, `v` (the value at the end of the update), `prev` (the value at the start) | `n`/`v` required; `prev` optional (not settled whether every `out.var` carries one — see Open questions) |
| `state` | one of the graph's active state machines, as of this frame | `sm` (the state machine's own name), `st` (the name of its current state), `id` (an integer distinguishing this state from others of the same name, where that can happen), `tis` (how long, in seconds — assumed; see Open questions — the state machine has been in that state) | all required by this table's shape, moot today: no fixture shows a `state` record, and the project's trace checker rejects any record carrying `sm` for want of a node dictionary (open question 18) — a `state` record cannot pass `--strict`, or the checker at all, until that question is settled |
| `nodes` | the set of nodes active in the graph this frame | `ids` (a sorted list of active node names — the sort order is open; see Open questions); written in full on the first `nodes` record for this actor and graph (assumed; see Open questions) and whenever the set changes since the previous `nodes` record, otherwise written with `ids` omitted and `same: true` in its place (assumed; see Open questions) | exactly one of `ids`/`same` required, never both, never neither. `nodes` carries no `sm`/`node` key, so the *kind* is not covered by the sm/node ban below — but `ids` itself names nodes, and there is no node dictionary to check them against (open question 18), so under `--strict` only a `nodes` record carrying `same: true` passes; one carrying `ids` fails until that question is settled, exactly like `state.sm`/`clip.node` |
| `clip` | one animation clip currently playing | `node` (the node it plays on), `anim` (the animation's own file path, as the graph names it; its path separator and letter case are open — see Open questions), `lt` (the clip's local time, in seconds), `w` (its blend weight; omitted when not available — assumed; see Open questions) | `anim`/`lt` required by this table's shape, moot today: no fixture shows a `clip` record, and the project's trace checker rejects any record carrying `node` for want of a node dictionary (open question 18) — a `clip` record cannot pass `--strict`, or the checker at all, until that question is settled; `w` optional (the table itself says "omitted when not available") |
| `motion` | the motion the graph itself produced this frame, as distinct from the actor's position each `frame` record already gives | `dp` (the displacement, x/y/z), `dr` (the rotation, as a quaternion) | both required |

`sm` and `node` name a state machine or node by name only; there is, as of this spec, no
declared dictionary of a graph's state-machine or node names analogous to `vars`/`evts`, and
the project's trace checker rejects any record carrying `sm` or `node` outright for want of
one. A `state` record carrying `sm`, and a `clip` record carrying `node`, are therefore
**invalid today**: the checker rejects them until a name dictionary exists (see open question
18). Their shape in the table above is the intended shape for when that question is settled.
See "Open questions".

This ban is on the `sm` and `node` keys themselves, not on the `nodes` *kind* as a whole: a
`nodes` record carries neither `sm` nor `node`, so the kind itself is not covered by the ban.
But `nodes.ids` is itself a list of node names (see the table above), and the same absence of
a node dictionary that bars `sm`/`node` bars checking those names too — so under `--strict` a
`nodes` record carrying `ids` fails for want of a dictionary to check it against, exactly as a
`state`/`clip` record carrying `sm`/`node` does; only `nodes: {..., same: true}` passes. The
project's trace checker enforces this rejection **under `--strict` only**: default mode has no
dictionary-check machinery outside `--strict` at all, so a `nodes` record carrying `ids` still
passes default mode.

### The checker, strict and default

The project's trace checker runs in two modes. **Its default mode is exactly its base
behaviour** (I187, unchanged by any rule this document states for `--strict`): it holds a
trace to every rule given before "The checker, strict and default", except that a key not yet
listed in this spec's table, for the one kind the checker names (`graph.evts`), is warned
about rather than failed; this keeps today's traces and fixtures passing while the spec
catches up. None of the value-shape, free-text-pattern, integer-range, canonical-bytes,
broadened-address or case-duplicate rules below apply without `--strict`.

Its `--strict` mode is the crossing allowlist (D653 condition 5), and **fails closed at every
depth**: every rule above, plus a required key missing, a wrong JSON type or nested shape
where this spec states one (a fixed-length list of finite numbers, a variable's own declared
scalar type, a closed set of object keys or string values, an integer range), a string outside
its own pattern or over the length limit, a non-canonical line, or a name in one `graph`
record's own `vars` keys or `evts` list that differs from another only in case (see "Naming",
"Value formatting" and "Case" — the declaring record itself must be unambiguous, never mind
what a later sender's case does), and the EXTRA warning becomes a failure too — nothing but
what this spec's "Record kinds" table, with its Required/Optional column, and the rest of this
document states is accepted. A `k` outside this spec's kinds, any record kind not in this
table, or any record or key this spec does not define fails in *both* modes already:
`--strict` adds no new rejection for those, since the checker never accepted them to begin
with. `--strict` additionally requires exactly one `run` record, the first line, and at least
one other record: a trace that is empty, that repeats `run`, or that never gets past `run`
fails under `--strict` (there is nothing in any of those for a reader to use, and nothing
should cross on the strength of a header alone).

`--strict`'s address guard is broader than the base guard above: it strips every character the
name pattern allows other than a letter or digit — `_ . - / \` and space, the pattern's own
separator set, not only `-`, `_`, space and `:` — from a string first, then fails on a bare
run of 8 or more hex digits left over that holds at least one decimal digit (not only a
`0x`-prefixed one, and not only a run of 12 or more). The decimal-digit requirement is the
first real trace's own evidence: a run of letters-only hex digits (`A`–`F` with no `0`–`9`) is
common in an ordinary event name — `KillMoveVampireLordFeedBack` strips to
`KillMoveVampireLordFeedBack` and its own hex-looking substring `dFeedBac` has no digit — and
never looks like a real address or pointer, which is overwhelmingly likely to contain at least
one decimal digit. This runs on every string field except `a` itself (its own form-ID pattern,
above) and an `esm`/`bsa` entry's hash key (its own hex pattern, above); a legitimate path
(`"Behaviors\example.hkx"`) or a dotted value (`"0.0.0"`) still passes, since stripping the
separators the path or version itself uses leaves no 8-digit hex run behind unless the
remaining letters and digits happen to form one. The base guard (`0x` plus 6 or more hex
digits, no stripping) runs in both modes, unchanged.

Some records never appear in a trace a clean-side reader sees; nothing further about them is
said here.

## Variable writes

`via: "diff"` on `in.var` means: this value is known to differ from the value at the end of
the previous frame. It does not say anything about why or through what path the variable
changed; that is not something this format records.

`out.var` means: the value of this variable at the end of this frame's graph update differs
from its value at the start of the update. Whether a variable can carry both an `in.var` and
an `out.var` record in the same frame, and whether a variable can carry more than one
`in.var` or `out.var` record in one frame, are open — see "Open questions".

## Canonical form

Two traces of the same scenario, captured twice, are meant to be comparable with a plain text
diff. This holds because:

- keys within each record appear in the fixed order given above;
- records within a frame appear in the fixed grouping and kind order given above; `s` gives
  the order where order is meaningful (for example `in.evt` and `out.evt`);
- numbers are formatted canonically (see "Value formatting");
- names are used in place of any numeric index — see "Naming", below — so the same semantic
  name diffs as equal text across two captures.

## Naming

A `graph` record's `vars`/`evts` list only the names the trace uses.

An `in.var`, `out.var` or `in.evt` name that appears in a trace must already appear in the
game's own stock data files: specifically, in that actor and graph's own `graph` record, in
`vars` or `evts` respectively. A trace reader never needs any such name that is not already
present in the data it is reading traces against, and no trace carries such a name made up
by, or specific to, the capture process. An `out.evt` name may be absent from `evts`; the
project's trace checker lists it and does not fail it over that (see "Case"). Whether an
`in.var`, `out.var` or `in.evt` name in a trace is required to match the data files' own
spelling exactly, or may carry the case the game itself used when it is not the data files'
spelling (see "Case", below), is part of what "Case" settles. The same is not stated for
`sm`/`node`/`st` names or for a runtime-created actor's
own identifying value; see open question 18 and open question 1 respectively.

An animation path, editor ID or form ID that appears in a trace is likewise expected to be
found in the game's own stock data, by the same reasoning, though this spec does not state
a check for it beyond the variable/event rule above.

A trace's own `graph` record is the record of what names that graph declares; a variable or
event name found in a trace is checked against that graph's own `vars`/`evts` dictionary, not
against a name list maintained anywhere else. `sm` and `node` are, as of this spec, not
checked against any dictionary — the project's trace checker rejects them outright instead
(see "Record kinds" and open question 18). A `state` record carrying `sm`, and a `clip`
record carrying `node`, are **invalid today** for the same reason: the checker rejects them
until a name dictionary exists (OQ18).

An actor and graph can have more than one `graph` record ("Record kinds": a graph "came into
being, or it was replaced"). Which one a reader checks names against, when there is more than
one, is settled here: **the most recent `graph` record for that `a` and `g`** — a later record
for the same actor-and-graph pair replaces the dictionary an earlier one declared outright,
rather than adding to it or being ignored. The project's trace checker reads a trace this way.

A variable or event name for a given actor and graph must appear in a record that comes
after that actor and graph's first `graph` record; the project's trace checker rejects one
that does not.

## Case

Names are matched for meaning without regard to letter case; the project's trace checker folds
case the way the Unicode casefold operation does, not only across ASCII letters. The checker
**accepts** a variable or event name that matches a declared name only in a different case,
and **lists** it as such, rather than rejecting the trace over it. Because of this, a trace's
own spelling of a name may differ in case from the game's stock data files' spelling of the
same name (a measured example: a dictionary spelling a name `turnLeft`/`turnRight` while a
trace carries `TurnLeft`/`TurnRight`) — "appears in the game's own stock data files", above,
holds without regard to letter case.

A case-only match is **not counted** as a match when measuring coverage of a target name
list; it is reported separately, both from an exact match and from a name absent altogether.

An `out.evt` name may be absent from the graph's `evts` altogether (not merely case-mismatched);
it is listed, not rejected.

## Glossary

- **oracle** — the capture tool that produces a trace; named only as the source of the
  `run.oracle` key, nothing about how it works.
- **scenario** — a named, repeatable setup a trace was captured under; recorded as the `run.
  scenario` key's value, in a shape "Open questions" leaves open.
- **action** — a named action handed to the graph this frame; see the `action` row of "Record
  kinds" for its fields.
- **editor ID** — a name, as spelled in the game's own data files, naming a thing such as an
  action (see "Naming").
- **target name list** — a list of names a trace is being checked for coverage of, external to
  the trace itself (for example, the names a particular test needs); not a part of the trace
  format.
- **the project's trace checker** — a tool that reads a trace and reports whether it holds to
  this spec; this document cites it only for what it is shown to do or to accept, never
  for how it works.
- **`ok` (accepted)** — on `in.evt` and `action`, whether the graph treated the event or
  action as valid, by whatever observable sense of "accepted" the trace itself carries; what
  distinguishes an accepted from a rejected one beyond the bare `ok` value is open — see "Open
  questions".
- **input script** — the scenario's sequence of input steps; each step advances `f` by one.
- **update step** — one of the times, within a frame, that the graph is advanced; `dt.n`
  counts how many of these a frame had.
- **tag** — on `out.evt`, a synonym the record-kinds table uses for the event's name (`n`);
  `out.evt.n` is the tag.

## Open questions

These are open because the sources available to a clean-side reader — the record-kind table
above, the project's trace checker and its fixtures — do not settle them. Nothing above states
a fact these sources do not give; where in doubt, the fact is listed here instead.

1. **A runtime-created actor's identity.** Neither a base form ID nor a scenario-stable alias
   has a defined key; the project's trace checker accepts neither. How such an actor is
   matched across two captures of the same scenario is open.
2. **`esm`/`bsa` entry shape.** Beyond `n` (name) and `bytes` (size), and that an entry may
   carry a hash, the exact set of keys and whether the hash is required is not settled here.
3. **`tis`'s unit.** "Seconds" is the plain reading of the record-kinds table; it is not
   otherwise confirmed.
4. **`state.id`'s meaning beyond "distinguishes states of the same name".** Whether it is
   stable across two captures of the same graph, or specific to one capture, is open.
5. **Key types not stated above.** The fixtures show `run.game` as a string, `run.esm`/
   `run.bsa` each as a list (of entries with `n` a string and `bytes` an integer),
   `run.scenario` and `run.oracle` each as an object, `run.seed` and `run.dt_fixed` as
   `null` in the fixtures' shared `run` record, `graph.project` and `graph.behavior` as
   strings, `graph.vars` as an object mapping variable names to type-name strings,
   `graph.evts` as a list of strings, `frame.pos`/`frame.rot` as lists of numbers,
   `frame.cell` as a string, `dt.dt` as a number and `dt.n` as an integer, `in.var.v` and
   `out.var.v`/`prev` as whatever JSON type the variable's own value is (an integer, a float
   and a boolean, across the fixtures' examples — `second.jsonl` carries `v: 1.0`),
   `in.evt.s`/`in.evt.n`/`in.evt.ok` as an integer, a string and a boolean, `out.evt.s`/
   `out.evt.n`/`out.evt.p` as an integer, a string and a string, with no `ok` key on
   `out.evt`. Not shown by any fixture, so open: `clip.w`'s type when present, and whether it
   is simply omitted or `null` when not; `ok`'s type and what "accepted" means beyond the bare
   value, beyond what the `in.evt` fixture shows is a boolean; `clip.lt`'s type; `i`'s and
   `same`'s types and positions in the key order; `action.evt`'s type, including whether it is
   `null` when the action is rejected; `action.idle`'s exact form-ID format (string or
   otherwise); `action.s`'s type (presumably an integer, by analogy with `in.evt.s`/
   `out.evt.s`, but not shown by any fixture); the `run` keys' exact shapes beyond the one
   fixture's example (in particular `seed` and `dt_fixed` when not `null`); the shapes and
   units of `pos`, `rot`, `dp` and `dr`, including the quaternion's component order for `rot`
   and `dr`. (Formerly also open: the type vocabulary `graph.vars`'s values are drawn from,
   beyond the fixtures' `"real"`/`"bool"` — the first real trace answers this: `int32`, `int8`,
   `vector4` and `quaternion` also appear, and are now part of this spec's closed set; see
   "Value formatting".)
6. **Whether `in.evt`, `action` and `out.evt` share one per-frame sequence or each kind counts
   its own.** The fixtures show `in.evt` and `out.evt` each starting their own `s` at 0;
   `action` is not covered.
7. **The `nodes` short form.** Whether `{"same": true}` replaces the whole record (dropping
   the common keys `f t a g k` too) or only the `ids` key, keeping the rest, is not settled
   here.
8. **"Written in full on the first `nodes` record for this actor and graph" (the `nodes`
   row of "Record kinds").** Whether "the first" means frame `f = 0` specifically, or simply
   the first `nodes` record seen for that actor and graph, is open.
9. **Whether `g` stays the same across a `graph` replacement**, or a replaced graph gets a new
   `g` value, is open.
10. **Where `graph` falls in the per-frame kind order**, relative to `frame`, `dt` and the
    rest, is open.
11. **The direction of grouping by `a` and by `g`**, and the order of several records of one
    kind within a frame (for example, several `in.var`, `state` or `clip` records), and the
    sort order of `nodes.ids`, are open.
12. **Whether every actor and graph with any record also has a `frame` record** is open.
13. **What "strictly increase" requires** for an actor-and-graph's `frame` records — whether
    two equal values or a skipped value are failures — is open.
14. **NaN, infinity and `-0`** in a floating-point value: whether a trace can carry them, and
    how they are printed if so, is open.
15. **The relation between `t`, `dt.dt` and `run.dt_fixed`** is open, including whether every
    frame covers the same span of time.
16. **Whether a variable can carry both an `in.var` and an `out.var` in the same frame**, and
    whether more than one `in.var` or `out.var` record for the same variable can appear in one
    frame, are open.
17. **Whether an `init` and a `diff` `in.var` for the same variable can fall in the same
    frame** is open.
18. **State-machine and node names.** `state` records name a state machine (`sm`) and a state
    (`st`); `nodes` records name active nodes. Unlike variables and events, there is not yet a
    declared dictionary — analogous to a `graph` record's `vars`/`evts` — that a trace reader
    can check these names against before trusting them, or that tells a reader which names to
    expect for a given graph; the project's trace checker rejects any `sm`/`node` outright for
    want of one (see "Record kinds"). How such a dictionary would be built, where it would
    live in the trace or alongside it, and whether every `sm`/`node`/`st` name a trace can
    contain is guaranteed to be drawn from the game's own data the same way variable and event
    names are, is open. Settling this question is what makes a `state` record carrying `sm`,
    and a `clip` record carrying `node`, valid; until then the checker rejects both outright.
