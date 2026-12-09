#!/usr/bin/env python3
"""Build a storyboard page from a flow file and the frames mock-up's script shot. No model, no dependencies.

  board.py <flow.json> <page.html> <shots dir>   writes <shots dir>/board.html

flow.json: {"flow": "<name>", "frames": [{"caption": "...", "components": {"<component>": "<state>"}}]}
Frame N is step N of the mock-up page. Warns (never blocks) when a frame's step does not show a
component in the state the flow names, or when a frame's screenshot is missing.
"""
import html, json, sys
from html.parser import HTMLParser
from pathlib import Path


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Shown(HTMLParser):
    """Collects the (component, state) pairs a step shows. An element inside a hidden region is hidden too."""
    def __init__(self, step):
        super().__init__()
        self.step, self.open, self.out = step, [], set()  # open: (tag, visible) for each unclosed element

    def handle_starttag(self, tag, attrs):
        at = dict(attrs)
        lo, _, hi = (at.get("data-at") or "").partition("-")
        on = (not self.open or self.open[-1][1]) and (not lo.isdigit() or int(lo) <= self.step <= int(hi or lo))
        if on and "data-at" in at and "data-component" in at:
            self.out.add((at["data-component"], at.get("data-state") or ""))
        if tag not in VOID:
            self.open.append((tag, on))

    def handle_endtag(self, tag):
        if any(t == tag for t, _ in self.open):  # a stray or void end tag (<br />) closes nothing
            while self.open.pop()[0] != tag:  # also closes tags left open inside it, such as <p>
                pass


def shown(page_text, step):
    parser = Shown(step)
    parser.feed(page_text)
    return parser.out


def build(flow_file, page, shots):
    flow, text, warn, rows = json.loads(flow_file.read_text(encoding="utf-8")), page.read_text(encoding="utf-8"), [], []
    for i, f in enumerate(flow["frames"]):
        warn += [f"frame {i}: the page does not show {c} as {s}" for c, s in f["components"].items() if (c, s) not in shown(text, i)]
        pngs = [f"{page.stem}-{m}-{i}.png" for m in ("light", "dark")]
        warn += [f"frame {i}: missing {p}" for p in pngs if not (shots / p).exists()]
        # shortcut: a chip links to the sheet's first state only; link per state once sheets grow past a few states
        chips = " ".join(
            (f'<a href="sheet-{c}-light-0.png">{c}: {s}</a>' if (shots / f"sheet-{c}-light-0.png").exists() else f"<span>{c}: {s}</span>")
            for c, s in map(lambda cs: tuple(map(html.escape, cs)), f["components"].items()))
        rows.append(f'<figure><b>{i + 1}</b>' + "".join(f'<img src="{p}">' for p in pngs)
                    + f'<figcaption>{html.escape(f["caption"])}<br><small>{chips}</small></figcaption></figure>')
    (shots / "board.html").write_text(
        f'<!doctype html><meta charset=utf-8><title>{html.escape(flow["flow"])}</title><style>'
        "body{font:14px sans-serif;margin:16px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}"
        "figure{margin:0}img{width:100%;display:block;margin-top:4px;outline:1px solid #8884}small>*{margin-right:8px}</style>"
        f'<h1>{html.escape(flow["flow"])}</h1><main>{"".join(rows)}</main>\n', encoding="utf-8")
    print("\n".join("warn  " + w for w in warn) or f"ok    {len(rows)} frames match the flow")
    return warn


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    build(*map(Path, sys.argv[1:]))
