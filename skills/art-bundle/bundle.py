#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Build and check a game-art asset bundle. No model needed.

  bundle.py build <bundle>   raw/*.png + manifest.json -> img/*.webp (1x, 2x), assets.css, sheet.html
  bundle.py check <bundle>   list missing, unused, duplicate and wrong-size files (warnings, never a gate)

manifest.json is a superset of gamedev's create-game-assets asset-manifest.json. Per asset this reads:
id, role, style, raw, technical.dimensions ("WxH" at 1x), technical.alpha, key ("#rrggbb"), slice, variants.
map.json (optional, written by art-map) lists the app's slots and the asset ids each one uses; check compares it with the manifest.
"""
import hashlib, json, sys
from collections import defaultdict
from pathlib import Path


def load(bundle):
    return json.loads((bundle / "manifest.json").read_text(encoding="utf-8"))


def out_paths(a):
    stem = f"img/{a.get('style', 'base')}/{a['id']}"
    return f"{stem}.webp", f"{stem}@2x.webp"


def cut_key(im, key, tol=60):
    # shortcut: a hard colour key leaves a faint fringe on soft edges; ask the painter for real transparency first
    kr, kg, kb = (int(key[i:i + 2], 16) for i in (1, 3, 5))
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            if abs(r - kr) + abs(g - kg) + abs(b - kb) <= tol:
                px[x, y] = (r, g, b, 0)
    return im


def convert(bundle, a):
    """One raw painting -> its 1x and 2x WebP files. Records them on the row."""
    from PIL import Image, ImageOps
    im = Image.open(bundle / a["raw"]).convert("RGBA")
    if a.get("key"):
        im = cut_key(im, a["key"])
    if a.get("technical", {}).get("alpha") and a.get("role") != "fx-strip" and im.getbbox():
        im = im.crop(im.getbbox())  # trim the empty border; a strip keeps it, its frames sit on a fixed grid
    w, h = (int(n) for n in a["technical"]["dimensions"].split("x"))
    # cut-outs keep their shape inside the box; full-bleed art (textures) is cropped to fill it
    fit = ImageOps.pad if a["technical"].get("alpha") else ImageOps.fit
    a["files"] = {}
    for path, scale in zip(out_paths(a), (1, 2)):
        (bundle / path).parent.mkdir(parents=True, exist_ok=True)
        fit(im, (w * scale, h * scale), Image.LANCZOS).save(bundle / path, "WEBP", quality=88, method=6)
        a["files"][f"{scale}x"] = {"path": path, "bytes": (bundle / path).stat().st_size}


def css_text(built):
    """One block per style, so a theme switch is one attribute on the root element."""
    css, ids = defaultdict(list), dict.fromkeys(a["id"] for a in built)
    for a in built:
        one, two = out_paths(a)
        css[a.get("style", "base")].append(
            f'  --art-{a["id"]}-1x: url("{one}");\n  --art-{a["id"]}-2x: url("{two}");'
            + (f'\n  --art-{a["id"]}-slice: {" ".join(map(str, a["slice"]))};' if a.get("slice") else ""))
    # A plain custom property keeps a relative url() as text, and the browser then resolves it against whichever
    # stylesheet uses it. Registered as <url>, it resolves here, so var(--art-<id>) works from any file.
    reg = "".join(f'@property --art-{i}-{x} {{ syntax: "<url>"; inherits: true; initial-value: url("about:blank"); }}\n' for i in ids for x in ("1x", "2x"))
    blocks = "".join((":root" if s == "base" else f'[data-art="{s}"]') + " {\n" + "\n".join(rows) + "\n}\n"
                     for s, rows in sorted(css.items(), key=lambda kv: kv[0] != "base"))  # :root first, so a style block wins
    return reg + blocks + ":root, [data-art] {\n" + "\n".join(
        f"  --art-{i}: image-set(var(--art-{i}-1x) 1x, var(--art-{i}-2x) 2x);" for i in ids) + "\n}\n"


def sheet_html(built):
    cells = "".join(
        f'<figure><img src="{a["files"]["2x"]["path"]}" width="{a["technical"]["dimensions"].split("x")[0]}">'
        f'<figcaption>{a["id"]}<br>{a["role"]} · {a.get("style", "base")} · {a["files"]["2x"]["bytes"] // 1024} KB</figcaption></figure>'
        for a in built)
    return ("<!doctype html><meta charset=utf-8><title>asset sheet</title><style>body{margin:0;font:12px sans-serif}"
            "section{display:flex;flex-wrap:wrap;gap:16px;padding:16px}figure{margin:0;text-align:center}"
            ".d{background:#15100d;color:#eee}.l{background:#f4efe4;color:#222}</style>"
            f'<section class="l">{cells}</section><section class="d">{cells}</section>\n')


def build(bundle):
    m = load(bundle)
    for a in m["assets"]:
        if a.get("raw") and (bundle / a["raw"]).exists():
            convert(bundle, a)
        elif not a.get("files"):
            print(f"skip  {a['id']}: no raw file ({a.get('raw')})")
    # raw/ is git-ignored, so a fresh checkout rebuilds only what it has and keeps the rows already built
    built = [a for a in m["assets"] if a.get("files")]
    (bundle / "manifest.json").write_text(json.dumps(m, indent=2) + "\n", encoding="utf-8")
    (bundle / "assets.css").write_text(css_text(built), encoding="utf-8")
    (bundle / "sheet.html").write_text(sheet_html(built), encoding="utf-8")
    check(bundle)


def map_warnings(bundle, m):
    """Slots in map.json against manifest ids. An id is theme-free: one slot covers every style row of it."""
    if not (bundle / "map.json").exists():
        return ["no map.json: run art-map to map the app's slots to assets"]
    slots, ids = json.loads((bundle / "map.json").read_text(encoding="utf-8"))["slots"], {a["id"] for a in m["assets"]}
    users = defaultdict(list)  # asset id -> the slots that use it
    for s in slots:
        for i in s.get("assets", []):
            users[i].append(s["slot"])
    return ([f"{s['slot']}: no asset and no code note" for s in slots if not s.get("assets") and not s.get("code")]
            + [f"{i}: no manifest row, used by {', '.join(users[i])}" for i in sorted(users.keys() - ids)]  # the paint-next list
            + [f"{i}: no slot uses it" for i in sorted(ids - users.keys())])


def report_warnings(bundle, m):
    """Proof the painter ran create-game-assets' checks: report.json is asset_report.py --json over raw/,
    and each raw file must appear in it at its current size, so a skipped or stale check shows."""
    raws = [a for a in m["assets"] if a.get("raw") and (bundle / a["raw"]).exists()]
    if not raws:
        return []  # a fresh checkout has no raw/: nothing to compare
    try:
        report = json.loads((bundle / "report.json").read_text(encoding="utf-8"))["assets"]
    except (OSError, ValueError, KeyError, TypeError):
        return ["no readable report.json: run create-game-assets' asset_report.py --json over raw/ (art-paint step 7)"]
    warn = []
    for a in raws:
        # the full raw path, so raw/light/die.png and raw/dark/die.png stay apart; a suffix match allows a run from another folder
        r = next((r for r in report if ("/" + Path(r["path"]).as_posix()).endswith("/" + Path(a["raw"]).as_posix())), None)
        if not r or r.get("bytes") != (bundle / a["raw"]).stat().st_size:
            warn.append(f"{a['id']}: {a['raw']} is not in report.json at its current size (never checked, or changed since)")
        elif r.get("problems"):
            warn.append(f"{a['id']}: report.json lists problems: {'; '.join(r['problems'])}")
    return warn


def check(bundle):
    from PIL import Image
    m, warn, listed, by_hash = load(bundle), [], set(), defaultdict(list)
    ids = [a["id"] + "/" + a.get("style", "base") for a in m["assets"]]
    warn += [f"{i}: listed twice" for i in sorted({i for i in ids if ids.count(i) > 1})]
    for a in m["assets"]:
        w, h = (int(n) for n in a["technical"]["dimensions"].split("x"))
        for path, scale in zip(out_paths(a), (1, 2)):
            listed.add(path)
            f = bundle / path
            if not f.exists():
                warn.append(f"{a['id']}: missing {path}")
                continue
            im = Image.open(f)
            if im.size != (w * scale, h * scale):
                warn.append(f"{a['id']}: {path} is {im.size[0]}x{im.size[1]}, expected {w * scale}x{h * scale}")
            if a["technical"].get("alpha") and (im.mode != "RGBA" or im.getextrema()[3][0] == 255):
                warn.append(f"{a['id']}: {path} has no transparent pixels (fake transparency?)")
            by_hash[hashlib.sha256(f.read_bytes()).hexdigest()].append((a.get("variants"), path))
        if not (a.get("source") or {}).get("prompt_or_source_record"):
            warn.append(f"{a['id']}: no source record (prompt or where it came from)")
    warn += [f"unused file, no manifest row: {p.relative_to(bundle).as_posix()}"
             for p in sorted((bundle / "img").rglob("*.webp")) if p.relative_to(bundle).as_posix() not in listed]
    for same in by_hash.values():  # variants of one set may look alike but never byte for byte
        if len(same) > 1:
            warn.append("identical files: " + ", ".join(p for _, p in same))
    warn += report_warnings(bundle, m)
    warn += map_warnings(bundle, m)
    print(f"{len(m['assets'])} assets, {sum(f.stat().st_size for f in (bundle / 'img').rglob('*.webp')) // 1024} KB")
    print("\n".join("warn  " + w for w in warn) or "ok    nothing missing, unused or duplicated")
    return warn


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("build", "check"):
        sys.exit(__doc__)
    {"build": build, "check": check}[sys.argv[1]](Path(sys.argv[2]))
