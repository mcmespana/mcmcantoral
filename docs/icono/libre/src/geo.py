"""Small geometry helpers to write clean SVG path data (no dependencies)."""
import math

def f(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

def pt(x, y):
    return f"{f(x)} {f(y)}"

def ellipse_path(cx, cy, rx, ry, rot_deg=0.0, reverse=False):
    """Ellipse as two arcs (rotation in degrees). reverse=True flips winding (for holes with nonzero)."""
    a = math.radians(rot_deg)
    ux, uy = math.cos(a), math.sin(a)
    x1, y1 = cx + rx * ux, cy + rx * uy
    x2, y2 = cx - rx * ux, cy - rx * uy
    sweep = 0 if reverse else 1
    return (f"M{pt(x1, y1)} A{f(rx)} {f(ry)} {f(rot_deg)} 0 {sweep} {pt(x2, y2)} "
            f"A{f(rx)} {f(ry)} {f(rot_deg)} 0 {sweep} {pt(x1, y1)}Z")

def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)

def svg(body, vb=256, title="", extra_defs=""):
    w = vb if isinstance(vb, (int, float)) else vb[0]
    h = vb if isinstance(vb, (int, float)) else vb[1]
    t = f"<title>{title}</title>" if title else ""
    d = f"<defs>{extra_defs}</defs>" if extra_defs else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f"{t}{d}{body}</svg>\n")
