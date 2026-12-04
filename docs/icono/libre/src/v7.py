"""Round 7: classic flame silhouette split by two flowing gaps into three tongues."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from v6 import cubic, chain, geom_d, save

def flame3(bx=128, by=172, r=68):
    s = chain(
        cubic((bx - r, by), (bx - r, by - 50), (82, 116), (90, 84)),
        cubic((90, 84), (98, 54), (94, 34), (112, 10)),           # main tip, leaning left
        cubic((112, 10), (152, 34), (172, 66), (162, 106)),        # down into the notch
        cubic((162, 106), (180, 98), (192, 82), (196, 58)),        # second tongue tip
        cubic((196, 58), (214, 96), (bx + r, by - 44), (bx + r, by)),
    )
    s += [(bx + r * math.cos(math.radians(a)), by + r * math.sin(math.radians(a))) for a in range(4, 180, 4)]
    return Polygon(s).buffer(0)

def split(fl, dividers, gap):
    cut = unary_union([LineString(d).buffer(gap / 2, cap_style=1) for d in dividers])
    parts = fl.difference(cut)
    geoms = list(parts.geoms) if hasattr(parts, 'geoms') else [parts]
    return sorted([p for p in geoms if p.area > 50], key=lambda p: p.centroid.x)

FL = flame3()
# divider 1: from inside the base, sweeping up into the right notch (ends exactly at the notch)
d1 = cubic((128, 214), (150, 186), (170, 150), (162, 106))
# divider 2: from inside the base, sweeping up-left, exits through the left flank -> an inner left tongue
d2 = cubic((116, 214), (88, 186), (78, 150), (70, 112))
parts = split(FL, [d1, d2], 9)
save("b-lenguas-v7.svg", f'<path fill="#111" d="{" ".join(geom_d(p) for p in parts)}"/>', "Lenguas v7")
# variant: dividers start from the very bottom (three tongues share the base point)
d1b = cubic((128, 236), (156, 190), (172, 150), (162, 106))
d2b = cubic((128, 236), (96, 196), (84, 160), (92, 112))
parts_b = split(FL, [d1b, d2b], 9)
save("b-lenguas-v7b.svg", f'<path fill="#111" d="{" ".join(geom_d(p) for p in parts_b)}"/>', "Lenguas v7b")
# variant c: one inner tongue cut as a negative (a flame inside a flame) + right notch divider
inner = Polygon(chain(cubic((104, 214), (90, 180), (106, 140), (126, 112)),
                      cubic((126, 112), (128, 148), (156, 170), (150, 202)),
                      cubic((150, 202), (146, 222), (112, 228), (104, 214)))).buffer(0)
c = FL.difference(inner.buffer(5)).difference(LineString(d1).buffer(4.5))
save("b-lenguas-v7c.svg", f'<path fill="#111" fill-rule="evenodd" d="{geom_d(c)}"/><path fill="#111" d="{geom_d(inner)}"/>', "Lenguas v7c")
print([round(p.area) for p in parts], [round(p.area) for p in parts_b])
