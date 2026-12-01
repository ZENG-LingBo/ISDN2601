"""Draws the Padless poster's cartoon illustrations as SVG files.

Same style and cast as draw.py (flat figures, thick black outlines, yellow / purple / black / white).

Run:  python3 pitch/poster/illustrations/draw_padless.py
Writes pitch/poster/assets/padless/*.svg
"""
import math
import os

import draw
from draw import (Y, P, K, W, shape, rrect, blob, line, limb, person, laptop, screen, sofa,
                  bubble, burst, wiggles, text, svg, floor, mandy, kai, jess, ben, f)

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "padless")

# New poses (offsets from the hip centre, y down; "R" is the picture's right side).
draw.POSES.update({
    # straight punch to the picture's right, other fist guarding the chin
    "punch": dict(eL=(-7, -18), hL=(3, -37), eR=(23, -31), hR=(45, -32),
                  kL=(-11, 21), fL=(-17, 43), kR=(8, 21), fR=(13, 43)),
    # arms out like wings
    "wings": dict(eL=(-25, -33), hL=(-44, -36), eR=(25, -29), hR=(44, -26),
                  kL=(-7, 22), fL=(-9, 43), kR=(7, 22), fR=(9, 43)),
    # holding a phone up in front of the face with the right hand (scanning a code)
    "scan": dict(eL=(-15, -17), hL=(-16, -3), eR=(20, -26), hR=(22, -44),
                 kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    # sitting, two hands on a gamepad
    "sit_pad": dict(eL=(-14, -10), hL=(-6, -16), eR=(14, -10), hR=(6, -16),
                    kL=(-9, 3), fL=(-10, 27), kR=(9, 3), fR=(10, 27)),
})


def write(name, content):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(content)


def hand_pos(x, y, s, pose, side, flip=False):
    """Scene position of a hand: side is 'L' or 'R' in the unflipped pose."""
    hx, hy = draw.POSES[pose]["h" + side]
    if flip:
        hx = -hx
    return x + hx * s, y + hy * s


def phone(cx, cy, s=1.0, angle=0, fill=Y):
    w, h = 9 * s, 15 * s
    g = (shape(rrect(cx - w / 2, cy - h / 2, w, h, 1.8 * s), K, sw=1.4 * s) +
         f'<rect x="{f(cx - w/2 + 1.5*s)}" y="{f(cy - h/2 + 1.8*s)}" width="{f(w - 3*s)}" height="{f(h - 4.5*s)}" rx="{f(0.8*s)}" fill="{fill}"/>')
    return f'<g transform="rotate({f(angle)} {f(cx)} {f(cy)})">{g}</g>' if angle else g


def gamepad(cx, cy, s=1.0, fill=K, btn=Y):
    """A console controller, about 40 x 22 units at s=1."""
    d = (f"M{f(cx-14*s)},{f(cy-9*s)} C{f(cx-5*s)},{f(cy-11*s)} {f(cx+5*s)},{f(cy-11*s)} {f(cx+14*s)},{f(cy-9*s)} "
         f"C{f(cx+22*s)},{f(cy-8*s)} {f(cx+24*s)},{f(cy+8*s)} {f(cx+19*s)},{f(cy+11*s)} "
         f"C{f(cx+14*s)},{f(cy+13*s)} {f(cx+10*s)},{f(cy+5*s)} {f(cx+6*s)},{f(cy+4*s)} "
         f"L{f(cx-6*s)},{f(cy+4*s)} C{f(cx-10*s)},{f(cy+5*s)} {f(cx-14*s)},{f(cy+13*s)} {f(cx-19*s)},{f(cy+11*s)} "
         f"C{f(cx-24*s)},{f(cy+8*s)} {f(cx-22*s)},{f(cy-8*s)} {f(cx-14*s)},{f(cy-9*s)} Z")
    g = [shape(d, fill, sw=2.2 * max(0.6, s / 1.6))]
    # d-pad and buttons
    g.append(f'<path d="M{f(cx-15*s)},{f(cy-1*s)} h{f(6*s)} M{f(cx-12*s)},{f(cy-4*s)} v{f(6*s)}" stroke="{btn}" stroke-width="{f(1.8*s)}" stroke-linecap="round"/>')
    for bx, by in ((11, -3), (15, 0)):
        g.append(f'<circle cx="{f(cx+bx*s)}" cy="{f(cy+by*s)}" r="{f(1.6*s)}" fill="{btn}"/>')
    return "".join(g)


def target(cx, cy, r, ring=Y):
    """A punch pad: concentric rings."""
    return (shape(blob(cx, cy, r, None, 0.02, 14), ring, sw=2.6) +
            shape(blob(cx, cy, r * 0.62, None, 0.02, 12), W, sw=2.2) +
            shape(blob(cx, cy, r * 0.28, None, 0.03, 10), K, sw=1.6))


def pow_burst(cx, cy, r, word="POW!", size=None, fill=Y):
    size = size or r * 0.62
    return burst(cx, cy, r * 0.72, r, 12, fill, 3) + text(cx, cy + size * 0.36, word, size)


def motion_lines(x, y, n=3, length=26, gap=9, w=2.6, color=K, leftward=True):
    g = []
    for i in range(n):
        yy = y + (i - (n - 1) / 2) * gap
        L = length * (1 - 0.18 * abs(i - (n - 1) / 2))
        x2 = x + L if leftward else x - L
        g.append(line([(x, yy), (x2, yy)], w, color, smooth=False))
    return "".join(g)


# ---------- hero ----------

def hero():
    W_, H_ = 760, 420
    b = []
    # laptop on a small table, on the left; its screen shows a pad breaking
    b.append(shape(rrect(14, 300, 200, 12, 3), P))
    b.append(limb([(114, 312), (114, 396)], 6, P))
    b.append(shape(rrect(78, 392, 72, 9, 4), P))
    scr = target(114, 236, 30) + pow_burst(150, 206, 30, "POW!", 19)
    b.append(laptop(34, 300, 160, P, scr))
    # dashed line: camera sees the fist
    b.append(line([(114, 198), (200, 170), (262, 196)], 2.6, K, dash="9 9"))
    b.append(line([(10, 400), (750, 400)], 3, smooth=False))
    # Mandy punches to the left, phone in her punching hand
    mx, my, ms = 370, 300, 2.25
    b.append(mandy(mx, my, ms, "punch", face="shout", flip=True, look=(-2, 0)))
    hx, hy = hand_pos(mx, my, ms, "punch", "R", flip=True)
    b.append(phone(hx, hy - 15, 2.2, -12, W))
    b.append(motion_lines(hx + 40, hy + 2, 3, 40, 14, 3))
    # Kai cheers behind her
    b.append(kai(540, 300, 2.1, "cheer", face="laugh", look=(-2, 0)))
    b.append(wiggles(505, 140, 2, 18, 2.6))
    # an old controller gathering dust on the floor
    b.append(gamepad(670, 386, 1.9, W, K))
    b.append(text(700, 330, "z", 30) + text(722, 304, "z", 24) + text(740, 284, "z", 18))
    return svg(W_, H_, "".join(b), None,
               "Mandy punches toward a laptop with her phone in her hand, and a pad on the screen bursts. "
               "Kai cheers. An old game controller lies asleep on the floor.", vb=(0, 112, 760, 300))


# ---------- the sensors you already carry ----------

def s_phone():
    b = [phone(100, 80, 6.2, 0)]
    b.append(f'<path d="M58,40 a62,62 0 0 0 0,80" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>')
    b.append(f'<path d="M142,40 a62,62 0 0 1 0,80" fill="none" stroke="{K}" stroke-width="5" stroke-linecap="round"/>')
    b.append(f'<path d="M42,28 a82,82 0 0 0 0,104" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>')
    b.append(f'<path d="M158,28 a82,82 0 0 1 0,104" fill="none" stroke="{K}" stroke-width="4" stroke-linecap="round"/>')
    return svg(200, 160, "".join(b), None, "A phone with motion lines: its motion sensor feels how it moves.")


def s_camera():
    inner = (shape(blob(100, 82, 24, 16, 0.02, 12), W, sw=2.6) + f'<circle cx="100" cy="82" r="8" fill="{K}"/>')
    b = [laptop(34, 140, 132, P, inner)]
    return svg(200, 160, "".join(b), None, "A laptop whose camera sees where your body is.")


def s_earbuds():
    b = []
    for cx, flip in ((72, 1), (128, -1)):
        b.append(shape(blob(cx, 64, 22, 20, 0.03, 12), W, sw=3))
        b.append(shape(rrect(cx - 7 if flip > 0 else cx - 7, 70, 14, 56, 7), W, sw=3))
        b.append(f'<circle cx="{cx}" cy="64" r="7" fill="{K}"/>')
    b.append(wiggles(18, 40, 2, 22, 3))
    b.append(wiggles(168, 40, 2, 22, 3))
    return svg(200, 160, "".join(b), None, "A pair of earbuds that can hear claps and feel head turns.")


def s_watch():
    b = [shape(rrect(78, 8, 44, 144, 14), P, sw=3),
         shape(rrect(56, 38, 88, 84, 22), K, sw=3),
         shape(rrect(66, 48, 68, 64, 14), Y, sw=0)]
    b.append(shape("M86,74 c0,-9 14,-9 14,0 c0,-9 14,-9 14,0 c0,10 -14,18 -14,18 c0,0 -14,-8 -14,-18Z", W, sw=2.4))
    return svg(200, 160, "".join(b), None, "A smartwatch that feels a wrist flick and reads heart rate.")


# ---------- one platform, many games ----------

def g_boxing():
    w, h = 420, 260
    b = [floor(w, h, 244)]
    scr = target(318, 118, 30) + pow_burst(356, 86, 30, "POW!", 19)
    b.append(laptop(238, 196, 160, P, scr))
    b.append(shape(rrect(226, 196, 184, 10, 3), K, sw=1.6))
    b.append(limb([(318, 206), (318, 240)], 6, K))
    mx, my, ms = 128, 152, 1.9
    b.append(mandy(mx, my, ms, "punch", face="shout", look=(2, 0)))
    hx, hy = hand_pos(mx, my, ms, "punch", "R")
    b.append(phone(hx, hy - 12, 1.9, 12, W))
    b.append(motion_lines(hx - 34, hy + 1, 3, 30, 11, 2.6, leftward=False))
    return svg(w, h, "".join(b), W, "Mandy punches at a pad on a laptop with her phone in her hand. The pad bursts.")


def bird(cx, cy, s=1.0, tilt=0):
    d = (f"M{f(cx-26*s)},{f(cy-6*s)} Q{f(cx-12*s)},{f(cy-16*s)} {f(cx)},{f(cy+2*s)} "
         f"Q{f(cx+12*s)},{f(cy-16*s)} {f(cx+26*s)},{f(cy-6*s)} Q{f(cx+12*s)},{f(cy-4*s)} {f(cx)},{f(cy+10*s)} "
         f"Q{f(cx-12*s)},{f(cy-4*s)} {f(cx-26*s)},{f(cy-6*s)} Z")
    return f'<g transform="rotate({f(tilt)} {f(cx)} {f(cy)})">' + shape(d, Y, sw=2.2) + "</g>"


def g_flying():
    w, h = 420, 260
    b = [floor(w, h, 244)]
    inner = bird(318, 96, 1.6, -18) + line([(258, 132), (290, 126)], 2, W) + line([(340, 150), (378, 142)], 2, W)
    b.append(screen(236, 44, 164, 112, P, inner, stand=True))
    b.append(jess(124, 152, 1.9, "wings", face="laugh", tilt=-14))
    return svg(w, h, "".join(b), W, "Jess leans with her arms out like wings, and a bird on the screen banks the same way.")


def g_keeper():
    w, h = 420, 260
    b = [floor(w, h, 244)]
    inner = (shape(rrect(262, 66, 112, 70, 2), "none", sw=0) +
             f'<path d="M262,136 V70 H374 V136" fill="none" stroke="{W}" stroke-width="4" stroke-linejoin="round"/>' +
             shape(blob(300, 96, 12, None, 0.03, 10), W, sw=2.2))
    b.append(screen(236, 44, 164, 112, P, inner, stand=True))
    b.append(kai(150, 168, 1.8, "arms_up", face="oh", tilt=-38, look=(-2, 0)))
    b.append(motion_lines(206, 80, 3, 26, 10, 2.6))
    return svg(w, h, "".join(b), W, "Kai dives sideways with his arms up to save a ball on the screen.")


def tile(fn):
    """Game tiles: shrink the 420x260 drawing and drop its empty top, so it fits a short 420x184 frame."""
    full = fn()
    inner = full.split('</title>', 1)[1].rsplit('</svg>', 1)[0]
    label = full.split('<title>', 1)[1].split('</title>', 1)[0]
    return svg(420, 184, f'<g transform="translate(46,-18.7) scale(0.78)">{inner}</g>', None, label)


# ---------- story strip ----------

def st1():
    w, h = 480, 300
    b = [floor(w, h, 272)]
    inner = text(90, 98, "PLAYER 1 · PLAYER 2", 16, Y)
    b.append(screen(10, 44, 160, 86, P, inner, stand=True))
    b.append(sofa(196, 272, 270, 60, P))
    # two friends with controllers, two on phones
    b.append(kai(236, 226, 1.35, "sit_pad", face="smile", look=(-2, 0)))
    b.append(gamepad(236 - 0, 226 - 18, 0.55))
    b.append(jess(298, 226, 1.35, "sit_pad", face="smile", look=(-2, 0)))
    b.append(gamepad(298, 226 - 18, 0.55))
    b.append(mandy(362, 226, 1.35, "sit_phone", face="down", phone=True))
    b.append(ben(424, 226, 1.35, "sit_phone", face="down", phone=True))
    b.append(text(392, 112, "...", 40))
    return svg(w, h, "".join(b), W, "In the common room, two friends hold the only two controllers. Mandy and Ben scroll on their phones.")


def st2():
    w, h = 480, 300
    b = [floor(w, h, 272)]
    qr = "".join(f'<rect x="{f(x)}" y="{f(y)}" width="9" height="9" fill="{K}"/>'
                 for x, y in ((92, 98), (110, 98), (128, 98), (92, 116), (119, 125), (128, 116), (92, 134), (110, 134), (128, 134), (101, 107)))
    inner = shape(rrect(84, 90, 62, 62, 4), W, sw=0) + qr
    b.append(laptop(30, 210, 170, P, inner))
    b.append(shape(rrect(18, 210, 196, 10, 3), K, sw=1.6))
    b.append(limb([(116, 220), (116, 268)], 6, K))
    for i, (fn, x) in enumerate(((mandy, 262), (ben, 330), (jess, 398))):
        b.append(fn(x, 180, 1.5, "scan", face="smile", flip=True, look=(-2, 0)))
        hx, hy = hand_pos(x, 180, 1.5, "scan", "R", flip=True)
        b.append(phone(hx, hy - 2, 1.5, 0))
    b.append(bubble(40, 52, 160, 40, "SCAN IN!", tail=(1, 1), size=28))
    return svg(w, h, "".join(b), W, "The laptop shows a code. Mandy, Ben and Jess hold up their phones to scan in.")


def st3():
    """Everyone boxes at once: three pads on the screen, one per player, each with their own phone."""
    w, h = 480, 300
    b = [floor(w, h, 272)]
    scr = (target(56, 114, 17, Y) + target(110, 132, 17, W) + target(162, 108, 17, Y) +
           pow_burst(76, 92, 22, "POW!", 13) + pow_burst(180, 88, 18, "POW!", 11))
    b.append(screen(14, 58, 190, 116, P, scr, stand=True))
    for fn, x, face in ((ben, 432, "laugh"), (kai, 344, "shout"), (mandy, 256, "shout")):
        s_ = 1.3
        b.append(fn(x, 196, s_, "punch", face=face, flip=True, look=(-2, 0)))
        hx, hy = hand_pos(x, 196, s_, "punch", "R", flip=True)
        b.append(phone(hx, hy - 9, 1.35, -12, W))
    b.append(wiggles(300, 70, 2, 16, 2.4))
    b.append(wiggles(388, 70, 2, 16, 2.4))
    return svg(w, h, "".join(b), Y, "Mandy, Kai and Ben punch at the same time, each with a phone in hand. Each has a pad on the screen, and two pads burst.")


if __name__ == "__main__":
    write("hero.svg", hero())
    for n, fn in (("s-phone", s_phone), ("s-camera", s_camera), ("s-earbuds", s_earbuds), ("s-watch", s_watch),
                  ("g-boxing", lambda: tile(g_boxing)), ("g-flying", lambda: tile(g_flying)), ("g-keeper", lambda: tile(g_keeper)),
                  ("story-1", st1), ("story-2", st2), ("story-3", st3)):
        write(n + ".svg", fn())
    print("written to", os.path.abspath(OUT))
