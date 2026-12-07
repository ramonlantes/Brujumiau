"""Render platform icon sizes from the project's original portrait."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = Image.open(root / "assets/character/extracted/part-head-front.png").convert("RGBA")
destination = root / "assets/app"
destination.mkdir(parents=True, exist_ok=True)

for size in (192, 512):
    portrait = source.copy()
    portrait.thumbnail((round(size * 0.62), round(size * 0.62)), Image.Resampling.LANCZOS)
    icon = Image.new("RGBA", (size, size), "#f2e3c9")
    icon.alpha_composite(portrait, ((size - portrait.width) // 2, (size - portrait.height) // 2))
    icon.convert("RGB").save(destination / f"brujumiau-{size}.png", optimize=True)
