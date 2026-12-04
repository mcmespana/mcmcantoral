"""Concept A (Coro) recoloured: MCM brand blues and the app's own tokens (ink + amber)."""
import math, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import Point, box
from shapely.ops import unary_union
from v6 import geom_d
from geo import svg, f

OUT = os.path.join(HERE, "..", "final")

# Brand blues sampled from the official logos (images 6 and 7)
DEEP, LIGHT, SKY, NAVY = "#006CB0", "#9BD9EC", "#31AADF", "#1E317E"
# App tokens from constants/theme.ts
INK, CARD, AMBER, AMBER_STAGE, CREAM, PAPER, ON_ACCENT, CHORD_LIGHT = (
    "#0D0C0A", "#1B1915", "#FFBE2E", "#FFC23D", "#F5F0E6", "#FAF7F0", "#1A1404", "#9A5B00")
LEADER_GLOW = "#FFE38A"   # derived: AMBER lightened toward white (not a token)

def singers(cross=False):
    xs = [44, 86, 128, 170, 212]; hs = [58, 92, 128, 88, 62]
    w, head, gap, floor = 34, 19, 7, 216
    out = []
    for i, (x, h) in enumerate(zip(xs, hs)):
        top = floor - h
        body = box(x - w / 2, top + w / 2, x + w / 2, floor - w / 2).union(
            Point(x, top + w / 2).buffer(w / 2, 64)).union(Point(x, floor - w / 2).buffer(w / 2, 64))
        g = body.union(Point(x, top - gap - head).buffer(head, 96))
        if cross and i == 2:
            # arms open across the upper body: the leader conducting = a quiet cross
            arms = box(x - 30, top + 22, x + 30, top + 36)
            arms = arms.buffer(-6.9, 32).buffer(6.9, 32)
            # keep a gap from the neighbours' heads/bodies
            g = g.union(arms)
        out.append(g)
    if cross:
        lead = out[2]
        for k in (1, 3):
            out[k] = out[k].difference(lead.buffer(7))
    return out

def variant(cols, cross=False):
    return [(g, c) for g, c in zip(singers(cross), cols)]

V = {
  # --- brand blues
  "a-coro-azul-profundo": dict(label="Azul 1 · Fondo azul de marca", cols=[LIGHT, LIGHT, "#FFFFFF", LIGHT, LIGHT],
        bg=("linear", "#0A7DC4", "#005A96"), dark=("linear", "#0B2A4C", "#06172C"),
        dark_cols=[LIGHT, LIGHT, "#FFFFFF", LIGHT, LIGHT]),
  "a-coro-azul-blanco": dict(label="Azul 2 · Fondo blanco", cols=[LIGHT, SKY, DEEP, SKY, LIGHT],
        bg=("linear", "#FFFFFF", "#EEF7FC"), dark=("linear", "#0B2A4C", "#06172C"),
        dark_cols=[DEEP, SKY, "#FFFFFF", SKY, DEEP]),
  "a-coro-azul-marino": dict(label="Azul 3 · Marino con cielo", cols=[SKY, LIGHT, "#FFFFFF", LIGHT, SKY],
        bg=("linear", "#2A3F8E", NAVY), dark=("linear", "#131F4A", "#0A1129"),
        dark_cols=[SKY, LIGHT, "#FFFFFF", LIGHT, SKY]),
  # --- app palette
  "a-coro-ambar-tinta": dict(label="Ámbar 1 · Tinta, ámbar y vela", cols=[CHORD_LIGHT, AMBER, LEADER_GLOW, AMBER, CHORD_LIGHT],
        bg=("radial", CARD, INK), dark=("radial", "#14120F", "#000000"),
        dark_cols=[CHORD_LIGHT, AMBER, LEADER_GLOW, AMBER, CHORD_LIGHT]),
  "a-coro-ambar-crema": dict(label="Ámbar 2 · Tinta, crema y ámbar", cols=[CREAM, CREAM, AMBER, CREAM, CREAM],
        bg=("linear", CARD, INK), dark=("linear", "#0D0C0A", "#000000"),
        dark_cols=[CREAM, CREAM, AMBER, CREAM, CREAM]),
  "a-coro-ambar-fondo": dict(label="Ámbar 3 · Fondo ámbar", cols=[ON_ACCENT, ON_ACCENT, PAPER, ON_ACCENT, ON_ACCENT],
        bg=("linear", AMBER_STAGE, AMBER), dark=("linear", CARD, INK),
        dark_cols=[AMBER, AMBER, PAPER, AMBER, AMBER]),
  # --- bonus
  "a-coro-azul-cruz": dict(label="Extra · El que dirige abre los brazos (cruz)", cols=[LIGHT, LIGHT, "#FFFFFF", LIGHT, LIGHT],
        bg=("linear", "#0A7DC4", "#005A96"), dark=("linear", "#0B2A4C", "#06172C"),
        dark_cols=[LIGHT, LIGHT, "#FFFFFF", LIGHT, LIGHT], cross=True),
}

def bg_defs(bg, size):
    kind, a, b = bg
    if kind == "linear":
        return (f'<linearGradient id="bg" x1="0" y1="0" x2="0" y2="{size}" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')
    return (f'<radialGradient id="bg" cx="{size/2}" cy="{size*0.5}" r="{size*0.7}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient>')

def art(parts, size, frac, diag=None, mono=None):
    u = unary_union([g for g, _ in parts]); x0, y0, x1, y1 = u.bounds
    w, h = x1 - x0, y1 - y0
    s = frac * size / max(w, h)
    if diag: s = min(s, diag * size / math.hypot(w, h))
    tx, ty = size / 2 - s * (x0 + w / 2), size / 2 - s * (y0 + h / 2)
    inner = (f'<path fill="{mono}" d="{" ".join(geom_d(g) for g, _ in parts)}"/>' if mono else
             "".join(f'<path fill="{c}" d="{geom_d(g)}"/>' for g, c in parts))
    return f'<g transform="translate({f(tx)} {f(ty)}) scale({s:.4f})">{inner}</g>'

def write(name, s):
    open(os.path.join(OUT, name), "w").write(s)

for key, v in V.items():
    cross = v.get("cross", False)
    p, pd = variant(v["cols"], cross), variant(v["dark_cols"], cross)
    write(f"{key}-icon.svg", svg('<rect width="1024" height="1024" fill="url(#bg)"/>' + art(p, 1024, 0.64), 1024,
                                 f"Coro {v['label']}", bg_defs(v["bg"], 1024)))
    write(f"{key}-icon-dark.svg", svg('<rect width="1024" height="1024" fill="url(#bg)"/>' + art(pd, 1024, 0.64), 1024,
                                      f"Coro {v['label']} oscuro", bg_defs(v["dark"], 1024)))
    write(f"{key}-adaptive-fg.svg", svg(art(p, 432, 0.56, diag=0.6), 432, "adaptive foreground"))
    write(f"{key}-adaptive-bg.svg", svg('<rect width="432" height="432" fill="url(#bg)"/>', 432, "adaptive background",
                                        bg_defs(v["bg"], 432)))
    write(f"{key}-mono.svg", svg(art(p, 432, 0.56, diag=0.6, mono="#000"), 432, "monochrome"))
json.dump({k: v["label"] for k, v in V.items()}, open(os.path.join(OUT, "paletas.json"), "w"), ensure_ascii=False)
print("ok")
