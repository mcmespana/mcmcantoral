"""Round 5: Voronoi stained-glass flame; songbird with crescent wing and forked tail."""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import *
from v3 import cubic, clip, area, poly_d
from v4 import flame2

OUT = os.path.join(os.path.dirname(__file__), "..", "iter")
def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

def voronoi_facets(outline, seeds, gap):
    cells = []
    for i, (xi, yi) in enumerate(seeds):
        poly = outline[:]
        for j, (xj, yj) in enumerate(seeds):
            if i == j: continue
            # keep points closer to i: (pj - pi).x <= (|pj|^2 - |pi|^2)/2 - gap/2*|pj-pi|
            a, b = xi - xj, yi - yj
            L = math.hypot(a, b)
            a, b = a / L, b / L
            mx, my = (xi + xj) / 2, (yi + yj) / 2
            c = -(a * mx + b * my) - gap / 2
            poly = clip(poly, a, b, c)
            if not poly: break
        if poly and area(poly) > 40:
            cells.append((i, poly))
    return cells

FL = flame2()
SEEDS_A = [(128, 214), (86, 168), (170, 170), (124, 128), (100, 78), (178, 104), (122, 34)]
SEEDS_B = [(128, 222), (78, 186), (178, 188), (112, 146), (160, 132), (96, 96), (188, 86), (130, 70), (114, 28)]
for tag, seeds in (("v5", SEEDS_A), ("v5b", SEEDS_B)):
    cells = voronoi_facets(FL, seeds, 8)
    save(f"b-vidriera-{tag}.svg", "".join(f'<path fill="#111" d="{poly_d(c)}"/>' for _, c in cells), f"Vidriera {tag}")

# ---------- Pajaro v5 ----------
cx, cy, rx, ry, rot = 124, 142, 84, 64, -30
ax = (math.cos(math.radians(rot)), math.sin(math.radians(rot)))
perp = (ax[1], -ax[0])
def at(s, t):
    return (cx + ax[0]*s + perp[0]*t, cy + ax[1]*s + perp[1]*t)
def rotv(v, deg):
    a = math.radians(deg); return (v[0]*math.cos(a) - v[1]*math.sin(a), v[0]*math.sin(a) + v[1]*math.cos(a))
body = ellipse_path(cx, cy, rx, ry, rot)
hb = at(rx - 4, 0)
u_dir, l_dir = rotv(ax, -24), rotv(ax, 20)
utip = (hb[0] + u_dir[0]*50, hb[1] + u_dir[1]*50)
ltip = (hb[0] + l_dir[0]*42, hb[1] + l_dir[1]*42)
# same winding as the ellipse (clockwise on screen) so nonzero unions instead of cutting
up0, up1 = at(rx - 30, 22), at(rx - 6, 3)
lo0, lo1 = at(rx - 6, -3), at(rx - 30, -22)
beak = f"M{pt(*up0)} L{pt(*utip)} L{pt(*up1)}Z M{pt(*lo0)} L{pt(*ltip)} L{pt(*lo1)}Z"
# tail: two feathers fanning down-left from the back end
tb0, tb1 = at(-rx + 24, 30), at(-rx + 24, -22)
f1 = at(-rx - 40, 34); f1b = at(-rx - 30, 12); mid = at(-rx - 12, 8); f2 = at(-rx - 38, -4); f2b = at(-rx - 22, -22)
tail = f"M{pt(*tb0)} L{pt(*tb1)} L{pt(*f2b)} L{pt(*f2)} L{pt(*mid)} L{pt(*f1b)} L{pt(*f1)}Z"
eye = ellipse_path(*at(rx - 36, 20), 8, 8)
# crescent wing on the side, cut out
w0, w1 = at(-52, 4), at(34, -6)
wing = (f"M{pt(*w0)} C{pt(*at(-26, 36))} {pt(*at(18, 30))} {pt(*w1)} "
        f"C{pt(*at(6, 8))} {pt(*at(-24, 2))} {pt(*w0)}Z")
save("d-pajaro-v5.svg",
     f'<path fill="#111" d="{body} {beak} {tail}"/><path fill="#fff" d="{eye} {wing}"/>', "Pajaro v5")
print("ok")
