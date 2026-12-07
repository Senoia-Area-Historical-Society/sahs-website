#!/usr/bin/env bash
# Generates the January and February 2027 monthly program posters with Nano Banana Pro.
#
#   ./.artwork/generate-winter-2027-programs.sh                 # both
#   ./.artwork/generate-winter-2027-programs.sh jan_program     # one
#
# Unlike the WPA-style event posters in generate-fall-winter-2026.sh, the monthly
# programs follow Susan Stitt's parchment flyers (September and October 2026), so the
# September card is passed in as a style reference. That style has a pale parchment
# ground, which derive_sizes.py would mistake for a matte and trim, so this script
# resizes the masters itself: centre-crop to 16:9, then 1920x1080 banner and
# 1200x675 card. All type is centred, so the /news featured card's 1.48:1 centre-crop
# keeps every line.
# Inspect every master's lettering before committing; regenerate any that is wrong.
set -euo pipefail

export SSL_CERT_FILE="${SSL_CERT_FILE:-$(python3 -c 'import certifi;print(certifi.where())')}"

SKILL="$HOME/.claude/skills/nanobanana"
NB="$SKILL/scripts/nanobanana.py"
ENV_FILE="$SKILL/.env"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$HERE/winter-2027-programs"
REF="$HERE/fall-winter-2026/sept-program-card-1200x628.jpg"
mkdir -p "$OUT/masters"

STYLE='Create a new event poster in exactly the visual style of the reference image: an aged cream parchment background with soft tea-stained mottling, thin dark-brown Victorian ornamental corner flourishes and a fine double-rule border, warm sepia and dark-brown ink only, and one small pencil-sketch vignette in sepia in each of two opposite corners. Typography is classic and centred, as in the reference: small-caps serif for the organisation lines, a tall condensed letterpress serif for the title, an italic serif tagline, a small ornamental divider, then the speaker in serif capitals and a plain serif details block. Keep generous empty parchment around the text. The poster bleeds to all four edges: no white margin outside the parchment.

All lettering must be crisp and spelled EXACTLY as given below, with no extra, duplicated, garbled or placeholder words anywhere. The ONLY text in the image is the lines given below. The sketch vignettes contain no writing at all: any paper, book, map or flag in them is blank or shows only abstract texture. Do not copy any text or the portrait from the reference image. Do not depict any real, identifiable person.'

gen () {   # gen <key> <scene-and-copy>
  local key="$1" body="$2"
  echo "▸ $key"
  python3 "$NB" generate \
    --env-file "$ENV_FILE" \
    --model nanobanana-pro \
    --ratio 16:9 \
    --size 4K \
    --input-image "$REF" \
    --output "$OUT/masters/$key.png" \
    --prompt "$STYLE

$body"
}

jan_program () {
  gen jan-program 'Vignettes: top-right, a sepia pencil sketch of a Continental Army tricorn hat resting on a drum; bottom-right, a sketch of a quill pen and a powder horn.

Text, exactly, centred, top to bottom:
SENOIA AREA HISTORICAL SOCIETY
& MUSEUM
JANUARY PROGRAM
REAL HEROES OF THE
AMERICAN REVOLUTION
Courage, character and conviction in the fight for independence
LAWRENCE W. REED
AUTHOR AND HISTORIAN
Thursday, January 14, 2027
Doors open at 6:30 PM for light refreshments and socializing
Program begins at 7:00 PM
6 Couch Street, Historic Downtown Senoia, GA
Members free. Guests are asked to donate $5 per person.'
}

feb_program () {
  gen feb-program 'Vignettes: top-right, a sepia pencil sketch of a magnifying glass lying on an open, blank ledger book; bottom-right, a sketch of a rolled blank map tied with a ribbon beside an old key.

Text, exactly, centred, top to bottom:
SENOIA AREA HISTORICAL SOCIETY
& MUSEUM
FEBRUARY PROGRAM
THE BASICS OF
RESEARCH IN GEORGIA
Where the records are and how to use them
ROBERT S. DAVIS
GENEALOGIST AND HISTORIAN
Thursday, February 11, 2027
Doors open at 6:30 PM for light refreshments and socializing
Program begins at 7:00 PM
6 Couch Street, Historic Downtown Senoia, GA
Members free. Guests are asked to donate $5 per person.'
}

derive () {   # masters/<key>.png -> <key>-banner-1920x1080.jpg, <key>-card-1200x675.jpg
  python3 - "$OUT" <<'PY'
import sys, pathlib
from PIL import Image
out = pathlib.Path(sys.argv[1])
for m in sorted((out / "masters").glob("*.png")):
    im = Image.open(m).convert("RGB")
    w, h = im.size
    if w / h > 16 / 9:
        nw = round(h * 16 / 9); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * 9 / 16); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    for name, size in (("banner", (1920, 1080)), ("card", (1200, 675))):
        p = out / f"{m.stem}-{name}-{size[0]}x{size[1]}.jpg"
        im.resize(size, Image.LANCZOS).save(p, quality=90, optimize=True, progressive=True)
        print("  ", p.name)
PY
}

if [ $# -gt 0 ]; then
  for k in "$@"; do "$k"; done
else
  jan_program; feb_program
fi
derive
