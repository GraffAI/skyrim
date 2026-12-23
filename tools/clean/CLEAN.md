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
