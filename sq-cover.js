/*!
 * sq-cover.js v1.0.0
 * Page cover engine for Squarespace 7.1. SWTL Design.
 * github.com/swtldesignco/sq-cover
 *
 * Covers the viewport with an animated layer, then reveals the native
 * overlay menu or the next page. The script only builds the pieces and
 * switches states. The browser animates them with CSS (see sq-cover.css).
 *
 * Global settings (set above this script):
 *   window.sqCover = { preset: 'stepped-bars', menu: true, links: false, load: false };
 *
 * Per-link attributes:
 *   <a href="/work" data-sqcover-preset="circle">   use another preset for this link
 *   <a href="/file" data-sqcover="off">             never cover for this link
 */
(function () {
  'use strict';

  if (window.sqCover && window.sqCover.version) {
    return; // already loaded
  }

  /* ------------------------------------------------------------
     Settings
     ------------------------------------------------------------ */

  var DEFAULTS = {
    preset: 'curtain',
    direction: 'up',        // up | down | left | right
    origin: 'edge',         // edge | centre
    rows: null,             // null = preset default
    columns: null,          // null = preset default
    color: '',              // '' = Site Styles black (or the menu overlay colour)
    color2: '',             // '' = Site Styles accent
    openDuration: 0.8,      // seconds to cover the screen
    closeDuration: 0.55,    // seconds to clear it. Faster than open.
    hold: 0.1,              // seconds to stay covered on a page change
    easing: 'smooth',       // smooth | expo | out | linear | snappy | bouncy | any CSS easing
    stagger: null,          // seconds between pieces. null = preset default
    tile: 'scale',          // tiles preset: scale | slide | fade
    image: '',              // drift preset: image URL shown behind the menu or cover
    label: '',              // text shown while covered
    labelImage: '',         // image URL shown while covered
    disableOnMobile: false, // true = no cover at 767px and below
    menu: true,             // trigger: native menu toggle
    links: false,           // trigger: same-origin link clicks
    load: false             // trigger: reveal on every page load
  };

  // What each preset uses when a setting is left empty.
  var PRESETS = {
    'curtain':      { stagger: 0 },
    'stacked':      { stagger: 0.16 },
    'blinds':       { stagger: 0.04, rows: 6, columns: 8 },
    'circle':       { stagger: 0 },
    'split':        { stagger: 0 },
    'fade':         { stagger: 0 },
    'tiles':        { stagger: 0.035, rows: 6, columns: 10 },
    // Timing taken from the reference build: each bar 0.3s, 0.032s per step.
    'stepped-bars': {
      stagger: 0.032, rows: 13, columns: 12, openDuration: 0.46, closeDuration: 0.46,
      easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)', closeEasing: 'cubic-bezier(0.75, 0, 0.8, 0.25)'
    },
    'slats':        { stagger: 0.0075, rows: 64, columns: 64 },
    'drift':        { stagger: 0 }
  };

  var EASINGS = {
    smooth: 'cubic-bezier(0.65, 0, 0.35, 1)',
    expo:   'cubic-bezier(0.87, 0, 0.13, 1)',
    out:    'cubic-bezier(0.16, 1, 0.3, 1)',
    linear: 'linear',
    snappy: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    bouncy: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
  };

  var MOBILE_QUERY = '(max-width: 767px)';
  var STORAGE_KEY = 'sqcover:next';
  var MIN_PIECE_TIME = 0.12; // seconds. Shortest a single piece may take.
  var FAILSAFE_MS = 4000;    // remove the cover if a page change never happens

  var userCfg = window.sqCover || {};
  var cfg = assign({}, DEFAULTS, userCfg);

  var root = document.documentElement;
  var el = null;          // the cover element
  var labelEl = null;
  var builtKey = '';      // which pieces are currently built
  var maxOrder = 0;       // highest stagger index among the pieces
  var state = 'idle';     // idle | opening | covered | closing
  var current = null;     // options of the cover in progress
  var timer = 0;
  var failsafe = 0;

  /* ------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------ */

  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var source = arguments[i];
      if (!source) { continue; }
      for (var key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
          target[key] = source[key];
        }
      }
    }
    return target;
  }

  function matches(query) {
    return !!(window.matchMedia && window.matchMedia(query).matches);
  }

  function reducedMotion() {
    return matches('(prefers-reduced-motion: reduce)');
  }

  function emit(name, detail) {
    var event;
    try {
      event = new CustomEvent('sqcover:' + name, { detail: detail });
    } catch (e) {
      return;
    }
    document.dispatchEvent(event);
  }

  function num(value, fallback) {
    var n = parseFloat(value);
    return isNaN(n) ? fallback : n;
  }

  // Read data-sqcover-* attributes from a link into an options object.
  function readAttributes(node) {
    var out = {};
    if (!node || !node.dataset) { return out; }
    var map = {
      sqcoverPreset: 'preset',
      sqcoverDirection: 'direction',
      sqcoverOrigin: 'origin',
      sqcoverRows: 'rows',
      sqcoverColumns: 'columns',
      sqcoverColor: 'color',
      sqcoverColor2: 'color2',
      sqcoverOpenDuration: 'openDuration',
      sqcoverCloseDuration: 'closeDuration',
      sqcoverHold: 'hold',
      sqcoverEasing: 'easing',
      sqcoverStagger: 'stagger',
      sqcoverTile: 'tile',
      sqcoverImage: 'image',
      sqcoverLabel: 'label',
      sqcoverLabelImage: 'labelImage'
    };
    for (var key in map) {
      if (node.dataset[key] !== undefined && node.dataset[key] !== '') {
        out[map[key]] = node.dataset[key];
      }
    }
    return out;
  }

  // Merge the layers: defaults, global settings, trigger settings, per-call settings.
  function resolve(trigger, overrides) {
    var triggerCfg = (trigger && typeof cfg[trigger] === 'object') ? cfg[trigger] : null;
    var o = assign({}, cfg, triggerCfg, overrides);

    if (!PRESETS[o.preset]) {
      o.preset = DEFAULTS.preset;
    }
    var preset = PRESETS[o.preset];

    o.trigger = trigger || 'api';
    o.rows = Math.max(1, Math.round(num(o.rows, preset.rows || 1)));
    o.columns = Math.max(1, Math.round(num(o.columns, preset.columns || 1)));
    o.stagger = Math.max(0, num(o.stagger, preset.stagger || 0));
    o.openDuration = Math.max(0, num(o.openDuration, DEFAULTS.openDuration));
    o.closeDuration = Math.max(0, num(o.closeDuration, DEFAULTS.closeDuration));
    o.hold = Math.max(0, num(o.hold, DEFAULTS.hold));
    o.lead = preset.lead || 0;
    // A preset may bring its own timing. Anything the site sets still wins.
    if (preset.openDuration && !userSet('openDuration', triggerCfg, overrides)) { o.openDuration = preset.openDuration; }
    if (preset.closeDuration && !userSet('closeDuration', triggerCfg, overrides)) { o.closeDuration = preset.closeDuration; }
    o.closeEasing = '';
    if (preset.closeEasing && !userSet('easing', triggerCfg, overrides)) { o.closeEasing = preset.closeEasing; }
    if (o.origin === 'center') { o.origin = 'centre'; }
    if (o.easing === DEFAULTS.easing && preset.easing && !userSet('easing', triggerCfg, overrides)) {
      o.easing = preset.easing;
    }

    // Reduced motion: always a short plain fade.
    if (reducedMotion()) {
      o.preset = 'fade';
      o.stagger = 0;
      o.lead = 0;
      o.openDuration = Math.min(o.openDuration, 0.25);
      o.closeDuration = Math.min(o.closeDuration, 0.2);
    }
    return o;
  }

  function userSet(key, triggerCfg, overrides) {
    return (userCfg[key] !== undefined) ||
      (triggerCfg && triggerCfg[key] !== undefined) ||
      (overrides && overrides[key] !== undefined);
  }

  function triggerOn(name) {
    if (!cfg[name]) { return false; }
    if (cfg.disableOnMobile && matches(MOBILE_QUERY)) { return false; }
    return true;
  }

  /* ------------------------------------------------------------
     Presets
     Each returns a list of pieces. A piece is a box (percent of
     the viewport) with a start transform, an exit transform and
     a place in the stagger order.
     ------------------------------------------------------------ */

  // Where a full-size piece starts and exits for each direction.
  var SLIDE = {
    up:    { from: 'translateY(101%)',  to: 'translateY(-101%)' },
    down:  { from: 'translateY(-101%)', to: 'translateY(101%)' },
    left:  { from: 'translateX(101%)',  to: 'translateX(-101%)' },
    right: { from: 'translateX(-101%)', to: 'translateX(101%)' }
  };

  function isVertical(direction) {
    return direction === 'up' || direction === 'down';
  }

  function buildCurtain(o) {
    var slide = SLIDE[o.direction] || SLIDE.up;
    return [{ x: 0, y: 0, w: 100, h: 100, from: slide.from, to: slide.to, d: 0 }];
  }

  function buildStacked(o) {
    var slide = SLIDE[o.direction] || SLIDE.up;
    return [
      // The second colour arrives first and leaves last.
      { x: 0, y: 0, w: 100, h: 100, from: slide.from, to: slide.to, d: 0, dOut: 1, second: true },
      { x: 0, y: 0, w: 100, h: 100, from: slide.from, to: slide.to, d: 1, dOut: 0 }
    ];
  }

  function buildBlinds(o) {
    var slide = SLIDE[o.direction] || SLIDE.up;
    var vertical = isVertical(o.direction);
    var count = vertical ? o.columns : o.rows;
    var pieces = [];
    for (var i = 0; i < count; i++) {
      var order = (o.origin === 'centre') ? Math.round(Math.abs(i - (count - 1) / 2)) : i;
      var size = 100 / count;
      pieces.push({
        x: vertical ? i * size : 0,
        y: vertical ? 0 : i * size,
        w: vertical ? size : 100,
        h: vertical ? 100 : size,
        from: slide.from,
        to: slide.to,
        d: order
      });
    }
    return pieces;
  }

  function buildSplit(o) {
    var vertical = isVertical(o.direction);
    var centre = (o.origin === 'centre');
    var first;
    var second;
    if (vertical) {
      // Top and bottom halves.
      first = { x: 0, y: 0, w: 100, h: 50 };
      second = { x: 0, y: 50, w: 100, h: 50 };
      if (centre) {
        first.from = 'scaleY(0)';  first.origin = '50% 100%';
        second.from = 'scaleY(0)'; second.origin = '50% 0%';
      } else {
        first.from = 'translateY(-101%)';
        second.from = 'translateY(101%)';
      }
    } else {
      // Left and right halves.
      first = { x: 0, y: 0, w: 50, h: 100 };
      second = { x: 50, y: 0, w: 50, h: 100 };
      if (centre) {
        first.from = 'scaleX(0)';  first.origin = '100% 50%';
        second.from = 'scaleX(0)'; second.origin = '0% 50%';
      } else {
        first.from = 'translateX(-101%)';
        second.from = 'translateX(101%)';
      }
    }
    first.d = 0;
    second.d = 0;
    return [first, second];
  }

  function buildCircle(o) {
    // A round piece that scales up from a point until it covers the screen.
    var cx = '50%';
    var cy = '50%';
    var size = '150vmax';
    if (o.origin !== 'centre') {
      size = '300vmax';
      if (o.direction === 'up')    { cy = '100%'; }
      if (o.direction === 'down')  { cy = '0%'; }
      if (o.direction === 'left')  { cx = '100%'; }
      if (o.direction === 'right') { cx = '0%'; }
    }
    return [{
      css: {
        left: 'calc(' + cx + ' - ' + size + ' / 2)',
        top: 'calc(' + cy + ' - ' + size + ' / 2)',
        width: size,
        height: size,
        borderRadius: '50%'
      },
      from: 'scale(0)',
      to: 'none',
      toOpacity: 0,
      d: 0
    }];
  }

  function buildFade() {
    return [{ x: 0, y: 0, w: 100, h: 100, from: 'none', fromOpacity: 0, d: 0 }];
  }

  // Stagger order for a cell in a grid.
  function gridOrder(o, row, col) {
    if (o.origin === 'centre') {
      // Ripple from the middle.
      var dx = col - (o.columns - 1) / 2;
      var dy = row - (o.rows - 1) / 2;
      return Math.round(Math.sqrt(dx * dx + dy * dy));
    }
    // Linear wave across the screen.
    if (o.direction === 'right') { return col; }
    if (o.direction === 'left')  { return o.columns - 1 - col; }
    if (o.direction === 'down')  { return row; }
    return o.rows - 1 - row; // up
  }

  function buildTiles(o) {
    var pieces = [];
    var w = 100 / o.columns;
    var h = 100 / o.rows;
    var edge = { up: '50% 100%', down: '50% 0%', left: '100% 50%', right: '0% 50%' };
    for (var row = 0; row < o.rows; row++) {
      for (var col = 0; col < o.columns; col++) {
        var piece = { x: col * w, y: row * h, w: w, h: h, d: gridOrder(o, row, col) };
        if (o.tile === 'fade') {
          piece.from = 'none';
          piece.fromOpacity = 0;
        } else if (o.tile === 'slide') {
          piece.from = isVertical(o.direction) ? 'scaleY(0)' : 'scaleX(0)';
          piece.origin = edge[o.direction] || edge.up;
        } else {
          piece.from = 'scale(0)';
        }
        pieces.push(piece);
      }
    }
    return pieces;
  }

  function buildSteppedBars(o) {
    // Every row is cut into bars. Each bar grows from its own edge.
    // The middle bars start first and the outer bars follow, one step apart,
    // so each row looks like a stepped pyramid while it builds.
    var pieces = [];
    var vertical = isVertical(o.direction);
    var w = 100 / o.columns;
    var h = 100 / o.rows;
    var edge = { up: '50% 100%', down: '50% 0%', left: '100% 50%', right: '0% 50%' };
    var row;
    var col;
    for (row = 0; row < o.rows; row++) {
      for (col = 0; col < o.columns; col++) {
        // How many steps this bar is from the middle (0 is the middle pair).
        var steps = vertical ?
          Math.floor(Math.abs(col + 0.5 - o.columns / 2)) :
          Math.floor(Math.abs(row + 0.5 - o.rows / 2));
        pieces.push({
          x: col * w,
          y: row * h,
          w: w,
          h: h,
          from: vertical ? 'scaleY(0)' : 'scaleX(0)',
          origin: edge[o.direction] || edge.up,
          d: steps
        });
      }
    }
    // Thin lines along the edge each row grows from. They run out from the centre.
    var count = vertical ? o.rows : o.columns;
    for (var i = 0; i < count; i++) {
      var at;
      if (vertical) {
        at = (o.direction === 'down') ? (i * h) + '%' : 'calc(' + ((i + 1) * h) + '% - 1.5px)';
        pieces.push({ line: true, css: { left: '0', top: at, width: '100%', height: '1.5px' }, from: 'scaleX(0)' });
      } else {
        at = (o.direction === 'right') ? (i * w) + '%' : 'calc(' + ((i + 1) * w) + '% - 1.5px)';
        pieces.push({ line: true, css: { top: '0', left: at, height: '100%', width: '1.5px' }, from: 'scaleY(0)' });
      }
    }
    return pieces;
  }

  function buildSlats(o) {
    // Many thin slats. Each one thickens until they join. The wave runs across the screen.
    var pieces = [];
    var vertical = isVertical(o.direction);
    var count = vertical ? o.rows : o.columns;
    var size = 100 / count;
    for (var i = 0; i < count; i++) {
      var order;
      if (o.origin === 'centre') {
        order = Math.round(Math.abs(i - (count - 1) / 2));
      } else if (o.direction === 'up' || o.direction === 'left') {
        order = count - 1 - i;
      } else {
        order = i;
      }
      pieces.push({
        x: vertical ? 0 : i * size,
        y: vertical ? i * size : 0,
        w: vertical ? 100 : size,
        h: vertical ? size : 100,
        from: vertical ? 'scaleY(0)' : 'scaleX(0)',
        d: order
      });
    }
    return pieces;
  }

  function buildDrift() {
    // A colour fade with a slowly moving image on top. On a page change the image zooms through.
    return [
      { x: 0, y: 0, w: 100, h: 100, from: 'none', fromOpacity: 0, d: 0 },
      {
        image: true,
        css: { left: '-20%', top: '-20%', width: '140%', height: '140%' },
        from: 'scale(1.12) rotate(-4deg)',
        fromOpacity: 0,
        to: 'scale(2.2) rotate(4deg)',
        toOpacity: 0,
        d: 0
      }
    ];
  }

  var BUILDERS = {
    'curtain': buildCurtain,
    'stacked': buildStacked,
    'blinds': buildBlinds,
    'circle': buildCircle,
    'split': buildSplit,
    'fade': buildFade,
    'tiles': buildTiles,
    'stepped-bars': buildSteppedBars,
    'slats': buildSlats,
    'drift': buildDrift
  };

  /* ------------------------------------------------------------
     Building the cover element
     ------------------------------------------------------------ */

  function ensureElement() {
    if (el) { return; }
    el = document.createElement('div');
    el.className = 'sq-cover';
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-state', 'idle');
  }

  function build(o) {
    ensureElement();
    var key = [o.preset, o.direction, o.origin, o.rows, o.columns, o.tile, o.label, o.labelImage].join('|');
    if (key === builtKey) { return; }
    builtKey = key;

    var specs = BUILDERS[o.preset](o);
    var fragment = document.createDocumentFragment();
    var i;

    maxOrder = 0;
    for (i = 0; i < specs.length; i++) {
      if (!specs[i].line && specs[i].d > maxOrder) { maxOrder = specs[i].d; }
    }

    for (i = 0; i < specs.length; i++) {
      var spec = specs[i];
      var piece = document.createElement('span');
      var style = piece.style;
      piece.className = spec.line ? 'sq-cover__line' :
        ('sq-cover__piece' + (spec.second ? ' sq-cover__piece--second' : '') + (spec.image ? ' sq-cover__piece--image' : ''));
      if (spec.image) {
        var drift = document.createElement('i');
        drift.className = 'sq-cover__drift';
        piece.appendChild(drift);
      }

      if (spec.css) {
        for (var prop in spec.css) { style[prop] = spec.css[prop]; }
      } else {
        // One extra pixel hides hairline gaps between neighbours.
        style.left = spec.x + '%';
        style.top = spec.y + '%';
        style.width = 'calc(' + spec.w + '% + 1px)';
        style.height = 'calc(' + spec.h + '% + 1px)';
      }

      style.setProperty('--sqc-from', spec.from || 'none');
      if (spec.to) { style.setProperty('--sqc-to', spec.to); }
      if (spec.origin) { style.setProperty('--sqc-origin', spec.origin); }
      if (spec.fromOpacity !== undefined) { style.setProperty('--sqc-from-opacity', spec.fromOpacity); }
      if (spec.toOpacity !== undefined) { style.setProperty('--sqc-to-opacity', spec.toOpacity); }
      if (!spec.line) {
        style.setProperty('--d', spec.d);
        style.setProperty('--dr', maxOrder - spec.d);
        style.setProperty('--do', spec.dOut !== undefined ? spec.dOut : spec.d);
      }
      fragment.appendChild(piece);
    }

    // Optional label.
    labelEl = null;
    if (o.label || o.labelImage) {
      labelEl = document.createElement('div');
      labelEl.className = 'sq-cover__label';
      if (o.labelImage) {
        var img = document.createElement('img');
        img.src = o.labelImage;
        img.alt = '';
        labelEl.appendChild(img);
      } else {
        labelEl.textContent = o.label;
      }
      fragment.appendChild(labelEl);
    }

    el.textContent = '';
    el.appendChild(fragment);
    el.setAttribute('data-preset', o.preset);
  }

  // Put the cover in the right place: inside the native menu, or on the body.
  function mount(o) {
    var menu = (o.trigger === 'menu') ? document.querySelector('.header-menu') : null;
    if (menu) {
      var bg = menu.querySelector('.header-menu-bg');
      var after = bg ? bg.nextSibling : menu.firstChild;
      if (el.parentNode !== menu) { menu.insertBefore(el, after); }
      el.classList.add('sq-cover--in-menu');
    } else {
      if (el.parentNode !== document.body) { document.body.appendChild(el); }
      el.classList.remove('sq-cover--in-menu');
    }
  }

  function paint(o) {
    var style = el.style;
    if (o.color) {
      style.setProperty('--sqc-color', o.color);
    } else if (o.trigger === 'menu') {
      // Follow the menu overlay colour from Site Styles.
      style.setProperty('--sqc-color', 'var(--menuOverlayBackgroundColor, hsla(var(--black-hsl, 0, 0%, 7%), 1))');
    } else {
      style.removeProperty('--sqc-color');
    }
    if (o.color2) {
      style.setProperty('--sqc-color-2', o.color2);
    } else {
      style.removeProperty('--sqc-color-2');
    }
    if (o.image) {
      // Make the address absolute so it does not depend on where the stylesheet lives.
      var imageUrl = String(o.image);
      try { imageUrl = new URL(imageUrl, document.baseURI).href; } catch (e) { /* keep as typed */ }
      style.setProperty('--sqc-image', 'url("' + imageUrl.replace(/["\\\n]/g, '') + '")');
    } else {
      style.removeProperty('--sqc-image');
    }
    style.setProperty('--sqc-ease', EASINGS[o.easing] || o.easing || EASINGS.smooth);
  }

  // Split a total time between the lead, the stagger and each piece.
  function setTiming(total, lead, stagger) {
    var room = Math.max(total - lead, 0);
    var pieceTime = Math.min(MIN_PIECE_TIME, room);
    if (maxOrder > 0 && stagger * maxOrder > room - pieceTime) {
      stagger = Math.max(room - pieceTime, 0) / maxOrder;
    }
    pieceTime = Math.max(room - stagger * maxOrder, pieceTime);
    el.style.setProperty('--sqc-lead', lead + 's');
    el.style.setProperty('--sqc-stagger', stagger + 's');
    el.style.setProperty('--sqc-piece-duration', pieceTime + 's');
  }

  function setState(next) {
    state = next;
    el.setAttribute('data-state', next);
    root.classList.toggle('sq-cover-active', next !== 'idle');
    root.classList.toggle('sq-cover-covered', next === 'covered');
  }

  function detail() {
    return { preset: current && current.preset, trigger: current && current.trigger, options: current };
  }

  /* ------------------------------------------------------------
     Open, close, play
     ------------------------------------------------------------ */

  function open(overrides, trigger) {
    var o = resolve(trigger, overrides);
    clearTimeout(timer);

    if (state === 'idle') {
      build(o);
      mount(o);
    } else {
      // Already moving: keep the pieces that are on screen.
      o = assign(o, { preset: current.preset, trigger: current.trigger });
    }
    current = o;
    paint(o);

    el.removeAttribute('data-exit');
    setTiming(o.openDuration, o.lead, o.stagger);
    void el.offsetWidth; // make sure the start position is rendered first
    setState('opening');
    emit('open', detail());

    timer = setTimeout(function () {
      setState('covered');
      emit('covered', detail());
    }, o.openDuration * 1000);
    return api;
  }

  function close(overrides) {
    if (!el || state === 'idle') { return api; }
    clearTimeout(timer);
    clearTimeout(failsafe);

    var o = assign({}, current, overrides);
    current = o;
    var exit = (o.exit === 'through') ? 'through' : 'reverse';

    el.setAttribute('data-exit', exit);
    setTiming(o.closeDuration, 0, o.stagger);
    if (o.closeEasing) { el.style.setProperty('--sqc-ease', o.closeEasing); }
    setState('closing');
    emit('close', detail());

    timer = setTimeout(function () {
      setState('idle');
      el.removeAttribute('data-exit');
      emit('done', detail());
    }, o.closeDuration * 1000);
    return api;
  }

  // Jump straight to covered, with no animation. Used for the page load reveal.
  function startCovered(overrides, trigger) {
    var o = resolve(trigger, overrides);
    clearTimeout(timer);
    builtKey = '';
    build(o);
    mount(o);
    current = o;
    paint(o);
    setState('idle');
    var pieces = el.children;
    var i;
    for (i = 0; i < pieces.length; i++) { pieces[i].style.transition = 'none'; }
    setState('covered');
    void el.offsetWidth;
    for (i = 0; i < pieces.length; i++) { pieces[i].style.transition = ''; }
  }

  // Remove the cover at once. Used by the failsafe and the back button.
  function reset() {
    clearTimeout(timer);
    clearTimeout(failsafe);
    root.classList.remove('sq-cover-pending');
    if (el) {
      setState('idle');
      el.removeAttribute('data-exit');
    }
  }

  // Cover, hold, then reveal in the same direction.
  function play(overrides) {
    var o = resolve('api', overrides);
    open(overrides, 'api');
    clearTimeout(failsafe);
    failsafe = setTimeout(function () {
      close({ exit: 'through' });
    }, (o.openDuration + o.hold) * 1000);
    return api;
  }

  /* ------------------------------------------------------------
     Trigger: native menu toggle
     Squarespace adds "header--menu-open" to <body>. Watch for it.
     ------------------------------------------------------------ */

  var menuWasOpen = false;

  function syncMenuClass() {
    root.classList.toggle('sq-cover-menu', triggerOn('menu') && !!document.querySelector('.header-menu'));
  }

  function onBodyClass() {
    var isOpen = document.body.classList.contains('header--menu-open');
    if (isOpen === menuWasOpen) { return; }
    menuWasOpen = isOpen;
    if (!root.classList.contains('sq-cover-menu')) { return; }
    if (isOpen) {
      open(null, 'menu');
    } else {
      close({ exit: 'reverse' });
    }
  }

  function watchMenu() {
    syncMenuClass();
    menuWasOpen = document.body.classList.contains('header--menu-open');
    if (!('MutationObserver' in window)) { return; }
    new MutationObserver(onBodyClass).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (window.matchMedia) {
      var mq = window.matchMedia(MOBILE_QUERY);
      var onChange = function () { if (state === 'idle') { syncMenuClass(); } };
      if (mq.addEventListener) { mq.addEventListener('change', onChange); } else if (mq.addListener) { mq.addListener(onChange); }
    }
  }

  /* ------------------------------------------------------------
     Trigger: same-origin link clicks
     ------------------------------------------------------------ */

  function shouldCover(link, event) {
    if (event.defaultPrevented) { return false; }          // a lightbox or another script took it
    if (event.button !== 0) { return false; }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) { return false; }
    if (link.target && link.target !== '_self') { return false; }
    if (link.hasAttribute('download')) { return false; }
    if (link.getAttribute('data-sqcover') === 'off') { return false; }
    if (link.closest('[data-sqcover="off"]')) { return false; }
    var href = link.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') { return false; }
    if (!/^https?:$/.test(link.protocol)) { return false; } // mailto:, tel:, javascript:
    if (link.origin !== window.location.origin) { return false; }
    if (link.pathname === window.location.pathname && link.search === window.location.search) {
      return false;                                         // same page or an anchor on it
    }
    if (/\.(pdf|zip|docx?|xlsx?|pptx?|csv|jpe?g|png|gif|webp|svg|mp4|mp3)$/i.test(link.pathname)) { return false; }
    return true;
  }

  function onLinkClick(event) {
    if (!triggerOn('links')) { return; }
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link || !shouldCover(link, event)) { return; }

    event.preventDefault();
    var href = link.href;
    var o = resolve('links', readAttributes(link));

    // The new page reads this and starts covered.
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        preset: o.preset, direction: o.direction, origin: o.origin, rows: o.rows, columns: o.columns,
        color: o.color, color2: o.color2, closeDuration: o.closeDuration, easing: o.easing,
        stagger: o.stagger, tile: o.tile, image: o.image
      }));
    } catch (e) { /* private mode: the new page loads without a reveal */ }

    // If the menu is open its cover is already on screen. Go straight away.
    if (state === 'covered' || state === 'opening') {
      window.location.assign(href);
      return;
    }

    open(readAttributes(link), 'links');
    setTimeout(function () {
      window.location.assign(href);
    }, (o.openDuration + o.hold) * 1000);

    // Never leave a blank screen if the page change does not happen.
    clearTimeout(failsafe);
    failsafe = setTimeout(function () {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      close({ exit: 'reverse' });
    }, (o.openDuration + o.hold) * 1000 + FAILSAFE_MS);
  }

  /* ------------------------------------------------------------
     Trigger: page load reveal
     ------------------------------------------------------------ */

  function revealOnLoad() {
    var stored = null;
    try {
      stored = sessionStorage.getItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* ignore */ }

    var overrides = null;
    if (stored) {
      try { overrides = JSON.parse(stored); } catch (e) { overrides = null; }
    }
    if (!overrides && !triggerOn('load')) {
      root.classList.remove('sq-cover-pending');
      return;
    }

    startCovered(overrides, overrides ? 'links' : 'load');
    root.classList.remove('sq-cover-pending');
    // Two frames so the covered state is painted before the reveal starts.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        close({ exit: 'through' });
      });
    });
  }

  // Back button: the page comes back from the browser cache still covered.
  function onPageShow(event) {
    if (event.persisted) {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      reset();
    }
  }

  /* ------------------------------------------------------------
     Start
     ------------------------------------------------------------ */

  var api = assign(cfg, {
    version: '1.0.0',
    open: function (options) { return open(options, 'api'); },
    close: close,
    play: play,
    reset: reset,
    presets: Object.keys(PRESETS),
    getState: function () { return state; }
  });
  window.sqCover = api;

  function init() {
    ensureElement();
    watchMenu();
    document.addEventListener('click', onLinkClick);
    window.addEventListener('pageshow', onPageShow);
    revealOnLoad();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
