"""Draws the poster's cartoon illustrations as SVG files.

Style: flat, hand-drawn cartoon figures with thick black outlines, round white heads,
black hair, and only four colours (yellow, purple, black, white).

Run:  python3 pitch/poster/illustrations/draw.py
Writes pitch/poster/assets/cartoon/*.svg
"""
import math
import os
import random

Y = "#FFD21F"   # yellow
P = "#2E2152"   # deep purple
K = "#111111"   # black
W = "#FFFFFF"   # white
P2 = "#5B4A8A"  # lighter purple, used only for soft shading inside purple areas

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "cartoon")
OL = 2.3  # outline width in figure units (figure is ~100 units tall)

rnd = random.Random(7)


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


# ---------- hand-drawn geometry helpers ----------

def catmull(points, closed=False):
    """Smooth path through points (Catmull-Rom converted to cubic Beziers)."""
    pts = list(points)
    n = len(pts)
    if n < 2:
        return ""
    d = f"M{f(pts[0][0])},{f(pts[0][1])}"
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{f(c1[0])},{f(c1[1])} {f(c2[0])},{f(c2[1])} {f(p2[0])},{f(p2[1])}"
    if closed:
        d += "Z"
    return d


def blob(cx, cy, rx, ry=None, wob=0.035, n=12, rot=0):
    ry = rx if ry is None else ry
    pts = []
    for i in range(n):
        a = rot + 2 * math.pi * i / n
        k = 1 + rnd.uniform(-wob, wob)
        pts.append((cx + rx * k * math.cos(a), cy + ry * k * math.sin(a)))
    return catmull(pts, closed=True)


def rough_poly(points, closed=True, j=0.8):
    """Polygon whose edges bow very slightly, like a pen line."""
    pts = [(x + rnd.uniform(-j, j) * 0.4, y + rnd.uniform(-j, j) * 0.4) for x, y in points]
    n = len(pts)
    d = f"M{f(pts[0][0])},{f(pts[0][1])}"
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        a, b = pts[i], pts[(i + 1) % n]
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        o = rnd.uniform(-j, j)
        d += f" Q{f(mx + nx * o)},{f(my + ny * o)} {f(b[0])},{f(b[1])}"
    if closed:
        d += "Z"
    return d


def rrect(x, y, w, h, r, j=0.8):
    """Rounded rectangle whose straight edges bow very slightly, like a pen line."""
    r = max(0.01, min(r, w / 2, h / 2))
    def edge(ax, ay, bx, by):
        L = math.hypot(bx - ax, by - ay) or 1
        nx, ny = -(by - ay) / L, (bx - ax) / L
        o = rnd.uniform(-j, j) * min(1, L / 60)
        mx, my = (ax + bx) / 2 + nx * o, (ay + by) / 2 + ny * o
        return f" Q{f(mx)},{f(my)} {f(bx)},{f(by)}"
    arc = lambda ex, ey: f" A{f(r)},{f(r)} 0 0 1 {f(ex)},{f(ey)}"
    d = f"M{f(x + r)},{f(y)}"
    d += edge(x + r, y, x + w - r, y) + arc(x + w, y + r)
    d += edge(x + w, y + r, x + w, y + h - r) + arc(x + w - r, y + h)
    d += edge(x + w - r, y + h, x + r, y + h) + arc(x, y + h - r)
    d += edge(x, y + h - r, x, y + r) + arc(x + r, y)
    return d + "Z"


def shape(d, fill, sw=None, stroke=K, extra=""):
    sw = OL if sw is None else sw
    s = f'<path d="{d}" fill="{fill}"'
    if sw:
        s += f' stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round" stroke-linecap="round"'
    return s + f' {extra}/>'


def line(points, w=OL, color=K, dash=None, smooth=True):
    d = catmull(points) if smooth and len(points) > 2 else "M" + " L".join(f"{f(x)},{f(y)}" for x, y in points)
    s = f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{f(w)}" stroke-linecap="round" stroke-linejoin="round"'
    if dash:
        s += f' stroke-dasharray="{dash}"'
    return s + "/>"


def limb(points, width, color):
    """A tube limb: black outline stroke under a coloured stroke."""
    pts = [(x + rnd.uniform(-0.25, 0.25), y + rnd.uniform(-0.25, 0.25)) for x, y in points]
    d = catmull(pts) if len(pts) > 2 else f"M{f(pts[0][0])},{f(pts[0][1])} L{f(pts[1][0])},{f(pts[1][1])}"
    return (f'<path d="{d}" fill="none" stroke="{K}" stroke-width="{f(width + 2 * OL)}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{f(width)}" stroke-linecap="round" stroke-linejoin="round"/>')


# ---------- the figure ----------

POSES = {
    # elbow/hand/knee/foot offsets from the hip centre (y down). L = figure's left side of the picture.
    "stand":    dict(eL=(-15, -17), hL=(-16, -3), eR=(15, -17), hR=(16, -3), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "arms_up":  dict(eL=(-19, -46), hL=(-19, -63), eR=(19, -46), hR=(19, -63), kL=(-7, 22), fL=(-9, 43), kR=(7, 22), fR=(9, 43)),
    "cheer":    dict(eL=(-22, -44), hL=(-30, -58), eR=(22, -44), hR=(30, -58), kL=(-8, 22), fL=(-12, 43), kR=(8, 22), fR=(12, 43)),
    "one_up":   dict(eL=(-15, -17), hL=(-16, -3), eR=(19, -46), hR=(19, -63), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "wobble":   dict(eL=(-25, -36), hL=(-40, -46), eR=(24, -27), hR=(39, -20), kL=(-4, 22), fL=(-5, 43), kR=(16, 14), fR=(10, 30)),
    "freeze_x": dict(eL=(-24, -40), hL=(-30, -56), eR=(24, -26), hR=(36, -18), kL=(-10, 21), fL=(-18, 42), kR=(6, 22), fR=(7, 43)),
    "point":    dict(eL=(-15, -17), hL=(-16, -3), eR=(24, -37), hR=(38, -46), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "shrug":    dict(eL=(-20, -20), hL=(-28, -30), eR=(20, -20), hR=(28, -30), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "phone":    dict(eL=(-14, -14), hL=(-4, -22), eR=(14, -14), hR=(4, -22), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "sit_phone": dict(eL=(-14, -12), hL=(-4, -19), eR=(14, -12), hR=(4, -19), kL=(-9, 3), fL=(-10, 27), kR=(9, 3), fR=(10, 27)),
    "sit":      dict(eL=(-15, -14), hL=(-13, 1), eR=(15, -14), hR=(13, 1), kL=(-9, 3), fL=(-10, 27), kR=(9, 3), fR=(10, 27)),
    "sit_up":   dict(eL=(-15, -14), hL=(-13, 1), eR=(19, -42), hR=(20, -58), kL=(-9, 3), fL=(-10, 27), kR=(9, 3), fR=(10, 27)),
    "walk":     dict(eL=(-14, -16), hL=(-8, -2), eR=(16, -16), hR=(22, -4), kL=(-9, 21), fL=(-16, 42), kR=(7, 21), fR=(12, 43)),
    "run_kid":  dict(eL=(-18, -24), hL=(-10, -34), eR=(17, -14), hR=(26, -4), kL=(-12, 16), fL=(-22, 34), kR=(9, 20), fR=(10, 42)),
    "dribble":  dict(eL=(-15, -17), hL=(-16, -3), eR=(19, -14), hR=(26, 0), kL=(-8, 21), fL=(-11, 43), kR=(8, 21), fR=(11, 43)),
    "laugh":    dict(eL=(-17, -14), hL=(-6, -6), eR=(17, -14), hR=(6, -6), kL=(-6, 22), fL=(-7, 43), kR=(6, 22), fR=(7, 43)),
    "stand_close": dict(eL=(-13, -16), hL=(-12, -2), eR=(13, -16), hR=(12, -2), kL=(-5, 22), fL=(-6, 43), kR=(5, 22), fR=(6, 43)),
}


def person(x, y, s=1.0, pose="stand", top=P, pants=K, hair="short", face="smile", look=(0, 0),
           flip=False, tilt=0, phone=False, glasses=False, heart=False, tag=None):
    """Draw a person. (x, y) is the hip centre in scene units; s scales the ~100-unit figure."""
    p = dict(POSES[pose])
    if flip:
        p = {k[0] + ("R" if k[1] == "L" else "L"): (-v[0], v[1]) for k, v in p.items()}
    g = []
    sit = pose.startswith("sit")
    sh_y = -30
    sL, sR = (-11, sh_y), (11, sh_y)
    hL, hR = (-7, 0), (7, 0)
    head_c = (look[0] * 0.6 + tilt * 0.3, -46 + (2 if face == "down" else 0))
    # back hair (long styles) goes behind everything
    hc = head_c
    if hair in ("long", "ponytail_back"):
        g.append(shape(blob(hc[0], hc[1] + 6, 13.8, 15.5, 0.03), K))
    # legs
    leg_w = 8.5
    for side in "LR":
        hip = hL if side == "L" else hR
        g.append(limb([hip, p["k" + side], p["f" + side]], leg_w, pants))
    # shoes
    for side in "LR":
        fx, fy = p["f" + side]
        dx = -3 if side == "L" else 3
        g.append(shape(blob(fx + dx, fy + 2.2, 6.2, 3.4, 0.05), K, sw=1.2))
    # torso
    torso = [(-12.5, sh_y + 3), (-10, sh_y - 1), (10, sh_y - 1), (12.5, sh_y + 3), (11, 3), (-11, 3)]
    g.append(shape(rough_poly(torso, j=0.6), top))
    if heart:
        g.append(shape("M-5,-20 c0,-3 4,-3 4,0 c0,-3 4,-3 4,0 c0,3 -4,6 -4,6 c0,0 -4,-3 -4,-6Z", Y, sw=1.3))
    # neck
    g.append(shape(rrect(-2.6, sh_y - 7, 5.2, 7, 1), W, sw=1.6))
    # arms
    arm_w = 6.8
    for side in "LR":
        shp = sL if side == "L" else sR
        g.append(limb([shp, p["e" + side], p["h" + side]], arm_w, top))
    if phone:
        cxp = (p["hL"][0] + p["hR"][0]) / 2
        cyp = (p["hL"][1] + p["hR"][1]) / 2
        g.append(shape(rrect(cxp - 4.5, cyp - 8, 9, 13, 1.6), K, sw=1.4))
        g.append(f'<rect x="{f(cxp-3)}" y="{f(cyp-6.5)}" width="6" height="9" rx="0.8" fill="{Y}"/>')
    for side in "LR":
        hx, hy = p["h" + side]
        g.append(shape(blob(hx, hy, 3.7, None, 0.06, 8), W, sw=1.8))
    # head
    hx, hy = head_c
    g.append(shape(blob(hx, hy, 12.5, 12.8, 0.025, 14), W))
    # hair
    if hair == "short":
        d = (f"M{f(hx-12.6)},{f(hy+1)} C{f(hx-14)},{f(hy-12)} {f(hx-5)},{f(hy-16)} {f(hx+2)},{f(hy-14.5)} "
             f"C{f(hx+10)},{f(hy-14)} {f(hx+14)},{f(hy-6)} {f(hx+12.6)},{f(hy+1)} "
             f"L{f(hx+10)},{f(hy-4)} L{f(hx+6)},{f(hy-6.5)} L{f(hx+3)},{f(hy-4.5)} L{f(hx-1)},{f(hy-7)} "
             f"L{f(hx-5)},{f(hy-4.5)} L{f(hx-9)},{f(hy-6)} L{f(hx-11)},{f(hy-2)} Z")
        g.append(shape(d, K, sw=1.2))
    elif hair == "bob":  # Mandy
        d = (f"M{f(hx-14)},{f(hy+8)} C{f(hx-16)},{f(hy-10)} {f(hx-8)},{f(hy-16.5)} {f(hx)},{f(hy-15.5)} "
             f"C{f(hx+9)},{f(hy-16.5)} {f(hx+16)},{f(hy-10)} {f(hx+14)},{f(hy+8)} "
             f"L{f(hx+10)},{f(hy+8)} C{f(hx+11)},{f(hy)} {f(hx+10)},{f(hy-4)} {f(hx+8)},{f(hy-6)} "
             f"C{f(hx+2)},{f(hy-3.5)} {f(hx-4)},{f(hy-4)} {f(hx-9)},{f(hy-7)} "
             f"C{f(hx-11)},{f(hy-3)} {f(hx-11)},{f(hy+2)} {f(hx-10)},{f(hy+8)} Z")
        g.append(shape(d, K, sw=1.2))
    elif hair == "long":
        d = (f"M{f(hx-12.8)},{f(hy+2)} C{f(hx-14)},{f(hy-12)} {f(hx-5)},{f(hy-16)} {f(hx+1)},{f(hy-15)} "
             f"C{f(hx+9)},{f(hy-15)} {f(hx+14)},{f(hy-8)} {f(hx+12.8)},{f(hy+2)} "
             f"C{f(hx+9)},{f(hy-6)} {f(hx+3)},{f(hy-8)} {f(hx-1)},{f(hy-10)} "
             f"C{f(hx-4)},{f(hy-5)} {f(hx-9)},{f(hy-3)} {f(hx-12.8)},{f(hy+2)} Z")
        g.append(shape(d, K, sw=1.2))
    elif hair == "bun":
        g.append(shape(blob(hx + 2, hy - 16, 5.5, 5, 0.05, 8), K, sw=1.2))
        d = (f"M{f(hx-12.6)},{f(hy)} C{f(hx-13)},{f(hy-12)} {f(hx-4)},{f(hy-15.5)} {f(hx+1)},{f(hy-15)} "
             f"C{f(hx+10)},{f(hy-15)} {f(hx+14)},{f(hy-6)} {f(hx+12.6)},{f(hy)} "
             f"C{f(hx+8)},{f(hy-6)} {f(hx)},{f(hy-8)} {f(hx-12.6)},{f(hy)} Z")
        g.append(shape(d, K, sw=1.2))
    elif hair == "cap":
        d = (f"M{f(hx-12.8)},{f(hy-1)} C{f(hx-13)},{f(hy-14)} {f(hx+11)},{f(hy-17)} {f(hx+12.8)},{f(hy-1)} Z")
        g.append(shape(d, P if top != P else Y, sw=1.6))
        g.append(shape(rrect(hx - 2, hy - 3.5, 19, 4, 2), P if top != P else Y, sw=1.6))
    # face
    ex, ey = hx + look[0], hy + 2 + look[1]
    if face == "down":
        g.append(line([(ex - 6, ey + 2), (ex - 2.5, ey + 2.3)], 1.5))
        g.append(line([(ex + 2.5, ey + 2.3), (ex + 6, ey + 2)], 1.5))
        g.append(line([(ex - 2, ey + 7), (ex + 2, ey + 7)], 1.4))
    elif face == "squint":
        g.append(line([(ex - 6.5, ey - 1.5), (ex - 3.5, ey), (ex - 6.5, ey + 1.5)], 1.5, smooth=False))
        g.append(line([(ex + 6.5, ey - 1.5), (ex + 3.5, ey), (ex + 6.5, ey + 1.5)], 1.5, smooth=False))
        g.append(shape(f"M{f(ex-4)},{f(ey+4)} Q{f(ex)},{f(ey+11)} {f(ex+4)},{f(ey+4)} Z", K, sw=1.2))
    else:
        g.append(f'<circle cx="{f(ex-4.3)}" cy="{f(ey)}" r="1.55" fill="{K}"/><circle cx="{f(ex+4.3)}" cy="{f(ey)}" r="1.55" fill="{K}"/>')
        if face == "smile":
            g.append(line([(ex - 3.4, ey + 4.6), (ex, ey + 6.6), (ex + 3.4, ey + 4.6)], 1.5))
        elif face == "laugh":
            g.append(shape(f"M{f(ex-4.2)},{f(ey+4)} Q{f(ex)},{f(ey+11.5)} {f(ex+4.2)},{f(ey+4)} Z", K, sw=1.2))
        elif face == "oh":
            g.append(shape(blob(ex, ey + 6, 2, 2.4, 0.05, 8), K, sw=0.8))
        elif face == "flat":
            g.append(line([(ex - 2.5, ey + 5.5), (ex + 2.5, ey + 5.5)], 1.5))
        elif face == "shout":
            g.append(shape(f"M{f(ex-4)},{f(ey+3.6)} L{f(ex+4)},{f(ey+3.6)} Q{f(ex+3)},{f(ey+11)} {f(ex)},{f(ey+11)} Q{f(ex-3)},{f(ey+11)} {f(ex-4)},{f(ey+3.6)} Z", K, sw=1.2))
    if glasses:
        g.append(f'<circle cx="{f(ex-4.3)}" cy="{f(ey)}" r="3.4" fill="none" stroke="{K}" stroke-width="1.3"/>'
                 f'<circle cx="{f(ex+4.3)}" cy="{f(ey)}" r="3.4" fill="none" stroke="{K}" stroke-width="1.3"/>'
                 f'<path d="M{f(ex-0.9)},{f(ey)} L{f(ex+0.9)},{f(ey)}" stroke="{K}" stroke-width="1.3"/>')
    if tag:
        tw = 6 + 4.2 * len(tag)
        ty = hy - 30
        g.append(shape(rrect(hx - tw / 2, ty - 6, tw, 11, 5.5), Y, sw=1.6))
        g.append(f'<text x="{f(hx)}" y="{f(ty+2.2)}" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="8" fill="{K}">{tag}</text>')
        g.append(line([(hx, ty + 5), (hx, ty + 9)], 1.4))
    rot = f" rotate({f(tilt)})" if tilt else ""
    return f'<g transform="translate({f(x)},{f(y)}) scale({f(s)}){rot}">' + "".join(g) + "</g>"


# ---------- props ----------

def sofa(x, y, w, h=46, color=P):
    g = [shape(rrect(x, y - h, w, h * 0.62, 8), color),
         shape(rrect(x - 10, y - h * 0.62, 20, h * 0.62, 7), color),
         shape(rrect(x + w - 10, y - h * 0.62, 20, h * 0.62, 7), color),
         shape(rrect(x + 6, y - h * 0.42, w - 12, h * 0.34, 5), color),
         line([(x + w / 2, y - h * 0.4), (x + w / 2, y - h * 0.1)], 1.8),
         shape(rrect(x - 4, y - 6, 5, 8, 1.5), K, sw=1),
         shape(rrect(x + w - 1, y - 6, 5, 8, 1.5), K, sw=1)]
    return "".join(g)


def screen(x, y, w, h, fill=K, inner=None, stand=False):
    g = [shape(rrect(x, y, w, h, 4), fill)]
    if inner:
        g.append(inner)
    if stand:
        g.append(shape(rrect(x + w / 2 - 4, y + h, 8, 10, 1), K, sw=1.4))
        g.append(shape(rrect(x + w / 2 - 18, y + h + 9, 36, 5, 2), K, sw=1.4))
    return "".join(g)


def laptop(x, y, w, screen_fill=K, inner=None):
    """x,y = bottom-left of the base."""
    h = w * 0.62
    g = [shape(rrect(x + w * 0.06, y - h - 8, w * 0.88, h, 6), W),
         shape(rrect(x + w * 0.06 + 7, y - h - 1, w * 0.88 - 14, h - 14, 2), screen_fill, sw=1.6),
         f'<circle cx="{f(x + w/2)}" cy="{f(y - h - 4.5)}" r="2" fill="{K}"/>',
         shape(rrect(x - 4, y - 9, w + 8, 9, 3), W)]
    if inner:
        g.append(inner)
    return "".join(g)


def bubble(x, y, w, h, text, tail=(0, 1), size=22, fill=W, color=K):
    g = [shape(rrect(x, y, w, h, h / 2.4), fill, sw=2.6)]
    tx, ty = x + w * (0.3 if tail[0] <= 0 else 0.7), y + h
    g.append(shape(f"M{f(tx-7)},{f(ty-2)} L{f(tx + tail[0]*16)},{f(ty+16)} L{f(tx+8)},{f(ty-2)}", fill, sw=2.6))
    g.append(f'<rect x="{f(tx-6)}" y="{f(ty-5)}" width="13" height="4" fill="{fill}"/>')
    g.append(f'<text x="{f(x + w/2)}" y="{f(y + h/2 + size*0.36)}" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="800" font-size="{size}" fill="{color}" letter-spacing="0.5">{text}</text>')
    return "".join(g)


def burst(cx, cy, r1, r2, n=12, fill=Y, sw=2.6):
    pts = []
    for i in range(2 * n):
        a = math.pi * i / n - math.pi / 2
        r = r2 if i % 2 == 0 else r1
        r *= 1 + rnd.uniform(-0.06, 0.06)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return shape(rough_poly(pts, j=0.5), fill, sw=sw)


def snowflake(cx, cy, r, color=K, w=2.6):
    g = []
    for i in range(3):
        a = math.pi * i / 3
        dx, dy = r * math.cos(a), r * math.sin(a)
        g.append(line([(cx - dx, cy - dy), (cx + dx, cy + dy)], w, color, smooth=False))
        for sgn in (1, -1):
            bx, by = cx + sgn * dx * 0.62, cy + sgn * dy * 0.62
            for t in (0.5, -0.5):
                ang = a + t + (0 if sgn > 0 else math.pi)
                g.append(line([(bx, by), (bx + r * 0.3 * math.cos(ang), by + r * 0.3 * math.sin(ang))], w * 0.85, color, smooth=False))
    return "".join(g)


def wiggles(x, y, n=2, h=14, w=2.2):
    g = []
    for i in range(n):
        xx = x + i * 7
        g.append(line([(xx, y), (xx + 3, y + h * 0.25), (xx - 1, y + h * 0.5), (xx + 3, y + h * 0.75), (xx, y + h)], w))
    return "".join(g)


def text(x, y, s, size, fill=K, anchor="middle", weight=800, family="Barlow Condensed, Arial Narrow, sans-serif"):
    return f'<text x="{f(x)}" y="{f(y)}" text-anchor="{anchor}" font-family="{family}" font-weight="{weight}" font-size="{size}" fill="{fill}">{s}</text>'


import base64
_FONTDIR = os.path.join(os.path.dirname(__file__), "..", "fonts")


def _font_css():
    css = ""
    for wt in (700, 800):
        with open(os.path.join(_FONTDIR, f"barlow-condensed-latin-{wt}-normal.woff2"), "rb") as fh:
            data = base64.b64encode(fh.read()).decode()
        css += f"@font-face{{font-family:'Barlow Condensed';font-weight:{wt};src:url(data:font/woff2;base64,{data}) format('woff2')}}"
    return f"<style>{css}</style>"


def svg(w, h, body, bg=None, label="", vb=None):
    b = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    if "<text" in body:
        b = _font_css() + b
    box = vb or (0, 0, w, h)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box[0]} {box[1]} {box[2]} {box[3]}" width="{box[2]}" height="{box[3]}" role="img" aria-label="{label}">'
            f'<title>{label}</title>{b}{body}</svg>\n')


def floor(w, h, y, color=K):
    return line([(0, y), (w, y)], 2.6, color, smooth=False)


# ---------- the cast ----------
# Mandy: yellow top, black trousers, bob.  Kai: purple top, short hair.
# Jess: black top, purple trousers, long hair.  Ben: white top, purple trousers, glasses, bun.

def mandy(x, y, s, pose="stand", **k):
    k.setdefault("face", "smile")
    return person(x, y, s, pose, top=Y, pants=K, hair="bob", **k)


def kai(x, y, s, pose="stand", **k):
    return person(x, y, s, pose, top=P, pants=K, hair="short", **k)


def jess(x, y, s, pose="stand", **k):
    return person(x, y, s, pose, top=K, pants=P, hair="long", **k)


def ben(x, y, s, pose="stand", **k):
    return person(x, y, s, pose, top=W, pants=P, hair="bun", glasses=True, **k)


# ---------- scenes ----------

def write(name, content):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(content)


def hero():
    W_, H_ = 760, 470
    b = []
    # table and laptop on the left
    b.append(shape(rrect(14, 300, 192, 12, 3), P))
    b.append(limb([(110, 312), (110, 436)], 6, P))
    b.append(shape(rrect(74, 430, 72, 9, 4), P))
    scr = (text(110, 266, "FREEZE!", 34, Y) + snowflake(110, 222, 13, W, 2.6))
    b.append(laptop(30, 300, 160, K, scr))
    # dashed line from camera to players
    b.append(line([(118, 198), (220, 150), (300, 140)], 2.6, K, dash="9 9"))
    # floor
    b.append(line([(10, 440), (750, 440)], 3, smooth=False))
    # four friends frozen in poses
    b.append(kai(300, 340, 2.25, "freeze_x", face="oh", look=(-2, 0)))
    b.append(mandy(440, 340, 2.25, "wobble", face="squint", tilt=-4))
    b.append(jess(580, 340, 2.25, "arms_up", face="laugh", look=(-1, 0)))
    b.append(ben(695, 340, 2.0, "shrug", face="oh", look=(-2, 0)))
    b.append(wiggles(520, 165, 2, 18, 2.6))
    b.append(wiggles(356, 165, 2, 18, 2.6))
    write("hero.svg", svg(W_, H_, "".join(b), None,
          "Mandy and three friends freeze in funny poses in front of a laptop that says Freeze. Mandy wobbles on one foot.", vb=(0, 112, 760, 336)))


def age8():
    b = [floor(260, 200, 182)]
    # traffic light
    b.append(shape(rrect(196, 30, 34, 78, 9), K))
    b.append(shape(blob(213, 50, 10), W, sw=1.8))
    b.append(shape(blob(213, 85, 10), Y, sw=1.8))
    b.append(line([(213, 108), (213, 182)], 3.4, smooth=False))
    b.append(person(110, 120, 1.35, "run_kid", top=Y, pants=K, hair="bob", face="laugh"))
    b.append(person(36, 132, 1.0, "freeze_x", top=P, pants=K, hair="short", face="oh"))
    return svg(260, 200, "".join(b), None, "Mandy at 8 plays red light, green light.")


def age15():
    b = [floor(260, 200, 182)]
    # hoop
    b.append(line([(232, 182), (232, 30)], 4, smooth=False))
    b.append(shape(rrect(196, 22, 44, 32, 3), W))
    b.append(shape(rrect(208, 34, 20, 12, 1), W, sw=1.6))
    b.append(line([(196, 56), (224, 56)], 3, Y, smooth=False))
    b.append(line([(198, 58), (204, 76), (212, 58), (218, 76), (222, 58)], 1.6, smooth=False))
    b.append(person(110, 120, 1.35, "dribble", top=P, pants=K, hair="bob", face="flat"))
    b.append(shape(blob(150, 158, 11), Y, sw=2.2))
    b.append(line([(139, 158), (161, 158)], 1.8, smooth=False))
    b.append(line([(150, 147), (150, 169)], 1.8, smooth=False))
    # whistle coach hint: a clipboard
    b.append(shape(rrect(20, 88, 34, 46, 3), W))
    for i in range(3):
        b.append(line([(27, 100 + i * 10), (47, 100 + i * 10)], 2, smooth=False))
    return svg(260, 200, "".join(b), None, "Mandy at 15 plays basketball at school.")


def age20():
    b = [sofa(26, 182, 208, 60, P)]
    b.append(person(92, 146, 1.2, "sit_phone", top=Y, pants=K, hair="bob", face="down", phone=True))
    b.append(person(172, 146, 1.2, "sit_phone", top=W, pants=P, hair="short", face="down", phone=True))
    return svg(260, 200, "".join(b), None, "Mandy at 20 sits with friends, and everyone is on their phone.")


def sb1():
    w, h = 480, 300
    b = [floor(w, h, 270)]
    # window with night sky and a clock
    b.append(shape(rrect(30, 28, 84, 64, 3), P))
    b.append(line([(72, 28), (72, 92)], 2.4, smooth=False))
    b.append(line([(30, 60), (114, 60)], 2.4, smooth=False))
    b.append(shape(blob(52, 44, 6), Y, sw=1.4))
    b.append(shape(blob(170, 50, 18), W))
    b.append(line([(170, 50), (170, 38)], 2.4, smooth=False))
    b.append(line([(170, 50), (162, 54)], 2.4, smooth=False))
    b.append(text(170, 86, "9 PM", 16))
    # TV off
    b.append(screen(330, 30, 120, 66, K))
    b.append(sofa(40, 274, 400, 92, P))
    for i, (fn, k) in enumerate([(kai, {}), (mandy, {}), (jess, {}), (ben, {})]):
        b.append(fn(105 + i * 90, 214, 1.6, "sit_phone", face="down", phone=True))
    return svg(w, h, "".join(b), W, "Four friends sit on a sofa in the common room at 9 pm, each looking at a phone.")


def sb2():
    w, h = 480, 300
    b = [floor(w, h, 270)]
    inner = ""
    for i in range(4):
        inner += person(300 + i * 34, 140, 0.55, "arms_up", top=Y, pants=Y, hair="short", face="smile")
    b.append(screen(270, 60, 180, 110, K, inner, stand=True))
    b.append(kai(160, 210, 2.0, "point", face="smile", look=(2, 0)))
    b.append(bubble(20, 24, 160, 52, "ONE ROUND?", tail=(1, 1), size=30))
    return svg(w, h, "".join(b), W, "Kai starts Freeze on the common-room screen and asks, one round?")


def sb3():
    w, h = 480, 300
    b = []
    b.append(sofa(30, 300, 420, 110, P))
    b.append(kai(125, 226, 1.95, "sit", face="oh", tag="P1"))
    b.append(mandy(240, 226, 1.95, "sit", face="smile", tag="P2", look=(0, -1)))
    b.append(jess(355, 226, 1.95, "sit", face="laugh", tag="P3"))
    # camera frame corners
    for cx, cy, sx, sy in [(18, 18, 1, 1), (462, 18, -1, 1), (18, 282, 1, -1), (462, 282, -1, -1)]:
        b.append(line([(cx, cy + sy * 30), (cx, cy), (cx + sx * 30, cy)], 4, Y, smooth=False))
    return svg(w, h, "".join(b), Y + "00" if False else W, "Name tags appear over every head, Mandy's too.")


def sb4():
    w, h = 480, 300
    b = [floor(w, h, 270)]
    b.append(shape(rrect(100, 18, 280, 246, 6), "none", sw=4, stroke=K, extra='stroke-dasharray="14 10"'))
    b.append(kai(150, 186, 1.8, "stand_close", face="smile"))
    b.append(mandy(210, 186, 1.8, "stand_close", face="smile"))
    b.append(jess(270, 186, 1.8, "stand_close", face="smile"))
    b.append(ben(330, 186, 1.8, "stand_close", face="smile"))
    b.append(screen(400, 30, 64, 44, K, text(432, 60, "GO!", 22, Y)))
    return svg(w, h, "".join(b), Y, "A wall shape appears on the screen, and everyone steps in to fill it.")


def sb5():
    w, h = 480, 300
    b = [floor(w, h, 280)]
    b.append(jess(70, 200, 1.75, "laugh", face="laugh", look=(2, 0)))
    b.append(mandy(240, 186, 2.1, "wobble", face="squint", tilt=-6))
    b.append(kai(410, 200, 1.75, "laugh", face="laugh", look=(-2, 0), flip=True))
    b.append(wiggles(150, 70, 2, 22, 2.6))
    b.append(wiggles(318, 70, 2, 22, 2.6))
    b.append(burst(420, 52, 26, 40, 12, W))
    b.append(snowflake(420, 52, 18))
    return svg(w, h, "".join(b), Y, "Freeze is called. Mandy wobbles on one foot and laughs, and her friends laugh too.")


def sb6():
    w, h = 480, 300
    b = []
    b.append(text(40, 70, "TEAM SCORE", 24, W, "start", 700))
    b.append(text(36, 178, "82", 120, Y, "start", 800))
    b.append(shape(rrect(40, 200, 180, 14, 7), P2, sw=0))
    b.append(shape(rrect(40, 200, 148, 14, 7), Y, sw=0))
    b.append(bubble(250, 30, 210, 50, "SOMEONE MOVED.", tail=(-1, 1), size=26))
    for i in range(4):
        b.append(person(278 + i * 40, 150, 0.62, "stand", top=W, pants=W, hair="short", face="smile"))
    b.append(mandy(400, 300, 1.7, "cheer", face="shout"))
    return svg(w, h, "".join(b), P, "The screen shows a team score of 82, and the voice says someone moved. Mandy shouts, again!")


def sb7():
    w, h = 480, 300
    b = [floor(w, h, 270)]
    # door with two neighbours
    b.append(shape(rrect(392, 40, 80, 230, 2), P))
    b.append(sofa(18, 270, 120, 54, W))
    for i in range(3):
        b.append(shape(rrect(40 + i * 28, 226, 18, 8, 2), K, sw=1.2))
    b.append(kai(140, 186, 1.55, "cheer", face="laugh"))
    b.append(mandy(198, 186, 1.55, "arms_up", face="laugh"))
    b.append(jess(256, 186, 1.55, "cheer", face="laugh"))
    b.append(ben(314, 186, 1.55, "arms_up", face="laugh"))
    b.append(person(382, 186, 1.5, "walk", top=Y, pants=P, hair="cap", face="smile", flip=True))
    b.append(person(432, 186, 1.5, "walk", top=K, pants=K, hair="long", face="smile", flip=True))
    return svg(w, h, "".join(b), W, "Neighbours join halfway, and the phones lie on the sofa.")


def sb8():
    w, h = 480, 300
    b = []
    places = ["HALL", "LIBRARY", "CANTEEN"]
    for i, name in enumerate(places):
        x0 = 8 + i * 158
        b.append(shape(rrect(x0, 10, 148, 280, 6), W if i != 1 else Y, sw=3))
        b.append(text(x0 + 74, 42, name, 22))
        b.append(screen(x0 + 39, 58, 70, 42, K, f'<circle cx="{f(x0+74)}" cy="{f(62)}" r="2" fill="{Y}"/>'))
        b.append(line([(x0 + 4, 262), (x0 + 144, 262)], 2.4, smooth=False))
        ppl = [(mandy, "arms_up"), (kai, "cheer"), (jess, "one_up")]
        for j in range(3):
            fn, pose = ppl[(j + i) % 3]
            b.append(fn(x0 + 32 + j * 42, 212, 0.95, pose, face="laugh"))
    return svg(w, h, "".join(b), None, "Three small scenes of friends playing Freeze on screens in a hall, a library and a canteen.")


if __name__ == "__main__":
    hero()
    write("age-8.svg", age8())
    write("age-15.svg", age15())
    write("age-20.svg", age20())
    for i, fn in enumerate([sb1, sb2, sb3, sb4, sb5, sb6, sb7, sb8], 1):
        write(f"storyboard-{i}.svg", fn())
    print("written to", os.path.abspath(OUT))
