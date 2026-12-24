"""replay-34: applies the page's choice rule to `self-run.sh`'s reports.

    python3 -I tools/slice/self-compare.py <dir>

Prints names, counts, frame numbers and stock blend durations only. A report line holding traced values (the first
difference of a variable) is read for its three numbers and never printed, and neither is a line
that cannot be read (I152).
"""
import collections
import glob
import json
import os
import re
import sys

VARIANTS = ("today", "all", "inputs")
TRACES = 25
FEET = ("FootLeft", "FootRight")
ROW = re.compile(r"^  ([^=@]+?): (\d+) (\d+) (\d+)(?: first(?:-divergence)?@\d+.*)?$")


def read(path):
    """{(kind, name): (matches, errors)} of one report, or None if it is not a finished report."""
    with open(path) as f:
        lines = f.read().split("\n")
    if not any(line.startswith("summary: ") for line in lines):
        return None
    out, kind = {}, None
    for number, line in enumerate(lines, 1):
        if line.startswith("per-"):
            kind = "event" if line.startswith("per-event") else "variable"
        elif not line.startswith("  "):
            kind = None
        elif kind is not None:
            m = ROW.match(line)
            if m is None:
                raise SystemExit(f"unreadable row: {os.path.basename(path)} line {number}")
            a, b, c = int(m[2]), int(m[3]), int(m[4])
            # event: trace, engine, both; variable: frames, matches, mismatches
            out[(kind, m[1])] = (c, a + b - 2 * c) if kind == "event" else (b, c)
    return out


def load(d, variant):
    """Its reports by name, or None unless they are 25 traces, each plain and full, all finished."""
    paths = glob.glob(os.path.join(d, f"out-{variant}", "*.txt"))
    reports = {os.path.basename(p)[:-4]: read(p) for p in paths}
    shas = {name.split(".")[0] for name in reports}
    pairs = {f"{sha}.{mode}" for sha in shas for mode in ("full", "plain") if re.fullmatch("[0-9a-f]{8}", sha)}
    if len(shas) != TRACES or set(reports) != pairs or any(r is None for r in reports.values()):
        return None
    return reports


def pooled(reports):
    totals = {mode: collections.defaultdict(lambda: [0, 0]) for mode in ("full", "plain")}
    for name, r in reports.items():
        for key, (matches, errors) in r.items():
            t = totals[name.split(".")[1]][key]
            t[0] += matches
            t[1] += errors
    return totals


def compare(a, b, names):
    """The names on which a is worse than b, and on which it is better."""
    worse, better = [], []
    for key in names:
        (am, ae), (bm, be) = a.get(key, (0, 0)), b.get(key, (0, 0))
        if ae > be or am < bm:
            worse.append(key)
        elif ae < be or am > bm:
            better.append(key)
    return worse, better


def decide(totals, same_by_trace):
    """The page's rule, on the full mode. Returns the choice and why.

    `same_by_trace`: `all` and `inputs` have the same counts in every trace's full report."""
    full = {v: totals[v]["full"] for v in VARIANTS}
    keys = sorted(set().union(*full.values()))
    names = [k for k in keys if k[1] not in FEET]
    feet = [k for k in keys if k[1] in FEET]

    def beats(a, b):
        worse, better = compare(full[a], full[b], names)
        return not worse and bool(better)

    for a, b in (("all", "today"), ("inputs", "today")):
        if compare(full[a], full[b], feet)[0]:
            return "none: @skyrim decides", f"footsteps are worse under {a} than under {b}"
    winners = [v for v in ("all", "inputs") if beats(v, "today")]
    if not winners:
        return "today", "neither variant beats today"
    if len(winners) == 1:
        return winners[0], "the only one that beats today"
    if any(full["all"].get(k, (0, 0)) != full["inputs"].get(k, (0, 0)) for k in feet):
        return "none: @skyrim decides", "both beat today and differ in footsteps"
    if beats("all", "inputs"):
        return "all", "both beat today and it beats inputs"
    if beats("inputs", "all"):
        return "inputs", "both beat today and it beats all"
    if all(full["all"].get(k, (0, 0)) == full["inputs"].get(k, (0, 0)) for k in names):
        if same_by_trace:
            return "all", "both beat today with the same counts: the traces do not tell them apart"
        return "none: @skyrim decides", "both beat today with the same sums but not the same counts trace by trace"
    return "none: @skyrim decides", "both beat today and each is better somewhere"


def frames(d, variant, sha, mode):
    with open(os.path.join(d, f"log-{variant}", f"frames.{sha}.{mode}.jsonl")) as f:
        out = {}
        for line in f:
            if line.strip():
                r = json.loads(line)
                out[r["f"]] = ({k: tuple(v) for k, v in r["ev"].items() if v != [0, 0]}, r["vars"])
        return out


def main(d):
    reports = {v: load(d, v) for v in VARIANTS}
    missing = [v for v in VARIANTS if reports[v] is None]
    if missing:
        print("no choice: reports missing or unfinished for " + ", ".join(missing))
        return 1
    if any(set(reports[v]) != set(reports["today"]) for v in VARIANTS):
        print("no choice: the variants' reports are not of the same traces")
        return 1
    totals = {v: pooled(reports[v]) for v in VARIANTS}
    for mode in ("full", "plain"):
        for a, b in (("all", "today"), ("inputs", "today"), ("all", "inputs")):
            keys = sorted(set(totals[a][mode]) | set(totals[b][mode]))
            worse, better = compare(totals[a][mode], totals[b][mode], keys)
            print(f"== {mode}: {a} against {b}: worse on {len(worse)}, better on {len(better)}")
            for key in worse + better:
                (am, ae), (bm, be) = totals[a][mode].get(key, (0, 0)), totals[b][mode].get(key, (0, 0))
                print(f"  {'worse' if key in worse else 'better'} {key[0]} {key[1]}: matches {bm} -> {am}, errors {be} -> {ae}")
    print("== frames that differ from today (trace, mode, frame, name)")
    shas = sorted({os.path.basename(p).split(".")[0] for p in glob.glob(os.path.join(d, "out-today", "*.txt"))})
    for v in ("all", "inputs"):
        for mode in ("full", "plain"):
            for sha in shas:
                old, new = frames(d, "today", sha, mode), frames(d, v, sha, mode)
                for f in sorted(set(old) | set(new)):
                    a, b = old.get(f, ({}, {})), new.get(f, ({}, {}))
                    names = sorted({k for i in (0, 1) for k in set(a[i]) | set(b[i]) if a[i].get(k) != b[i].get(k)})
                    for name in names:
                        # an event: (instances in the trace, in the engine); a variable: whether it matched
                        was = (a[0].get(name, (0, 0)), a[1].get(name, "not written"))
                        now = (b[0].get(name, (0, 0)), b[1].get(name, "not written"))
                        if was[0] != now[0]:
                            print(f"  {v} {sha} {mode} {f} event {name}: {was[0]} -> {now[0]}")
                        if was[1] != now[1]:
                            print(f"  {v} {sha} {mode} {f} variable {name}: match {was[1]} -> {now[1]}")
    print("== unflagged wildcards into the current state")
    for v in VARIANTS:
        c = collections.Counter()
        for p in glob.glob(os.path.join(d, f"log-{v}", "self.*.jsonl")):
            with open(p) as f:
                for line in f:
                    r = json.loads(line)
                    if r["what"] == "later":
                        c[(r["mode"], "a later transition of the machine took it", r["event"], r["machine"])] += 1
                        continue
                    stops = (f"exit [{' '.join(r['exit'])}] enter [{' '.join(r['enter'])}] change {r['change']} "
                             f"open intervals {r['open']} held {r['held']} blend {r['blend']} {r['selfMode']}")
                    c[(r["mode"], f"{r['what']} {r['source']}", r["event"], f"{r['machine']}/{r['state']} | {stops}")] += 1
        print(f"  {v}:")
        for key, n in sorted(c.items()):
            print(f"    {n} x {' | '.join(key)}")
    same_by_trace = all(reports["all"][n] == reports["inputs"][n] for n in reports["all"] if n.endswith(".full"))
    choice, why = decide(totals, same_by_trace)
    print(f"== choice: {choice} ({why})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
