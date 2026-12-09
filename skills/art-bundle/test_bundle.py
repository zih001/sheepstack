#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Self-check for bundle.py: uv run skills/art-bundle/test_bundle.py"""
import json, shutil, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import bundle

with tempfile.TemporaryDirectory() as tmp:
    b = Path(tmp)
    (b / "raw").mkdir()
    def raw(name, bg, dot):
        im = Image.new("RGBA", (200, 200), bg)
        ImageDraw.Draw(im).ellipse((40, 40, 160, 160), fill=dot)
        im.save(b / "raw" / name)
    raw("die.png", (0, 0, 0, 0), (200, 60, 60, 255))        # real transparency
    raw("keyed.png", (255, 0, 255, 255), (60, 60, 200, 255))  # flat key colour
    raw("solid.png", (10, 10, 10, 255), (60, 200, 60, 255))  # says alpha, has none
    raw("rune.png", (0, 0, 0, 0), (200, 200, 60, 255)); raw("rune-dark.png", (0, 0, 0, 0), (90, 90, 20, 255))  # one id, two styles
    w_ = Image.new("RGBA", (300, 100), (0, 0, 0, 0)); ImageDraw.Draw(w_).rectangle((0, 0, 299, 99), fill=(9, 9, 9, 255)); w_.save(b / "raw" / "wide.png")
    st = Image.new("RGBA", (200, 100), (0, 0, 0, 0)); ImageDraw.Draw(st).ellipse((20, 20, 80, 80), fill=(9, 9, 9, 255)); st.save(b / "raw" / "strip.png")  # 2 frames, second empty
    src = {"prompt_or_source_record": "test"}
    row = lambda i, **k: {"id": i, "role": "piece", "raw": f"raw/{i}.png", "technical": {"dimensions": "64x64", "alpha": True}, "source": src, **k}
    (b / "manifest.json").write_text(json.dumps({"schema_version": 1, "assets": [
        row("die", style="light", slice=[8, 8, 8, 8]), row("keyed", key="#ff00ff"), row("solid", source={}), row("wide"), {**row("strip", role="fx-strip"), "technical": {"dimensions": "128x64", "alpha": True}}, {**row("twin", key="#ff00ff"), "raw": "raw/keyed.png"},
        {"id": "ghost", "role": "icon", "technical": {"dimensions": "32x32"}, "source": src},
        row("rune", style="light"), {**row("rune", style="dark"), "raw": "raw/rune-dark.png"}]}))
    bundle.build(b)
    assert Image.open(b / "img/light/die@2x.webp").size == (128, 128)
    assert Image.open(b / "img/base/wide.webp").getpixel((32, 2))[3] == 0, "a wide cut-out was stretched to fill the box"
    assert Image.open(b / "img/base/keyed.webp").getextrema()[3][0] == 0, "key colour was not cut out"
    strip = Image.open(b / "img/base/strip.webp")
    assert strip.getpixel((32, 32))[3] and not strip.getpixel((96, 32))[3], "a strip was trimmed, so its frames moved off the grid"
    css = (b / "assets.css").read_text()
    assert css.index(":root") < css.index("[data-art"), "base block must come before style blocks"
    assert '[data-art="light"]' in css and "--art-die-slice: 8 8 8 8" in css and ":root" in css
    assert css.count("--art-die: image-set(var(--art-die-1x) 1x") == 1 and '@property --art-die-1x { syntax: "<url>"' in css, "urls must be registered so they resolve from any stylesheet"
    assert "die@2x.webp" in (b / "sheet.html").read_text()
    (b / "raw" / "die.png").unlink()  # a fresh checkout has no raw/: built assets must keep their CSS
    bundle.build(b)
    assert "--art-die:" in (b / "assets.css").read_text(), "an asset built earlier lost its CSS variable"
    shutil.copy(b / "img/base/keyed.webp", b / "img/base/stray.webp")
    w = "\n".join(bundle.check(b))
    for want in ("ghost: missing img/base/ghost.webp", "solid: img/base/solid.webp has no transparent pixels",
                 "solid: no source record", "unused file, no manifest row: img/base/stray.webp", "identical files: img/base/keyed.webp, img/base/twin.webp"):
        assert want in w, f"missing warning: {want}\n{w}"
    assert "die:" not in w and "keyed:" not in w, w
    assert "no map.json: run art-map" in w, w
    (b / "map.json").write_text(json.dumps({"slots": [
        {"slot": "board", "layer": "board", "assets": ["die", "keyed", "strip"], "tokens": ["--surface"]},
        {"slot": "turn-chips", "layer": "turn-row", "code": "flat chips drawn in CSS"},
        {"slot": "side-panel", "layer": "side-panel", "assets": []},
        {"slot": "hud", "assets": ["solid", "wide", "twin", "ghost", "leather"]}, {"slot": "rail", "assets": ["leather"]}]}))
    w = "\n".join(bundle.check(b))
    for want in ("side-panel: no asset and no code note", "leather: no manifest row, used by hud, rail", "rune: no slot uses it"):
        assert want in w, f"missing warning: {want}\n{w}"
    assert w.count("no manifest row, used by") == 1, f"one line per missing id, listing every slot that uses it\n{w}"
    assert w.count("no slot uses it") == 1, f"only rune is unused, and it warns once, not once per style\n{w}"
    assert "no map.json" not in w and "board:" not in w and "turn-chips" not in w, w
    assert "no readable report.json" in w, w
    size = lambda n: (b / "raw" / n).stat().st_size
    (b / "report.json").write_text(json.dumps({"ok": False, "assets": [  # asset_report.py --json's shape
        {"path": "raw/keyed.png", "bytes": size("keyed.png"), "problems": []},
        {"path": "raw/solid.png", "bytes": size("solid.png"), "problems": ["alpha channel is fully opaque; no pixel is transparent"]},
        {"path": "raw/wide.png", "bytes": size("wide.png") + 1, "problems": []}]}))
    w = "\n".join(bundle.check(b))
    for want in ("solid: report.json lists problems: alpha channel", "wide: raw/wide.png is not in report.json at its current size",
                 "strip: raw/strip.png is not in report.json"):
        assert want in w, f"missing warning: {want}\n{w}"
    assert "keyed:" not in w and "no readable report.json" not in w, w
    (b / "raw" / "dark").mkdir(); shutil.copy(b / "raw" / "keyed.png", b / "raw" / "dark" / "keyed.png")  # same name, other folder
    m = json.loads((b / "manifest.json").read_text()); m["assets"].append({**row("keyed", style="dark", key="#ff00ff"), "raw": "raw/dark/keyed.png"})
    (b / "manifest.json").write_text(json.dumps(m))
    w = "\n".join(bundle.check(b))
    assert "keyed: raw/dark/keyed.png is not in report.json" in w, f"a same-named file in another folder passed on the other's report entry\n{w}"
print("ok")
