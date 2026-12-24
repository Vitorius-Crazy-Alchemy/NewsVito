"""Generate crisp, anti-aliased NewsVito PNG icons for the Brave extension."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent.parent / "icons"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def draw_icon(size: int) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Base rounded obsidian tile
    base = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bdraw = ImageDraw.Draw(base)
    pad = int(s * 0.04)
    radius = int(s * 0.23)
    bdraw.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=radius,
        fill=(11, 17, 25, 255),
        outline=(45, 212, 191, 215),
        width=max(2, int(s * 0.032)),
    )
    img = Image.alpha_composite(img, base)

    # Proper alpha-composited radial teal glow behind the V
    mask_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    mdraw = ImageDraw.Draw(mask_layer)
    cx, cy = int(s * 0.44), int(s * 0.48)
    for step in range(10, 0, -1):
        r = int(s * 0.036 * step)
        alpha = int(10 * (11 - step) / 10)
        glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow)
        gdraw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(45, 212, 191, alpha))
        mask_layer = Image.alpha_composite(mask_layer, glow)

    # Clip glow to tile interior
    tile_mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(tile_mask).rounded_rectangle(
        [pad + 4, pad + 4, s - pad - 4, s - pad - 4],
        radius=max(4, radius - 4),
        fill=255,
    )
    clipped_glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    clipped_glow.paste(mask_layer, (0, 0), tile_mask)
    img = Image.alpha_composite(img, clipped_glow)

    # Crisp stylized "V" monogram (left-balanced so Vito bars breathe cleanly)
    fg = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(fg)
    v_width = max(4, int(s * 0.115))
    left_top = (int(s * 0.21), int(s * 0.28))
    mid_bot = (int(s * 0.42), int(s * 0.72))
    right_top = (int(s * 0.63), int(s * 0.28))

    fdraw.line([left_top, mid_bot], fill=(20, 184, 166, 255), width=v_width)
    fdraw.line([mid_bot, right_top], fill=(94, 234, 212, 255), width=v_width)

    cap_r = v_width // 2
    for px, py, col in [
        (*left_top, (20, 184, 166, 255)),
        (*mid_bot, (56, 224, 202, 255)),
        (*right_top, (94, 234, 212, 255)),
    ]:
        fdraw.ellipse([px - cap_r, py - cap_r, px + cap_r, py + cap_r], fill=col)

    # Warm amber Vito sound-wave equalizer bars (right side)
    bar_w = max(3, int(s * 0.062))
    bars = [
        (0.665, 0.56, 0.73),
        (0.755, 0.45, 0.73),
        (0.845, 0.59, 0.73),
    ]
    for x_frac, y1_frac, y2_frac in bars:
        x = int(s * x_frac)
        y1 = int(s * y1_frac)
        y2 = int(s * y2_frac)
        fdraw.rounded_rectangle(
            [x - bar_w // 2, y1, x + bar_w // 2, y2],
            radius=bar_w // 2,
            fill=(245, 158, 11, 255),
        )

    # Crisp live signal dot (upper right corner)
    dot_r = max(2, int(s * 0.048))
    dx, dy = int(s * 0.80), int(s * 0.25)
    fdraw.ellipse([dx - dot_r, dy - dot_r, dx + dot_r, dy + dot_r], fill=(251, 191, 36, 255))

    img = Image.alpha_composite(img, fg)
    return img.resize((size, size), Image.Resampling.LANCZOS)


for sz in (16, 32, 48, 128):
    icon = draw_icon(sz)
    path = OUT_DIR / f"icon{sz}.png"
    icon.save(path, "PNG")
    print(f"Generated {path} ({sz}x{sz})")
