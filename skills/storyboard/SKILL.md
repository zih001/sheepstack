---
name: storyboard
description: "Use when asked to storyboard a flow, or to show a game's play experience step by step, before or after the screens are coded. Entry point that turns a named flow into an ordered board of captioned frames, each built from named components in named states, with a GIF and a sheet of each component's states."
---

# storyboard

A flow is data, not a drawing: an ordered list of frames, where each frame names the components on screen and the state each is in. The board, the GIF and the component sheets are all built from that one list.

1. **Write the flow.** One file per flow in the app's repo, `flows/<name>.json`, committed, because it is the spec:
   `{"flow": "Cast a spell", "frames": [{"caption": "The card lands, tilted.", "components": {"card": "landing", "side-panel": "open"}}]}`
   Name components as the app does: its slot map (the bundle's `map.json`) or its component files. With no code yet, take the names from the brief and keep them once chosen. Aim for 5 to 9 frames. A caption says what the player sees and why it matters.
2. **Build the frames.** Run `mock-up` with one step per frame. Each element's `data-component` and `data-state` match the flow's row for the steps it shows on.
3. **Sheet each component.** For each component in the flow, make a second `mock-up` page named `sheet-<component>` with one step per state. When the app already has the component in code, shoot the real one in each state with the app's verify skill instead, and save it under the same file names.
4. **Board.** `python3 <this skill's folder>/board.py <flow.json> <frames page> <shots folder>` writes `board.html` there: the frames in order, light above dark, captions, and each component linked to its sheet. It warns when a frame's step does not show a component in the state the flow names, or a screenshot is missing. Fix the page or the flow until it prints `ok`.
5. **GIF and proof.** Join the frames with `mock-up` step 5, and shoot `board.html` the same way. Attach the board image, the GIF and the sheets as `mock-up` step 6 says.

The owner reviews the board. A change to the play experience is an edit to the flow file, then steps 2 to 5 again.

Reply with the flow file's path, the board and GIF, and `board.py`'s output.
