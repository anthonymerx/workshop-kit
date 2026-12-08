# workshop-kit

Settings, shelf navigation and design tokens for the Officina workshops, written once and vendored into each.

Twenty source-text workshops on the shelf (haidao, seked, stoicheia and the rest) were each built in their own
session, and each re-implemented the same parts or went without: 17 of 20 had no dark theme and no preference of any
kind, and none linked to another workshop. The kit is where those parts are built and tested once. A workshop takes a
copy, gives it its own colours and faces through tokens, and keeps its own look.

It is MIT-licensed, has no runtime dependencies, and ships about 11 KB gzipped (JavaScript and CSS for settings,
navigation, dragging and motion, measured by `npm run size` against a 15 KB budget).

## Run the demo

With Node.js 24 or later, clone the kit and start its demo.

```sh
git clone https://github.com/anthonymerx/workshop-kit.git
cd workshop-kit
npm ci
npm run dev
```

Open `http://127.0.0.1:4390/`. Change the theme in Settings, then reload to see the saved choice.
The [demo entry module](demo/demo.ts) shows how the page connects its controls to the kit.

## Trace a workshop's copy

Each workshop records its kit revision and file hashes in `src/kit/KIT.json`. For example,
Haidao records `beec30f`. In the kit checkout, `git show beec30f:src/settings.ts` opens the
settings source at that revision. In the workshop checkout, `npm run kit:check` verifies the
vendored files against their recorded hashes. [Haidao manifest](https://github.com/anthonymerx/haidao/blob/4e220c338a715c7e90603e55e936e39ddd4c68b4/src/kit/KIT.json)

## What is in it

| File | What it does |
| --- | --- |
| `tokens.css` | Custom properties a workshop overrides: spacing, a type scale, radii, semantic colours (`--kit-ground`, `--kit-surface`, `--kit-ink`, `--kit-muted`, `--kit-rule`, `--kit-accent`, `--kit-positive`, `--kit-warning`, `--kit-focus`), motion durations. Themes are sets of values selected by `data-theme` on `<html>`. Also the rules for text size, reduced motion and hidden reading layers. |
| `settings.ts` | The settings model: defaults, validation of anything read from storage, one versioned key per workshop (`officina:<workshop>:settings:v1`), and the map from settings to `<html>` attributes. |
| `boot.ts` | The pre-paint script: applies stored settings before the body is parsed, so there is no flash of the wrong theme. |
| `dom.ts` | `startSettings(config)`: loads, applies, and keeps settings applied when the reader, the device or another tab changes them. |
| `panel.ts`, `kit.css` | `mountSettings(host, kit)`: a Settings button and a modal dialog (Appearance, Reading, Motion, Sound, and the workshop's own options). |
| `shelf.ts` | `mountShelfMark`, `mountMoreWorkshops`, `mountFooter`: the "Part of Officina" mark, three related workshops, and the footer block (licence, source, sources and credits, PRAVIEL). |
| `track.ts` | The geometry of dragging, without the DOM: tracks along a line, round a circle, along any path the workshop's model draws, and relative tracks for turning and pulling; clamping, wrapping, rounding to a step, snapping to marks, and the value after each key. |
| `drag.ts` | `draggable(host, options)` and `draggablePoint(host, options)`: a focusable knob over the drawing, dragged with mouse, pen or touch, moved by keyboard, announced when a drag ends. |
| `motion.ts` | `tween`, `drawStroke` and `spring`: motion that shows what changed, and jumps to its end state under reduced motion. |
| `vite.ts` | `workshopKit(config)`: a Vite plugin that puts the boot script into every page and allows its hash in a Content-Security-Policy meta. |
| `kit-check.mjs` | `npm run kit:check` in a workshop: fails when the vendored copy differs from what the sync wrote. |
| `kit-browser-check.mjs` | `npm run test:kit` in a workshop, after its build: serves `dist/` and checks each page in Chromium (keyboard use, Dark painted first after a reload, text size, reading layers, motion, reset, axe on the panel and on the whole page in Light and Dark, the panel at 375 px). `SHOTS=<dir>` also saves screenshots at 1440 and 390 px; `KIT_DIST=<dir>` names a build directory other than `dist/`. |

`npm run dev` serves a demo page that uses every part. It registers one of everything a workshop can register: an
extra theme, three reading layers, an alternative typeface, sound, a toggle and a choice.

## Settings

| Group | Choices | Reaches the page as |
| --- | --- | --- |
| Appearance | Theme: System, Light, Dark, and any theme the workshop registers | `data-theme`, `data-scheme` |
| | Text size: four steps (0.875, 1, 1.125, 1.25 of the root size) | `data-kit-text`, `--kit-text-scale` |
| | Diagram labels: four steps (0.85, 1, 1.2, 1.4); left out when the config says `diagrams: false` | `data-kit-labels`, `--kit-label-scale` |
| Reading | Original script, transliteration, translation: whichever the workshop has; one always stays shown | `data-kit-hide` |
| | Typeface, if the workshop registers an alternative | `data-kit-typeface` |
| Motion | System, Full, Reduced | `data-motion` |
| Sound | On or off, and volume, if the workshop registers sound | `kit.store.get()` |
| This workshop | Toggles and choices the workshop registers | `data-opt-<id>` |

Choices apply at once and are saved in the browser (only what differs from the defaults is stored). The panel is a
native `<dialog>`: it opens with Enter or Space on the button, takes focus to the current choice, works with arrow
keys and Tab, closes with Escape, the close button or a click outside, and returns focus to the button. On screens
narrower than 40rem it is a bottom sheet.

## Direct manipulation

Workshops redraw their SVG on every change, so the kit never binds to a drawn mark. It puts its own knob (a
44 px target, `role="slider"`) in a layer over a host element the workshop does not rewrite, at the position the
workshop's model gives for the value, and moves it whenever the drawing changes.

```ts
draggable(board, {                       // board: a wrapper around the redrawn <svg>
  track: pathTrack((grip) => model.gripPoint(grip), 9, 45, 0.01),
  value: state.grip,
  label: "Cord grip",
  space: () => board.querySelector("svg"),
  snaps: [12, 15], detent: 0.3,          // the source's marks catch the drag
  valueText: (v) => `${v} units`,
  onInput: (v) => change({ grip: v }),   // keep the old slider in sync here too
});
```

Arrow keys move one step, Shift ten, Home and End go to the limits. A drag may also start anywhere on a
`surface` (turning a solid), filtered by `accept`. When a drag ends the kit announces the value through one polite
live region. `draggablePoint` moves a point in two dimensions inside a rectangle. Relative tracks (`turnTrack`,
`pullTrack`) read the pointer's movement in screen pixels rather than its position.

## Adopting the kit

Shelf maintainers use the private `.tools` checkout to sync a workshop. Run these steps from the shelf root for a workshop named `<name>`.

1. Vendor it: `python3 .tools/kit_sync.py <name>`. This writes `src/kit/` (the kit files, `shelf.json`, `LICENSE`,
   `KIT.json`) and adds the `kit:check` and `test:kit` scripts to package.json.
2. In package.json, start `check` with `npm run kit:check && `. In biome.json, add `"!src/kit"` to
   `files.includes`, so the formatter never touches the copy. In `.github/workflows/ci.yml`, after `npm run check`,
   add `npx playwright install --with-deps chromium` and `npm run test:kit` (name extra pages after it, as in
   `node src/kit/kit-browser-check.mjs index.html other.html`).
3. Describe the workshop in `src/kit.config.ts`:

   ```ts
   import type { KitConfig } from "./kit/settings";
   export const kitConfig: KitConfig = {
     workshop: "<name>",
     reading: [
       { id: "original", label: "Classical Chinese", sample: "海島算經", lang: "zh-Hant" },
       { id: "translation", label: "English", sample: "Sea Island Manual" },
     ],
   };
   ```

4. In vite.config.ts, add `workshopKit(kitConfig)` (from `./src/kit/vite`) to `plugins`. The kit's own imports have no
   file extension, so it compiles whether or not a workshop sets `allowImportingTsExtensions`.
5. In each page's entry module, import `./kit/tokens.css` and `./kit/kit.css` before the workshop's own CSS, then:

   ```ts
   const kit = startSettings(kitConfig);
   mountSettings(headerSlot, kit);
   mountShelfMark(markSlot, shelf);        // shelf: import shelf from "./kit/shelf.json"
   mountMoreWorkshops(moreSlot, shelf);
   mountFooter(footerSlot, shelf, { licence, repository, sources, language });
   ```

6. Theme the workshop through tokens: set `--kit-*` under `:root, [data-theme="light"]` and inside
   `@media screen { [data-theme="dark"] { ... } }` (screen only, so printing stays light), then use `var(--kit-*)`
   wherever the CSS had a literal colour. Replace `font-size` on `:root` with `--kit-root-size`, so the text-size
   setting scales every `rem`. Multiply SVG label sizes by `var(--kit-label-scale)`. Mark the source text's layers
   with `data-kit-layer="original"`, `"transliteration"` or `"translation"`. Where a workshop reads
   `prefers-reduced-motion` in script, use `motionReduced()` instead, so the reader's choice wins.
7. Run `npm run check` and `SHOTS="$(mktemp -d)" npm run test:kit`, open the screenshots at 1440 and 390 px
   in light and dark, and commit `src/kit/` with the change.

Inline SVG that a workshop also saves as a file keeps its literal colours; theme it from the page's CSS with selectors
scoped to the figure (they outrank the SVG's own `<style>`), so saved files are unchanged.

What the first rollouts (haidao, seked, sammu, grama, nautikon) taught:

- Attribute selectors recolour drawn SVG on the page: `svg [fill="#173441"] { fill: var(--ink) }` (CSS outranks
  presentation attributes). An inline `style="background:white"` on an `<svg>` needs `!important`.
- Keep a panel that is dark by design (an instrument, a voyage chart) dark in both themes, and exclude it from the
  recolouring with `:not(.panel svg)`.
- On phones, fit the kit into the existing header row: an icon-only Settings button (hide its text visually, not
  with `display: none`) and the Officina mark left to the footer. An extra header row pushes a workshop's first
  controls below the fold, and some workshops test for that.
- A `font:` shorthand or `font-size` on `:root` overrides the text-size setting; move the size to `--kit-root-size`.
- `color: white` on an accent background becomes `color: var(--kit-accent-ink)`; `npm run test:kit` runs axe on
  the whole page in Dark and finds the ones missed.
- Name a PRAVIEL language only if PRAVIEL teaches it (Classical Latin, Ancient Greek, Classical Sanskrit, Classical
  Chinese, Classical Arabic, Hebrew, Aramaic, Church Slavonic, Middle English, Gothic, Ancient Egyptian); leave
  `language` out otherwise.
- A workshop's long CI can fail on a real-time step when other sessions load the machine; rerun that step alone first.

## How it works

The boot script and the page compute the same attributes from the same stored value. The script is plain ES2015
source (it runs before any module loads); `tests/boot.test.ts` runs it against a fake window for 25 stored values,
including malformed JSON, arrays, `__proto__` and out-of-range steps, under four device preferences, and requires the
result to equal what `attributes()` in `settings.ts` produces. The Vite plugin inserts the script right after
`<meta charset>` and adds its `sha256` hash to `script-src`, so a strict policy keeps working.

Theme swatches in the panel carry `data-theme` themselves, and token selectors match any element, so each swatch shows
that theme's real colours whatever the page is showing.

## Checks

```sh
npm ci
npm run check          # Biome, tsc, unit tests, demo build, size budget
npm run test:browser   # Chromium and Firefox: keyboard use, persistence without flash, every setting, axe, 375 px
npm run test:kit       # the integration check every workshop runs, here against the demo
```

## Limitations

- Settings live in one browser's storage; nothing syncs between devices, by design (no accounts, no tracking).
- Text size scales what the workshop sizes in `rem`. Pixel sizes do not follow until the workshop converts them.
- Reading layers work only where the workshop has marked its markup with `data-kit-layer`.
- The related workshops are chosen at sync time from shared package keywords; a re-sync refreshes them.

## License

MIT, Copyright (c) 2026-2027 Anthony Mercer. See [LICENSE](LICENSE).

## Credits

The demo quotes Euclid, *Elements* I, Definition 1, with T. L. Heath's English translation (1908). Its three
related-workshop entries are real entries from Officina's catalogue.
