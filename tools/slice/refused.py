"""replay-30: predicts every `in.evt`'s `ok` in the traces from event names alone.

    python3 -I tools/slice/refused.py [--ablate] [trace-dir]

`--ablate` scores the rule again with one part switched off at a time.

Not the engine: a few hand-written states, each standing for a part of the stock graph
(replay-30 "The candidate rule"). State changes only on inputs the script itself predicts
accepted, and on the trace's own `out.evt` (which the engine would have to produce). Prints
counts and frame numbers only (I152).
"""
import collections
import glob
import json
import os
import sys

args = [a for a in sys.argv[1:] if a != "--ablate"]
TRACES = args[0] if args else os.path.expanduser("~/skyrim-data-extracted/clean")

# Blend durations as the engine reads them: the root file's initial values win (GUESS 21): the state
# left by moveStart/moveStop stays active that long.
START_BLEND, STOP_BLEND = 0.3, 0.3
SLACK = 1 / 60  # one frame

ATTACK_STATES = ("R", "L", "LH", "P")
NEXT = {"R": {"attackStart": "L", "attackStartLeftHand": "LH"},
        "L": {"attackStart": "R", "attackStartLeftHand": "LH"},
        "LH": {"attackStart": "R", "attackStartLeftHand": "LH"}}
TRIGGER = {"R": "weaponSwing", "L": "weaponSwing", "LH": "weaponLeftSwing"}
INITIATE = {"R": "AttackWinStart", "L": "AttackWinStartLeft", "LH": "AttackWinStartLeft"}
END = {"R": "AttackWinEnd", "L": "AttackWinEndLeft", "LH": "AttackWinEndLeft"}
# root states entered by a wildcard without the self-transition flag
ROOT_TARGET = {"SwimStart": "swim", "JumpFall": "fall", "JumpFallDirectional": "falldir",
               "JumpLand": "land", "JumpLandDirectional": "landdir"}
NO_SWIM_LISTENER = ("attack", "blockStart", "Sprint", "Sneak", "Turn", "turnStop")


# parts of the rule; --ablate switches them off one at a time
PARTS = ("self wildcard", "listener", "interval", "held", "blend", "restart")
on = set(PARTS)


class State:
    def __init__(self):
        self.root = "default"
        self.moving = False
        self.moved_at = -99.0
        self.attack = None  # "R", "L", "LH", "P", "block", "bash", "bashpower"
        self.enter(None)

    def enter(self, attack):
        self.attack = attack
        self.trigger_open = self.window_open = False
        self.held = None  # (next state, event name)

    def since_move_change(self, t):
        return t - self.moved_at


def predict(s, name, t):
    """(accepted, why refused)"""
    if "self wildcard" in on and ROOT_TARGET.get(name) == s.root:
        return False, "self wildcard without the flag"
    if "listener" not in on:
        if s.attack in ("R", "L", "LH") and (name in NEXT["R"] or name == "blockStart"):
            return interval(s, name)
        return True, ""
    blend = SLACK if "blend" in on else -1.0
    if name.startswith("Cyclic"):
        ok = (s.moving or s.attack in ATTACK_STATES
              or ("blend" in on and s.since_move_change(t) <= STOP_BLEND + blend))
        return ok, "no active listener"
    if s.root == "swim" and name.startswith(NO_SWIM_LISTENER):
        return False, "no active listener"
    if name.startswith(("Turn", "turn")):
        return (not s.moving or ("blend" in on and s.since_move_change(t) <= START_BLEND + blend)), "no active listener"
    if name == "attackRelease":
        # only the intro state of a normal attack listens, and only in its initiate interval,
        # which no attack of the 25 traces opens
        return False, "no active listener or initiate interval closed"
    if name == "bashRelease":
        return s.attack == "bash", "no active listener"
    if name in ("moveStart", "moveStop", "SprintStop"):
        return s.attack not in ATTACK_STATES, "no active listener"
    if s.attack in ("R", "L", "LH"):
        if name == "blockStart" and s.attack == "LH":
            return False, "no active listener"
        if name in NEXT["R"] or name == "blockStart":
            return interval(s, name)
        if name.startswith("attackPower"):
            return name.endswith("LeftHand") == (s.attack == "LH"), "no active listener"
    if s.attack == "P" and name.startswith("attack"):
        return False, "no active listener"
    return True, ""


def interval(s, name):
    """A transition out of a normal attack state: its trigger interval (blockStart's is the
    attack window, the next swing's opens at the swing), and the hold."""
    if "interval" in on and not (s.window_open if name == "blockStart" else s.trigger_open):
        return False, "trigger interval closed"
    if "held" in on and s.held and s.held[1] == name:
        return False, "the same transition is already held"
    return True, ""


def apply(s, name, t):
    """State change of an input the rule accepts."""
    if name in ROOT_TARGET:
        s.root = ROOT_TARGET[name]
        s.enter(None)
    elif name in ("JumpStandingStart", "JumpDirectionalStart"):
        s.root = "jump"
        s.enter(None)
    elif name == "swimStop":
        s.root = "default"
    elif name in ("moveStart", "moveStop"):
        s.moving = name == "moveStart"
        s.moved_at = t
    elif s.attack in ("R", "L", "LH") and name in NEXT["R"]:
        nxt = NEXT[s.attack][name]
        if s.window_open:
            s.enter(nxt)
        else:
            s.held = (nxt, name)
    elif name == "blockStart":
        s.enter("block")
    elif name == "bashStart":
        s.enter("bash")
    elif name == "bashPowerStart":
        s.enter("bashpower")
    elif name.startswith("attack"):
        s.enter("P" if name.startswith("attackPower") else "LH" if name.endswith("LeftHand") else "R")
    elif name in ("blockStop", "Unequip", "WeapEquip"):
        s.enter(None)


def output(s, name):
    """State change of an event the graph raised."""
    if name in ("JumpFall", "JumpFallDirectional"):
        s.root = ROOT_TARGET[name]
    elif name == "JumpLandEnd":
        s.root = "default"
    if name == "attackStop":
        s.enter(None)
        if "restart" in on:  # leaving the attack, locomotion starts in its standing state
            s.moving = False
    if s.attack in ("R", "L", "LH"):
        if name == TRIGGER[s.attack]:
            s.trigger_open = True
        if name == INITIATE[s.attack]:
            s.window_open = True
        if name == END[s.attack]:
            s.trigger_open = s.window_open = False
        if s.held and s.window_open:
            s.enter(s.held[0])


def score():
    counts = collections.Counter()  # (event, ok, predicted, why)
    wrong = []
    traces = sorted(glob.glob(os.path.join(TRACES, "*.jsonl")))
    for path in traces:
        frames = collections.defaultdict(list)
        with open(path) as f:
            for line in f:
                r = json.loads(line)
                if r["k"] in ("dt", "in.evt", "out.evt"):
                    frames[r["f"]].append(r)
        s, t = State(), 0.0
        for f in sorted(frames):
            for r in frames[f]:
                if r["k"] == "dt":
                    t += r["dt"]
            for r in frames[f]:
                if r["k"] == "in.evt":
                    ok, why = predict(s, r["n"], t)
                    counts[(r["n"], r["ok"], ok, "" if ok else why)] += 1
                    if ok != r["ok"]:
                        wrong.append((os.path.basename(path)[:8], f, r["n"], r["ok"]))
                    if ok:
                        apply(s, r["n"], t)
            for r in frames[f]:
                if r["k"] == "out.evt":
                    output(s, r["n"])
    return counts, wrong


def totals(counts):
    total = collections.Counter()
    for (name, ok, pred, why), n in counts.items():
        total[(ok, pred)] += n
    return total


counts, wrong = score()
traces = glob.glob(os.path.join(TRACES, "*.jsonl"))
total = totals(counts)
print(f"traces {len(traces)}; inputs {sum(total.values())}")
print(f"refused, predicted refused {total[(False, False)]}; refused, predicted accepted {total[(False, True)]}")
print(f"accepted, predicted refused {total[(True, False)]}; accepted, predicted accepted {total[(True, True)]}")
print("\nevent | refused: predicted | missed | accepted | wrongly refused | reasons (refused)")
names = sorted({k[0] for k in counts})
for name in names:
    def n(ok, pred):
        return sum(v for k, v in counts.items() if k[:3] == (name, ok, pred))
    why = collections.Counter()
    for k, v in counts.items():
        if k[0] == name and not k[1] and not k[2]:
            why[k[3]] += v
    print(f"{name} | {n(False, False)} | {n(False, True)} | {n(True, False) + n(True, True)} | "
          f"{n(True, False)} | {dict(why)}")
print("\nmisses (trace, frame, event, recorded ok)")
for w in wrong:
    print(*w)

if "--ablate" in sys.argv:
    print("\nrule | refused explained | refused missed | accepted wrongly refused")
    variants = [("refuse nothing", set()), ("self wildcard alone", {"self wildcard"}), ("all", set(PARTS))]
    variants += [(f"all but {p}", set(PARTS) - {p}) for p in PARTS]
    for label, parts in variants:
        on.clear()
        on.update(parts)
        t = totals(score()[0])
        print(f"{label} | {t[(False, False)]} | {t[(False, True)]} | {t[(True, False)]}")
