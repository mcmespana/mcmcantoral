"""Round 3: Coro refined, flame becomes a stained-glass flame (Vidriera), new geometric songbird."""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import *

OUT = os.path.join(os.path.dirname(__file__), "..", "iter")

def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

# ---------- A: Coro ----------
def capsule(cx, top, bottom, w, flat_bottom=False):
    r = w / 2
    if flat_bottom:
        return (f"M{pt(cx - r, bottom)} V{f(top + r)} A{f(r)} {f(r)} 0 0 1 {pt(cx + r, top + r)} V{f(bottom)}Z")
    return (f"M{pt(cx - r, bottom - r)} V{f(top + r)} A{f(r)} {f(r)} 0 0 1 {pt(cx + r, top + r)} "
            f"V{f(bottom - r)} A{f(r)} {f(r)} 0 0 1 {pt(cx - r, bottom - r)}Z")

def coro(heights, xs, w, head, gap, floor, flat=False):
    out = []
    for x, h in zip(xs, heights):
        top = floor - h
        out.append(capsule(x, top, floor, w, flat))
        out.append(ellipse_path(x, top - gap - head, head, head))
    return out

xs = [44, 86, 128, 170, 212]
p = coro([58, 92, 128, 88, 62], xs, 34, 19, 7, 220)
save("a-coro-v3.svg", f'<path fill="#111" d="{" ".join(p)}"/>', "Coro v3 wider")
p = coro([58, 92, 128, 88, 62], xs, 34, 19, 7, 228, flat=True)
save("a-coro-v3b.svg", f'<path fill="#111" d="{" ".join(p)}"/>', "Coro v3b flat feet")

# ---------- B: Vidriera (stained-glass flame) ----------
def cubic(p0, p1, p2, p3, n=28):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0],
                    u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return out

def flame_outline(bx=124, by=172, r=62, tip=(152, 18)):
    # left flank, tip, right flank (with a flick), round base
    left = cubic((bx - r, by), (bx - r, by - r * 1.15), (tip[0] - 70, tip[1] + 92), tip)
    right = cubic(tip, (tip[0] + 22, tip[1] + 50), (bx + r + 6, by - r * 1.1), (bx + r, by))
    base = [polar(bx, by, r, a) for a in range(0, 181, 6)]
    return left + right[1:] + base[1:]

def clip(poly, a, b, c):
    """keep part of poly with a*x+b*y+c >= 0"""
    out = []
    n = len(poly)
    for i in range(n):
        P, Q = poly[i], poly[(i + 1) % n]
        fp, fq = a*P[0] + b*P[1] + c, a*Q[0] + b*Q[1] + c
        if fp >= 0: out.append(P)
        if (fp >= 0) != (fq >= 0):
            t = fp / (fp - fq)
            out.append((P[0] + t*(Q[0]-P[0]), P[1] + t*(Q[1]-P[1])))
    return out

def line_eq(p, q):
    a, b = q[1] - p[1], p[0] - q[0]
    L = math.hypot(a, b)
    a, b = a / L, b / L
    return a, b, -(a*p[0] + b*p[1])

def area(poly):
    return 0.5 * abs(sum(poly[i][0]*poly[(i+1)%len(poly)][1] - poly[(i+1)%len(poly)][0]*poly[i][1] for i in range(len(poly))))

def facets(outline, lines, gap):
    eqs = [line_eq(p, q) for p, q in lines]
    cells = []
    for mask in range(2 ** len(eqs)):
        poly = outline[:]
        for k, (a, b, c) in enumerate(eqs):
            s = 1 if mask >> k & 1 else -1
            poly = clip(poly, s*a, s*b, s*c - gap / 2)
            if not poly: break
        if poly and area(poly) > 30:
            cells.append(poly)
    return cells

def poly_d(poly):
    return "M" + " L".join(pt(*p) for p in poly) + "Z"

outline = flame_outline()
lines_v1 = [((128, 250), (104, 0)), ((40, 150), (230, 70)), ((30, 210), (240, 176)), ((150, 250), (250, 120))]
cells = facets(outline, lines_v1, 9)
save("b-vidriera-v3.svg", "".join(f'<path fill="#111" d="{poly_d(c)}"/>' for c in cells), "Vidriera v3")
lines_v2 = [((124, 250), (150, 0)), ((20, 120), (250, 120)), ((40, 230), (220, 40)), ((60, 40), (250, 230))]
cells2 = facets(outline, lines_v2, 9)
save("b-vidriera-v3b.svg", "".join(f'<path fill="#111" d="{poly_d(c)}"/>' for c in cells2), "Vidriera v3b")
save("b-flame-outline.svg", f'<path fill="#111" d="{poly_d(outline)}"/>', "flame outline")

# ---------- D: Pajaro cantor geometric (egg body) ----------
cx, cy, rx, ry, rot = 122, 146, 86, 64, -30
ax = (math.cos(math.radians(rot)), math.sin(math.radians(rot)))
perp = (ax[1], -ax[0])   # pointing up-right normal (to the bird's back)
def at(s, t):  # s along axis, t along perp (positive = back side)
    return cx + ax[0]*s + perp[0]*t, cy + ax[1]*s + perp[1]*t
body = ellipse_path(cx, cy, rx, ry, rot)
# beak: two mandibles from the head end, open ~ 40 deg
def rotv(v, deg):
    a = math.radians(deg); return (v[0]*math.cos(a) - v[1]*math.sin(a), v[0]*math.sin(a) + v[1]*math.cos(a))
hb = at(rx - 6, 0)
u_dir = rotv(ax, -22); l_dir = rotv(ax, 22)
up0, up1 = at(rx - 26, 20), at(rx - 6, 2)
lo0, lo1 = at(rx - 6, -2), at(rx - 26, -20)
utip = (hb[0] + u_dir[0]*52, hb[1] + u_dir[1]*52)
ltip = (hb[0] + l_dir[0]*46, hb[1] + l_dir[1]*46)
beak = f"M{pt(*up0)} L{pt(*utip)} L{pt(*up1)}Z M{pt(*lo0)} L{pt(*ltip)} L{pt(*lo1)}Z"
# tail wedge at the back end
t0, t1 = at(-rx + 30, 34), at(-rx + 30, -30)
ttip_a, ttip_b = at(-rx - 34, 30), at(-rx - 26, 6)
tail = f"M{pt(*t0)} L{pt(*ttip_a)} L{pt(*ttip_b)} L{pt(*t1)}Z"
eye = ellipse_path(*at(rx - 34, 22), 7.5, 7.5)
# wing: leaf along the axis, on the lower body
w0, w1 = at(-44, -4), at(40, -2)
wc1, wc2 = at(-16, 30), at(20, 24)
wc3, wc4 = at(16, -30), at(-20, -34)
wing = f"M{pt(*w0)} C{pt(*wc1)} {pt(*wc2)} {pt(*w1)} C{pt(*wc3)} {pt(*wc4)} {pt(*w0)}Z"
save("d-pajaro-v3.svg",
     f'<path fill="#111" d="{body} {beak} {tail}"/><path fill="#fff" d="{eye} {wing}"/>', "Pajaro v3")
print("ok", len(cells), len(cells2))
