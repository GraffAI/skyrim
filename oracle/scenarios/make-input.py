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

    A setup console line raises stamina: running low opens the game's first-time "Stamina Low" help
    box, which pauses gameplay and stopped every earlier run's graph updates after the second power
    attack (SCENARIO.md, "Cause and fix"). The attacks keep their ~400-frame spacing. The one-frame
    directional tap sets no direction (every power attack comes out in place); the sprint attack and
    the left-hand attack do not fire as written either (SCENARIO.md).
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    # setup (D394): enough stamina that no attack runs it low (the docstring says why)
    s += [line(0, "console", cmd="player.setav stamina 1000")]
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


def combat_1hm_directional():
    """Directional power attacks, standing light attacks and a sprint power attack.

    A held-out scenario: the clean engine is not fitted to its trace. Each directional power attack
    holds the movement stick at half deflection from before the press until after the attack has
    started (a one-frame tap sets no direction, combat-1hm-power). The sprint starts only after the
    run has reached its speed. There is no left-hand attack: with this save's empty left hand,
    "Left Attack/Block" blocks (SCENARIO.md). The route is meant to stay out of the pool west of the
    spawn: side attacks first at the spawn (right, toward the east wall, then left), then a walk
    into that wall and back to reset the position before the rest, and a backpedal before the light
    attacks to leave the sprint room short of the north wall. What a run did is in SCENARIO.md.
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    # setup (D394), as in combat-1hm-power: enough stamina that no help box pauses the game
    s += [line(0, "console", cmd="player.setav stamina 1000")]
    s += [line(60, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw the sword

    def power(f, x, y):
        return [stick(f - 12, x, y), stick(f + 30, 0.0, 0.0),
                line(f, "button", id="Right Attack/Block", v=1.0, hold=30)]

    s += power(300, 0.5, 0.0) + power(700, -0.5, 0.0)  # right, then left
    # walk east into the wall (300f), then 65f west: the wall is ~125u east of the spawn's x, at
    # ~1.85u a frame (measured, SCENARIO.md)
    s += [stick(1000, 0.5, 0.0), stick(1300, 0.0, 0.0)]
    s += [stick(1320, -0.5, 0.0), stick(1385, 0.0, 0.0)]
    s += power(1600, 0.0, 0.5) + power(2000, 0.0, -0.5)  # forward, then back
    # backpedal 130f (~225u) after the back attack: the forward one carries farther north than the
    # back one returns, and the sprint needs the room short of the north wall
    s += [stick(2140, 0.0, -0.5), stick(2270, 0.0, 0.0)]
    # three standing light attacks, each long after the one before has ended
    for f in (2300, 2500, 2700):
        s += [line(f, "button", id="Right Attack/Block", v=1.0, hold=6)]
    # sprint power attack: run north 40f, sprint, hold attack from 30f into the sprint
    s += [stick(2900, 0.0, 1.0), line(2940, "button", id="Sprint", v=1.0)]
    s += [line(2970, "button", id="Right Attack/Block", v=1.0, hold=30)]
    s += [line(3000, "button", id="Sprint", v=0.0), stick(3000, 0.0, 0.0)]
    s += [line(3300, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(3600, "end")]
    return s


def loco_1hm_cycle_phase():
    """Walks that test where a walk's footsteps fall: a held-out trace, weapon sheathed throughout.

    A walk-run-walk and two sets of direction changes without stopping, stop-and-restart after
    pauses of 0.1, 0.2, 0.5 and 1.0 s, and starts from rest on the four diagonals and between them.
    The player faces north (yaw 0) until the last two groups, which face 45 degrees left and then
    right of north so those walks run along the room's north-south strip. The room has a pool west
    of the spawn (-484, 1088), so the first move is a short step east. The stretches marked
    "position" only move the player for the next walk. What a run did is in SCENARIO.md.
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    s += [line(0, "console", cmd="player.setav stamina 1000")]  # setup (D394), as in the combat scenarios
    f = 180  # stands 3 s

    def go(angle, frames, mag=0.5, rest=0):
        """Holds the stick `angle` degrees clockwise from forward; with `rest`, releases it and waits."""
        nonlocal f
        a = math.radians(angle)
        s.append(stick(f, round(mag * math.sin(a), 6) + 0.0, round(mag * math.cos(a), 6) + 0.0))
        f += frames
        if rest:
            s.append(stick(f, 0.0, 0.0))
            f += rest

    go(90, 27, rest=60)  # position: east of the pool's sloping rim (x about -430 from here on)
    # walk 3, northward (the numbers are the task's list, run in the order that fits the room): walk, run without stopping, walk again
    go(0, 144)
    go(0, 108, mag=1.0)
    go(0, 144, rest=120)
    go(180, 86, rest=60)  # position: y about 2110
    go(90, 30, rest=60)  # position: x about -370, room for the leftward leg
    # walk 1: back, forward, left
    go(180, 120)
    go(0, 120)
    go(270, 120, rest=120)
    go(90, 90, rest=60)  # position
    go(180, 105, rest=90)  # position: y about 1900
    # walk 2: forward, back
    go(0, 150)
    go(180, 150, rest=120)
    go(180, 375, rest=150)  # position: y about 1150
    # walk 4: forward, stopping and restarting after 0.1, 0.2, 0.5 and 1.0 s, each pause in its own
    # pair of 4 s walks, with an unjudged walk backward to the start in between
    for pause in (6, 12, 30, 60):
        go(0, 240, rest=pause)
        go(0, 240, rest=120)
        go(180, 480 if pause != 60 else 180, rest=150)  # the last one stops at y about 1750

    def heading(yaw0, yaw1):
        nonlocal f
        s.extend(turn(f, 30, math.radians(yaw0), math.radians(yaw1)))
        f += 60

    def from_rest(*angles):
        for a in angles:
            go(a, 240, rest=150)

    # walk 5, facing 45 degrees left of north (stick 45 is then north, 22.5 near it), then 45 right
    # (stick 315 is north); each heading is taken up in a short walk there and back
    heading(0, -45)
    go(45, 40, rest=30)  # position
    go(225, 40, rest=150)
    from_rest(45, 225, 22.5, 202.5)
    heading(-45, 45)
    go(315, 40, rest=30)  # position
    go(135, 40, rest=150)
    from_rest(315, 135, 292.5, 112.5)
    s += [line(f + 150, "end")]
    return s


def _cadence_walk(s, f, stick_deg, heading_from, heading_to, frames, mag=0.5):
    """Turns the camera to `heading_to`, takes the heading up with a short step there and back along
    the walk's own line, then holds the stick `stick_deg` clockwise from forward for `frames`.
    Returns the frame after the walk's stand. `Direction` is stick_deg / 360."""
    a = math.radians(stick_deg)
    x, y = round(mag * math.sin(a), 6) + 0.0, round(mag * math.cos(a), 6) + 0.0
    delta = (heading_to - heading_from + 180) % 360 - 180  # the short way round
    s.extend(turn(f, 60, math.radians(heading_from), math.radians(heading_from + delta)))
    f += 120
    s += [stick(f, x, y), stick(f + 40, -x + 0.0, -y + 0.0), stick(f + 80, 0.0, 0.0)]
    f += 230
    s += [stick(f, x, y), stick(f + frames, 0.0, 0.0)]
    return f + frames + 120


def _cadence_start():
    """Setup, then a short step east and north, clear of the pool's rim: x about -450, y about 1150."""
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    s += [line(0, "console", cmd="player.setav stamina 1000")]  # setup (D394)
    s += [stick(180, 0.5, 0.0), stick(197, 0.0, 0.0)]
    s += [stick(260, 0.0, 0.5), stick(290, 0.0, 0.0)]
    return s


def loco_1hm_diagonal_cadence():
    """Long steady walks at Directions between the ones earlier traces hold: a held-out trace.

    Each walk runs along the room's north-south strip: the camera is turned so that the stick's
    angle points north or south. Stick angle = Direction * 360, clockwise from forward. 390 frames
    is 6.5 s at 60 polls a second. The first four walks are sheathed, the last two drawn.
    """
    s = _cadence_start()
    f, h = 360, 0.0
    for direction, north in ((0.09, True), (0.03, False), (0.94, True), (0.34, False)):
        deg = round(direction * 360, 1)
        to = (-deg if north else 180 - deg) % 360
        f, h = _cadence_walk(s, f, deg, h, to, 390), to
    s += [line(f, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw the sword
    f += 180
    for direction, north in ((0.16, True), (0.21, False)):
        deg = round(direction * 360, 1)
        to = (-deg if north else 180 - deg) % 360
        f, h = _cadence_walk(s, f, deg, h, to, 390), to
    s += [line(f, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(f + 240, "end")]
    return s


def loco_1hm_diagonal_cadence_30fps():
    """The walk at Direction 0.09 and a straight forward walk with the game capped at 30 fps
    (run.cmd), sheathed. 200 frames is 6.7 s at 30 polls a second."""
    s = _cadence_start()
    f, h = 360, 0.0
    for direction, north in ((0.09, True), (0.0, False)):
        deg = round(direction * 360, 1)
        to = (-deg if north else 180 - deg) % 360
        f, h = _cadence_walk(s, f, deg, h, to, 200), to
    s += [line(f + 90, "end")]
    return s


def combat_1hm_block():
    """Blocking with the sword and two block bashes: a held-out scenario.

    Three 2 s blocks standing, one while walking forward, then a bash with the attack button held
    (a power press) and one with it tapped, each inside its own block.
    """
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    s += [line(0, "console", cmd="player.setav stamina 1000")]  # setup (D394)
    s += [line(60, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw the sword

    def block(f, frames):
        return [line(f, "button", id="Left Attack/Block", v=1.0, hold=frames)]

    s += block(240, 120) + block(480, 120) + block(720, 120)  # standing
    s += [stick(960, 0.0, 0.5), stick(1140, 0.0, 0.0)] + block(990, 120)  # walking forward
    s += block(1320, 150) + [line(1380, "button", id="Right Attack/Block", v=1.0, hold=30)]
    s += block(1620, 150) + [line(1680, "button", id="Right Attack/Block", v=1.0, hold=6)]
    s += [line(1920, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(2160, "end")]
    return s


def combat_1hm_lefthand():
    """A second sword in the left hand: three left light attacks and one left power attack,
    standing. The left hand is equipped at setup, so this loadout cannot block
    (combat-1hm-block records that)."""
    s = [line(0, "setup", settle=60), line(0, "look", yaw=0.0, pitch=0.0)]
    s += [line(0, "console", cmd="player.setav stamina 1000")]  # setup (D394)
    s += [line(0, "console", cmd="player.additem 00012eb7 1")]  # a second Iron Sword
    s += [line(0, "console", cmd="player.equipitem 00012eb7 1 left")]
    s += [line(60, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw both
    for f in (300, 540, 780):
        s += [line(f, "button", id="Left Attack/Block", v=1.0, hold=6)]
    s += [line(1020, "button", id="Left Attack/Block", v=1.0, hold=30)]
    s += [line(1320, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(1560, "end")]
    return s


def loco_1hm_sword_forward_diagonals():
    """loco-1hm-diagonal-cadence's walks and route with the sword drawn for every walk, at
    Directions either side of forward and of backward. 420 frames is 7 s at 60 polls a second.
    Walks alternate north and south in pairs of like speed, so their lengths cancel."""
    s = _cadence_start()
    s += [line(360, "button", id="Ready Weapon", v=1.0, hold=6)]  # draw the sword
    f, h = 540, 0.0
    for direction, north in ((0.94, True), (0.06, False), (0.97, True), (0.03, False), (0.44, True), (0.56, False)):
        deg = round(direction * 360, 1)
        to = (-deg if north else 180 - deg) % 360
        f, h = _cadence_walk(s, f, deg, h, to, 420), to
    s += [line(f, "button", id="Ready Weapon", v=1.0, hold=6)]  # sheathe
    s += [line(f + 240, "end")]
    return s


SCRIPTS = {
    "input-probe": input_probe,
    "loco-1hm-scripted": loco_1hm_scripted,
    "sneak-turn": sneak_turn,
    "combat-1hm-power": combat_1hm_power,
    "combat-1hm-directional": combat_1hm_directional,
    "loco-1hm-cycle-phase": loco_1hm_cycle_phase,
    "loco-1hm-diagonal-cadence": loco_1hm_diagonal_cadence,
    "loco-1hm-diagonal-cadence-30fps": loco_1hm_diagonal_cadence_30fps,
    "combat-1hm-block": combat_1hm_block,
    "combat-1hm-lefthand": combat_1hm_lefthand,
    "loco-1hm-sword-forward-diagonals": loco_1hm_sword_forward_diagonals,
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
