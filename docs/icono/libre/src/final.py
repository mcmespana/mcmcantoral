"""Final concept geometry + colour icons (iOS full-bleed, Android adaptive fg/bg, monochrome)."""
import math, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
from shapely import affinity
from v6 import cubic, chain, geom_d
from v10 import place
from geo import svg, f

OUT = os.path.join(HERE, "..", "final")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- A · Coro
def coro():
    xs = [44, 86, 128, 170, 212]
    hs = [58, 92, 128, 88, 62]
    w, head, gap, floor = 34, 19, 7, 216
    cols = ["#FF6F59", "#FF9F1C", "#FFD23F", "#FF9F1C", "#FF6F59"]
    parts = []
    for x, h, c in zip(xs, hs, cols):
        top = floor - h
        body = box(x - w / 2, top + w / 2, x + w / 2, floor - w / 2).union(
            Point(x, top + w / 2).buffer(w / 2, 64)).union(Point(x, floor - w / 2).buffer(w / 2, 64))
        hd = Point(x, top - gap - head).buffer(head, 96)
        parts.append((body.union(hd), c))
    return parts

# ---------------------------------------------------------------- B · Fogata (lenguas de fuego)
def fogata():
    c = place(40, 132, 196, 0, False)
    c = affinity.scale(c, 0.86, 1.0, origin=(132, 196))
    l = place(30, 90, 206, -14, True)
    r = place(28, 172, 208, 16, False)
    l = l.difference(c.buffer(7)); r = r.difference(c.buffer(7))
    g = [(l, "#FF7A1F"), (c, "#FFBE2E"), (r, "#EF4B2F")]
    return [(affinity.translate(p, -3, -12), col) for p, col in g]

# ---------------------------------------------------------------- C · Seis cuerdas
def cuerdas():
    n, R, r, open_deg, ratio, cx, cy, stagger = 6, 112, 28, 44, 2.7, 134, 128, -3
    unit = (R - r) / (n * ratio + (n - 1))
    cols = ["#C8233F", "#E2452F", "#EF6A25", "#F68D1E", "#F9AF29", "#FBCB45"]
    out = []
    for i in range(n):
        ro = R - i * unit * (ratio + 1); ri = ro - unit * ratio
        rm, hw = (ro + ri) / 2, (ro - ri) / 2
        da = math.degrees(hw / rm)
        a0 = open_deg + da + stagger * i; a1 = 360 - open_deg - da - stagger * i
        pts = [(cx + rm * math.cos(math.radians(a0 + (a1 - a0) * k / 240)),
                cy + rm * math.sin(math.radians(a0 + (a1 - a0) * k / 240))) for k in range(241)]
        from shapely.geometry import LineString
        out.append((LineString(pts).buffer(hw, 32, cap_style=1), cols[i]))
    return out

# ---------------------------------------------------------------- D · Pajaro cantor
def pajaro():
    body = Point(116, 158).buffer(70, 128)
    head = Point(164, 92).buffer(42, 128)
    tail = Polygon([(74, 124), (22, 86), (14, 104), (56, 172)])
    blob = unary_union([body, head, tail]).buffer(16, 64).buffer(-16, 64)
    up = Polygon([(196, 70), (238, 56), (204, 92)]).buffer(2.5, 16).buffer(-2.5, 16)
    lo = Polygon([(204, 98), (234, 112), (198, 112)]).buffer(2.5, 16).buffer(-2.5, 16)
    wing = Point(104, 146).buffer(50, 128).difference(Point(118, 122).buffer(52, 128))
    eye = Point(174, 84).buffer(8.5, 64)
    dy = -8
    T = lambda g: affinity.translate(g, 0, dy)
    return [(T(blob), "#FFFFFF"), (T(unary_union([up, lo])), "#FFC23D"),
            (T(wing), "#FFD9CC"), (T(eye), "#2A1712")], T(unary_union([blob, up, lo]).difference(wing).difference(eye))

CONCEPTS = {
    "a-coro": dict(name="Coro", parts=coro(),
                   bg=("linear", "#33308C", "#1B1A52"), dark_bg=("linear", "#16153A", "#0C0B22")),
    "b-fogata": dict(name="Fogata", parts=fogata(),
                     bg=("radial", "#3A2414", "#120E0B"), dark_bg=("radial", "#24170D", "#000000")),
    "c-cuerdas": dict(name="Seis cuerdas", parts=cuerdas(),
                      bg=("linear", "#FFF8EC", "#FBEBD3"), dark_bg=("linear", "#1E1A16", "#0E0C0A")),
}
_pj_parts, _pj_mono = pajaro()
CONCEPTS["d-pajaro"] = dict(name="Pájaro cantor", parts=_pj_parts, mono=_pj_mono,
                            bg=("linear", "#FF9466", "#FF5470"), dark_bg=("linear", "#4A2230", "#1E0E14"))

def mono_geom(c):
    if "mono" in c: return c["mono"]
    return unary_union([g for g, _ in c["parts"]])

def bounds(c):
    return mono_geom(c).bounds

def art(c, size, frac, colored=True, color="#111", cy_bias=0.0, diag=None):
    """group placing the artwork centred (with optical bias) inside a size×size canvas, max side = frac*size"""
    x0, y0, x1, y1 = bounds(c)
    w, h = x1 - x0, y1 - y0
    s = frac * size / max(w, h)
    if diag:  # fit the bounding-box diagonal inside a circle of diameter diag*size (Android safe zone)
        s = min(s, diag * size / math.hypot(w, h))
    tx = size / 2 - s * (x0 + w / 2)
    ty = size / 2 - s * (y0 + h / 2) - cy_bias * size
    if colored:
        inner = "".join(f'<path fill="{col}" d="{geom_d(g)}"/>' for g, col in c["parts"])
    else:
        inner = f'<path fill="{color}" fill-rule="evenodd" d="{geom_d(mono_geom(c))}"/>'
    return f'<g transform="translate({f(tx)} {f(ty)}) scale({s:.4f})">{inner}</g>'

def bg_defs(bg, size, gid):
    kind, a, b = bg
    if kind == "linear":
        return (f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="{size}" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')
    return (f'<radialGradient id="{gid}" cx="{size/2}" cy="{size*0.56}" r="{size*0.62}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient>')

def write(name, content):
    with open(os.path.join(OUT, name), "w") as fh: fh.write(content)

ICON_FRAC = {"a-coro": 0.64, "b-fogata": 0.62, "c-cuerdas": 0.62, "d-pajaro": 0.66}
for key, c in CONCEPTS.items():
    # 1. black symbol (256) for the concept sheet / audit
    write(f"{key}-symbol.svg", svg(art(c, 256, 0.9, colored=False), title=f"{c['name']} symbol"))
    # 2. colour symbol on transparent (256)
    write(f"{key}-symbol-color.svg", svg(art(c, 256, 0.9), title=f"{c['name']} colour"))
    for variant, bgk in (("icon", "bg"), ("icon-dark", "dark_bg")):
        d = bg_defs(c[bgk], 1024, "bg")
        write(f"{key}-{variant}.svg", svg(f'<rect width="1024" height="1024" fill="url(#bg)"/>' +
                                          art(c, 1024, ICON_FRAC[key], cy_bias=0.0), vb=1024,
                                          title=f"{c['name']} app icon {variant}", extra_defs=d))
    # Android adaptive (108dp → 432 px): fg within the 66dp safe circle, bg full bleed
    write(f"{key}-adaptive-fg.svg", svg(art(c, 432, 0.56, diag=0.6), vb=432, title=f"{c['name']} adaptive foreground"))
    write(f"{key}-adaptive-bg.svg", svg('<rect width="432" height="432" fill="url(#bg)"/>', vb=432,
                                        title=f"{c['name']} adaptive background", extra_defs=bg_defs(c["bg"], 432, "bg")))
    write(f"{key}-mono.svg", svg(art(c, 432, 0.56, colored=False, color="#000", diag=0.6), vb=432,
                                 title=f"{c['name']} monochrome (themed icon)"))
json.dump({k: v["name"] for k, v in CONCEPTS.items()}, open(os.path.join(OUT, "names.json"), "w"))
print("ok")
