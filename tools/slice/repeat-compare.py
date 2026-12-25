"""replay-37: applies the page's choice rule to `repeat-run.sh`'s reports.

    python3 -I tools/slice/repeat-compare.py <dir> [trace-dir]

Reads reports with `self-compare.py`'s own functions, which never print a report line. Prints names,
sources, counts and frame numbers only; of a trace it reads output event names (I152).
"""
import collections
import glob
import importlib.util
import json
import os
import sys

VARIANTS = ("today", "every", "notify")
spec = importlib.util.spec_from_file_location("base", os.path.join(os.path.dirname(os.path.abspath(__file__)), "self-compare.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)


def decide(full, same_by_trace):
    """The page's rule on the pooled full-mode counts. `same_by_trace`: `every` and `notify` have
    the same counts in every trace's full report."""
    keys = set().union(*full.values())
    feet = [k for k in keys if k[1] in base.FEET]
    names = [k for k in keys if k[1] not in base.FEET]

    def beats(a, b):
        worse, better = base.compare(full[a], full[b], names)
        return not worse and bool(better)

    for v in ("every", "notify"):
        if base.compare(full[v], full["today"], feet)[0]:
            return "none: @skyrim decides", f"footsteps are worse under {v}"
    winners = [v for v in ("notify", "every") if beats(v, "today")]
    if not winners:
        return "today", "neither variant beats today"
    if len(winners) == 1:
        return winners[0], "the only one that beats today"
    if any(full["every"].get(k, (0, 0)) != full["notify"].get(k, (0, 0)) for k in feet):
        return "none: @skyrim decides", "both beat today and differ in footsteps"
    if beats("every", "notify"):
        return "every", "both beat today and it beats notify"
    if beats("notify", "every"):
        return "notify", "both beat today and it beats every"
    if all(full["every"].get(k, (0, 0)) == full["notify"].get(k, (0, 0)) for k in names):
        if same_by_trace:
            return "notify", "both beat today with the same counts: the traces do not tell them apart"
        return "none: @skyrim decides", "both beat today with the same sums but not the same counts trace by trace"
    return "none: @skyrim decides", "both beat today and each is better somewhere"


def outputs(traces):
    """{(sha, frame, folded name): how often the trace has it there}."""
    out = collections.Counter()
    for path in glob.glob(os.path.join(traces, "*.jsonl")):
        sha = os.path.basename(path)[:8]
        with open(path) as f:
            for line in f:
                r = json.loads(line)
                if r["k"] == "out.evt":
                    out[(sha, r["f"], r["n"].casefold())] += 1
    return out


def repeats(d, variant):
    for path in sorted(glob.glob(os.path.join(d, f"log-{variant}", "repeats.*.jsonl"))):
        _, sha, mode, _ = os.path.basename(path).split(".")
        with open(path) as f:
            for line in f:
                yield sha, mode, json.loads(line)


def main(d, traces):
    reports = {v: base.load(d, v) for v in VARIANTS}
    missing = [v for v in VARIANTS if reports[v] is None]
    if missing:
        print("no choice: reports missing or unfinished for " + ", ".join(missing))
        return 1
    if any(set(reports[v]) != set(reports["today"]) for v in VARIANTS):
        print("no choice: the variants' reports are not of the same traces")
        return 1
    totals = {v: base.pooled(reports[v]) for v in VARIANTS}
    for mode in ("full", "plain"):
        for a, b in (("every", "today"), ("notify", "today"), ("every", "notify")):
            keys = sorted(set(totals[a][mode]) | set(totals[b][mode]))
            worse, better = base.compare(totals[a][mode], totals[b][mode], keys)
            print(f"== {mode}: {a} against {b}: worse on {len(worse)}, better on {len(better)}")
            for key in worse + better:
                (am, ae), (bm, be) = totals[a][mode].get(key, (0, 0)), totals[b][mode].get(key, (0, 0))
                print(f"  {'worse' if key in worse else 'better'} {key[0]} {key[1]}: matches {bm} -> {am}, errors {be} -> {ae}")
    print("== names that lose in one trace's report against today (a gain elsewhere does not hide them)")
    for v in ("every", "notify"):
        for name in sorted(reports["today"]):
            keys = set(reports["today"][name]) | set(reports[v][name])
            for key in sorted(base.compare(reports[v][name], reports["today"][name], keys)[0]):
                print(f"  {v} {name} {key[0]} {key[1]}")
    print("== frames that differ from today (trace, mode, frame, name)")
    for v in ("every", "notify"):
        for mode in ("full", "plain"):
            for sha in sorted({n.split(".")[0] for n in reports["today"]}):
                old, new = base.frames(d, "today", sha, mode), base.frames(d, v, sha, mode)
                for f in sorted(set(old) | set(new)):
                    a, b = old.get(f, ({}, {})), new.get(f, ({}, {}))
                    for i, kind, none in ((0, "event", (0, 0)), (1, "variable", "not written")):
                        for name in sorted(set(a[i]) | set(b[i])):
                            was, now = a[i].get(name, none), b[i].get(name, none)
                            if was != now:
                                # an event: (instances in the trace, in the engine); a variable: matched
                                print(f"  {v} {sha} {mode} {f} {kind} {name}: {was} -> {now}")
    have = outputs(traces)
    print("== every repeat of a name in a step (as the engine raised them)")
    for v in VARIANTS:
        c = collections.Counter()
        for sha, mode, r in repeats(d, v):
            c[(mode, r["name"], "reported" if r["reported"] else "merged", "with payload" if r["payload"] else "no payload")] += 1
        print(f"  {v}:")
        for key, n in sorted(c.items()):
            print(f"    {n} x {' | '.join(key)}")
    print("== repeats with a payload: sources, and how often the trace has the name on that frame")
    for v in VARIANTS:
        print(f"  {v}:")
        for sha, mode, r in repeats(d, v):
            if not r["payload"]:
                continue
            n = have[(sha, r["f"], r["name"].casefold())]
            print(f"    {sha} {mode} {r['f']} {r['name']}: {'reported' if r['reported'] else 'merged'}, trace has {n}, "
                  f"{'same' if r['samePayload'] else 'other'} payload, {'in an input' if r['inInput'] else 'in the step'} | "
                  f"{r['first']} + {r['repeat']}")
    print("== evidence against: reported repeats on a frame where the trace has the name fewer than twice")
    for v in ("every", "notify"):
        for mode in ("full", "plain"):
            bad = sorted({(sha, r["f"], r["name"]) for sha, m, r in repeats(d, v)
                          if m == mode and r["reported"] and have[(sha, r["f"], r["name"].casefold())] < 2})
            print(f"  {v} {mode}: {len(bad)}")
            for sha, f, name in bad:
                print(f"    {sha} {f} {name}")
    same = all(reports["every"][n] == reports["notify"][n] for n in reports["every"] if n.endswith(".full"))
    choice, why = decide({v: totals[v]["full"] for v in VARIANTS}, same)
    print(f"== choice: {choice} ({why})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/skyrim-data-extracted/clean")))
