"""Points the poster, deck, script and teleprompter at one entrance URL, and redraws the QR code.

Run: python3 pitch/padless-deck/set_url.py https://isdn1001.lbzeng.com/play/
Then: node pitch/poster/illustrations/render_padless.js pitch/poster/padless-poster.png pitch/poster/padless-poster.pdf
      node pitch/padless-deck/render.js && python3 pitch/padless-deck/build_files.py
      python3 pitch/padless-deck/teleprompter/build.py pitch/padless-deck/padless-script.md pitch/padless-deck/teleprompter/template.html pitch/padless-deck/padless-teleprompter.html
Needs: pip install segno
"""
import os
import re
import sys

import segno

url = sys.argv[1]
shown = re.sub(r"^https?://", "", url).rstrip("/")          # what people type, e.g. isdn1001.lbzeng.com/play
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
qr_path = os.path.join(R, "poster", "assets", "padless", "qr-imu.svg")
segno.make(url, error="m").save(qr_path, scale=10, border=2, dark="#111111", light="#ffffff",
                                title=f"QR code to {url}")

for rel in ("poster/padless.html", "padless-deck/deck.html"):
    p = os.path.join(R, rel)
    s = open(p, encoding="utf-8").read()
    s = re.sub(r"isdn1001\.lbzeng\.com/[a-z0-9-]+", shown, s)
    open(p, "w", encoding="utf-8").write(s)
print("QR and text now point to", url, "(shown as", shown + ")")
