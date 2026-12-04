"""Round 6 (shapely booleans): Lenguas (flame of three tongues) and chubby songbird."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
from geo import f, pt, svg

OUT = os.path.join(HERE, "..", "iter")
def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

def cubic(p0, p1, p2, p3, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        pts.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0],
                    u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return pts

def chain(*segs):
    out = list(segs[0])
    for s in segs[1:]:
        out += list(s)[1:]
    return out

def geom_d(g, tol=0.15):
    """shapely (Multi)Polygon -> path data (exterior + holes), simplified."""
    g = g.simplify(tol, preserve_topology=True)
    polys = g.geoms if isinstance(g, MultiPolygon) else [g]
    out = []
    for p in polys:
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)[:-1]
            out.append("M" + " L".join(pt(x, y) for x, y in c) + "Z")
    return " ".join(out)

# ---------- B: Lenguas de fuego ----------
def flame_poly(bx=128, by=176, r=64):
    left_base = (bx - r, by)
    s = chain(
        cubic(left_base, (bx - r, by - 34), (50, 122), (56, 94)),      # left tongue tip
        cubic((56, 94), (76, 104), (88, 110), (92, 122)),              # into left notch
        cubic((92, 122), (86, 84), (98, 40), (124, 8)),                # main tip
        cubic((124, 8), (154, 38), (170, 70), (162, 106)),             # into right notch
        cubic((162, 106), (178, 94), (192, 82), (198, 60)),            # right tongue tip
        cubic((198, 60), (220, 100), (bx + r, by - 40), (bx + r, by)), # right flank
    )
    s += [(bx + r * math.cos(math.radians(a)), by + r * math.sin(math.radians(a))) for a in range(4, 180, 4)]
    return Polygon(s).buffer(0)

FLAME = flame_poly()
def tongues(gap=9):
    dL = LineString(chain(cubic((122, 270), (118, 200), (90, 168), (92, 122)), [(92, 100)]))
    dR = LineString(chain(cubic((134, 270), (140, 200), (166, 150), (162, 106)), [(162, 86)]))
    cut = unary_union([dL.buffer(gap / 2, cap_style=2), dR.buffer(gap / 2, cap_style=2)])
    parts = FLAME.difference(cut)
    parts = sorted(parts.geoms, key=lambda p: p.centroid.x)
    return parts   # left, main, right

L, M, R = tongues()
save("b-lenguas-v6.svg", f'<path fill="#111" d="{geom_d(L)} {geom_d(M)} {geom_d(R)}"/>', "Lenguas v6")

# ---------- D: chubby songbird ----------
def bird():
    body = Point(116, 158).buffer(70, 128)
    head = Point(164, 92).buffer(42, 128)
    tail = Polygon([(70, 120), (18, 92), (34, 112), (52, 176)])
    blob = unary_union([body, head, tail]).buffer(16, 64).buffer(-16, 64)
    up = Polygon([(196, 70), (240, 54), (204, 92)])
    lo = Polygon([(204, 98), (236, 112), (198, 112)])
    sil = unary_union([blob, up, lo])
    wing = Point(104, 146).buffer(50, 128).difference(Point(118, 122).buffer(52, 128))
    eye = Point(174, 84).buffer(8.5, 64)
    return sil, wing, eye

sil, wing, eye = bird()
mono = sil.difference(wing).difference(eye)
save("d-pajaro-v6.svg", f'<path fill="#111" fill-rule="evenodd" d="{geom_d(mono)}"/>', "Pajaro v6")
print("ok")
