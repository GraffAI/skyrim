# You are on the clean side

This repository is a copy of the files of `projects/skyrim` that clean-side work may read, made
for one task. It has no history and no remote, on purpose: the engine is written from
specifications, stock data and recorded traces only (D289).

## Read

- Everything in this repository.
- On disk, `~/skyrim-data-extracted/raw`, `xml` and `clean`, and nothing else there unless your
  brief names it.

**Do not look for another copy.** Not the `world` repository or its worktrees, not GitHub (pull
request pages included), not the notes workspace. A link here to a file that is missing points at
something you may not read: leave it, it is not a mistake.

**Do not list other processes** (`ps`, `pgrep -f`, `lsof`, `heavy --status`): their command lines
can name what you may not see. Follow your own jobs by the pid your shell gives you. `heavy` prints
other jobs' command lines while it waits, so put your commands in a script that starts with `set -e`,
and hide only what `heavy` itself says. Keep both files outside this repository, in a new
`d=$(mktemp -d)` for each run, set in the same shell call:

```sh
heavy -- sh -c 'exec sh "$1" >"$2" 2>&1' - "$d/job.sh" "$d/out.log" 2>/dev/null; echo "exit $?"
```

No `out.log` afterwards means `heavy` itself failed: report that.

If you see something from outside this list, stop. Report the command that showed it, and keep what
it said out of your code, notes and commit messages.

## Write

- You may change `engine/`, `model/`, `census/`, `tools/slice/`, `docs/trace-format.md` and
  `docs/design/006-m78-stepper-v0.md`, all under `projects/skyrim/`. The rest is here so the tests run.
- No Bethesda file, or dump of one (I152): code, aggregate numbers and notes in your own words.
- Commit here. Whoever briefed you carries the commits to the real tree, runs its gates and opens
  the pull request. Your commit messages go with them.

## Test

From `projects/skyrim`:

```sh
(cd engine && node --test 'test/*.test.ts')
(cd model && node --test 'test/*.test.ts' && node gen/generate.ts --check)
for p in engine model; do nix shell --inputs-from ../.. nixpkgs#typescript -c tsc -p $p; done
```

## Review

If you were asked to review, the change is `git diff HEAD^ HEAD`. Return your verdict and findings
to whoever briefed you; they post it.
