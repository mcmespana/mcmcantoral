"""Round 9: La roseta — picks as rays around a sound hole (guitar rosette / church rose window)."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from v6 import geom_d, save
from v8 import pick

def rays(n, r_tip, r_base, half, start=-90, c=(128, 128), **kw):
    # pick with its tip OUTWARD: pick() puts tip at r_in; pass r_in > r_out
    return [pick(c, start + i * 360 / n, r_tip, r_base, half, **kw) for i in range(n)]

def roseta(n=8, r_tip=120, r_base=50, gap_deg=5, hole=34, ring=None, c=(128, 128)):
    half = 180 / n - gap_deg
    ps = rays(n, r_tip, r_base, half, bulge_side=0.03, bulge_top=0.12, round_r=8, tip_round=3)
    disc = Point(c).buffer(hole, 128)
    out = ps + [disc]
    if ring:
        out.append(Point(c).buffer(ring[1], 128).difference(Point(c).buffer(ring[0], 128)))
    return out

for tag, kw in (("v9", dict(n=8, r_tip=122, r_base=52, gap_deg=6, hole=36)),
                ("v9b", dict(n=8, r_tip=122, r_base=58, gap_deg=6, hole=30, ring=(38, 46))),
                ("v9c", dict(n=12, r_tip=122, r_base=58, gap_deg=4, hole=40)),
                ("v9d", dict(n=7, r_tip=122, r_base=54, gap_deg=7, hole=38))):
    g = roseta(**kw)
    save(f"b-roseta-{tag}.svg", f'<path fill="#111" d="{" ".join(geom_d(p) for p in g)}"/>', f"Roseta {tag}")
print("ok")
