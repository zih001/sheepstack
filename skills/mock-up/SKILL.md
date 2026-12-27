---
name: mock-up
description: "Use when asked to mock up a screen, or to show how a screen or a short moment would look before it is coded, as an image or a short GIF. Entry point that composes the screen from the app's design tokens and asset bundle only, shoots it in light and dark, and joins steps into a GIF."
---

# mock-up

A mock-up is one HTML page built from two things the app already has: its design tokens and its asset bundle. It brings in no colour and no image of its own, so two mock-ups made in two sessions look like one product.

1. **Read what exists.** Find the brief and its built `tokens.css` as `ui-design` step 1 does. No tokens: run `ui-design` step 2 first. Find the bundle (the brief's art part names its folder) and open its `sheet.html`. If the bundle has a `map.json`, it names the app's slots and the asset each one uses: build from those names. Paint nothing here. A region that needs art the bundle lacks stays a token-coloured box, and you name it in the reply as work for `game-art`.
2. **Compose.** Run `reuse-first` for every part and text on the page. Copy `page.html`, next to this file, to a git-ignored `scratch/mockups/<name>.html` and point its two links at the tokens and the bundle. Give every region one element with `data-component`, `data-state` and `data-at` (the steps it shows on). Colours and sizes come from `var(--color-<name>)` and the other tokens. Art comes from `var(--art-<id>)`.
3. **A moment is a few steps.** A still is step 0. A moment, such as a card landing and fading, is 3 to 6 steps, each a still. Move things with `transform` and `opacity` only, as the game will.
4. **Check.** `uv run <this skill's folder>/mockup.py check <page>`. It lists every raw colour and stray image. Fix each one. No `uv`: make a venv in `scratch/`, `pip install Pillow` into it, and run the same script with that venv's `python`.
5. **Shoot.** `uv run <this skill's folder>/mockup.py shot <page> scratch/shots <steps> <WxH>` at the app's real viewport. It writes one PNG per step in light and in dark. The art style follows the mode; when the bundle's styles have other names, add the style as a last argument. Open every PNG and look. For a GIF: `mockup.py gif <out.gif> <frames in order>`.
6. **Show.** Attach the PNGs and the GIF by the evidence route in `verify` step 3. Keep each under 10 MB. Show the crowded case too (a full row, a long name), or say it isn't designed. Never commit them or the page. A GIF is for review only: the game itself keeps flat images.

Frame capture gives stepped motion. If the owner needs smooth motion, say so and stop: a renderer is its own `feature`.

Reply with the files, the check output, the `reuse-first` table, and the regions that still need art.
