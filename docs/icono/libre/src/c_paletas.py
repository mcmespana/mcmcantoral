"""Concept C (Seis cuerdas) recoloured: Consolación blues and the app tokens."""
import math, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, "..", "..", "pylib"))
from shapely.geometry import LineString
import paletas as P   # reuses art(), bg_defs(), svg writer (and regenerates the A files, harmless)

def strings():
    n, R, r, open_deg, ratio, cx, cy, stagger = 6, 112, 28, 44, 2.7, 134, 128, -3
    unit = (R - r) / (n * ratio + (n - 1)); out = []
    for i in range(n):
        ro = R - i * unit * (ratio + 1); ri = ro - unit * ratio
        rm, hw = (ro + ri) / 2, (ro - ri) / 2
        da = math.degrees(hw / rm)
        a0 = open_deg + da + stagger * i; a1 = 360 - open_deg - da - stagger * i
        pts = [(cx + rm * math.cos(math.radians(a0 + (a1 - a0) * k / 240)),
                cy + rm * math.sin(math.radians(a0 + (a1 - a0) * k / 240))) for k in range(241)]
        out.append(LineString(pts).buffer(hw, 32, cap_style=1))
    return out

def ramp(a, b, n=6):
    A = [int(a[i:i+2], 16) for i in (1, 3, 5)]; B = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return ["#%02X%02X%02X" % tuple(round(A[j] + (B[j] - A[j]) * k / (n - 1)) for j in range(3)) for k in range(n)]

DEEP, LIGHT, SKY, NAVY, W = "#006CB0", "#9BD9EC", "#31AADF", "#1E317E", "#FFFFFF"
INK, CARD, AMBER, AMBER_STAGE, CREAM, PAPER, CHORD = "#0D0C0A", "#1B1915", "#FFBE2E", "#FFC23D", "#F5F0E6", "#FAF7F0", "#9A5B00"
V = {
 "c-cuerdas-azul-profundo": dict(label="Azul 1 · Fondo azul, cuerdas celeste → blanco", cols=ramp(LIGHT, W),
     bg=("linear", "#0A7DC4", "#005A96"), dark=("linear", "#0B2A4C", "#06172C"), dark_cols=ramp(LIGHT, W)),
 "c-cuerdas-azul-blanco": dict(label="Azul 2 · Fondo blanco, cuerdas marino → cielo", cols=[NAVY, "#14489A", DEEP, "#1A8BC9", SKY, "#66C2E6"],
     bg=("linear", W, "#EEF7FC"), dark=("linear", "#0B2A4C", "#06172C"), dark_cols=ramp(SKY, W)),
 "c-cuerdas-azul-marino": dict(label="Azul 3 · Marino, cuerdas cielo → blanco", cols=[SKY, "#55BDE5", LIGHT, "#BCE6F3", "#DDF3F9", W],
     bg=("linear", "#2A3F8E", NAVY), dark=("linear", "#131F4A", "#0A1129"), dark_cols=[SKY, "#55BDE5", LIGHT, "#BCE6F3", "#DDF3F9", W]),
 "c-cuerdas-ambar-tinta": dict(label="Ámbar 1 · Tinta, cuerdas ámbar → crema", cols=[CHORD, "#C98A12", AMBER, "#FFD36E", "#FAE3AE", CREAM],
     bg=("radial", CARD, INK), dark=("radial", "#14120F", "#000000"), dark_cols=[CHORD, "#C98A12", AMBER, "#FFD36E", "#FAE3AE", CREAM]),
 "c-cuerdas-ambar-papel": dict(label="Ámbar 2 · Papel, cuerdas tinta → ámbar", cols=[INK, "#3A2A10", "#6B4508", CHORD, "#D8920F", AMBER],
     bg=("linear", PAPER, "#F1EADB"), dark=("linear", CARD, INK), dark_cols=[CREAM, "#F9E2A8", "#FFD36E", AMBER, "#D8920F", CHORD]),
 "c-cuerdas-ambar-fondo": dict(label="Ámbar 3 · Fondo ámbar, cuerdas en tinta", cols=[INK] * 6,
     bg=("linear", AMBER_STAGE, AMBER), dark=("linear", CARD, INK), dark_cols=[AMBER] * 6),
}
G = strings()
OUT = P.OUT
for key, v in V.items():
    p = list(zip(G, v["cols"])); pd = list(zip(G, v["dark_cols"]))
    P.write(f"{key}-icon.svg", P.svg('<rect width="1024" height="1024" fill="url(#bg)"/>' + P.art(p, 1024, 0.62), 1024, v["label"], P.bg_defs(v["bg"], 1024)))
    P.write(f"{key}-icon-dark.svg", P.svg('<rect width="1024" height="1024" fill="url(#bg)"/>' + P.art(pd, 1024, 0.62), 1024, v["label"] + " oscuro", P.bg_defs(v["dark"], 1024)))
    P.write(f"{key}-adaptive-fg.svg", P.svg(P.art(p, 432, 0.56, diag=0.6), 432, "adaptive foreground"))
    P.write(f"{key}-adaptive-bg.svg", P.svg('<rect width="432" height="432" fill="url(#bg)"/>', 432, "adaptive background", P.bg_defs(v["bg"], 432)))
    P.write(f"{key}-mono.svg", P.svg(P.art(p, 432, 0.56, diag=0.6, mono="#000"), 432, "monochrome"))
json.dump({k: v["label"] for k, v in V.items()}, open(os.path.join(OUT, "c-paletas.json"), "w"), ensure_ascii=False)
print("ok c")
