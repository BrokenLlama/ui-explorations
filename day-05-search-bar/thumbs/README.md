# Thumbnails — scalable system

Each search result shows a static snapshot of the real component.
Files live here, one per gallery entry:

```
thumbs/<slug>.png   e.g. day-01-power-button.png
```

Spec: **480×340 PNG**. Each thumb is a **detail zoom**, not a full fit —
cropped into one recognizable part with edges cut off. The UI displays
them at 76×52 (62×42 in gallery embeds) with `object-fit: cover`.

All tile backgrounds are normalized to `#1a1a1c` so the thumbs read as
one consistent set against the rows — keep that when recapturing
(flood-fill from the corners) instead of each component's page color.

## Per-day framing (keep these on recapture)

| File | Framing |
|---|---|
| `day-01-power-button.png` | V4 rim detail: metallic collar edge sweep, glyph partially visible — keeps its native near-black edges (do NOT flood-fill; the metal gradients get eaten) |
| `day-02-slider.png` | Tight zoom on the round knob, track running off both edges |
| `day-03-segmented-buttons.png` | Zoomed into the blue `Date` segment, `Day`/`Month` cut off |
| `day-04-download-button.png` | Left cap with the eyes, full-bleed, text bleeding off the right edge. Button scaled to ~190px tall on `#3d3d3f`, 48px left pad |
| `day-05-search-bar.png` | Field left edge with the icon, full-bleed, bleeding off the right edge on black |

## Add a new day

1. Add to `../script.js` `ENTRIES`:
   `{ day: "Day 06", name: "Your Heading", src: "day-06-x/index.html",
      slug: "day-06-x", thumb: "thumbs/day-06-x.png" }`
2. Screenshot the component (element shot for tight components,
   viewport shot + center-crop for small centered ones).
3. Crop into the most recognizable detail, full-bleed to 480×340.
4. Done — missing files fall back to the search icon automatically.
