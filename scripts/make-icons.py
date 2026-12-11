"""Rasterize the SolSeeker gradient flame (same path as src/features/core/ui/brand.tsx) into app icons."""
import re, sys
from PIL import Image, ImageDraw

PATH = ("M12.6 1.8c.6 3.3-1.1 5.2-2.7 7C8.3 10.6 6.5 12.4 6.5 15.4c0 3.7 2.6 6.8 5.9 6.8s6.1-2.9 6.1-6.7"
        "c0-2.6-1.2-4.6-2.6-6.2-.2 1.5-.9 2.6-2 3.1.5-3.8-.1-7.5-1.3-10.6z")
PURPLE, BLUE = (0x99, 0x45, 0xFF), (0x2F, 0x80, 0xED)
BG = (0x12, 0x09, 0x2A)  # deep Solana-night purple

def flame_points(steps=40):
    toks = re.findall(r"[MmCcSsZz]|-?(?:\d+\.?\d*|\.\d+)", PATH)
    pts, i, cmd, cur, last_ctrl = [], 0, None, (0.0, 0.0), None
    def bez(p0, p1, p2, p3):
        for k in range(1, steps + 1):
            t = k / steps; u = 1 - t
            pts.append((u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],
                        u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]))
    while i < len(toks):
        if re.match(r"[A-Za-z]", toks[i]):
            cmd = toks[i]; i += 1
            if cmd in "Zz": break
        n = lambda j: float(toks[i + j])
        if cmd == "M":
            cur = (n(0), n(1)); pts.append(cur); i += 2; cmd = "L"
        elif cmd in "Cc":
            o = cur if cmd == "c" else (0, 0)
            p1 = (o[0]+n(0), o[1]+n(1)); p2 = (o[0]+n(2), o[1]+n(3)); p3 = (o[0]+n(4), o[1]+n(5))
            bez(cur, p1, p2, p3); last_ctrl, cur = p2, p3; i += 6
        elif cmd in "Ss":
            o = cur if cmd == "s" else (0, 0)
            p1 = (2*cur[0]-last_ctrl[0], 2*cur[1]-last_ctrl[1]) if last_ctrl else cur
            p2 = (o[0]+n(0), o[1]+n(1)); p3 = (o[0]+n(2), o[1]+n(3))
            bez(cur, p1, p2, p3); last_ctrl, cur = p2, p3; i += 4
        else:
            raise ValueError(cmd)
    return pts

PTS = flame_points()
X0 = min(p[0] for p in PTS); X1 = max(p[0] for p in PTS); Y0 = min(p[1] for p in PTS); Y1 = max(p[1] for p in PTS)

def flame_layer(canvas, height_frac, mono=False, ss=4):
    """Return an RGBA canvas x canvas image with the flame centred, height = height_frac * canvas."""
    S = canvas * ss
    scale = height_frac * S / (Y1 - Y0)
    ox = (S - (X1 - X0) * scale) / 2 - X0 * scale
    oy = (S - (Y1 - Y0) * scale) / 2 - Y0 * scale
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).polygon([(ox + x*scale, oy + y*scale) for x, y in PTS], fill=255)
    if mono:
        fill = Image.new("RGBA", (S, S), (255, 255, 255, 255))
    else:
        # Gradient along (0.2,1) -> (0.8,0) of the flame's bounding box, as in the SVG.
        bx0, by0 = ox + X0*scale, oy + Y0*scale; bw, bh = (X1-X0)*scale, (Y1-Y0)*scale
        ax, ay = bx0 + 0.2*bw, by0 + 1.0*bh; cx, cy = bx0 + 0.8*bw, by0
        dx, dy = cx - ax, cy - ay; L2 = dx*dx + dy*dy
        small = 256
        g = Image.new("RGBA", (small, small))
        px = g.load()
        for yy in range(small):
            for xx in range(small):
                X, Y = xx * S / small, yy * S / small
                t = max(0.0, min(1.0, ((X-ax)*dx + (Y-ay)*dy) / L2))
                px[xx, yy] = tuple(round(PURPLE[c] + (BLUE[c]-PURPLE[c])*t) for c in range(3)) + (255,)
        fill = g.resize((S, S), Image.BICUBIC)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(fill, (0, 0), mask)
    return out.resize((canvas, canvas), Image.LANCZOS)

def on_bg(canvas, height_frac):
    img = Image.new("RGBA", (canvas, canvas), BG + (255,))
    img.alpha_composite(flame_layer(canvas, height_frac))
    return img

if __name__ == "__main__":
    out = sys.argv[1]  # usage: python scripts/make-icons.py <out-dir>; copy results into assets/images (server-icon-192 -> server/public/icon.png)
    on_bg(1024, 0.62).save(f"{out}/icon.png")
    flame_layer(512, 0.50).save(f"{out}/android-icon-foreground.png")
    Image.new("RGBA", (512, 512), BG + (255,)).save(f"{out}/android-icon-background.png")
    flame_layer(432, 0.50, mono=True).save(f"{out}/android-icon-monochrome.png")
    flame_layer(400, 0.80).save(f"{out}/splash-icon.png")
    on_bg(192, 0.62).save(f"{out}/server-icon-192.png")
    print("ok")
