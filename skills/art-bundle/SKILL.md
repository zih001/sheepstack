---
name: art-bundle
description: "A step of game-art, not an entry point. Turns painted or drawn game art into a shippable asset bundle, or checks one: cuts out, trims, sizes and compresses each image, writes the manifest, CSS variables and a contact sheet, then lists missing, unused and duplicate assets."
---

# art-bundle

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

A bundle is one folder in the app's repo, at the path the app's art brief names:

```
manifest.json   one row per asset
raw/            painter output, git-ignored
report.json     create-game-assets' check report over raw/
img/<style>/    <id>.webp and <id>@2x.webp
assets.css      one CSS variable per asset, one block per style
sheet.html      contact sheet on a light and a dark background
```

1. **Rows.** `manifest.json` starts as a copy of gamedev's `create-game-assets` `assets/asset-manifest.json` (find it with `pack-lookup`) and keeps its `source` and `verification` records. Each row also carries what `bundle.py` reads: `id`, `role`, `style` (the theme; leave it out for art every theme shares), `raw` (the file under `raw/`), `technical.dimensions` (size on screen at 1x, as `WxH`), `technical.alpha`, and when needed `key` (a flat background colour to cut out), `slice` (four insets for a frame that stretches) and `variants` (the set a swap-in image belongs to). Ids are stable: code refers to them.
2. **Build.** From a sheepstack checkout or the installed skill's folder: `uv run skills/art-bundle/bundle.py build <bundle>`. A screen then uses `background-image: var(--art-<id>)`, and a stretching frame uses `border-image` with `--art-<id>-slice`. A theme switch is one `data-art="<style>"` attribute on the root element.
3. **Check.** `uv run skills/art-bundle/bundle.py check <bundle>` prints warnings and never blocks. Fix each warning or say why it stands. No `uv`: make a venv in `scratch/`, `pip install Pillow` into it, and run the same script with that venv's `python`.
4. **Look.** Open `sheet.html` and look at every asset at its real size on both backgrounds, as `create-game-assets` step 9 asks: edges with no fringe, the family reading as one set, each piece clear at the size it is used. Send a bad one back to `art-paint` step 5. Never fix it by hand-editing the WebP.
5. **Commit**, once the art ships through `feature`: `manifest.json`, `report.json`, `img/`, `assets.css` and `sheet.html`. `raw/` stays git-ignored: add it to the repo's ignore file if it isn't there. If the brief has a byte budget, compare the check's total against it and say so.

Reply with the check output, the bundle's total size, and a screenshot of `sheet.html`.
