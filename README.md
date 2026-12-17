# alfredcodes.icu — Preprint

Personal site of Hanzhe "Alfred" Long, set as a working paper: *Generative Agents, from Training to Taste*. A title
block and abstract, then numbered sections (§1 Evals, §2 Training, §3 Agents, §4 Films, §5 Quant), related work with a
real reference list, a career appendix and a correspondence line. Figures carry the argument: an interactive diagram of
the eval loop, the AOI result, the shipped systems as a table, and the films as playable panels.

The art direction came from aesthetic search with [Taste Engine](https://tastelabs.com): research-lab and lab-report
sites (white paper, serif text, mono metadata, fine rules, numbered figures and tables). We used their principles,
not their designs, and the reference screenshots are third-party and not part of this repo.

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
| `index.html` | All content: title block, abstract, sections, figures, tables, references, appendix, player dialog |
| `assets/css/site.css` | Paper layout, contents rail, sidenotes, figures and tables, player, responsive and reduced-motion rules |
| `assets/js/site.js` | Reading progress and contents rail, citation previews in the margin, the Fig. 1 eval loop, film loops, the player |
| `assets/media/` | Film encodes: `<id>.mp4` (720p full cut), `<id>-loop.mp4` (6 s silent loop), `<id>.jpg` (poster), plus `vfx-demo` |
| `assets/img/` | Favicon and Open Graph image |

## Adding a film

1. Encode a full cut, a 6 s silent loop and a poster into `assets/media/` as `<id>.mp4`, `<id>-loop.mp4` and `<id>.jpg`.
   Music videos made for songs we don't hold rights to are encoded with no audio track (`-an`) and labelled picture only.
2. Copy a panel in Fig. 4 (§4 Films), update its caption and the index table under it, and the total running time.

Only finished, released work goes on the site: nothing still in research or testing, and no internal numbers.

## Accessibility and motion

`prefers-reduced-motion` turns off the loops and the automatic stepping of Fig. 1. Everything is readable without
JavaScript, and each film panel falls back to a plain link to its file.
