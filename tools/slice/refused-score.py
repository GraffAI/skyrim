"""replay-30 run 1: scores the probe's logs against `ok`, as section 7 of `engine/docs/replay-30.md`
fixes it. Counts, names and frame numbers only (I152).

    python3 -I tools/slice/refused-score.py <log-dir> [trace-dir]
"""
import collections
import glob
import json
import os
import sys

WINDOW = 120  # frames before the input's frame
PAIR = 2  # frames within which an engine output and a trace output are the same one
# the rule under test is the probe's `nested`; `rule` is section 4 as first written
TEST, OLD = "nested", "rule"
FAMILIES = ("Cyclic*", "attackRelease", "attack/block/bash", "move/Sprint/Sneak", "Turn", "Jump/Swim",
            "WeapEquip/Unequip")
REQUIRED = FAMILIES[2:5]


def family(name):
    if name == "attackRelease":
        return "attackRelease"
    for fam, starts in (("Cyclic*", ("Cyclic",)), ("attack/block/bash", ("attack", "block", "bash")),
                        ("move/Sprint/Sneak", ("move", "Sprint", "Sneak")), ("Turn", ("Turn", "turn")),
                        ("Jump/Swim", ("Jump", "Swim", "swim")), ("WeapEquip/Unequip", ("WeapEquip", "Unequip"))):
        if name.startswith(starts):
            return fam
    raise SystemExit(f"no family for {name}")


def unpaired(trace, engine):
    """Frames of the non-footstep outputs only one side has."""
    out = []
    for name in set(trace) | set(engine):
        if name.startswith("foot"):
            continue
        left = sorted(engine.get(name, []))
        for f in sorted(trace.get(name, [])):
            near = [g for g in left if abs(g - f) <= PAIR]
            if near:
                left.remove(min(near, key=lambda g: abs(g - f)))
            else:
                out.append(f)
        out += left
    return out


def satisfied(row, key):
    return [w for w in row["why"] if w.get("no") is None and (key == OLD or w.get("nestedOk") is not False)]


def unknown_nested(w, key):
    # the probe leaves `nestedOk` out when it cannot name the nested state
    return key == TEST and "machine" in w and w.get("nestedOk") is None


def classify(row, key, ok, dirty):
    """None where the input counts as predicted right."""
    said = row[key]
    listeners = satisfied(row, key)
    unsure = said and listeners and all(unknown_nested(w, key) for w in listeners)
    if said == ok and not unsure:
        return None
    if dirty:
        return "state"
    if unsure or (not ok and all(w.get("coarse") or w.get("unread") or unknown_nested(w, key) for w in listeners)):
        return "cannot tell"
    return "rule"


def only_rehold(row):
    """The engine only held again what it already held: nothing changed."""
    again = {f"held {w['machine']}" for w in row["why"] if w.get("no") == "already held"}
    acts = [t for t in row["took"] if t.startswith(("taken", "held"))]
    return all(t in again for t in acts)


def verdict(fam, c):
    """c: counts of one family under the rule being judged."""
    if c["rule"]:
        return "against"
    if fam == "attackRelease":
        return "consistent"
    if fam == "WeapEquip/Unequip":
        return "no wrong refusal"
    refused, accepted = c[(False, "n")], c[(True, "n")]
    if (refused and accepted and 10 * c[(False, "right")] >= 9 * refused and 100 * c[(True, "right")] >= 99 * accepted
            and 2 * c[(False, "clean")] >= refused):
        return "for"
    return "undecided"


def outcome(verdicts):
    if "against" in verdicts.values():
        return "against"
    if all(verdicts[f] == "for" for f in REQUIRED):
        return "for"
    return "undecided"


def score(logs, by_sha, mode):
    fams = {k: {f: collections.Counter() for f in FAMILIES} for k in (TEST, OLD)}
    tally = collections.Counter()
    listing, special = [], []
    unjoined = 0
    for sha, path in sorted(by_sha.items()):
        inputs, outs = {}, collections.defaultdict(list)
        seen = collections.Counter()
        with open(path) as f:
            for line in f:
                r = json.loads(line)
                if r["k"] == "in.evt":
                    inputs[(r["f"], seen[r["f"]])] = (r["n"], r["ok"])
                    seen[r["f"]] += 1
                elif r["k"] == "out.evt":
                    outs[r["n"].casefold()].append(r["f"])
        rows, engine = [], collections.defaultdict(list)
        with open(os.path.join(logs, f"{sha}.{mode}.jsonl")) as f:
            for line in f:
                r = json.loads(line)
                if "out" in r:
                    for n in r["out"]:
                        engine[n.casefold()].append(r["f"])
                else:
                    rows.append(r)
        diverged = unpaired(outs, engine)
        taken_refused = []  # frames where the engine took an input the game refused
        joined = 0
        for row in rows:
            name, ok = inputs[(row["f"], row["i"])]
            assert name == row["name"], (sha, row["f"], name, row["name"])
            joined += 1
            f = row["f"]
            # the input's own frame excuses nothing: its own outputs would excuse its verdict
            dirty = any(f - WINDOW <= g < f for g in diverged) or any(f - WINDOW <= g <= f for g in taken_refused)
            own = f in diverged
            took = any(t.startswith(("taken", "held")) for t in row["took"])
            tally[("inputs", ok, dirty)] += 1
            tally[("took", ok, took, any(t.startswith("modifier") for t in row["took"]))] += 1
            for key in (TEST, OLD):
                c = classify(row, key, ok, dirty)
                k = fams[key][family(name)]
                k[(ok, "n")] += 1
                k[(ok, "clean")] += not dirty
                k[(ok, "right")] += c is None
                k[(ok, "clean" if not dirty else "dirty", "right" if c is None else "wrong")] += 1
                if c is not None:
                    k[c] += 1
                    k[(ok, c)] += 1
                    if key == TEST:
                        listing.append((sha, f, name, "recorded", ok, c,
                                        "own-frame difference" if own else "-", row["took"]))
            if sha == "9c127790" and f == 9412 and name == "blockStart":
                special.append(row)
            if not ok and took and not only_rehold(row):
                taken_refused.append(f)
        unjoined += len(inputs) - joined
    return fams, tally, listing, special, unjoined


def report(logs, by_sha, mode):
    fams, tally, listing, special, unjoined = score(logs, by_sha, mode)
    decides = "decides" if mode == "full" else "decides nothing"
    print(f"== {mode} ({decides}): {sum(v for k, v in tally.items() if k[0] == 'inputs')} inputs, {unjoined} not logged")
    for key, label in ((TEST, "rule under test"), (OLD, "rule as first written")):
        print(f"{label}: family | refused: right/all, clean right, clean wrong, dirty right, dirty wrong | "
              f"accepted: the same | refused+accepted class state, cannot tell, rule | verdict")
        verdicts = {}
        for fam in FAMILIES:
            c = fams[key][fam]
            verdicts[fam] = verdict(fam, c)
            sides = []
            for ok in (False, True):
                split = ", ".join(str(c[(ok, a, b)]) for a in ("clean", "dirty") for b in ("right", "wrong"))
                sides.append(f"{c[(ok, 'right')]}/{c[(ok, 'n')]}, {split}")
            classes = "; ".join(f"{c[(ok, 'state')]}, {c[(ok, 'cannot tell')]}, {c[(ok, 'rule')]}" for ok in (False, True))
            print(f"  {fam} | {sides[0]} | {sides[1]} | {classes} | {verdicts[fam]}")
        said = outcome(verdicts) if not unjoined else "none: inputs not logged"
        print(f"  outcome: {said}" + ("" if mode == "full" else " (not the result)"))
    for ok in (False, True):
        print(f"recorded {ok}: clean {tally[('inputs', ok, False)]} of "
              f"{tally[('inputs', ok, False)] + tally[('inputs', ok, True)]}; "
              f"a transition takes or holds it {sum(v for k, v in tally.items() if k[0] == 'took' and k[1] == ok and k[2])}; "
              f"only a modifier {sum(v for k, v in tally.items() if k[0] == 'took' and k[1] == ok and not k[2] and k[3])}")
    print("mismatches of the rule under test (trace, frame, event, ok, class, own frame, what took it):")
    for row in listing:
        print(" ", *row)
    for row in special:
        print("9c127790 9412 blockStart:", json.dumps({k: row[k] for k in ("rule", "nested", "took", "why", "states")}))


def main(logs, traces):
    by_sha = {os.path.basename(p)[:8]: p for p in glob.glob(os.path.join(traces, "*.jsonl"))}
    for mode in ("full", "plain"):
        report(logs, by_sha, mode)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/skyrim-data-extracted/clean"))
