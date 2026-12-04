"""Round 1: black-first explorations of four directions."""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import *

OUT = os.path.join(os.path.dirname(__file__), "..", "iter")

def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

# ---------- A: Acorde (three whole notes stacked as a chord) ----------
def whole_note(cx, cy, rx=60, ry=38, rot=-20, hrx=17, hry=29, hrot=-55):
    return ellipse_path(cx, cy, rx, ry, rot) + " " + ellipse_path(cx, cy, hrx, hry, hrot)

a1 = " ".join(whole_note(128, y) for y in (70, 128, 186))
save("a-acorde-v1.svg", f'<path fill="#111" fill-rule="evenodd" d="{a1}"/>', "Acorde v1 vertical")
a1b = " ".join(whole_note(x, y) for x, y in ((84, 176), (128, 128), (172, 80)))
save("a-acorde-v1b.svg", f'<path fill="#111" fill-rule="evenodd" d="{a1b}"/>', "Acorde v1b diagonal")

# ---------- B: Lenguas de fuego ----------
def tongue(bx, by, r, tx, ty, lean=0.0):
    h = by - ty
    return (f"M{pt(bx - r, by)} C{pt(bx - r, by - r * 1.25)} {pt(tx - r * 0.55 + lean, ty + h * 0.42)} {pt(tx, ty)} "
            f"C{pt(tx + r * 0.2 + lean, ty + h * 0.38)} {pt(bx + r, by - r * 0.9)} {pt(bx + r, by)} "
            f"A{f(r)} {f(r)} 0 0 1 {pt(bx - r, by)}Z")

b_c = tongue(132, 170, 54, 140, 22, 6)
b_l = tongue(98, 186, 38, 46, 92, -10)
b_r = tongue(170, 188, 36, 214, 104, 8)
save("b-llama-v1.svg", f'<path fill="#111" fill-rule="evenodd" d="{b_l} {b_c} {b_r}"/>', "Llama v1 evenodd")
save("b-llama-v1-union.svg", f'<path fill="#111" d="{b_l} {b_c} {b_r}"/>', "Llama v1 union")

# ---------- C: C que pasa pagina ----------
def c_letter(R=100, r=54, cx=128, cy=128, cutx=196, fold=34, gap=5):
    # vertical terminals at x=cutx; dog-ear on the top terminal's outer corner
    yo = cy - math.sqrt(R * R - (cutx - cx) ** 2)   # outer arc meets cut (top)
    yi = cy - math.sqrt(r * r - (cutx - cx) ** 2) if cutx - cx < r else None
    # if the cut is beyond inner radius, the inner edge ends on the inner arc at angle where x=cutx is impossible
    # -> use inner terminal where inner arc reaches its angle aligned with the cut via horizontal line
    return yo, yi

def arc_pts(cx, cy, R, a0, a1, n=24):
    return [polar(cx, cy, R, a0 + (a1 - a0) * i / n) for i in range(n + 1)]

def reflect(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
    px, py = x1 + t * dx, y1 + t * dy
    return 2 * px - x, 2 * py - y

def c_page(R=100, r=52, cx=128, cy=128, open_deg=42, fold_deg=26, gap=6):
    a_top = 360 - open_deg        # top terminal angle (radial cut)
    a_bot = open_deg
    # body: from bottom terminal clockwise to top terminal
    po0, po1 = polar(cx, cy, R, a_bot), polar(cx, cy, R, a_top)
    pi0, pi1 = polar(cx, cy, r, a_bot), polar(cx, cy, r, a_top)
    # dog-ear: fold line from outer arc at (a_top - fold_deg) to inner point along the terminal edge
    A = polar(cx, cy, R, a_top - fold_deg)
    B = polar(cx, cy, (R + r) / 2 - 6, a_top)   # on the radial terminal edge
    # flap = region beyond fold line (outer arc from A to po1, edge from po1 to B)
    flap = [A] + arc_pts(cx, cy, R, a_top - fold_deg, a_top, 12)[1:] + [B]
    flap_ref = [reflect(p, A, B) for p in flap]
    # body path: bottom terminal -> outer arc to A -> straight to B (fold line) -> down edge to inner -> inner arc back
    # pull the body back from the fold line by `gap` (shift A,B along normal toward the body)
    dx, dy = B[0] - A[0], B[1] - A[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    # pick normal pointing toward circle body (toward the flap reflection side)
    mid = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
    fr_mid = flap_ref[len(flap_ref) // 2]
    if (fr_mid[0] - mid[0]) * nx + (fr_mid[1] - mid[1]) * ny < 0:
        nx, ny = -nx, -ny
    body = (f"M{pt(*po0)} A{f(R)} {f(R)} 0 1 1 {pt(*A)} L{pt(*B)} L{pt(*pi1)} "
            f"A{f(r)} {f(r)} 0 1 0 {pt(*pi0)}Z")
    fl = "M" + " L".join(pt(x + nx * 0, y + ny * 0) for x, y in flap_ref) + "Z"
    return body, fl, (nx, ny, A, B)

body, flap, _ = c_page()
save("c-pagina-v1.svg", f'<path fill="#111" d="{body}"/><path fill="#111" fill-opacity=".45" d="{flap}"/>', "C pagina v1")

# ---------- D: Paloma cantora ----------
d1 = ("M34 124 C70 128 96 112 120 88 C132 62 150 48 172 48 C196 48 210 64 212 80 "
      "L240 58 L216 92 L238 106 L210 104 "
      "C222 130 220 176 190 200 C166 220 120 222 90 204 C70 190 58 168 54 148 Z")
wing = "M78 150 C104 124 150 122 178 146 C150 176 108 182 78 150 Z"
eye = ellipse_path(178, 78, 6, 6)
save("d-paloma-v1.svg", f'<path fill="#111" fill-rule="evenodd" d="{d1} {wing} {eye}"/>', "Paloma v1")
print("ok")
