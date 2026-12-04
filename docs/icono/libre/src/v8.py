"""Round 8: Roseton de puas — a rose window made of guitar picks."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from v6 import geom_d, save

def polar(c, r, deg):
    a = math.radians(deg); return (c[0] + r * math.cos(a), c[1] + r * math.sin(a))

def quad(p0, c, p1, n=24):
    return [((1-t)**2*p0[0] + 2*(1-t)*t*c[0] + t*t*p1[0], (1-t)**2*p0[1] + 2*(1-t)*t*c[1] + t*t*p1[1])
            for t in (i / n for i in range(n + 1))]

def pick(c, theta, r_in, r_out, half, bulge_side=0.14, bulge_top=0.10, round_r=9, tip_round=4):
    A = polar(c, r_in, theta); B = polar(c, r_out, theta - half); C = polar(c, r_out, theta + half)
    def bulged(p, q, k):
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        # outward = away from pick centroid
        gx, gy = (A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3
        dx, dy = mx - gx, my - gy; L = math.hypot(dx, dy)
        d = math.hypot(q[0] - p[0], q[1] - p[1]) * k
        return quad(p, (mx + dx / L * d * 2, my + dy / L * d * 2), q)
    pts = bulged(A, B, bulge_side) + bulged(B, C, bulge_top)[1:] + bulged(C, A, bulge_side)[1:]
    poly = Polygon(pts).buffer(0)
    soft = poly.buffer(-round_r, 64).buffer(round_r, 64)          # round shoulders
    tip = poly.buffer(-tip_round, 64).buffer(tip_round, 64)
    # keep the sharper tip: union of soft body with tip region near A
    tip_zone = Point(A).buffer((r_out - r_in) * 0.45)
    return unary_union([soft, tip.intersection(tip_zone)])

def roseton(n=8, r_in=24, r_out=114, gap_deg=4.5, start=-90, c=(128, 128), **kw):
    half = 180 / n - gap_deg
    return [pick(c, start + i * 360 / n, r_in, r_out, half, **kw) for i in range(n)]

for tag, n, rin, gd, bs in (("v8", 8, 20, 7.5, 0.03), ("v8b", 6, 18, 9, 0.04), ("v8d", 8, 30, 6.5, 0.02), ("v8e", 7, 22, 8, 0.03)):
    ps = roseton(n=n, r_in=rin, gap_deg=gd, bulge_side=bs)
    save(f"b-roseton-{tag}.svg", f'<path fill="#111" d="{" ".join(geom_d(p) for p in ps)}"/>', f"Roseton {tag}")
print("ok")
