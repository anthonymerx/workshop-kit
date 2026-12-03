# Changelog

## Unreleased

- Direct manipulation: `draggable` and `draggablePoint` with tracks along a line, a circle, any path, and
  relative turning and pulling; snapping to marks; keyboard parity; an announced value when a drag ends;
  44 px knobs in a layer that survives the workshop's redraws.
- Motion helpers `tween`, `drawStroke` and `spring`, which jump to the end under reduced motion.
- `test:kit` checks every kit draggable on a page from the keyboard.

## 0.1.0 (2026-12-03)

- Design tokens: spacing, type scale, radii, semantic colours and motion, with Light and Dark themes selected by `data-theme`.
- Settings model, stored per workshop under one versioned key, and a pre-paint boot script that applies it before the first paint.
- Settings panel: theme, text size, diagram labels, reading layers, typeface, motion, sound, and options a workshop registers.
- Shelf navigation: the Officina mark, three related workshops, and the shared footer block.
- A Vite plugin that injects the boot script and allows it in a Content-Security-Policy meta.
- `kit-check.mjs`, which fails when a vendored copy was edited by hand, and `kit-browser-check.mjs`, the integration check each workshop runs after its build.
