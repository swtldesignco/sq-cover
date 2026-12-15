# sq-cover

Page cover engine for **Squarespace 7.1**. An animated layer covers the screen, then
reveals the native overlay menu or the next page. One engine, ten named presets.
Repo: <https://github.com/swtldesignco/sq-cover> · Version **1.0.0** · Status: **released
(1.0.0, Dec 15, 2026). Installed on one client site.**

SWTL Design.

---

# Part 1: Basic install

## Overview

- Ten presets: `curtain`, `stacked`, `blinds`, `circle`, `split`, `fade`, `tiles`,
  `stepped-bars`, `slats`, `drift`.
- Three triggers. Each can be turned on or off:
  - **menu**: the native menu toggle (the burger).
  - **links**: clicks on links to other pages of the same site.
  - **load**: a reveal on every page load.
- Colours follow the Site Styles palette. The menu cover follows the menu overlay colour.
- The pieces are real elements moved by the browser with CSS transforms. The script only
  builds them and switches states.
- `prefers-reduced-motion` gets a short plain fade.
- When the script is absent (for example in the editor), nothing changes. The native menu
  and normal page loads work as before.

Requires the **Core plan or higher** and Squarespace **7.1**.

## Step 1: Installation (once per site)

1. Open **Settings → Advanced → Code Injection**.
2. Paste [`snippets/header-code-injection.html`](snippets/header-code-injection.html) into
   **Header**:

```html
<script>
  /* Global settings. Remove any line to use its default. */
  window.sqCover = {
    preset: 'stepped-bars',
    menu: true,
    links: false,
    load: false
  };
</script>

<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/swtldesignco/sq-cover@1/sq-cover.min.css">
```

   If `links` or `load` is on, also paste the page-load guard from the same snippet file.
   It stops the new page from flashing before the reveal.

3. Paste [`snippets/footer-code-injection.html`](snippets/footer-code-injection.html) into
   **Footer**:

```html
<script src="https://cdn.jsdelivr.net/gh/swtldesignco/sq-cover@1/sq-cover.min.js"></script>
```

4. Save. Check the **live** site with `?noredirect`. Code injection does not run in the
   editor.

`@1` follows the latest `1.x` tag. Never use `@latest`. A new `1.x` release reaches sites
on `@1` within about 12 hours (jsDelivr's cache), and a browser can keep its old copy for
up to a week: check changes in a private window. To test a change before it is released,
point both links at a commit id instead of `@1`.

Colour and label settings set on `.sq-cover` in Custom CSS always win over the plugin's
defaults; no `!important` is needed. In the menu, the cover follows the Site Styles menu
overlay colour unless you set `--sqc-color` on `.sq-cover--in-menu` or the `color` setting.

## Step 2: Usage (once per instance)

There is one cover per page. An "instance" is a trigger.

**Menu.** Nothing to add. With `menu: true` the cover plays when the native menu opens and
reverses when it closes. To give the menu its own preset:

```html
<script>
  window.sqCover = {
    preset: 'curtain',
    menu: { preset: 'stepped-bars' },
    links: { preset: 'curtain', direction: 'up' }
  };
</script>
```

**Links.** With `links: true` every same-site link plays the cover, then loads the page.
The new page starts covered and reveals. To change one link, add attributes to it:

```html
<a href="/work" data-sqcover-preset="circle" data-sqcover-origin="centre">Work</a>
```

To leave one link, or everything inside an element, alone:

```html
<a href="/work" data-sqcover="off">Work</a>
```

These are skipped without any attribute: external links, anchor links, `mailto:`, `tel:`,
downloads and file links, new-tab links, modifier-key clicks, and any click another script
has already handled (lightboxes).

**No script at all.** For a page change with CSS only, use
[`snippets/view-transition.html`](snippets/view-transition.html) instead of the `links`
trigger. See "Page change: two methods" below.

## Customizations

### Global settings

Set on `window.sqCover` above the script. `menu`, `links` and `load` also accept an object
of these same settings, which then applies to that trigger only.

| Setting | Default | Options | Description |
|---|---|---|---|
| `preset` | `'curtain'` | `curtain` `stacked` `blinds` `circle` `split` `fade` `tiles` `stepped-bars` `slats` `drift` | The motion |
| `direction` | `'up'` | `up` `down` `left` `right` | The way the cover travels |
| `origin` | `'edge'` | `edge` `centre` | Where the motion starts. See the preset table |
| `rows` | preset default | number | Rows of pieces |
| `columns` | preset default | number | Columns of pieces |
| `color` | Site Styles black. Menu: the menu overlay colour | any CSS colour | Cover colour |
| `color2` | Site Styles accent | any CSS colour | Second colour (`stacked`) |
| `openDuration` | `0.8` (`stepped-bars`: `0.46`) | seconds | Time to cover the screen |
| `closeDuration` | `0.55` (`stepped-bars`: `0.46`) | seconds | Time to clear it. Faster than open |
| `hold` | `0.1` | seconds | Time to stay covered before a page change |
| `easing` | `'smooth'` (`stepped-bars`: its own open and close curves) | `smooth` `expo` `out` `linear` `snappy` `bouncy`, or any CSS easing | Motion curve |
| `stagger` | preset default | seconds | Delay between one piece and the next |
| `tile` | `'scale'` | `scale` `slide` `fade` | How each tile arrives (`tiles`) |
| `image` | none | image URL | Image shown over the colour (`drift`). Use an image uploaded to the site |
| `label` | none | text | Text shown while covered |
| `labelImage` | none | image URL | Image shown while covered. Wins over `label` |
| `disableOnMobile` | `false` | `true` `false` | No cover at 767px and below |
| `menu` | `true` | `true` `false` or settings object | Trigger: native menu toggle |
| `links` | `false` | `true` `false` or settings object | Trigger: same-site link clicks |
| `load` | `false` | `true` `false` or settings object | Trigger: reveal on every page load |

### Presets

| Preset | Pieces | Uses | Default rows × columns | Default stagger |
|---|---|---|---|---|
| `curtain` | One panel slides in | `direction` | none | `0` |
| `stacked` | Second colour, then main colour | `direction`, `color2` | none | `0.16` |
| `blinds` | Bars slide in. `up`/`down` use `columns`, `left`/`right` use `rows` | `direction`, `origin` | 6 × 8 | `0.04` |
| `circle` | A circle grows from the centre, or from an edge | `direction`, `origin` | none | `0` |
| `split` | Two halves meet. `origin: 'centre'` grows them from the middle line | `direction`, `origin` | none | `0` |
| `fade` | Plain fade | none | none | `0` |
| `tiles` | Grid of tiles. `edge` is a linear wave, `centre` is a ripple | `direction`, `origin`, `tile` | 6 × 10 | `0.035` |
| `stepped-bars` | Thin lines run out from the centre while every row builds in steps, middle bars first. Brings its own timing: 0.46s open and close | `direction` | 13 × 12 | `0.032` |
| `slats` | Many thin slats thicken until they join. The wave crosses the screen, and the reveal follows in the same direction. `up`/`down` use `rows`, `left`/`right` use `columns` | `direction`, `origin` | 64 × 64 | `0.0075` |
| `drift` | The colour fades in with a slowly turning image over it. On a page change the image zooms through and fades | `image`, `color` | none | `0` |

### Per-link attributes

On an `<a>`. Per-link wins over global.

| Attribute | Description |
|---|---|
| `data-sqcover="off"` | Never cover for this link. Also works on a parent element |
| `data-sqcover-preset` | Same values as `preset` |
| `data-sqcover-direction` | Same values as `direction` |
| `data-sqcover-origin` | Same values as `origin` |
| `data-sqcover-rows`, `data-sqcover-columns` | Numbers |
| `data-sqcover-color`, `data-sqcover-color2` | Any CSS colour |
| `data-sqcover-open-duration`, `data-sqcover-close-duration`, `data-sqcover-hold` | Seconds |
| `data-sqcover-easing`, `data-sqcover-stagger`, `data-sqcover-tile` | Same values as the global settings |
| `data-sqcover-image` | Image URL (`drift`) |
| `data-sqcover-label`, `data-sqcover-label-image` | Text, or an image URL |

## Per-site checklist

- [ ] Core plan or higher. Site is 7.1.
- [ ] Header: settings, stylesheet link, and the page-load guard if `links` or `load` is on.
- [ ] Footer: script tag. `@1`, not `@latest`.
- [ ] Tested on the live site with `?noredirect`, not in the editor.
- [ ] Menu opens and closes with the cover. Close is the open reversed.
- [ ] With `links` on: a page change covers, loads, and reveals. Back button shows the page
      uncovered (check iOS Safari first).
- [ ] External links, anchors, `mailto:`, `tel:`, files and lightboxes are not covered.
- [ ] Tablet width (768px to 1024px) checked.
- [ ] `prefers-reduced-motion` gives a plain fade.
- [ ] The editor still works and shows no extra space.

---

# Part 2: Styling

Add to **Design → Custom CSS** as its own numbered section. Start from
[`snippets/custom-css-examples.css`](snippets/custom-css-examples.css). Custom CSS runs
through an old LESS engine, so wrap `hsla(var(...))` and `calc(var(...))` values in
`~"..."`.

| Variable | Default | Description |
|---|---|---|
| `--sqc-color` | `hsla(var(--black-hsl), 1)` | Cover colour. The `color` setting wins |
| `--sqc-color-2` | `hsla(var(--accent-hsl), 1)` | Second colour. The `color2` setting wins |
| `--sqc-label-color` | `hsla(var(--white-hsl), 1)` | Label text colour |
| `--sqc-image-opacity` | `0.45` | Strength of the `drift` image over the colour |
| `--sqc-z` | `99999` | Stacking order of the page cover |
| `--sqc-pending-color` | `hsla(var(--black-hsl), 1)` | Colour of the page-load guard. Set on `html` |

The label takes its font from the Site Styles heading font. Set its size on
`.sq-cover__label` if needed.

**Targeting.** `.sq-cover` (the layer), `.sq-cover--in-menu` (only the cover inside the
menu), `.sq-cover[data-preset="tiles"]` (one preset), `.sq-cover__piece`,
`.sq-cover__piece--second`, `.sq-cover__line`, `.sq-cover__label`.

---

# Part 3: For developers

## HTML breakdown

```
div.sq-cover[data-preset][data-state][data-exit]   the layer. aria-hidden. Built by the script
  span.sq-cover__piece                             one per panel, bar or tile
  span.sq-cover__piece.sq-cover__piece--second     second colour (stacked)
  span.sq-cover__line                              thin lines (stepped-bars)
  span.sq-cover__piece.sq-cover__piece--image      image holder (drift)
    i.sq-cover__drift                              the slowly moving image
  div.sq-cover__label                              optional text or image
```

- `data-state`: `idle`, `opening`, `covered`, `closing`.
- `data-exit`: `reverse` (the open played backwards) or `through` (pieces carry on in the
  same direction). The menu uses `reverse`. Page changes use `through`.
- Menu trigger: the layer is placed inside the native `.header-menu`, after
  `.header-menu-bg`, so it sits behind the links. Other triggers: it is placed on `body`.
- Classes on `<html>`: `sq-cover-menu` (menu trigger active), `sq-cover-active` (not
  idle), `sq-cover-covered`, `sq-cover-pending` (page-load guard).
- Each piece carries `--sqc-from`, `--sqc-to`, `--sqc-origin`, and its stagger order
  `--d` (in), `--dr` (reversed), `--do` (through).

## Page change: two methods

Squarespace loads a full new page on every click.

1. **CSS only (default choice).** Cross-document view transitions. Paste
   [`snippets/view-transition.html`](snippets/view-transition.html) in Header Code
   Injection. It must be a `<style>` tag there. Custom CSS rejects `@view-transition`.
   Browsers without support load the page as normal. Same origin only. Chrome skips the
   transition when the load takes more than four seconds.
2. **Script (`links: true`).** Plays any preset. Costs a short delay on every click
   (`openDuration` + `hold`). Safety nets built in: the cover is removed if the page
   change does not happen within four seconds, the page-load guard removes itself after
   four seconds if the script never loads, and a page restored by the back button
   (`pageshow` with `persisted`) is shown uncovered.

Use one method per site, not both.

## Events

Fired on `document`. `event.detail` holds `{ preset, trigger, options }`. `trigger` is
`menu`, `links`, `load` or `api`.

| Event | When |
|---|---|
| `sqcover:open` | The cover starts to come in |
| `sqcover:covered` | The screen is fully covered |
| `sqcover:close` | The cover starts to leave |
| `sqcover:done` | The cover is gone |

## Functions

| Name | Description |
|---|---|
| `sqCover.open(options)` | Cover the screen and stay covered |
| `sqCover.close(options)` | Clear the cover. `{ exit: 'through' }` carries on in the same direction |
| `sqCover.play(options)` | Cover, hold, then reveal |
| `sqCover.reset()` | Remove the cover at once, with no animation |
| `sqCover.getState()` | `idle`, `opening`, `covered` or `closing` |
| `sqCover.presets` | List of preset names |
| `sqCover.version` | Version string |

## Build

```bash
npm install
```

```bash
npm run build
```

Writes `sq-cover.min.js` and `sq-cover.min.css`. Commit them. jsDelivr serves the files in
the tag.

## Demos

- `demo/index.html`: preset picker. Runs with no Squarespace site.
- `demo/squarespace-mock.html`: the header and overlay menu markup Squarespace 7.1
  renders (read from a live site on 2026-12-11), with a small stand-in for Squarespace's
  own header script.

Serve the repo folder with any static server. Opening the files directly also works.

---

# Part 4: Support

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing happens on the live site | The `@1` links return 404 until the repo has a `1.0.0` tag. After a release, test in a private window (cache). |
| Nothing happens in the editor | Expected. Code injection does not run there. Check the live site |
| Menu opens with the plain native fade | The script did not load, or `menu` is `false`. Check the Footer script tag |
| New page flashes before the reveal | The page-load guard is missing from Header |
| Page stays covered for four seconds, then shows | The Footer script failed to load on that page. Check the URL and the tag |
| A link should not be covered | Add `data-sqcover="off"` to it or to a parent |
| Hairline gaps between tiles | Report it with the browser and zoom level. Pieces overlap by one pixel to prevent this |

## Deployed on

| Site | Version | Notes |
| --- | --- | --- |
| Client site 1 | `@1` | `menu: true` with sq-overlay-menu (`open: 'cover'`). The site's own older menu animation stays hidden under the cover. |

## Open items

- `stepped-bars` now uses the grid, order, timing and easing read from the first
  reference site on 2026-12-11 (13 rows, 12 columns, 0.3s per bar, 0.032s per step, lines
  0.26s). Not yet compared on screen, side by side.
- `slats` follows the reference page transition and `drift` follows the reference menu,
  both from frame-by-frame review of the two reference videos on 2026-12-11. Timing and slat
  count are matched by eye. Final preset names are open.
- `drift` differences from the reference: there the menu image zooms into the next
  page's own hero image. Across a full Squarespace page load the cover can only zoom and
  fade its own image. The reference also shows a "Close" label and a circled close icon,
  which belong to sq-overlay-menu and are not built.
- On the `slats` reference the header stays visible above the cover. Here the page cover sits above
  the whole page, header included.
- Not yet tested on a Squarespace site. Tested in Chromium on the demo and mock pages
  only. Safari, Firefox, a real phone, and iOS back-button behaviour are unchecked.
- The lightbox skip relies on Squarespace's own script handling the click first. Confirm
  on a page with an image lightbox.
- The version tag style is open: existing repos use `1.4.0`, the handoff says `v1.0.0`.
  jsDelivr `@1` resolves both.
- The repo name is a working name.
