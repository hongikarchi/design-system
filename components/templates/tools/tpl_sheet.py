"""Contact sheet of template screenshots. usage: python components/templates/tools/tpl_sheet.py OUT W name [name ...]
name = <id>_<frame>; reads _check_shots/tpl_<W>_<name>.png, writes _check_shots/OUT.jpg (2 across)."""
import sys, pathlib
from PIL import Image, ImageDraw
root = pathlib.Path(__file__).resolve().parents[3] / "_check_shots"
out, w, names = sys.argv[1], sys.argv[2], sys.argv[3:]
tw, th, cols = 1000, 562, 2
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (tw * cols + 8 * (cols + 1), (th + 8) * rows + 8), "#888")
for i, n in enumerate(names):
    im = Image.open(root / f"tpl_{w}_{n}.png").convert("RGB").resize((tw, th), Image.LANCZOS)
    sheet.paste(im, (8 + (i % cols) * (tw + 8), 8 + (i // cols) * (th + 8)))
sheet.save(root / f"{out}.jpg", quality=88)
print(out, sheet.size)
