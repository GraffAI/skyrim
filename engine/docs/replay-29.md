# The twenty-ninth pass: `align` in the engine (GUESS 67)

006 M78. `replay-25.md`'s candidate `align` is now in `engine/src/graph.ts` as GUESS 67, the rule
as judged: the locked bar said "adopt" on six held-out traces (`replay-27.md` "The locked bar on the
six"). The rule and its limits are in `engine/README.md` "Guessed semantics" 67; the rule exactly and
the jump in phase are in `replay-25.md`. No rule was added, widened or narrowed here.

All 25 traces are used ones. The before-and-after figures below say what the change does to the
engine; they are not a new test of it.

## Reproducing the test

`bar.ts` judged `align` as a patch on an engine without it. That patch no longer applies, so
`replay-25.md`'s bar and `replay-27.md`'s results can be reproduced at `7e21bfdd`
(`tools/slice/README.md`).

## Before and after

Old is the engine with GUESS 66 (`replay-28.md`) and without GUESS 67, new is with both. All 25
traces.

- **Events and variables** are from `engine/src/replay-all.ts`: events other than `Foot*` as same
  frame / engine / trace, variables as ok / wrong. They, and the number of event names that differ,
  are **the same old and new on every trace, plain and full**, so each is given once.
- **Steps** are the trace's `FootLeft` and `FootRight`, scored by `tools/slice/heldout.ts score`
  before GUESS 66 was in the engine (with it, every trace's same-frame `Foot*` figures are unchanged):
  how many have an engine step on the frame / within 1 / 2 / 4 frames. **Plain figures are the same
  old and new**: without the animation data there are no `FootLeft` places to turn onto. Bold: a fall.

| trace | events, plain | events, full | vars, plain | vars, full | steps | plain | full old | full new |
|---|---|---|---|---|---|---|---|---|
| `02b0e384` | 163/163/164 | 163/163/164 | 449/0 | 449/0 | 273 | 0 / 0 / 0 / 0 | 9 / 50 / 223 / 263 | **0** / **38** / 228 / 272 |
| `07910b98` | 8/12/157 | 154/154/157 | 49/220 | 127/133 | 5 | 0 / 0 / 1 / 1 | 0 / 0 / 1 / 1 | 0 / 0 / 1 / 1 |
| `42e6dc52` | 90/90/90 | 90/90/90 | 200/0 | 200/0 | 118 | 0 / 0 / 0 / 0 | 14 / 25 / 32 / 32 | **3** / 32 / 101 / 116 |
| `44ae2707` | 35/53/182 | 180/182/182 | 361/118 | 425/0 | 275 | 0 / 7 / 20 / 24 | 1 / 75 / 157 / 195 | 2 / 107 / 266 / 270 |
| `4df1f645` | 9/9/54 | 53/53/54 | 144/64 | 179/27 | 4 | 0 / 1 / 2 / 2 | 0 / 2 / 3 / 3 | 0 / 2 / 3 / 3 |
| `58f6fdb4` | 65/65/103 | 103/103/103 | 230/26 | 248/0 | 43 | 0 / 3 / 8 / 9 | 0 / 11 / 41 / 41 | 0 / 11 / 41 / 41 |
| `62086fda` | 146/164/295 | 289/291/295 | 736/138 | 807/0 | 89 | 2 / 11 / 23 / 23 | 1 / 13 / 72 / 77 | 1 / 13 / 72 / 77 |
| `7313f2cc` | 21/21/297 | 295/295/297 | 97/849 | 667/275 | 28 | 0 / 1 / 4 / 4 | 3 / 17 / 26 / 26 | 3 / 17 / 26 / 26 |
| `82423f40` | 36/38/117 | 115/115/117 | 367/106 | 428/38 | 5 | 3 / 3 / 5 / 5 | 2 / 3 / 5 / 5 | 2 / 3 / 5 / 5 |
| `87c29735` | 80/84/288 | 280/284/288 | 292/138 | 420/8 | 57 | 8 / 10 / 13 / 14 | 23 / 38 / 51 / 53 | 23 / 38 / 51 / 53 |
| `8b84f0f0` | 29/29/76 | 75/76/76 | 167/34 | 189/0 | 108 | 1 / 4 / 11 / 13 | 3 / 55 / 85 / 92 | 9 / 66 / 102 / 104 |
| `91a8322e` | 37/39/215 | 212/214/215 | 357/141 | 453/33 | 101 | 0 / 0 / 6 / 7 | 2 / 10 / 31 / 38 | 2 / 23 / 71 / 88 |
| `9c127790` | 27/27/625 | 609/619/625 | 321/1476 | 1360/432 | 50 | 1 / 4 / 10 / 10 | 3 / 30 / 46 / 46 | 3 / 30 / 46 / 46 |
| `9dfe1c91` | 30/30/32 | 31/32/32 | 50/0 | 50/0 | 45 | 0 / 0 / 0 / 0 | 0 / 4 / 25 / 27 | 0 / 7 / 45 / 45 |
| `9e334864` | 19/19/65 | 65/65/65 | 40/19 | 58/0 | 9 | 0 / 0 / 0 / 0 | 0 / 0 / 2 / 4 | 0 / 1 / 5 / 9 |
| `9fd281bb` | 8/8/118 | 116/116/118 | 33/75 | 107/0 | 4 | 0 / 0 / 1 / 1 | 1 / 3 / 4 / 4 | 1 / 3 / 4 / 4 |
| `bac6f175` | 40/43/63 | 51/55/63 | 144/2 | 144/2 | 20 | 0 / 0 / 0 / 0 | 3 / 8 / 18 / 20 | 3 / 8 / 18 / 20 |
| `c235c28d` | 8/8/121 | 120/121/121 | 3/31 | 34/0 | 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| `c314eabc` | 29/39/198 | 198/198/198 | 282/100 | 350/0 | 227 | 1 / 5 / 18 / 22 | 1 / 51 / 137 / 146 | 1 / 65 / 213 / 224 |
| `c9b20381` | 51/51/96 | 88/88/96 | 165/15 | 180/0 | 57 | 1 / 1 / 1 / 1 | 13 / 19 / 47 / 56 | 13 / 19 / 47 / 56 |
| `cc37eda7` | 61/61/92 | 92/92/92 | 183/18 | 197/0 | 107 | 0 / 0 / 2 / 2 | 1 / 20 / 26 / 43 | 1 / 39 / 107 / 107 |
| `d4028199` | 9/9/186 | 186/186/186 | 14/56 | 69/0 | 3 | 0 / 0 / 1 / 1 | 0 / 1 / 3 / 3 | 0 / 1 / 3 / 3 |
| `d5a5cf50` | 18/21/172 | 170/170/172 | 479/176 | 579/64 | 22 | 2 / 3 / 6 / 7 | 2 / 5 / 15 / 21 | 2 / 5 / 15 / 21 |
| `f88384db` | 38/44/116 | 114/118/116 | 363/119 | 454/19 | 20 | 2 / 3 / 4 / 5 | 2 / 7 / 11 / 19 | 2 / 7 / 11 / 19 |
| `fa30b3ff` | 8/8/93 | 93/93/93 | 3/28 | 31/0 | 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| total | 1065/1135/4015 | 3942/3973/4015 | 5529/3949 | 8205/1031 | 1670 | 21 / 56 / 136 / 151 | 84 / 447 / 1061 / 1215 | 71 / 535 / 1481 / 1610 |

`replay-all.ts` counts every `Foot*` name, sprint steps and scuffs included: same-frame 215 to 202
in full mode (the same 13 as above), 24 either way in plain. Of the 298 walks with a median, those
reading -3 to 0 frames go from 229 to 290. The other measures of `heldout.ts` that do not count
footsteps (action inputs, attacks, walk timers, holds, episodes) were equal old and new in plain and
full; its rule alternatives were not compared. Those too were taken before GUESS 66.

## What falls

Only full-mode footsteps, on the frame (84 to 71) and, on one trace, within 1 (`02b0e384`, 50 to
38). No trace falls within 2 or 4 frames.

All the on-frame losses are on walks between two directions that the old engine placed later than
walks usually sit. Walks run about 2 frames early here: 27 of `02b0e384`'s 29 one-child walks, which
GUESS 67 does not touch, have a median of -2.

| trace, walk from | on the frame, old to new | median, old to new |
|---|---|---|
| `02b0e384` 9215 | 2 to 0 | -1 to -2 |
| `02b0e384` 11095 | 7 to 0 | 0 to -2 |
| `42e6dc52` 3357 | 1 to 0 | -1 to -2 |
| `42e6dc52` 3588 | 2 to 0 | -1 to -3 |
| `42e6dc52` 6917 | 2 to 0 | 0 to -2 |
| `42e6dc52` 7148 | 9 to 0 | 0 to -2 |
| `cc37eda7` 3497 | 1 to 0 | 1 to -1 |

The old places were 1 to 3 frames later than usual, which made up for the lateness, so those steps
landed on the trace's frame. These are the seven walks `replay-25.md` "T1" found losing under `wrap`
(its eighth, `8b84f0f0` 2647, loses nothing here). `cc37eda7` gains one on another walk, so its total
does not move.

Within 1, walk by walk: `02b0e384` 9215 and 11095 (medians -1 and 0 to -2) make that trace's fall.
`42e6dc52` 3357, 3588, 6917 and 7148, `cc37eda7` 3497 and `8b84f0f0` 5317 also lose steps within 1,
while their traces' totals rise. Within 2, four walks lose steps, their traces' totals rising too:
`02b0e384` 9215 (9 to 5) and `42e6dc52` 3357 (3 to 2), 3588 (15 to 6) and 7148 (10 to 6). No walk
loses within 4. `42e6dc52` 3588 ends at -3, a frame earlier than usual. The cause of the lateness is
not found (`replay-25.md` "T2").

## Checks

With GUESS 66 and 67 both in, the engine and model test suites pass (107 and 10 tests, none skipped)
and `model/gen/generate.ts --check` is clean. No type check was run.
