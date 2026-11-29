#!/usr/bin/env python3
"""Re-set the date and detail lines of a left-panel event poster, keeping the illustration.

Regenerating a poster to change one line gives a different illustration (generation is not
deterministic), so when only the date changes, paint the dark field flat over the bottom
two lines and set new ones in Oswald, which matches the generated lettering closely.

    npm pack @fontsource/oswald && tar xzf fontsource-oswald-*.tgz   # fonts, once
    FONT_DIR=package/files python3 .artwork/retext_date_lines.py \\
        in-1920x1080.jpg out-1920x1080.jpg "SATURDAY, DECEMBER 12 · 1–4 PM" "Detail line"

Geometry is measured on photos-with-santa-banner-1920x1080.jpg (left-aligned type at
x=285..922, date cap top y=813, detail cap top y=879) and scaled by width, so it works
on that poster's 1200x675 card too. Other posters need their own measurements: the
fall/winter set centres its type. Inspect the output before committing.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = os.path.join(os.environ.get('FONT_DIR', 'package/files'), 'oswald-latin-%d-normal.woff')
BG = (52, 32, 23)          # the poster's deep chocolate-brown field, sampled
DATE = (253, 248, 238)     # cream
DETAIL = (161, 129, 94)    # cream at ~70% over the field, sampled


def fit(text, weight, cap, maxw):
    """Font sized so a capital H is `cap` px tall, shrunk until `text` fits `maxw`."""
    size = cap
    while True:
        font = ImageFont.truetype(FONT % weight, size)
        top, bottom = font.getbbox('H')[1::2]
        if bottom - top >= cap:
            break
        size += 1
    while (lambda b: b[2] - b[0])(font.getbbox(text)) > maxw:
        size -= 1
        font = ImageFont.truetype(FONT % weight, size)
    return font


def main(src, dst, date, detail):
    im = Image.open(src).convert('RGB')
    k = im.size[0] / 1920
    s = lambda v: int(round(v * k))
    x0, x1 = s(285), s(922)
    draw = ImageDraw.Draw(im)
    draw.rectangle((s(270), s(800), s(940), s(930)), fill=BG)
    for text, top, cap, weight, color in ((date, 813, 41, 500, DATE), (detail, 879, 29, 400, DETAIL)):
        font = fit(text, weight, s(cap), x1 - x0)
        draw.text((x0 - font.getbbox(text)[0], s(top) - font.getbbox('H')[1]), text, font=font, fill=color)
    im.save(dst, quality=92)


if __name__ == '__main__':
    main(*sys.argv[1:5])
