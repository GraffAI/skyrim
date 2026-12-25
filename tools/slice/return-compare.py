"""replay-40: applies the page's choice rule to `return-run.sh`'s reports.

    python3 -I tools/slice/return-compare.py <dir>
    python3 -I tools/slice/return-compare.py --traces

Reads reports with `self-compare.py`'s own functions, which never print a report line. Prints names,
counts and frame numbers only (I152).
"""
import importlib.util
import os
import sys

VARIANTS = ("today", "drop", "wrap", "restart")
# the 29 recordings of replay-40, all used
TRACES = """02b0e384 07910b98 13a267cc 42e6dc52 44ae2707 4df1f645 5441c0d4 58f6fdb4 62086fda 7313f2cc
796fef31 7b037aef 82423f40 87c29735 8b84f0f0 91a8322e 9c127790 9dfe1c91 9e334864 9fd281bb
bac6f175 c235c28d c314eabc c9b20381 cc37eda7 d4028199 d5a5cf50 f88384db fa30b3ff""".split()
spec = importlib.util.spec_from_file_location("base", os.path.join(os.path.dirname(os.path.abspath(__file__)), "self-compare.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
base.TRACES = len(TRACES)


def decide(full):
    """The page's rule on the pooled full-mode counts."""
    keys = set().union(*full.values())
    feet = [k for k in keys if k[1] in base.FEET]
    names = [k for k in keys if k[1] not in base.FEET]

    def beats(a, b):
        worse, better = base.compare(full[a], full[b], names)
        return not worse and bool(better)

    winners = [v for v in ("wrap", "restart", "drop") if beats(v, "today")]
    if not winners:
        return "today", "no variant beats today"
    worse_feet = [v for v in winners if base.compare(full[v], full["today"], feet)[0]]
    if worse_feet:
        return "none: @skyrim decides", "footsteps are worse under " + ", ".join(worse_feet)
    top = [v for v in winners if all(beats(v, o) for o in winners if o != v)]
    if top:
        return top[0], "it beats today" + (" and every other variant that does" if len(winners) > 1 else "")
    return "none: @skyrim decides", ", ".join(winners) + " beat today and none beats the others"


def main(d):
    reports = {v: base.load(d, v) for v in VARIANTS}
    missing = [v for v in VARIANTS if reports[v] is None]
    if missing:
        print("no choice: reports missing or unfinished for " + ", ".join(missing))
        return 1
    wanted = {f"{t}.{m}" for t in TRACES for m in ("full", "plain")}
    if any(set(reports[v]) != wanted for v in VARIANTS):
        print("no choice: the reports are not of the page's 29 traces")
        return 1
    totals = {v: base.pooled(reports[v]) for v in VARIANTS}
    for mode in ("full", "plain"):
        for a, b in (("drop", "today"), ("wrap", "today"), ("restart", "today"), ("wrap", "restart"), ("wrap", "drop")):
            keys = sorted(set(totals[a][mode]) | set(totals[b][mode]))
            worse, better = base.compare(totals[a][mode], totals[b][mode], keys)
            print(f"== {mode}: {a} against {b}: worse on {len(worse)}, better on {len(better)}")
            for key in worse + better:
                (am, ae), (bm, be) = totals[a][mode].get(key, (0, 0)), totals[b][mode].get(key, (0, 0))
                print(f"  {'worse' if key in worse else 'better'} {key[0]} {key[1]}: matches {bm} -> {am}, errors {be} -> {ae}")
    print("== losses against today in one trace (variant, trace, mode, name: matches, errors)")
    for v in VARIANTS[1:]:
        for name in sorted(wanted):
            a, b = reports[v][name], reports["today"][name]
            for key in base.compare(a, b, sorted(set(a) | set(b)))[0]:
                (am, ae), (bm, be) = a.get(key, (0, 0)), b.get(key, (0, 0))
                print(f"  {v} {name} {key[0]} {key[1]}: matches {bm} -> {am}, errors {be} -> {ae}")
    print("== frames that differ from today (variant, trace, mode, frame, name)")
    for v in VARIANTS[1:]:
        for mode in ("full", "plain"):
            for sha in TRACES:
                old, new = base.frames(d, "today", sha, mode), base.frames(d, v, sha, mode)
                for f in sorted(set(old) | set(new)):
                    a, b = old.get(f, ({}, {})), new.get(f, ({}, {}))
                    for name in sorted({k for i in (0, 1) for k in set(a[i]) | set(b[i]) if a[i].get(k) != b[i].get(k)}):
                        # an event: (instances in the trace, in the engine); a variable: whether it matched
                        was = (a[0].get(name, (0, 0)), a[1].get(name, "not written"))
                        now = (b[0].get(name, (0, 0)), b[1].get(name, "not written"))
                        if was[0] != now[0]:
                            print(f"  {v} {sha} {mode} {f} event {name}: {was[0]} -> {now[0]}")
                        if was[1] != now[1]:
                            print(f"  {v} {sha} {mode} {f} variable {name}: match {was[1]} -> {now[1]}")
    choice, why = decide({v: totals[v]["full"] for v in VARIANTS})
    print(f"== choice: {choice} ({why})")
    return 0


if __name__ == "__main__":
    if sys.argv[1] == "--traces":
        print(" ".join(TRACES))
        sys.exit(0)
    sys.exit(main(sys.argv[1]))
