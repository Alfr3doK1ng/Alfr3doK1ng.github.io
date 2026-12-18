# alfredcodes.icu — Poster

Personal site of Hanzhe "Alfred" Long, set as a run of Swiss-style posters on a visible 12-column grid: a giant name
sheet, then one sheet per pillar (Eval, Train, Agent, Research, Quant), the systems shipped at OpenArt, the films as
pasted prints, a career timetable and a contact sheet. Display words are fitted to their grid boxes in script and fill
in as each sheet scrolls into view.

The first screen borrows the reel from an earlier design ("The cut"): a strip of the latest films under the name.
Hover a cut and its loop plays full-bleed behind the name; click it to watch the whole film.

The art direction came from aesthetic search with [Taste Engine](https://tastelabs.com) (Swiss and brutalist poster
sites, editing timelines). We used their principles, not their designs, and the reference screenshots are third-party
and not part of this repo.

Static HTML/CSS/JS, no framework and no build step. GitHub Pages serves the repo root (`.nojekyll` turns Jekyll off);
the custom domain is in `CNAME`.

## Run locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. The page uses an ES module, so it has to be served over HTTP, not opened as a file.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | All content: name sheet and reel, statement, pillar sheets, shipped index, films, research, quant, career, contact, player dialog |
| `assets/css/site.css` | Grid sheets, fitted display type, scroll wipe, the hero reel and its preview state, film prints, player, responsive rules |
| `assets/js/site.js` | Fits words to the grid, scroll wipe, nav state, loops, the film player, and the hero reel preview |
| `assets/media/` | Film encodes: `<id>.mp4` (720p full cut), `<id>-loop.mp4` (6 s silent loop), `<id>.jpg` (poster), plus the VFX demo |
| `assets/img/` | Favicon, Open Graph image, one desk photo |

## Adding a film

1. Encode a full cut, a 6 s silent loop and a poster into `assets/media/` as `<id>.mp4`, `<id>-loop.mp4` and `<id>.jpg`.
   Music videos made for songs we don't hold rights to are encoded with no audio track (`-an`) and labelled picture only.
2. Add a print to the Films sheet (copy an `<a class="film">`, give it a layout class) and a clip to the hero reel
   (`data-clip` must match the print's `data-film`). The player's order follows the prints.

Only finished, released work goes on the site: nothing still in research or testing, and no internal numbers.

## Motion

All of it lives in `assets/js/site.js` (sections 6–12) and turns on only when the root has `.motion`, which a one-line
script in `<head>` adds (before first paint) unless `prefers-reduced-motion` is set.

- **Opening** (section 12): a dark corridor whose walls carry stills of the seven films and small panels of the work
  (an eval rubric, the agent's run log, a reward curve, the AOI result, a timeline). On load the camera dollies in and
  the panels settle onto the walls. Scrolling through the 520vh block flies down the corridor and blurs the headline
  away while the seven films come in one at a time, left, right, left, out of the walls to the middle and on past
  the camera (each plays its `-loop.mp4` only while on screen, and a click in the middle opens the player). The
  last one grows to the full screen.
  The bar goes dark while it is on screen, and the corridor turns a little toward the cursor.
- **Name sheet:** once it comes into view, the name rises out of its slot, the ruler ticks in and the reel unspools.
- **Reveals:** text rises, titles come out of a slot, rows slide in, prints paste on, bars fill and numbers count up.
  A sweep when scrolling settles catches anything a fast fling skipped.
- **Parallax** (section 9): each layer has a depth `k`. Negative values drift behind the page, positive values float
  in front, and phones get half the depth.
- **Scenes** (section 10):
  - the name splits as you leave the hero;
  - the statement darkens word by word;
  - the agent's six steps light up under a playhead;
  - a ticker band follows the scroll;
  - a timecode in the bar maps scroll position onto the reel's total runtime.
- **Mouse only:**
  - prints tilt with a sheen and can be dragged, and "Put them back" resets them;
  - a cursor tag says what a click does;
  - the hero ruler marks the column under the cursor;
  - `G` shows the grid.

`prefers-reduced-motion` turns all of that off, along with the scroll wipe, the loops and the reel's background
preview. Every print and every clip still opens the player.
