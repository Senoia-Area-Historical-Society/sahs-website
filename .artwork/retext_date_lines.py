#!/usr/bin/env python3
"""Re-set the date and detail lines of an event poster, keeping the illustration.

Regenerating a poster to change one line gives a different illustration (generation is not
deterministic). So when only the date changes, paint the background over the bottom two
lines of type and set new ones in a font that matches the generated lettering.

    # fonts, once (any directory; point FONT_DIR at its package/files)
    npm pack @fontsource/oswald @fontsource/montserrat
    for f in fontsource-*.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done

    FONT_DIR=... python3 .artwork/retext_date_lines.py <preset> in.jpg out.jpg "DATE LINE" "Detail line"

Each preset is measured on one poster at its full size and scales by width, so a preset
covers a poster's banner and its 1200x675 card (the card is the banner scaled). A new
poster needs its own preset: measure the lines' cap tops, cap heights and the type
column. Always look at the output before committing it.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont
import numpy as np

FONT_DIR = os.environ.get('FONT_DIR', '.')
FONTS = {
    'oswald': 'fontsource-oswald-5.3.0/package/files/oswald-latin-%d-normal.woff',
    'montserrat': 'fontsource-montserrat-5.3.0/package/files/montserrat-latin-%d-normal.woff',
}

# Coordinates are at the preset's reference width `w`.
#   align: 'left' (x0..x1 is the column) or 'center' (cx, max width)
#   clear: the box painted over the old lines
#   bg: a flat colour, or None to sample each row's colour from `sample_x` columns
#       (for type sitting on a graded band rather than a flat field)
#   lines: (cap top, cap height, weight, colour) for the date line, then the detail line
PRESETS = {
    # .artwork/photos-with-santa/photos-with-santa-banner-1920x1080.jpg
    'santa': dict(
        w=1920, font='oswald', align='left', x0=285, x1=922,
        clear=(270, 800, 940, 930), bg=(52, 32, 23),
        lines=[(813, 41, 500, (253, 248, 238)), (879, 29, 400, (161, 129, 94))],
    ),
    # .artwork/fall-winter-2026/christmas-banner-1920x1080.jpg (and the card)
    'fw2026-wide': dict(
        w=1920, font='montserrat', align='center', cx=605, maxw=600,
        clear=(270, 790, 945, 925), bg=(54, 34, 23),
        lines=[(802, 48, 700, (253, 249, 242)), (882, 24, 500, (181, 152, 118))],
    ),
    # .artwork/fall-winter-2026/christmas-square-1200x1200.jpg
    'fw2026-square': dict(
        w=1200, font='montserrat', align='center', cx=600, maxw=640,
        clear=(240, 421, 960, 522), bg=None, sample_x=((180, 230), (970, 1020)),
        lines=[(425, 35, 700, (253, 250, 244)), (489, 20, 600, (164, 137, 112))],
    ),
}


def font(family, weight, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, FONTS[family] % weight), size)


def fit(family, text, weight, cap, maxw):
    """Font sized so a capital H is `cap` px tall, shrunk until `text` fits `maxw`."""
    size = cap
    while True:
        f = font(family, weight, size)
        top, bottom = f.getbbox('H')[1::2]
        if bottom - top >= cap:
            break
        size += 1
    while (lambda b: b[2] - b[0])(f.getbbox(text)) > maxw:
        size -= 1
        f = font(family, weight, size)
    return f


def main(preset, src, dst, date, detail):
    p = PRESETS[preset]
    im = Image.open(src).convert('RGB')
    k = im.size[0] / p['w']
    s = lambda v: int(round(v * k))
    draw = ImageDraw.Draw(im)

    cx0, cy0, cx1, cy1 = (s(v) for v in p['clear'])
    if p['bg']:
        draw.rectangle((cx0, cy0, cx1, cy1), fill=p['bg'])
    else:
        a = np.asarray(im).astype(int)
        cols = np.concatenate([a[:, s(x0):s(x1)] for x0, x1 in p['sample_x']], axis=1)
        for y in range(cy0, cy1 + 1):
            draw.line((cx0, y, cx1, y), fill=tuple(int(c) for c in np.median(cols[y], axis=0)))

    if p['align'] == 'left':
        maxw = s(p['x1']) - s(p['x0'])
    else:
        maxw = s(p['maxw'])
    for text, (top, cap, weight, colour) in zip((date, detail), p['lines']):
        f = fit(p['font'], text, weight, s(cap), maxw)
        b = f.getbbox(text)
        x = s(p['x0']) - b[0] if p['align'] == 'left' else s(p['cx']) - (b[0] + b[2]) / 2
        draw.text((x, s(top) - f.getbbox('H')[1]), text, font=f, fill=colour)
    im.save(dst, quality=92)


if __name__ == '__main__':
    main(*sys.argv[1:6])
