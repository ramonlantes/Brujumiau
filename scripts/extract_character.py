"""Extract and clean the registered sheet regions. Requires Pillow and SciPy."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

root = Path(__file__).resolve().parents[1] / 'assets' / 'character'
# Reference coordinates are on a 900 × 675 registration grid.
rig = {
    'head-front': (26, 4, 283, 215), 'head-side': (298, 4, 509, 214),
    'ear-left': (522, 57, 612, 160), 'ear-right': (613, 57, 707, 161),
    'body-sit': (31, 216, 251, 403), 'body-stand': (279, 216, 541, 403),
    'chest': (566, 258, 689, 378),
    'tail-up': (720, 5, 890, 176), 'tail-curve': (720, 176, 890, 325),
    'tail-low': (730, 324, 891, 486),
    'front-upper-near': (33, 416, 120, 539), 'front-upper-far': (159, 416, 242, 539),
    'hind-upper-near': (269, 416, 383, 543), 'hind-upper-far': (413, 416, 530, 543),
    'front-lower-near': (17, 542, 104, 642), 'front-lower-far': (140, 542, 228, 642),
    'hind-lower-near': (265, 542, 367, 643), 'hind-lower-far': (402, 542, 499, 643),
    'eyes-open': (554, 403, 724, 466), 'eyes-closed': (552, 474, 723, 502),
    'mouth-closed': (565, 527, 652, 587), 'mouth-open': (673, 527, 762, 587),
    'shadow': (550, 609, 758, 647),
}
poses = {
    'sit-front': (19, 17, 181, 217), 'stand-side': (191, 18, 398, 218),
    'sit-side': (396, 18, 552, 217), 'stand-quarter': (562, 17, 742, 217),
    'stand-front': (750, 18, 897, 217), 'sit-back': (21, 239, 148, 442),
    'rise': (176, 243, 373, 429), 'eat': (388, 241, 622, 436),
    'drink': (644, 242, 875, 436), 'walk-right': (11, 453, 224, 639),
    'walk-left': (239, 452, 437, 640), 'stretch': (439, 457, 670, 640),
    'sleep': (683, 501, 880, 636),
}

def clean(image):
    rgba = np.array(image)
    alpha = rgba[:, :, 3]
    labels, _ = ndimage.label(alpha >= 96, structure=np.ones((3, 3)))
    count = np.bincount(labels.ravel())
    count[0] = 0
    keep = (count >= max(18, count.max() * 0.012))[labels]
    support = ndimage.binary_dilation(keep, iterations=2)
    rgba[~support] = 0
    return Image.fromarray(rgba)

def extract(sheet, box):
    sx, sy = sheet.width / 900, sheet.height / 675
    return clean(sheet.crop(tuple(round(value * factor)
                                  for value, factor in zip(box, (sx, sy, sx, sy)))))

def save_trimmed(image, name):
    bounds = image.getbbox()
    if not bounds:
        raise ValueError(f'Sin píxeles visibles: {name}')
    image.crop(bounds).save(root / 'extracted' / (name + '.png'), optimize=True)

output = root / 'extracted'
output.mkdir(exist_ok=True)
for name, regions, prefix in [('rig', rig, 'part'), ('poses', poses, 'pose')]:
    sheet = Image.open(root / (name + '-sheet.png')).convert('RGBA')
    for key, box in regions.items():
        image = extract(sheet, box)
        save_trimmed(image, prefix + '-' + key)
        if key == 'body-stand':
            # Keep the shoulder and hip fabric, leaving the feet to the joints.
            mask = Image.new('L', image.size)
            ImageDraw.Draw(mask).polygon(
                [(round((x - box[0]) * sheet.width / 900),
                  round((y - box[1]) * sheet.height / 675)) for x, y in
                 [(277,215),(545,215),(545,302),(508,323),(480,326),(440,330),
                  (429,345),(378,352),(342,353),(311,339),(280,334)]], fill=255)
            image.putalpha(Image.fromarray(np.minimum(np.array(image.getchannel('A')), np.array(mask))))
            save_trimmed(image, 'part-torso')
