"""Draws the how-to-play cartoons for the Padless games, in the poster's style.

Uses the poster's drawing code (draw.py, draw_padless.py from pitch/poster/illustrations on the
poster branch), copied next to this file. No text inside the drawings: captions live in the HTML.

Run:  py padless/art/draw_howto.py      Writes padless/art/*.svg
"""
import os

import draw
import draw_padless as dp
from draw import Y, P, K, W, shape, rrect, blob, line, limb, laptop, screen, burst, wiggles, svg, floor, mandy, kai, jess, f
from draw_padless import phone, target, motion_lines, bird, hand_pos

OUT = os.path.dirname(os.path.abspath(__file__))

draw.POSES.update({
    # boxing guard: both fists up by the chin (phone in the picture-right fist)
    "guard": dict(eL=(-16, -18), hL=(-8, -38), eR=(16, -18), hR=(9, -38),
                  kL=(-9, 21), fL=(-14, 43), kR=(9, 21), fR=(14, 43)),
    # wings raised (climb) and lowered (dive)
    "wings_up": dict(eL=(-24, -40), hL=(-42, -54), eR=(24, -40), hR=(42, -54),
                     kL=(-7, 22), fL=(-9, 43), kR=(7, 22), fR=(9, 43)),
    "wings_down": dict(eL=(-24, -22), hL=(-41, -10), eR=(24, -22), hR=(41, -10),
                       kL=(-7, 22), fL=(-9, 43), kR=(7, 22), fR=(9, 43)),
    # reaching up and to the side for a ball
    "reach": dict(eL=(-15, -17), hL=(-16, -3), eR=(22, -44), hR=(38, -58),
                  kL=(-8, 22), fL=(-12, 43), kR=(8, 22), fR=(12, 43)),
})

WD, HT = 360, 240


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)


def arrow(points, w=3, color=K, both=False):
    """A line with a filled arrowhead at the end (and the start if both)."""
    g = [line(points, w, color, smooth=False)]

    def head(tip, prev):
        dx, dy = tip[0] - prev[0], tip[1] - prev[1]
        L = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / L, dy / L
        s = 4.2 * w
        bx, by = tip[0] - ux * s, tip[1] - uy * s
        px, py = -uy * s * 0.6, ux * s * 0.6
        return f'<path d="M{f(tip[0])},{f(tip[1])} L{f(bx+px)},{f(by+py)} L{f(bx-px)},{f(by-py)} Z" fill="{color}"/>'
    g.append(head(points[-1], points[-2]))
    if both:
        g.append(head(points[0], points[1]))
    return "".join(g)


def pop(cx, cy, r):
    """A POW-style burst with no lettering."""
    return burst(cx, cy, r * 0.62, r, 12, Y, 3) + shape(blob(cx, cy, r * 0.3, None, 0.04, 8), W, sw=2)


def ring_hint(cx, cy, r):
    return f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="none" stroke="{K}" stroke-width="3" stroke-dasharray="7 6"/>'


def tv(inner, x=212, y=50, w=136, h=92):
    return screen(x, y, w, h, P, inner, stand=True)


# ---------- Boxing ----------

def box_hold():
    """Hold your phone in your punching hand."""
    b = [floor(WD, HT, 226)]
    x, y, s = 180, 132, 2.1
    b.append(mandy(x, y, s, "guard", face="smile"))
    hx, hy = hand_pos(x, y, s, "guard", "R")
    b.append(phone(hx + 2, hy - 13, 2.5, 8, Y))
    b.append(ring_hint(hx + 2, hy - 12, 32))
    b.append(motion_lines(hx + 44, hy - 12, 3, 30, 11, 2.6))
    return svg(WD, HT, "".join(b), W, "Mandy holds her phone tight in her punching hand, fists up.")


def box_scan():
    """Scan the code on the laptop to join."""
    b = [floor(WD, HT, 226)]
    qr = "".join(f'<rect x="{f(x)}" y="{f(y)}" width="8" height="8" fill="{K}"/>'
                 for x, y in ((62, 96), (78, 96), (94, 96), (62, 112), (86, 120), (94, 112), (62, 128), (78, 128), (94, 128), (70, 104)))
    inner = shape(rrect(56, 90, 54, 54, 4), W, sw=0) + qr
    b.append(laptop(14, 190, 150, P, inner))
    b.append(shape(rrect(4, 190, 170, 9, 3), K, sw=1.6))
    b.append(limb([(89, 199), (89, 224)], 6, K))
    x, y, s = 268, 140, 1.9
    b.append(kai(x, y, s, "scan", face="smile", flip=True, look=(-2, 0)))
    hx, hy = hand_pos(x, y, s, "scan", "R", flip=True)
    b.append(phone(hx, hy - 3, 1.9, 0))
    b.append(line([(hx - 10, hy - 4), (114, 116)], 2.4, K, dash="8 7"))
    return svg(WD, HT, "".join(b), W, "Kai points his phone at the code on the laptop to join.")


def box_punch():
    """Punch the air toward your pad, from a few steps back."""
    b = [floor(WD, HT, 226)]
    scr = target(258, 96, 24) + pop(290, 70, 22)
    b.append(laptop(196, 178, 128, P, scr))
    b.append(shape(rrect(186, 178, 148, 9, 3), K, sw=1.6))
    b.append(limb([(260, 187), (260, 224)], 6, K))
    x, y, s = 88, 140, 1.85
    b.append(mandy(x, y, s, "punch", face="shout", look=(2, 0)))
    hx, hy = hand_pos(x, y, s, "punch", "R")
    b.append(phone(hx, hy - 11, 1.8, 12, W))
    b.append(motion_lines(hx - 30, hy + 1, 3, 26, 10, 2.6, leftward=False))
    # keep your distance
    b.append(arrow([(124, 236), (190, 236)], 2.6, K, both=True))
    return svg(WD, HT, "".join(b), W, "Mandy punches the air toward her pad on the laptop from a few steps back. The pad bursts.")


# ---------- Flying ----------

def fly_wings():
    """Arms out: you're flying."""
    b = [floor(WD, HT, 226)]
    b.append(tv(bird(280, 94, 1.5, 0)))
    b.append(jess(104, 140, 1.85, "wings", face="laugh"))
    return svg(WD, HT, "".join(b), W, "Jess holds her arms out like wings, and the bird on the screen flies.")


def fly_turn():
    """Tip your arms like a plane to turn."""
    b = [floor(WD, HT, 226)]
    b.append(tv(bird(300, 98, 1.4, -18) + line([(236, 128), (262, 122)], 2, W) + line([(232, 112), (252, 108)], 2, W)))
    b.append(jess(112, 150, 1.75, "wings", face="laugh", tilt=-16))
    b.append(f'<path d="M40,52 Q110,20 176,52" fill="none" stroke="{K}" stroke-width="3" stroke-linecap="round"/>')
    b.append(arrow([(160, 44), (178, 54)], 3))
    return svg(WD, HT, "".join(b), W, "Jess tips her arms like a plane, and the bird turns the same way.")


def fly_updown():
    """Raise your arms a little to climb, lower them to dive."""
    b = [floor(WD, HT, 226)]
    b.append(jess(84, 140, 1.6, "wings_up", face="laugh"))
    b.append(arrow([(18, 44), (18, 14)], 3.2) + arrow([(150, 44), (150, 14)], 3.2))
    b.append(jess(258, 140, 1.6, "wings_down", face="smile"))
    b.append(arrow([(192, 140), (192, 172)], 3.2) + arrow([(324, 140), (324, 172)], 3.2))
    return svg(WD, HT, "".join(b), W, "Arms a little higher: the bird climbs. Arms a little lower: it dives.")


# ---------- Goalkeeper ----------

def goal_back():
    """Stand back so the camera sees you from head to knees."""
    b = [floor(WD, HT, 226)]
    goal = f'<path d="M232,128 V68 H330 V128" fill="none" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>'
    b.append(tv(goal))
    b.append(kai(96, 140, 1.85, "stand", face="smile", look=(2, 0)))
    b.append(arrow([(128, 236), (212, 236)], 2.6, K, both=True))
    # camera view lines from the screen to the player
    b.append(line([(214, 56), (60, 40)], 2, K, dash="7 7") + line([(214, 140), (60, 214)], 2, K, dash="7 7"))
    return svg(WD, HT, "".join(b), W, "Kai stands a few steps back so the camera sees him from head to knees.")


def goal_hands():
    """Get your hands to the ball."""
    b = [floor(WD, HT, 226)]
    x, y, s = 140, 140, 1.85
    b.append(kai(x, y, s, "reach", face="oh", look=(2, -1)))
    hx, hy = hand_pos(x, y, s, "reach", "R")
    b.append(shape(blob(hx + 30, hy - 4, 17, None, 0.03, 10), W, sw=2.6))
    b.append(f'<circle cx="{f(hx + 30)}" cy="{f(hy - 4)}" r="5" fill="{K}"/>')
    b.append(motion_lines(hx + 52, hy - 4, 3, 30, 10, 2.6))
    return svg(WD, HT, "".join(b), W, "Kai reaches up and gets his hand to the ball.")


def goal_dive():
    """Reach, jump or dive for it."""
    b = [floor(WD, HT, 226)]
    goal = (f'<path d="M232,128 V68 H330 V128" fill="none" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>' +
            shape(blob(262, 92, 10, None, 0.03, 10), W, sw=2.2))
    b.append(tv(goal))
    b.append(kai(110, 156, 1.7, "arms_up", face="oh", tilt=-38, look=(-2, 0)))
    b.append(motion_lines(166, 70, 3, 24, 10, 2.6))
    return svg(WD, HT, "".join(b), W, "Kai dives sideways with his arms up to save the shot.")


if __name__ == "__main__":
    for n, fn in (("box-hold", box_hold), ("box-scan", box_scan), ("box-punch", box_punch),
                  ("fly-wings", fly_wings), ("fly-turn", fly_turn), ("fly-updown", fly_updown),
                  ("goal-back", goal_back), ("goal-hands", goal_hands), ("goal-dive", goal_dive)):
        write(n + ".svg", fn())
    print("written to", OUT)
