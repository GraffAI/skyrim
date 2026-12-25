"""replay-35: applies the page's choice rule to `nested-run.sh`'s reports.

    python3 -I tools/slice/nested-compare.py <dir> [trace-dir]

Reads reports with `self-compare.py`'s own functions, which never print a report line. Prints names,
counts and frame numbers only (I152); of a trace it reads the inputs' accepted marks.
"""
import collections
import glob
import importlib.util
import json
import os
import sys

VARIANTS = ("today", "change")
spec = importlib.util.spec_from_file_location("base", os.path.join(os.path.dirname(os.path.abspath(__file__)), "self-compare.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)


def decide(full):
    """The page's rule on the pooled full-mode counts of both variants."""
    keys = set(full["today"]) | set(full["change"])
    feet = [k for k in keys if k[1] in base.FEET]
    names = [k for k in keys if k[1] not in base.FEET]
    if base.compare(full["change"], full["today"], feet)[0]:
        return "none: @skyrim decides", "footsteps are worse under the change"
    worse, better = base.compare(full["change"], full["today"], names)
    if worse:
        return "today", f"the change is worse on {len(worse)} names"
    if better:
        return "change", f"worse on none, better on {len(better)}"
    return "today", "no name is better"


def accepted(traces):
    """{(sha, frame, index in frame): the input's accepted mark}."""
    out = {}
    for path in glob.glob(os.path.join(traces, "*.jsonl")):
        sha, seen = os.path.basename(path)[:8], collections.Counter()
        with open(path) as f:
            for line in f:
                r = json.loads(line)
                if r["k"] == "in.evt":
                    out[(sha, r["f"], seen[r["f"]])] = (r["n"], r["ok"])
                    seen[r["f"]] += 1
    return out


def refusals(d, variant):
    for path in sorted(glob.glob(os.path.join(d, f"log-{variant}", "refused.*.jsonl"))):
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
    if set(reports["today"]) != set(reports["change"]):
        print("no choice: the variants' reports are not of the same traces")
        return 1
    totals = {v: base.pooled(reports[v]) for v in VARIANTS}
    for mode in ("full", "plain"):
        keys = sorted(set(totals["today"][mode]) | set(totals["change"][mode]))
        worse, better = base.compare(totals["change"][mode], totals["today"][mode], keys)
        print(f"== {mode}: change against today: worse on {len(worse)}, better on {len(better)}")
        for key in worse + better:
            (am, ae), (bm, be) = totals["change"][mode].get(key, (0, 0)), totals["today"][mode].get(key, (0, 0))
            print(f"  {'worse' if key in worse else 'better'} {key[0]} {key[1]}: matches {bm} -> {am}, errors {be} -> {ae}")
    print("== names that lose in one trace's report (a gain elsewhere does not hide them)")
    for name in sorted(reports["today"]):
        keys = set(reports["today"][name]) | set(reports["change"][name])
        for key in sorted(base.compare(reports["change"][name], reports["today"][name], keys)[0]):
            print(f"  {name} {key[0]} {key[1]}")
    print("== frames that differ (trace, mode, frame, name)")
    for mode in ("full", "plain"):
        for sha in sorted({n.split(".")[0] for n in reports["today"]}):
            old, new = base.frames(d, "today", sha, mode), base.frames(d, "change", sha, mode)
            for f in sorted(set(old) | set(new)):
                a, b = old.get(f, ({}, {})), new.get(f, ({}, {}))
                for i, kind, none in ((0, "event", (0, 0)), (1, "variable", "not written")):
                    for name in sorted(set(a[i]) | set(b[i])):
                        was, now = a[i].get(name, none), b[i].get(name, none)
                        if was != now:
                            # an event: (instances in the trace, in the engine); a variable: matched
                            print(f"  {sha} {mode} {f} {kind} {name}: {was} -> {now}")
    print("== transitions from another nested state, or an unknown one")
    for v in VARIANTS:
        c = collections.Counter()
        for sha, mode, r in refusals(d, v):
            found = "unknown (flag not read)" if r["found"] is None else str(r["found"])
            then = "-" if v == "today" else (" ".join(r["then"]) or "nothing")
            source = "input" if r["i"] >= 0 else "raised"
            c[(mode, source, r["event"], f"{r['machine']}/{r['state']}>{r['to']}", f"wanted {r['wanted']} found {found}",
               f"would be {r['would']}", f"then took: {then}")] += 1
        print(f"  {v}:")
        for key, n in sorted(c.items()):
            print(f"    {n} x {' | '.join(key)}")
    print("== recorded inputs the change refused a transition for, against the trace's mark")
    marks = accepted(traces)
    for mode in ("full", "plain"):
        inputs = {}
        for sha, m, r in refusals(d, "change"):
            if m == mode and r["i"] >= 0 and r["found"] is not None:
                key = (sha, r["f"], r["i"])
                changed = inputs.get(key, (False,))[0] or r["would"] != "passed over anyway"
                inputs[key] = (changed, bool(r["any"]))
        table, against = collections.Counter(), []
        for key, (changed, took) in sorted(inputs.items()):
            name, ok = marks[key]
            agree = took == ok
            table[(name, "changes something" if changed else "passed over anyway", "accepted" if ok else "refused",
                   "something took it" if took else "nothing took it", "agrees" if agree else "disagrees")] += 1
            if not agree:
                against.append(f"{key[0]} {key[1]} {name}")
        print(f"  {mode}: {len(inputs)} inputs, {len(inputs) - len(against)} agree, {len(against)} disagree")
        for row, n in sorted(table.items()):
            print(f"    {n} x {' | '.join(row)}")
        for line in against:
            print(f"    disagrees: {line}")
    choice, why = decide({v: totals[v]["full"] for v in VARIANTS})
    print(f"== choice: {choice} ({why})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/skyrim-data-extracted/clean")))
