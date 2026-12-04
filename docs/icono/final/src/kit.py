"""MCM Cantoral — app icon kit, concept C «Seis cuerdas», palette Azul 3 (marino + cielo→blanco).

Pure-arc construction (no polylines). Every string is an annular sector with semicircular caps:
  outer arc -> cap arc -> inner arc -> cap arc, all SVG `A` commands.

Master grid (1024 icon):  outer radius 330, string width 32, gap 12 (pitch 44), counter radius 78.
  6 strings, centre-line radii (outer->inner): 314, 270, 226, 182, 138, 94.
  Opening: the cap TIPS sit on rays at ±44° (outer) fanning to ±29° (inner): 3° per string.
Small cut (<= 48 px): same outer radius and counter, 3 strings of width 64, gap 30,
  centre-line radii 298, 204, 110; tips at ±44°, ±38°, ±32°.
"""
import math, os, json

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
MASTER, BUILD = os.path.join(ROOT, "master"), os.path.join(ROOT, "build")

MARINO, MARINO_TOP = "#1E317E", "#2A3F8E"
STRINGS6 = ["#31AADF", "#55BDE5", "#9BD9EC", "#BCE6F3", "#DDF3F9", "#FFFFFF"]   # outer -> inner
STRINGS3 = ["#31AADF", "#9BD9EC", "#FFFFFF"]
TINT6 = ["#B3B3B3", "#C2C2C2", "#DBDBDB", "#E7E7E7", "#F3F3F3", "#FFFFFF"]     # luminance-mapped greys
TINT3 = ["#B3B3B3", "#DBDBDB", "#FFFFFF"]

def spec(small=False):
    if small:
        return dict(R=330, w=64, g=30, tips=[44, 38, 32])
    return dict(R=330, w=32, g=12, tips=[44, 41, 38, 35, 32, 29])

def strings(sp):
    """[(rm, hw, tip_deg)] outer -> inner, in local units (circle centre at 0,0)."""
    out = []
    for i, tip in enumerate(sp["tips"]):
        ro = sp["R"] - i * (sp["w"] + sp["g"])
        hw = sp["w"] / 2
        out.append((ro - hw, hw, tip))
    return out

def P(r, deg):
    a = math.radians(deg)
    return r * math.cos(a), r * math.sin(a)

def sample_points(sp):
    """points on the outline (for bbox / safe-zone checks only)."""
    pts = []
    for rm, hw, tip in strings(sp):
        da = math.degrees(hw / rm)                 # cap centre angle offset so the tip lands on the ray
        a0, a1 = tip + da, 360 - tip - da
        for k in range(361):
            a = a0 + (a1 - a0) * k / 360
            pts += [P(rm + hw, a), P(rm - hw, a)]
        for ac in (a0, a1):
            cx, cy = P(rm, ac)
            pts += [(cx + hw * math.cos(t / 36 * math.pi), cy + hw * math.sin(t / 36 * math.pi)) for t in range(72)]
    return pts

def bbox(sp):
    pts = sample_points(sp)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

def fmt(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

def paths(sp, s, ox, oy):
    """path data per string, scaled by s and with the circle centre at (ox, oy)."""
    out = []
    T = lambda p: (ox + p[0] * s, oy + p[1] * s)
    for rm, hw, tip in strings(sp):
        da = math.degrees(hw / rm)
        a0, a1 = tip + da, 360 - tip - da
        ro, ri, h = (rm + hw) * s, (rm - hw) * s, hw * s
        o0, o1 = T(P(rm + hw, a0)), T(P(rm + hw, a1))
        i0, i1 = T(P(rm - hw, a0)), T(P(rm - hw, a1))
        d = (f"M{fmt(o0[0])} {fmt(o0[1])}"
             f"A{fmt(ro)} {fmt(ro)} 0 1 1 {fmt(o1[0])} {fmt(o1[1])}"
             f"A{fmt(h)} {fmt(h)} 0 0 1 {fmt(i1[0])} {fmt(i1[1])}"
             f"A{fmt(ri)} {fmt(ri)} 0 1 0 {fmt(i0[0])} {fmt(i0[1])}"
             f"A{fmt(h)} {fmt(h)} 0 0 1 {fmt(o0[0])} {fmt(o0[1])}Z")
        out.append(d)
    return out

NUDGE = 0.016

def place(sp, size, height_frac=None, safe_r=None, cx=None, cy=None):
    """scale + origin so the C's bbox is centred in a size×size canvas.
    height_frac: C height as a fraction of the canvas. safe_r: every point within this radius of the canvas centre."""
    x0, y0, x1, y1 = bbox(sp)
    w, h = x1 - x0, y1 - y0
    if height_frac:
        s = height_frac * size / h
    else:
        far = max(math.hypot(px - (x0 + w / 2) + NUDGE * h, py - (y0 + h / 2)) for px, py in sample_points(sp))
        s = safe_r / far
    cxc = size / 2 if cx is None else cx
    cyc = size / 2 if cy is None else cy
    # optical centring: the open side makes a bbox-centred C look left-heavy (its area centroid sits
    # ~12 px left of centre at 1024); move it right by 1.6 % of its height (~10.5 px at 1024)
    ox = cxc - s * (x0 + w / 2) + NUDGE * h * s
    oy = cyc - s * (y0 + h / 2)
    return s, ox, oy

def svg_doc(w, h, body, title, defs=""):
    d = f"<defs>{defs}</defs>" if defs else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(w)} {fmt(h)}" width="{fmt(w)}" height="{fmt(h)}">'
            f"<title>{title}</title>{d}{body}</svg>\n")

def bg(size, flat=False, color=MARINO, top=MARINO_TOP):
    if flat:
        return "", f'<rect width="{size}" height="{size}" fill="{color}"/>'
    defs = (f'<linearGradient id="marino" x1="0" y1="0" x2="0" y2="{size}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{color}"/></linearGradient>')
    return defs, f'<rect width="{size}" height="{size}" fill="url(#marino)"/>'

def symbol_body(sp, s, ox, oy, colors=None, mono=None):
    ds = paths(sp, s, ox, oy)
    if mono:
        return f'<path fill="{mono}" d="{" ".join(ds)}"/>'
    return "".join(f'<path fill="{c}" d="{d}"/>' for c, d in zip(colors, ds))

def write(folder, name, content):
    with open(os.path.join(folder, name), "w") as fh:
        fh.write(content)

S6, S3 = spec(), spec(True)
ICON_H = 0.645            # C height in the 1024 icon (≈ 660 px)
report = {}

# ---------- masters
s, ox, oy = place(S6, 1024, ICON_H)
report["icon"] = dict(scale=round(s, 4), circle_centre=(round(ox, 1), round(oy, 1)), bbox=bbox(S6))
defs, rect = bg(1024)
write(MASTER, "c-marino-icon.svg", svg_doc(1024, 1024, rect + symbol_body(S6, s, ox, oy, STRINGS6),
                                           "MCM Cantoral — icono (Seis cuerdas, marino)", defs))
# transparent symbol, tight viewBox (bbox + 2 % padding)
x0, y0, x1, y1 = bbox(S6); pad = 0.02 * (y1 - y0)
W, H = (x1 - x0) + 2 * pad, (y1 - y0) + 2 * pad
write(MASTER, "c-marino-symbol.svg", svg_doc(W, H, symbol_body(S6, 1, pad - x0, pad - y0, STRINGS6),
                                             "MCM Cantoral — símbolo"))
write(MASTER, "c-marino-mono.svg", svg_doc(W, H, symbol_body(S6, 1, pad - x0, pad - y0, mono="#000000"),
                                           "MCM Cantoral — símbolo a una tinta"))
x0s, y0s, x1s, y1s = bbox(S3); pads = 0.02 * (y1s - y0s)
write(MASTER, "c-marino-small.svg", svg_doc((x1s - x0s) + 2 * pads, (y1s - y0s) + 2 * pads,
                                            symbol_body(S3, 1, pads - x0s, pads - y0s, STRINGS3),
                                            "MCM Cantoral — corte pequeño (3 cuerdas, ≤ 48 px)"))
s3, ox3, oy3 = place(S3, 1024, ICON_H)
write(MASTER, "c-marino-small-icon.svg", svg_doc(1024, 1024, rect + symbol_body(S3, s3, ox3, oy3, STRINGS3),
                                                 "MCM Cantoral — icono pequeño (3 cuerdas)", defs))

# ---------- build SVGs for each PNG export (all 1024 unless noted)
write(BUILD, "icon.svg", svg_doc(1024, 1024, rect + symbol_body(S6, s, ox, oy, STRINGS6), "icon", defs))
write(BUILD, "icon-dark.svg", svg_doc(1024, 1024, symbol_body(S6, s, ox, oy, STRINGS6), "icon dark (transparent)"))
write(BUILD, "icon-tinted.svg", svg_doc(1024, 1024, '<rect width="1024" height="1024" fill="#000000"/>' +
                                        symbol_body(S6, s, ox, oy, TINT6), "icon tinted"))
# Android adaptive: 108 dp -> 1024 px; safe circle 66 dp -> radius 312.9 px; keep 4 % margin -> 300 px
sa, oxa, oya = place(S6, 1024, safe_r=300)
report["adaptive"] = dict(scale=round(sa, 4), safe_radius_px=300)
write(BUILD, "adaptive-icon.svg", svg_doc(1024, 1024, symbol_body(S6, sa, oxa, oya, STRINGS6), "adaptive foreground"))
write(BUILD, "adaptive-bg.svg", svg_doc(1024, 1024, rect, "adaptive background", defs))
write(BUILD, "monochrome-icon.svg", svg_doc(1024, 1024, symbol_body(S6, sa, oxa, oya, mono="#FFFFFF"), "monochrome"))
# splash: symbol fills the square (C height 92 %), transparent
ss, oxs, oys = place(S6, 1024, 0.92)
write(BUILD, "splash-icon.svg", svg_doc(1024, 1024, symbol_body(S6, ss, oxs, oys, STRINGS6), "splash icon"))
# maskable web icon: whole symbol inside the 80 % safe circle (radius 0.4·size), margin -> 0.37·size
sm, oxm, oym = place(S6, 512, safe_r=0.37 * 512)
dm, rm_ = bg(512)
write(BUILD, "icon-maskable-512.svg", svg_doc(512, 512, rm_ + symbol_body(S6, sm, oxm, oym, STRINGS6), "maskable", dm))
# favicon: small cut on a rounded-square marino tile, 48 px
sf, oxf, oyf = place(S3, 48, 0.68)
write(BUILD, "favicon.svg", svg_doc(48, 48, f'<rect width="48" height="48" rx="10" fill="{MARINO}"/>' +
                                    symbol_body(S3, sf, oxf, oyf, STRINGS3), "favicon"))
json.dump(report, open(os.path.join(BUILD, "geometry.json"), "w"), indent=1)
print(json.dumps(report, indent=1))
