#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Screenshot a mock-up page step by step, join the frames into a GIF, and check the page stays on tokens and bundle art.

  mockup.py shot <page.html> <out dir> [steps] [WxH] [art style]   one PNG per step, in light and in dark
  mockup.py gif <out.gif> <frame.png>... [--ms 700]              frames in the order given
  mockup.py check <page.html>                                     warn on raw colours and stray images (never a gate)

Needs a Chromium-family browser: set CHROME, or have chromium / google-chrome on PATH.
"""
import os, re, shutil, subprocess, sys
from pathlib import Path


def browser():
    found = os.environ.get("CHROME") or next(filter(None, map(shutil.which, ("chromium", "chromium-browser", "google-chrome", "chrome"))), None)
    return found or sys.exit("no Chromium-family browser found: set CHROME to its path")


def shot(page, out, steps=1, size="1280x720", art=""):
    out.mkdir(parents=True, exist_ok=True)
    made = []
    for mode in ("light", "dark"):
        for step in range(steps):
            png = out / f"{page.stem}-{mode}-{step}.png"
            url = f"{page.resolve().as_uri()}?step={step}&mode={mode}" + (f"&art={art}" if art else "")
            subprocess.run([browser(), "--headless", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
                            f"--window-size={size.replace('x', ',')}", f"--screenshot={png}", url], check=True, capture_output=True)
            made.append(png)
    print("\n".join(map(str, made)))
    return made


def gif(out, frames, ms=700):
    from PIL import Image
    ims = [Image.open(f).convert("RGB") for f in frames]
    ims[0].save(out, save_all=True, append_images=ims[1:], duration=ms, loop=0, optimize=True)
    print(f"{out}: {len(ims)} frames, {out.stat().st_size // 1024} KB")


def check(page):
    text = re.sub(r"<!--.*?-->|<script.*?</script>", "", page.read_text(encoding="utf-8"), flags=re.S)
    warn = [f"raw colour {m}: use a token" for m in sorted(set(re.findall(r"(?<![&\w])#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\([^)]*\)", text)))]
    warn += [f"stray image {m}: use a bundle asset, var(--art-<id>)" for m in sorted(set(re.findall(r"url\([^)]*\)|<img[^>]*>", text)))]
    print("\n".join("warn  " + w for w in warn) or "ok    only tokens and bundle assets")
    return warn


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) >= 3 and a[0] == "shot":
        shot(Path(a[1]), Path(a[2]), int(a[3]) if len(a) > 3 else 1, *a[4:6])
    elif len(a) >= 3 and a[0] == "gif":
        ms = int(a[a.index("--ms") + 1]) if "--ms" in a else 700
        gif(Path(a[1]), [f for f in a[2:] if f != "--ms" and f != str(ms)], ms)
    elif len(a) == 2 and a[0] == "check":
        check(Path(a[1]))
    else:
        sys.exit(__doc__)
