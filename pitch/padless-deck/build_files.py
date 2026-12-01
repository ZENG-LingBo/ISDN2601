"""After render.js: builds padless-deck.pptx (slide images + speaker notes) and padless-script.md.

Run: python3 pitch/padless-deck/build_files.py
"""
import json
import os
import re

from pptx import Presentation
from pptx.util import Emu

D = os.path.dirname(os.path.abspath(__file__))
notes = json.load(open(os.path.join(D, "notes.json"), encoding="utf-8"))

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)  # 16:9
blank = prs.slide_layouts[6]
for n in notes:
    s = prs.slides.add_slide(blank)
    s.shapes.add_picture(os.path.join(D, "slides", f"{n['i']:02d}.png"), 0, 0, prs.slide_width, prs.slide_height)
    s.notes_slide.notes_text_frame.text = n["notes"] or "Not presented."
prs.save(os.path.join(D, "padless-deck.pptx"))

out = ["# Speaking script: Padless", "",
       "ISDN 1001 · Final pitch · Leisure, Entertainment and Culture in 2030",
       "", "The words below are the same as each slide's speaker notes. Say them at a calm pace. "
       "Times are a guide: about 5 minutes of speech, then the live boxing demo.", "", "---", ""]
words = 0
for n in notes:
    title = n["title"] or "Cover: Your phone is the controller."
    out.append(f"## Slide {n['i']}: {title}")
    out.append("")
    if not n["notes"]:
        out += ["*Not presented. Stop on the previous slide.*", ""]
        continue
    first, _, rest = n["notes"].partition("\n")
    out += [f"*{first.strip()}*", "", "> " + rest.strip(), ""]
    words += len(rest.split())
open(os.path.join(D, "padless-script.md"), "w", encoding="utf-8").write("\n".join(out))
print(len(notes), "slides,", words, "spoken words, about", round(words / 140, 1), "minutes at 140 wpm")
