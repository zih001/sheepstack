---
name: design-tokens
description: "A step of ui-design, not an entry point. Keeps the app's design brief as one DESIGN.md file per mode (light, dark) whose tokens a tool checks, and builds the W3C design-tokens files and the CSS variables from it."
---

# design-tokens

The brief is a DESIGN.md file (Google's open format, still alpha, pinned in `tokens.py`): tokens as YAML on top, prose below. There is one file per mode, in the folder the app's `AGENTS.md` names. `DESIGN.md` is the light mode, or the only one. `DESIGN.dark.md` is the dark mode. Both define the same token names and differ only in values.

1. **Write or update the brief.** `npx -y @google/design.md@0.4.0 spec` prints the format. A value (a colour, size, radius or type setting) lives only in the tokens, and the prose refers to it by name. Give each component its text and background colour, so the tool can check their contrast. The format has no shadow or motion tokens yet: keep those as named CSS variables in the app's own stylesheet and list the names in the prose. The art part (reference style, hero image per mode, the bundle's folder, any byte budget) stays prose under `## Art`. Images are never tokens: name a bundle asset by its id.
2. **Build.** `python3 <this skill's folder>/tokens.py build <brief folder>`. It writes `tokens.json` and `tokens.dark.json` (W3C design tokens) and `tokens.css`: the light values on `:root`, the dark ones under `[data-mode="dark"]`. It prints the tool's findings (a reference that does not resolve, text contrast under 4.5 to 1) and any token only one mode defines. Warnings never block. Fix each one or say why it stands. The CSS carries colours, spacing and radii. Type settings are in the JSON only.
3. **Use.** The app loads `tokens.css` and sets `data-mode` on its root element. A component reads `var(--color-<name>)` and never a raw value. Commit the built files beside the brief, in the same PR as the brief change.

Reply with the build output and the files written.
