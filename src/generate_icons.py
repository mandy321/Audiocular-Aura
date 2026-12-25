"""Generate Apple Pro Dark monochrome PWA icons for AuraPEQ."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
PUBLIC.mkdir(parents=True, exist_ok=True)


def render_icon(size: int) -> Image.Image:
    # Supersample 2x for crisp anti-aliased edges
    ss = size * 2
    img = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Vertical graphite gradient background (#2c2c2e -> #141416)
    bg = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    bg_draw = ImageDraw.Draw(bg)
    for y in range(ss):
        t = y / (ss - 1)
        r = int(44 * (1 - t) + 18 * t)
        g = int(44 * (1 - t) + 18 * t)
        b = int(46 * (1 - t) + 20 * t)
        bg_draw.line([(0, y), (ss, y)], fill=(r, g, b, 255))

    mask = Image.new("L", (ss, ss), 0)
    mask_draw = ImageDraw.Draw(mask)
    radius = int(ss * 0.225)
    mask_draw.rounded_rectangle([0, 0, ss - 1, ss - 1], radius=radius, fill=255)
    img.paste(bg, (0, 0), mask)

    # Subtle hairline border
    border_w = max(2, ss // 128)
    draw.rounded_rectangle(
        [border_w, border_w, ss - 1 - border_w, ss - 1 - border_w],
        radius=radius,
        outline=(255, 255, 255, 38),
        width=border_w,
    )

    # Crisp white 6-bar waveform matching header logo mark
    bar_heights = [0.16, 0.36, 0.62, 0.32, 0.48, 0.16]
    bar_w = int(ss * 0.068)
    gap = int(ss * 0.056)
    total_w = len(bar_heights) * bar_w + (len(bar_heights) - 1) * gap
    start_x = (ss - total_w) // 2
    center_y = ss // 2

    for i, frac in enumerate(bar_heights):
        bh = int(ss * frac)
        x0 = start_x + i * (bar_w + gap)
        y0 = center_y - bh // 2
        x1 = x0 + bar_w
        y1 = y0 + bh
        draw.rounded_rectangle([x0, y0, x1, y1], radius=bar_w // 2, fill=(245, 245, 247, 255))

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    for size in (192, 512):
        out = PUBLIC / f"icon-{size}.png"
        render_icon(size).save(out, "PNG", optimize=True)
        print(f"Wrote {out}")


if __name__ == "__main__":
    main()
