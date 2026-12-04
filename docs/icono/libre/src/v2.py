"""Round 2: Acorde replaced by Coro (choir = waveform); C becomes six-string C; flame and dove refined."""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import *

OUT = os.path.join(os.path.dirname(__file__), "..", "iter")

def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

# ---------- A: Coro (five singers whose heights draw a melody / waveform) ----------
def capsule(cx, top, bottom, w):
    r = w / 2
    return (f"M{pt(cx - r, bottom - r)} V{f(top + r)} A{f(r)} {f(r)} 0 0 1 {pt(cx + r, top + r)} "
            f"V{f(bottom - r)} A{f(r)} {f(r)} 0 0 1 {pt(cx - r, bottom - r)}Z")

def coro(heights, xs, w=28, head=15, gap=8, floor=222):
    parts = []
    for x, h in zip(xs, heights):
        top = floor - h
        parts.append(capsule(x, top, floor, w))
        parts.append(ellipse_path(x, top - gap - head, head, head))
    return " ".join(parts)

xs = [48, 88, 128, 168, 208]
save("a-coro-v2.svg", f'<path fill="#111" d="{coro([62, 100, 138, 96, 70], xs)}"/>', "Coro v2")
save("a-coro-v2b.svg", f'<path fill="#111" d="{coro([84, 120, 92, 138, 66], xs)}"/>', "Coro v2b melody")
# heads only open-mouth? variant: bodies rounded at bottom too, centred waveform
def coro_wave(heights, xs, w=28, head=15, gap=8, axis=150):
    parts = []
    for x, h in zip(xs, heights):
        top, bot = axis - h / 2, axis + h / 2
        parts.append(capsule(x, top, bot, w))
        parts.append(ellipse_path(x, top - gap - head, head, head))
    return " ".join(parts)
save("a-coro-v2c.svg", f'<path fill="#111" d="{coro_wave([56, 104, 150, 96, 60], xs)}"/>', "Coro v2c waveform")

# ---------- B: Llama, side tongues tucked in ----------
def tongue(bx, by, r, tx, ty, lean=0.0, k=1.25):
    h = by - ty
    return (f"M{pt(bx - r, by)} C{pt(bx - r, by - r * k)} {pt(tx - r * 0.55 + lean, ty + h * 0.42)} {pt(tx, ty)} "
            f"C{pt(tx + r * 0.2 + lean, ty + h * 0.38)} {pt(bx + r, by - r * 0.9)} {pt(bx + r, by)} "
            f"A{f(r)} {f(r)} 0 0 1 {pt(bx - r, by)}Z")

c = tongue(130, 166, 56, 140, 20, 8)
l = tongue(102, 188, 38, 82, 98, 4)
r = tongue(160, 190, 34, 182, 112, 10)
save("b-llama-v2.svg", f'<path fill="#111" fill-rule="evenodd" d="{l} {c} {r}"/>', "Llama v2 evenodd")
# nested version, three tongues sharing the base, each smaller one shifted right
n1 = tongue(122, 170, 66, 146, 18, 12)
n2 = tongue(132, 188, 46, 150, 84, 10)
n3 = tongue(140, 202, 28, 150, 140, 6)
save("b-llama-v2b.svg", f'<path fill="#111" fill-rule="evenodd" d="{n1} {n2} {n3}"/>', "Llama v2b nested")

# ---------- C: C de seis cuerdas ----------
def band(cx, cy, r_in, r_out, a0, a1):
    """annular sector from a0 to a1 (deg, clockwise) with round caps"""
    rm, hw = (r_in + r_out) / 2, (r_out - r_in) / 2
    o0, o1 = polar(cx, cy, r_out, a0), polar(cx, cy, r_out, a1)
    i0, i1 = polar(cx, cy, r_in, a0), polar(cx, cy, r_in, a1)
    large = 1 if (a1 - a0) % 360 > 180 else 0
    return (f"M{pt(*o0)} A{f(r_out)} {f(r_out)} 0 {large} 1 {pt(*o1)} A{f(hw)} {f(hw)} 0 0 1 {pt(*i1)} "
            f"A{f(r_in)} {f(r_in)} 0 {large} 0 {pt(*i0)} A{f(hw)} {f(hw)} 0 0 1 {pt(*o0)}Z")

def c_strings(n=6, R=108, r=38, open_deg=44, ratio=2.0, cx=132, cy=128, stagger=0):
    unit = (R - r) / (n * ratio + (n - 1))
    parts = []
    for i in range(n):
        ro = R - i * unit * (ratio + 1)
        ri = ro - unit * ratio
        rm = (ro + ri) / 2
        hw = (ro - ri) / 2
        # keep the caps' tangent points on a common radial line: shrink angle by cap size
        da = math.degrees(hw / rm)
        a0 = open_deg + da + stagger * i
        a1 = 360 - open_deg - da - stagger * i
        parts.append(band(cx, cy, ri, ro, a0, a1))
    return " ".join(parts)

save("c-cuerdas-v2.svg", f'<path fill="#111" d="{c_strings(6)}"/>', "C seis cuerdas v2")
save("c-cuerdas-v2b.svg", f'<path fill="#111" d="{c_strings(4, ratio=2.4)}"/>', "C cuatro cuerdas v2b")
save("c-cuerdas-v2c.svg", f'<path fill="#111" d="{c_strings(6, stagger=-3)}"/>', "C seis cuerdas staggered")

# ---------- D: Paloma cantora (geometric) ----------
hx, hy, hr = 168, 86, 40
n0 = polar(hx, hy, hr, 160); fr = polar(hx, hy, hr, 350)
bx, by, br = 124, 150, 74
b45 = polar(bx, by, br, 45); b165 = polar(bx, by, br, 165)
d2 = (f"M30 118 C60 128 96 118 {pt(*n0)} A{hr} {hr} 0 1 1 {pt(*fr)} "
      f"L244 60 L214 92 L240 110 L207 104 "
      f"C216 130 206 176 {pt(*b45)} A{br} {br} 0 0 1 {pt(*b165)} C44 150 38 134 30 118Z")
wing = "M68 152 C94 120 150 116 184 142 C152 154 110 170 68 152Z"
eye = ellipse_path(176, 80, 7, 7)
save("d-paloma-v2.svg", f'<path fill="#111" fill-rule="evenodd" d="{d2} {wing} {eye}"/>', "Paloma v2")
print("ok")
