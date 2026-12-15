# Changelog

## 1.0.0 (2026-12-15)

First release.

- Launch presets: `curtain`, `stacked`, `blinds`, `circle`, `split`, `fade`, `tiles`,
  `stepped-bars`.
- Two presets from the reference videos: `slats` and `drift`.
- Triggers: native menu toggle, same-site link clicks, page load reveal.
- Events: `sqcover:open`, `sqcover:covered`, `sqcover:close`, `sqcover:done`.
- Demo page with a preset picker, and a mock of the native 7.1 header.
- CSS-only page change snippet (cross-document view transitions).
- Default colours have no selector weight, so Custom CSS values win without
  `!important`. The menu cover's Site Styles colour now comes from the stylesheet, so
  `.sq-cover--in-menu` in Custom CSS can change it.
