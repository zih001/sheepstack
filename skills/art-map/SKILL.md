---
name: art-map
description: "A step of game-art, not an entry point. Maps every slot of the app's front end to the bundle asset, code note and design tokens it uses, writes that table as the bundle's map.json, and lists what to paint next, what to reuse and what stays in code."
---

# art-map

A screen asks for art by slot, and the bundle answers by asset id. `map.json` in the bundle folder joins the two. It is the one place that says which slot uses which asset: the manifest owns the assets, the app owns its slots.

```
{"slots": [
  {"slot": "side-panel", "layer": "side-panel", "assets": ["panel-frame", "leather"], "tokens": ["--surface"]},
  {"slot": "turn-chips", "layer": "turn-row", "code": "flat chips, drawn in CSS"}
]}
```

1. **Read the app's slots.** The app's `AGENTS.md` or design brief names its map of screen layers or slots. Read it, then open the component that draws each slot and see what it paints today: a CSS gradient, an inline SVG, an image, nothing. No such map: list the screens' visible regions yourself, one row each, and tell the owner the app has no map.
2. **Read the bundle.** Read `manifest.json` and open `sheet.html`, so you map against what was painted, not what its id suggests. No bundle yet: make its folder at the path the brief names, with `{"assets": []}` as `manifest.json`.
3. **Write one row per slot.** Every slot gets a row, even one that needs no art. `assets` names manifest ids, not files: the theme picks the file. Give a slot a painted asset only when its look needs paint. Plain fills, borders and anything the app already draws well get a `code` note instead. Reuse by role first: every panel-shaped slot shares one `frame`, every felt surface one `texture`. Let the layer set what the asset may be: art under the play pieces stays quiet, a frame keeps a calm centre for text, an effect slot takes only transparent art. Put the token names a slot pairs with (colour, radius, shadow) in `tokens` once the app has design tokens. Leave it out until then.
4. **Check.** Run `art-bundle`'s check (its step 3). Its map warnings are the gap list: "no manifest row" is what to paint next, "no slot uses it" is art to reuse or drop, "no asset and no code note" is a slot still to decide.

`game-art` runs this before painting and again after bundling. The second time, also check that each mapped slot's component draws its asset through `var(--art-<id>)`, and fix the map or the component where they disagree.

Reply with the slot count, how many slots are painted, reused and in code, and the gap list.
