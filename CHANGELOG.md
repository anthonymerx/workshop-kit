# Changelog

## 0.1.0 (2026-12-03)

- Design tokens: spacing, type scale, radii, semantic colours and motion, with Light and Dark themes selected by `data-theme`.
- Settings model, stored per workshop under one versioned key, and a pre-paint boot script that applies it before the first paint.
- Settings panel: theme, text size, diagram labels, reading layers, typeface, motion, sound, and options a workshop registers.
- Shelf navigation: the Officina mark, three related workshops, and the shared footer block.
- A Vite plugin that injects the boot script and allows it in a Content-Security-Policy meta.
- `kit-check.mjs`, which fails when a vendored copy was edited by hand, and `kit-browser-check.mjs`, the integration check each workshop runs after its build.
