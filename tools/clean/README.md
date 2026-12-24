# tools/clean — the clean side's copy of this zone

A clean-side agent (D289) works in a throwaway repository that holds only the files it may read.
No dirty-side file is in it, on disk or in history, so a wide `git diff` or a search cannot list or
open one. Some files it may read do mention dirty-side documents by name (the stepper's record, the
trace format, `tools/slice`); those mentions cross, and are not a breach. Why: `world`'s
`infra/machines/docs/decisions/2026-12-22-skyrim-clean-side-exports.md`.

The dirty side runs `clean`; a clean agent never does, and never gets a `world` worktree or a PR link.

**An author**

1. `tools/clean/clean new <topic>` prints `~/skyrim-clean/<topic>`. Brief the agent with that path
   and "read its `AGENTS.md` first".
2. When it has committed: `dev wt new //projects/skyrim@<topic>`, and from that worktree's zone
   `tools/clean/clean bring <topic>`. The change is staged and the author's messages are printed.
3. Commit, run the tests of what changed and `dev check`, push, open the PR (full gates run in `ship`).
4. After a review, the author commits its fixes in the same export; `clean bring <topic>` again, from
   the same worktree, stages only what is new since the last bring you committed. Commit what it
   staged as it is, and your own edits after it: that commit is how it knows. In a new worktree,
   after a rebase, or if you edited first, it tries the whole export again and refuses if that conflicts.
   A round you revert, or undo in a merge, still counts as brought; to get it back, revert the revert.

**A reviewer**

1. `tools/clean/clean review <pr>` prints `~/skyrim-clean/pr-<pr>-<sha>`. The change is
   `git diff HEAD^ HEAD` there. Put what the reviewer needs from the PR's text in the brief.
2. Post its verdict yourself: `ship-review <head sha> ship by #<the reviewer's id>`.
   A new push needs a new `clean review`.

Remove an export with `rm -rf` when its PR has merged.

**It refuses** a listed file that sits under or names an `oracle/` path, carries the DIRTY-SIDE
marker or is not a regular file; a PR or an author's change outside the list. `clean check` runs the first
part over HEAD as a gate, so such a line fails before it merges. A PR whose merge base predates a
fix needs `main` merged into it first. The list is at the top of `clean`; widening it is a decision
for the dirty side, file by file.

**It does not** stop an agent that opens the `world` clone, GitHub or `~/skyrim-data-extracted/traces`
on purpose.
