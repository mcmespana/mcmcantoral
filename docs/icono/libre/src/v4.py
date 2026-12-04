"""Round 4: a real flame silhouette for Vidriera; songbird fixes."""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import *
from v3 import cubic, clip, line_eq, area, facets, poly_d

OUT = os.path.join(os.path.dirname(__file__), "..", "iter")
def save(name, body, title):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(svg(body, title=title))

def flame2(s=1.0, dx=0, dy=0):
    """Flame: round base r=66 at (128,172); left flank S-curve to a tip leaning left; right flank with a
    secondary tongue."""
    T = lambda p: (dx + 128 + (p[0] - 128) * s, dy + 128 + (p[1] - 128) * s)
    bx, by, r = 128, 172, 66
    tip = (112, 12)
    seg = []
    seg += cubic((bx - r, by), (bx - r, by - 46), (84, 112), (92, 82))
    seg += cubic((92, 82), (100, 52), (96, 34), tip)[1:]
    seg += cubic(tip, (148, 34), (168, 64), (160, 104))[1:]        # into the notch
    seg += cubic((160, 104), (176, 96), (188, 82), (192, 62))[1:]   # second tongue tip
    seg += cubic((192, 62), (210, 96), (bx + r, by - 40), (bx + r, by))[1:]
    seg += [polar(bx, by, r, a) for a in range(6, 181, 6)]
    return [T(p) for p in seg]

out = flame2()
save("b-flame-v4.svg", f'<path fill="#111" d="{poly_d(out)}"/>', "flame v4")
L1 = [((132, 250), (112, 0)), ((30, 128), (240, 100)), ((50, 236), (200, 140)), ((128, 160), (250, 210))]
cells = facets(out, L1, 9)
save("b-vidriera-v4.svg", "".join(f'<path fill="#111" d="{poly_d(c)}"/>' for c in cells), "Vidriera v4")
L2 = [((128, 240), (104, 10)), ((128, 240), (196, 50)), ((40, 150), (128, 120)), ((128, 140), (240, 150)), ((60, 216), (200, 216))]
cells = facets(out, L2, 8)
save("b-vidriera-v4b.svg", "".join(f'<path fill="#111" d="{poly_d(c)}"/>' for c in cells), "Vidriera v4b")
print("ok")
