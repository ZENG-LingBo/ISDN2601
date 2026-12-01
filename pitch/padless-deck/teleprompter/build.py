#!/usr/bin/env python3
"""Build the teleprompter from a speaking script (Padless: pitch/padless-deck/padless-script.md).
Usage: build.py <script.md> <template.html> <out.html>"""
import json, re, sys, subprocess, os

src, tpl, out = sys.argv[1:4]
t = open(src, encoding="utf-8").read()
slides = []
for m in re.finditer(r'^## Slide (\d+): (.*?)\n(.*?)(?=^## |\Z)', t, re.S | re.M):
    num, title, body = int(m.group(1)), m.group(2).strip(), m.group(3)
    text = " ".join(l[2:].strip() for l in body.splitlines() if l.startswith("> "))
    if not text:
        continue  # references slide, not presented
    slides.append({"n": num, "title": title, "text": text})

# Split the "Stand up" slide: the spoken call to stand, then the live demo segment.
si = next((i for i, x in enumerate(slides) if re.search(r"stand up", x["title"], re.I)), len(slides) - 1)
last = slides[si]
cut = re.search(r"Let.s play one round\.", last["text"])
if cut:
    rest = last["text"][cut.end():].strip()
    last["text"] = last["text"][: cut.end()]
    nodemo = re.search(r"\(If there.s no time, say: (.*?)\)", rest)
    if nodemo:
        rest = rest.replace(nodemo.group(0), "").strip()
    slides.insert(si + 1, {
        "n": last["n"], "title": "Live demo: one round", "demo": True,
        "text": "(Switch to the Freeze tab. Four people stand 2 to 4 metres back. Choose Shapes. Everyone raises both hands. Play one round.) " + rest,
        "skip": nodemo.group(1) if nodemo else "",
    })

stamp = os.environ.get("STAMP", "")
html = open(tpl, encoding="utf-8").read()
html = html.replace("/*SLIDES*/[]", json.dumps(slides, ensure_ascii=False)).replace("__STAMP__", stamp)
open(out, "w", encoding="utf-8").write(html)
print(len(slides), "segments,", sum(len(s["text"].split()) for s in slides), "words")
