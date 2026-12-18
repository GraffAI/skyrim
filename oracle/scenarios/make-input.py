#!/usr/bin/env python3
"""Writes the input scripts of the oracle's scripted scenarios (006 M44 Part 1.5).

    python3 -I oracle/scenarios/make-input.py           # rewrite <scenario>/input.jsonl for each
    python3 -I oracle/scenarios/make-input.py --check   # exit 1 if a file differs from what it would write

The format is ORACLE.md 5.1 with record 006 M44 section 4.1's clarifications: one JSON object per
line, keyed by frame `f` (input polls counted from frame 0, which is `settle` polls after the
load has finished), `k` one of setup, stick, look, button, console, end. `button` ids are the
game's control-map names; `hold` is the number of frames the button stays pressed (a down, then
held frames, then the release `hold` frames after the down). `look` is the player's absolute
heading (`yaw`) and pitch, in radians, written once per line: a turn is a line per frame. A
`stick` stays at its value until the next `stick` line. Lines are written sorted by frame.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = 2 * math.pi


def line(f, k, **kw):
    return {"f": f, "k": k, **kw}


def turn(f0, frames, yaw0, yaw1):
    """A look line per frame from yaw0 to yaw1 (radians, end inclusive), wrapped to [0, 2*pi)."""
    out = []
    for i in range(1, frames + 1):
        y = yaw0 + (yaw1 - yaw0) * i / frames
        out.append(line(f0 + i - 1, "look", yaw=round(y % TAU, 6), pitch=0.0))
    return out


def stick(f, x, y):
    """The left stick ("move"); a "look" stick line is the right stick."""
    return line(f, "stick", id="move", x=x, y=y)


def input_probe():
    """Section 7 step 0: answers three questions with 60 frames each, standing in between."""
    s = [line(0, "setup", settle=60)]
    s += [stick(60, 0.0, 0.5), stick(120, 0.0, 0.0)]  # left stick half forward
    s += [stick(180, 0.0, 1.0), stick(240, 0.0, 0.0)]  # left stick full forward
    s += [line(300, "button", id="Forward", v=1.0), line(360, "button", id="Forward", v=0.0)]  # the keyboard's Forward
    s += turn(420, 60, 0.0, math.pi / 2)  # a written heading, standing: a quarter turn in 1 s
    s += [stick(480, 0.0, 0.5)] + turn(480, 60, math.pi / 2, math.pi) + [stick(540, 0.0, 0.0)]  # and walking
    # the alternative D391 names: the right stick (real look input), standing, then walking
    s += [line(620, "stick", id="look", x=0.5, y=0.0), line(680, "stick", id="look", x=0.0, y=0.0)]
    s += [stick(700, 0.0, 0.5), line(700, "stick", id="look", x=0.5, y=0.0), line(760, "stick", id="look", x=0.0, y=0.0), stick(760, 0.0, 0.0)]
    s += [line(800, "end")]
    return s


def loco_1hm_scripted():
    """Record 006 M44 section 3's human script, as input (frames at about 60 per second)."""
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    # stand 3 s (0-179); walk forward, back, left, right at half stick, 2 s each with 1 s standing after
    for i, (x, y) in enumerate([(0.0, 0.5), (0.0, -0.5), (-0.5, 0.0), (0.5, 0.0)]):
        f = 180 + i * 180
        s += [stick(f, x, y), stick(f + 120, 0.0, 0.0)]
    # run (900) north, the room's long open way, 2 s; then turn 360 degrees one way in 2 s and 360 back
    # in 2 s while running (3 degrees a frame: circles about 220 units across, clear of the pool and
    # the walls the first try found, NOTES/SCENARIO)
    s += [stick(900, 0.0, 1.0)]
    s += turn(1020, 120, 0.0, TAU)
    s += turn(1140, 120, TAU, 0.0)
    # stop (1260); look round 180 degrees standing (the camera turns, the player does not); run back
    # south 100 frames (the player turns to the camera as it starts); stop (1420); look round again
    s += [stick(1260, 0.0, 0.0)] + turn(1260, 60, 0.0, math.pi)
    s += [stick(1320, 0.0, 1.0), stick(1420, 0.0, 0.0)] + turn(1420, 60, math.pi, TAU)
    # sprint 3 s north: run (1500), Sprint held 1530-1709, stop (1740)
    s += [stick(1500, 0.0, 1.0), line(1530, "button", id="Sprint", v=1.0), line(1710, "button", id="Sprint", v=0.0), stick(1740, 0.0, 0.0)]
    # draw the sword, one right light attack from standing (pressed 6 frames), sheathe; stand 3 s; end
    s += [line(1800, "button", id="Ready Weapon", v=1.0, hold=6)]
    s += [line(1920, "button", id="Right Attack/Block", v=1.0, hold=6)]
    s += [line(2100, "button", id="Ready Weapon", v=1.0, hold=6)]
    s += [line(2400, "end")]
    return s


def sneak_turn():
    """Sneak toggled on/off while moving, plus a fast and a slow left turn (skyrim-scenarios-2).

    About 67 s (4020 frames at ~60/s). The Sneak button id and its toggle behaviour (modelled
    on `Ready Weapon`'s toggle) are guesses to verify on the first run (SCENARIO.md). Every
    forward (north) stretch is matched by an equal backpedal (south) before the next action, so
    net north drift returns to ~0 between phases and stays under 400 units at every point
    (reviewer hold #259810's P2; SCENARIO.md's drift table), using the measured speeds: half
    stick ~1.75 units/frame.
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    # stand 3 s, then toggle Sneak on
    s += [line(180, "button", id="Sneak", v=1.0, hold=6)]
    # sneak idle 2 s, walk forward sneaking 3 s (180f, +315u), sneak idle 2 s, walk back 3 s
    # (180f, -315u, net 0), sneak idle 2 s
    s += [stick(420, 0.0, 0.5), stick(600, 0.0, 0.0)]
    s += [stick(720, 0.0, -0.5), stick(900, 0.0, 0.0)]
    # toggle Sneak off, stand 3 s
    s += [line(1020, "button", id="Sneak", v=1.0, hold=6)]
    # a fast left turn while walking forward (90 degrees in 18 frames, 0.3 s, 300 deg/s; a
    # guessed rate, SCENARIO.md), 18f forward (+31.5u), then the turn back to 0 while backpedaling
    # (18f, -31.5u, net 0)
    s += [stick(1200, 0.0, 0.5)] + turn(1200, 18, 0.0, -math.pi / 2)
    s += [stick(1218, 0.0, -0.5)] + turn(1218, 18, -math.pi / 2, 0.0)
    s += [stick(1236, 0.0, 0.0)]
    # stand 5.4 s, then a slow left turn while walking forward (30 degrees in 120 frames, 2 s,
    # 15 deg/s; a guessed rate), 120f forward (+210u), then the turn back to 0 while backpedaling
    # (120f, -210u, net 0)
    s += [stick(1560, 0.0, 0.5)] + turn(1560, 120, 0.0, -math.pi / 6)
    s += [stick(1680, 0.0, -0.5)] + turn(1680, 120, -math.pi / 6, 0.0)
    s += [stick(1800, 0.0, 0.0)]
    # stand 5 s, then repeat the whole sneak-and-turn sequence once more (offset +1920 frames) to
    # build confidence
    OFF = 1920
    s += [line(180 + OFF, "button", id="Sneak", v=1.0, hold=6)]
    s += [stick(420 + OFF, 0.0, 0.5), stick(600 + OFF, 0.0, 0.0)]
    s += [stick(720 + OFF, 0.0, -0.5), stick(900 + OFF, 0.0, 0.0)]
    s += [line(1020 + OFF, "button", id="Sneak", v=1.0, hold=6)]
    s += [stick(1200 + OFF, 0.0, 0.5)] + turn(1200 + OFF, 18, 0.0, -math.pi / 2)
    s += [stick(1218 + OFF, 0.0, -0.5)] + turn(1218 + OFF, 18, -math.pi / 2, 0.0)
    s += [stick(1236 + OFF, 0.0, 0.0)]
    s += [stick(1560 + OFF, 0.0, 0.5)] + turn(1560 + OFF, 120, 0.0, -math.pi / 6)
    s += [stick(1680 + OFF, 0.0, -0.5)] + turn(1680 + OFF, 120, -math.pi / 6, 0.0)
    s += [stick(1800 + OFF, 0.0, 0.0)]
    # stand 5 s, then the trace closes and the game quits
    s += [line(1800 + OFF + 300, "end")]
    return s


def combat_1hm_power():
    """Block, a power attack in each direction, and a sprint attack (skyrim-scenarios-2).

    Revised after the second run (2026-12-17, SCENARIO.md's diagnostic and its reviewer hold
    #411408): v1 and v2 both froze the player's behaviour-graph 3 trace frames after the SECOND
    power attack's own `HitFrame` -- not because of the lunge, moving while attacking, or any
    engine state (no ragdoll, stagger, death or camera event precedes it; `oracle.log` shows no
    error). The cause is NOT settled: the first attack's own `attackStop` already preceded the
    second attack's button in both v1 (+61 trace frames) and v2 (+39), so "pressed before
    attackStop" does not hold up. A diagnostic scenario (`diag-power-freeze`, deleted after use)
    fired two standing power attacks ~457 trace frames apart (v1/v2's own gaps: 61/39) and ran
    to script-end with no freeze, but it changed several things at once (wider gap, v1 walked
    through its second attack's button while the diagnostic stood still, both v1 and v2 had a
    block the diagnostic lacked) -- its result is a lead, not a proof. One thing distinguishes
    v1 and v2 from the diagnostic: an `in.evt CyclicFreeze` appears near the second attack in
    both (v1 trace-frame 984, *before* its second button at 1037; v2 trace-frame 606, *after*
    its second button at 599 and `attackStart` at 603) and never in the diagnostic -- not at a
    fixed offset from the button in either, and unproven as the cause, just the one difference
    found so far. This version
    widens every power attack's own gap to about 400 script frames, a bet based on the
    diagnostic's wider spacing working, not a proven fix -- it still needs its own run on this
    scenario (SCENARIO.md's "not yet re-run"). The one-frame directional tap and the held hold
    length are unchanged (still unverified at one frame, SCENARIO.md's "Guesses carried over").
    The lunge is budgeted at the measured ~620 units per attack (v1); forward still pairs with
    backward and left with right so the running net returns near 0 between pairs, now with the
    wider spacing (SCENARIO.md's drift table describes v1's timing only and needs its own
    re-check against this version's actual frames once a trace crosses). Only the sprint attack
    still needs real movement (run, then sprint); its own displacement is cancelled by a
    backpedal after its own attack resolves.
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    s += [line(60, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw the sword
    # block: hold Left Attack/Block 1 s (hold releases it itself), standing
    s += [line(150, "button", id="Left Attack/Block", v=1.0, hold=60)]
    # power attack forward: a one-frame stick tap sets the direction, released before the hold
    # starts so the attack plays out standing still; lunge +~620 (measured, v1)
    s += [stick(300, 0.0, 0.5), stick(301, 0.0, 0.0)]
    s += [line(300, "button", id="Right Attack/Block", v=1.0, hold=30)]
    # power attack backward, with room for the forward one's own attackStop first (not a proven
    # fix -- button-to-attackStop measured at 107/79/81 trace frames in v1/v2/the diagnostic,
    # SCENARIO.md's "The cause is not settled"): lunge -~620, cancelling the forward one (net ~0)
    s += [stick(700, 0.0, -0.5), stick(701, 0.0, 0.0)]
    s += [line(700, "button", id="Right Attack/Block", v=1.0, hold=30)]
    # power attack left (east-west only, no north drift): lunge -~620 on x
    s += [stick(1100, -0.5, 0.0), stick(1101, 0.0, 0.0)]
    s += [line(1100, "button", id="Right Attack/Block", v=1.0, hold=30)]
    # power attack right, with the same room: lunge +~620 on x, cancelling the left one (net ~0)
    s += [stick(1500, 0.5, 0.0), stick(1501, 0.0, 0.0)]
    s += [line(1500, "button", id="Right Attack/Block", v=1.0, hold=30)]
    # power attack in place: no stick at all, standing still throughout
    s += [line(1900, "button", id="Right Attack/Block", v=1.0, hold=30)]
    # a left-hand attack (requires the left hand equipped; a light press, standing), well after
    # the in-place attack's own resolution
    s += [line(2300, "button", id="Left Attack/Block", v=1.0, hold=6)]
    # sprint attack: run 20f (+88u), sprint 24f more (+199.2u, peak ~287u), attack 6f into the
    # sprint -- the only phase still needing real movement
    s += [stick(2500, 0.0, 1.0), line(2520, "button", id="Sprint", v=1.0)]
    s += [line(2526, "button", id="Right Attack/Block", v=1.0, hold=6)]
    s += [line(2544, "button", id="Sprint", v=0.0), stick(2544, 0.0, -0.5)]
    # backpedal half stick 164f back to ~0 (287/1.75), after the sprint attack's own resolution
    s += [stick(2708, 0.0, 0.0)]
    s += [line(2900, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(3200, "end")]  # standing 300 frames, 5 s, beforehand
    return s


SCRIPTS = {
    "input-probe": input_probe,
    "loco-1hm-scripted": loco_1hm_scripted,
    "sneak-turn": sneak_turn,
    "combat-1hm-power": combat_1hm_power,
}


def render(lines):
    lines = sorted(lines, key=lambda r: r["f"])  # stable: same-frame lines keep their order
    return "".join(json.dumps(r, separators=(",", ":")) + "\n" for r in lines)


def main(argv):
    check = argv == ["--check"]
    if argv not in ([], ["--check"]):
        print(__doc__, file=sys.stderr)
        return 2
    bad = 0
    for name, fn in SCRIPTS.items():
        path = os.path.join(HERE, name, "input.jsonl")
        text = render(fn())
        if check:
            try:
                with open(path, encoding="utf-8") as f:
                    same = f.read() == text
            except FileNotFoundError:
                same = False
            if not same:
                print(f"{path}: differs from make-input.py's output")
                bad += 1
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
            print(f"{path}: {text.count(chr(10))} lines")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
