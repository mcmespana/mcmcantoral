"""Round 10: three separate S-curved tongues of fire (Pentecost: many voices, one fire)."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely import affinity
from v6 import cubic, chain, geom_d, save

def tongue_local():
    s = chain(
        cubic((-1, 0), (-1.05, -1.1), (-0.15, -1.55), (-0.3, -2.35)),
        cubic((-0.3, -2.35), (-0.42, -2.95), (0.05, -3.45), (0.55, -3.85)),
        cubic((0.55, -3.85), (0.25, -3.25), (0.4, -2.7), (0.8, -2.05)),
        cubic((0.8, -2.05), (1.12, -1.5), (1.02, -0.6), (1, 0)),
    )
    s += [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(4, 180, 4)]
    return Polygon(s).buffer(0)

T = tongue_local()
def place(scale, x, y, rot=0, mirror=False):
    g = affinity.scale(T, -scale if mirror else scale, scale, origin=(0, 0))
    g = affinity.rotate(g, rot, origin=(0, 0))
    return affinity.translate(g, x, y)

def build(cfg, gap=7):
    c = place(*cfg["c"]); l = place(*cfg["l"]); r = place(*cfg["r"])
    front = c
    l2 = l.difference(front.buffer(gap)); r2 = r.difference(front.buffer(gap))
    return l2, c, r2

cfgs = {
 "v10":  {"c": (40, 132, 196, 0, False), "l": (30, 90, 206, -14, True), "r": (28, 172, 208, 16, False)},
 "v10b": {"c": (40, 124, 198, 4, False), "l": (31, 84, 204, -18, False), "r": (30, 170, 206, 14, True)},
 "v10c": {"c": (42, 128, 194, 0, False), "l": (30, 92, 208, -24, False), "r": (30, 166, 208, 24, True)},
}
for tag, cfg in cfgs.items():
    parts = build(cfg)
    save(f"b-lenguas-{tag}.svg", f'<path fill="#111" d="{" ".join(geom_d(p) for p in parts)}"/>', f"Lenguas {tag}")
    xs = [p.bounds for p in parts]
    print(tag, [tuple(round(v) for v in b) for b in xs])
