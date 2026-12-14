// app.js — main application state, equation management, animation

const PI = Math.PI;

const COLORS = ['#c74440', '#2d70b3', '#388c46', '#6042a6', '#fa7e19', '#000000']; // same as Matrix Grapher

const PAIR_COLORS = [
  '#8b5cf6', '#f59e0b', '#10b981', '#f43f5e',
  '#06b6d4', '#84cc16', '#f97316', '#a855f7',
];

// ── State ──────────────────────────────────────────────────────────────────

let equations = [];
let nextId = 0;
let tMin = 0;
let tMax = 2 * PI;
let hoverT = null;
let animT = null;
let animRaf = null;
let animStart = null;
const animDuration = 3000;

// Point-pair state
let pointPairs = [];   // { id, t1, t2, color }
let nextPairId = 0;
let pendingT = null;   // first t of an in-progress pair

// Boundary drag state
let draggingBoundary = null; // { pairId, which: 't1'|'t2' } | null

const cartCanvas = document.getElementById('cartesian-canvas');
const polarCanvas = document.getElementById('polar-canvas');
const cartPanel = new CartesianPanel(cartCanvas);
const polarPanel = new PolarPanel(polarCanvas);

cartPanel.onRedrawNeeded = () => {
  if (!draggingBoundary) hoverT = cartPanel.hoverT;
  render();
};
polarPanel.onRedrawNeeded = render;

// ── Init ───────────────────────────────────────────────────────────────────

function init() {
  buildPresetsDropdown();
  bindControls();
  bindPointSelection();
  updateRangeDisplay();
  resizePanels();
  window.addEventListener('resize', () => { resizePanels(); resetViews(); render(); });
  addEquation('1 + cos(t)');
}

function resizePanels() {
  const container = document.getElementById('panels-container');
  const rect = container.getBoundingClientRect();
  const w = Math.floor(rect.width / 2) - 4;
  const h = Math.floor(rect.height);
  const dpr = window.devicePixelRatio || 1;
  [cartCanvas, polarCanvas].forEach(c => {
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  });
}

/** + and − zoom both graphs around their centres. */
function zoomPanels(factor) {
  for (const panel of [cartPanel, polarPanel]) {
    panel.zoomAt(panel.canvas.clientWidth / 2, panel.canvas.clientHeight / 2, factor);
  }
}

function resetViews() {
  cartPanel.reset(tMax - tMin);
  polarPanel.reset();
}

// ── Equations ──────────────────────────────────────────────────────────────

function addEquation(expr = '') {
  const id = nextId++;
  const color = COLORS[id % COLORS.length];
  const eq = { id, expr, fn: null, points: null, color, visible: true, error: null };
  equations.push(eq);
  recompile(eq);
  renderSidebar();
  render();
  return eq;
}

function removeEquation(id) {
  equations = equations.filter(e => e.id !== id);
  renderSidebar();
  render();
}

function updateExpr(id, expr) {
  const eq = equations.find(e => e.id === id);
  if (!eq) return;
  eq.expr = expr;
  recompile(eq);
  const status = document.querySelector(`.row[data-eq-id="${id}"] .status`);
  if (status) status.textContent = eq.error || '';
  render();
}

function toggleVisible(id) {
  const eq = equations.find(e => e.id === id);
  if (eq) { eq.visible = !eq.visible; renderSidebar(); render(); }
}

function recompile(eq) {
  if (!eq.expr.trim()) {
    eq.fn = null; eq.points = null; eq.criticalPoints = null; eq.error = null;
    return;
  }
  const { fn, error } = compileExpression(eq.expr);
  eq.error = error;
  eq.fn = fn;
  eq.points = fn ? sampleFunction(fn, tMin, tMax) : null;
  eq.criticalPoints = eq.points ? findCriticalPoints(eq.points) : null;
}

function resampleAll() {
  for (const eq of equations) {
    if (eq.fn) {
      eq.points = sampleFunction(eq.fn, tMin, tMax);
      eq.criticalPoints = findCriticalPoints(eq.points);
    }
  }
}

// ── Regions ────────────────────────────────────────────────────────────────

function removePair(id) {
  pointPairs = pointPairs.filter(p => p.id !== id);
  renderSidebar();
  render();
}

function clearPairs() {
  pointPairs = [];
  pendingT = null;
  updateStatus('');
  renderSidebar();
  render();
}

// ── Point selection & disambiguation ───────────────────────────────────────

function bindPointSelection() {
  // Double-click on Cartesian → snap to critical point or raw t
  cartCanvas.addEventListener('dblclick', (e) => {
    hidePickerMenu();
    const rect = cartCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const snap = findNearestCriticalPoint(mx, my);
    const t = snap ? snap.t : Math.max(tMin, Math.min(tMax, cartPanel.toWorld(mx, my).t));
    handlePointSelected(t);
  });

  // Double-click on Polar → find t values at that (x,y) location
  polarCanvas.addEventListener('dblclick', (e) => {
    hidePickerMenu();
    const rect = polarCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const wx = (mx - polarPanel.originX) / polarPanel.scale;
    const wy = -((my - polarPanel.originY) / polarPanel.scale);

    const candidates = findPolarCandidates(wx, wy);
    if (candidates.length === 0) return;
    if (candidates.length === 1) {
      handlePointSelected(candidates[0].t);
    } else {
      showPickerMenu(candidates, e.clientX, e.clientY);
    }
  });

  // ── Boundary dragging ──────────────────────────────────────────────────

  cartPanel.onMousedown = (e) => {
    const rect = cartCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const hit = findNearCartesianBoundary(mx);
    if (hit) {
      draggingBoundary = hit;
      cartCanvas.style.cursor = 'ew-resize';
      return true; // consume — suppress panel panning
    }
    return false;
  };

  polarPanel.onMousedown = (e) => {
    const rect = polarCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = findNearPolarBoundary(mx, my);
    if (hit) {
      draggingBoundary = hit;
      polarCanvas.style.cursor = 'grabbing';
      return true;
    }
    return false;
  };

  // Update boundary during drag
  window.addEventListener('mousemove', (e) => {
    if (!draggingBoundary) {
      // Update cursors to hint at draggable boundaries
      updateCursors(e);
      return;
    }

    const pair = pointPairs.find(p => p.id === draggingBoundary.pairId);
    if (!pair) return;

    if (draggingBoundary.source === 'cart') {
      const rect = cartCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const { t } = cartPanel.toWorld(mx, 0);
      pair[draggingBoundary.which] = Math.max(tMin, Math.min(tMax, t));
    } else {
      const rect = polarCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - polarPanel.originX) / polarPanel.scale;
      const wy = -((my - polarPanel.originY) / polarPanel.scale);
      let angle = Math.atan2(wy, wx);
      if (angle < 0) angle += 2 * PI;
      // Stay in the same 2π revolution as the current value
      const current = pair[draggingBoundary.which];
      const k = Math.round((current - angle) / (2 * PI));
      let newT = angle + k * 2 * PI;
      newT = Math.max(tMin, Math.min(tMax, newT));
      pair[draggingBoundary.which] = newT;
    }

    renderSidebarRegionsOnly(); // keep sidebar in sync while dragging
    render();
  });

  window.addEventListener('mouseup', () => {
    if (draggingBoundary) {
      draggingBoundary = null;
      cartCanvas.style.cursor = 'crosshair';
      polarCanvas.style.cursor = 'crosshair';
      renderSidebar();
      render();
    }
  });

  // Close picker on outside click
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('picker-menu');
    if (menu && !menu.contains(e.target)) hidePickerMenu();
  });
}

function updateCursors(e) {
  const cartRect = cartCanvas.getBoundingClientRect();
  const mx = e.clientX - cartRect.left;
  const my = e.clientY - cartRect.top;
  if (mx >= 0 && mx <= cartCanvas.clientWidth && my >= 0 && my <= cartCanvas.clientHeight) {
    if (findNearCartesianBoundary(mx)) cartCanvas.style.cursor = 'ew-resize';
    else if (findNearestCriticalPoint(mx, my)) cartCanvas.style.cursor = 'pointer';
    else cartCanvas.style.cursor = 'crosshair';
  }

  const polarRect = polarCanvas.getBoundingClientRect();
  const pmx = e.clientX - polarRect.left;
  const pmy = e.clientY - polarRect.top;
  if (pmx >= 0 && pmx <= polarCanvas.clientWidth && pmy >= 0 && pmy <= polarCanvas.clientHeight) {
    polarCanvas.style.cursor = findNearPolarBoundary(pmx, pmy) ? 'grab' : 'crosshair';
  }
}

// ── Polar disambiguation ───────────────────────────────────────────────────

/**
 * Find all parameter values t where the curve's polar point (r·cosθ, r·sinθ)
 * is within ~10px of the clicked world position (wx, wy).
 * Returns deduplicated by t-clustering so each distinct curve visit is one option.
 */
function findPolarCandidates(wx, wy) {
  const thresholdWorld = 10 / polarPanel.scale;
  const allHits = [];

  for (const eq of equations) {
    if (!eq.visible || !eq.points) continue;
    for (const p of eq.points) {
      if (!p.valid) continue;
      const px = p.r * Math.cos(p.t);
      const py = p.r * Math.sin(p.t);
      const dist = Math.sqrt((px - wx) ** 2 + (py - wy) ** 2);
      if (dist <= thresholdWorld) {
        allHits.push({ t: p.t, dist, r: p.r });
      }
    }
  }

  if (allHits.length === 0) return [];

  // Sort by t, cluster nearby-t hits (same curve visit), keep best of each cluster
  allHits.sort((a, b) => a.t - b.t);
  const tGap = (tMax - tMin) / 150;
  const clusters = [];

  for (const hit of allHits) {
    const last = clusters[clusters.length - 1];
    if (!last || hit.t - last.t > tGap) {
      clusters.push({ t: hit.t, dist: hit.dist, r: hit.r });
    } else if (hit.dist < last.dist) {
      last.t = hit.t; last.dist = hit.dist; last.r = hit.r;
    }
  }

  return clusters;
}

// ── Critical point snapping ────────────────────────────────────────────────

/** Returns the nearest critical point within 14px of (canvasMx, canvasMy), or null. */
function findNearestCriticalPoint(canvasMx, canvasMy) {
  const SNAP_PX = 14;
  let best = null, bestDist = Infinity;
  for (const eq of equations) {
    if (!eq.visible || !eq.criticalPoints) continue;
    for (const cp of eq.criticalPoints) {
      const { cx, cy } = cartPanel.toCanvas(cp.t, cp.r);
      const dist = Math.hypot(canvasMx - cx, canvasMy - cy);
      if (dist < SNAP_PX && dist < bestDist) { bestDist = dist; best = cp; }
    }
  }
  return best;
}

// ── Boundary detection helpers ─────────────────────────────────────────────

function findNearCartesianBoundary(canvasMx) {
  const threshold = 8;
  for (const pair of pointPairs) {
    for (const which of ['t1', 't2']) {
      const { cx } = cartPanel.toCanvas(pair[which], 0);
      if (Math.abs(canvasMx - cx) < threshold) {
        return { pairId: pair.id, which, source: 'cart' };
      }
    }
  }
  return null;
}

function findNearPolarBoundary(canvasMx, canvasMy) {
  const { cx: ox, cy: oy } = polarPanel.toCanvas(0, 0);
  const threshold = 8;
  for (const pair of pointPairs) {
    for (const which of ['t1', 't2']) {
      const t = pair[which];
      const dist = distToRayCanvas(canvasMx, canvasMy, ox, oy, t);
      if (dist < threshold) return { pairId: pair.id, which, source: 'polar' };
    }
  }
  return null;
}

/** Perpendicular distance from canvas point (mx,my) to a ray from (ox,oy) at angle t. */
function distToRayCanvas(mx, my, ox, oy, t) {
  const dx = mx - ox;
  const dy = my - oy;
  const rx = Math.cos(t);
  const ry = -Math.sin(t); // y-axis is flipped in canvas coords
  const proj = dx * rx + dy * ry;
  if (proj < 0) return Infinity; // behind the origin
  return Math.abs(dx * ry - dy * rx);
}

// ── Point pair completion ──────────────────────────────────────────────────

function handlePointSelected(t) {
  if (pendingT === null) {
    pendingT = t;
    updateStatus(`Point A at t = ${formatRadian(t)}  —  double-click to set Point B`);
  } else {
    const color = PAIR_COLORS[nextPairId % PAIR_COLORS.length];
    pointPairs.push({ id: nextPairId++, t1: pendingT, t2: t, color });
    pendingT = null;
    updateStatus('');
    renderSidebar();
  }
  render();
}

// ── Picker menu ────────────────────────────────────────────────────────────

function showPickerMenu(candidates, clientX, clientY) {
  const menu = document.getElementById('picker-menu');
  menu.innerHTML = '';

  const title = document.createElement('div');
  title.className = 'picker-title';
  title.textContent = 'Curve passes through this point at multiple θ values:';
  menu.appendChild(title);

  for (const c of candidates) {
    const btn = document.createElement('button');
    btn.className = 'picker-option';
    btn.innerHTML = `θ = <strong>${formatRadian(c.t)}</strong>&nbsp;&nbsp;r = ${c.r.toFixed(3)}`;
    btn.addEventListener('click', () => {
      hidePickerMenu();
      handlePointSelected(c.t);
    });
    menu.appendChild(btn);
  }

  menu.style.display = 'block';
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = clientX + 10, top = clientY + 10;
  menu.style.left = '0'; menu.style.top = '0';
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  if (left + mw > vw - 8) left = clientX - mw - 10;
  if (top + mh > vh - 8) top = clientY - mh - 10;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function hidePickerMenu() {
  const menu = document.getElementById('picker-menu');
  if (menu) menu.style.display = 'none';
}

// ── Status bar ─────────────────────────────────────────────────────────────

function updateStatus(msg) {
  const el = document.getElementById('status-bar');
  if (el) { el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }
}

// ── Render ─────────────────────────────────────────────────────────────────

function render() {
  cartPanel.draw(equations, hoverT, animT, pointPairs, pendingT);
  polarPanel.draw(equations, hoverT, animT, pointPairs, pendingT);
  renderTooltip();
}

function renderTooltip() {
  const tooltip = document.getElementById('tooltip');
  const activeT = animT !== null ? animT : hoverT;

  if (activeT === null) { tooltip.style.display = 'none'; return; }

  const lines = [`θ = t = ${activeT.toFixed(4)}`];
  for (const eq of equations) {
    if (!eq.visible || !eq.fn) continue;
    const r = eq.fn(activeT);
    if (!isFinite(r)) continue;
    const x = r * Math.cos(activeT);
    const y = r * Math.sin(activeT);
    lines.push(
      `<span style="color:${eq.color}">■</span> r = ${r.toFixed(4)}<br>` +
      `&nbsp;&nbsp;(x,y) = (${x.toFixed(3)}, ${y.toFixed(3)})` +
      (r < 0 ? ' <em style="color:#888">r &lt; 0</em>' : '')
    );
  }

  tooltip.innerHTML = lines.join('<br>');
  tooltip.style.display = 'block';
}

// ── Sidebar ────────────────────────────────────────────────────────────────

function el(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderSidebar() {
  const list = document.getElementById('eq-list');
  list.innerHTML = '';

  equations.forEach((eq, i) => {
    const row = el('div', 'row');
    row.dataset.eqId = eq.id;
    row.style.setProperty('--c', eq.color);

    const dot = el('button', 'dot' + (eq.visible ? '' : ' off'));
    dot.title = 'Show / hide';
    dot.addEventListener('click', () => toggleVisible(eq.id));
    const gutter = el('div', 'gutter');
    gutter.append(el('span', 'num', i + 1), dot);

    const input = el('input', 'expr-input');
    input.type = 'text';
    input.value = eq.expr;
    input.placeholder = 'e.g. 1 + cos(t)';
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.addEventListener('input', () => updateExpr(eq.id, input.value));
    const body = el('div', 'body');
    body.append(input, el('div', 'status err', eq.error || ''));

    const del = el('button', 'del', '×');
    del.title = 'Delete';
    del.addEventListener('click', () => removeEquation(eq.id));

    row.append(gutter, body, del);
    list.appendChild(row);
  });

  const addBtn = el('button', 'add-btn', '+ Add equation');
  addBtn.addEventListener('click', () => {
    addEquation('');
    const inputs = list.querySelectorAll('.expr-input');
    inputs[inputs.length - 1].focus();
  });
  list.appendChild(addBtn);

  // Region rows (if any)
  if (pointPairs.length > 0) {
    const divider = document.createElement('div');
    divider.className = 'region-divider';
    divider.textContent = 'Regions';
    list.appendChild(divider);

    for (const pair of pointPairs) {
      list.appendChild(buildRegionRow(pair));
    }
  }
}

/** Build one region row — also used during drag to update label in-place. */
function buildRegionRow(pair) {
  const row = el('div', 'row');
  row.dataset.pairId = pair.id;
  row.style.setProperty('--c', pair.color);

  const swatch = el('span', 'region-swatch');
  swatch.style.background = pair.color;
  const gutter = el('div', 'gutter');
  gutter.append(swatch);

  const body = el('div', 'body region-label');
  body.innerHTML = regionLabelHTML(pair);

  const del = el('button', 'del', '×');
  del.title = 'Delete region';
  del.addEventListener('click', () => removePair(pair.id));

  row.append(gutter, body, del);
  return row;
}

function regionLabelHTML(pair) {
  const t1 = Math.min(pair.t1, pair.t2);
  const t2 = Math.max(pair.t1, pair.t2);
  const span = t2 - t1;
  return `${fmtDeg(t1)} → ${fmtDeg(t2)}<br>` +
         `<small>Δθ = ${fmtDeg(span)}</small>`;
}

function fmtDeg(rad) {
  const deg = rad * 180 / Math.PI;
  return (Number.isInteger(Math.round(deg * 10) / 10) ? Math.round(deg) : deg.toFixed(1)) + '°';
}

/** Lightweight update: only refreshes region row labels without rebuilding equations. */
function renderSidebarRegionsOnly() {
  for (const pair of pointPairs) {
    const row = document.querySelector(`.row[data-pair-id="${pair.id}"]`);
    if (row) {
      const label = row.querySelector('.region-label');
      if (label) label.innerHTML = regionLabelHTML(pair);
    }
  }
}

// ── Controls ───────────────────────────────────────────────────────────────

function bindControls() {
  document.getElementById('play-btn').addEventListener('click', toggleAnimation);
  document.getElementById('reset-btn').addEventListener('click', () => { resetViews(); render(); });
  document.getElementById('zoom-in').addEventListener('click', () => zoomPanels(GRAPH.zoomStep));
  document.getElementById('zoom-out').addEventListener('click', () => zoomPanels(1 / GRAPH.zoomStep));
  document.getElementById('help-btn').addEventListener('click', () => document.getElementById('help').showModal());
  document.getElementById('clear-pairs-btn').addEventListener('click', clearPairs);

  const tMaxSlider = document.getElementById('tmax-slider');
  tMaxSlider.addEventListener('input', () => {
    tMax = parseFloat(tMaxSlider.value) * PI;
    updateRangeDisplay();
    resampleAll();
    resetViews();
    render();
  });

  const presetsSelect = document.getElementById('presets-select');
  presetsSelect.addEventListener('change', () => {
    const val = presetsSelect.value;
    if (!val) return;
    if (equations.length > 0) {
      const eq = equations[0];
      eq.expr = val;
      recompile(eq);
      renderSidebar();
    } else {
      addEquation(val);
    }
    presetsSelect.value = '';
    resetViews();
    render();
  });
}

function updateRangeDisplay() {
  const slider = document.getElementById('tmax-slider');
  const label = document.getElementById('tmax-label');
  const val = parseFloat(slider.value);
  const labels = { 2: '2π', 4: '4π', 6: '6π', 8: '8π' };
  label.textContent = `0 → ${labels[val] || val + 'π'}`;
}

function buildPresetsDropdown() {
  const select = document.getElementById('presets-select');
  const placeholder = document.createElement('option');
  placeholder.value = ''; placeholder.textContent = 'Presets…';
  select.appendChild(placeholder);
  for (const p of PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.expr; opt.textContent = p.label;
    select.appendChild(opt);
  }
}

// ── Animation ──────────────────────────────────────────────────────────────

function toggleAnimation() {
  const btn = document.getElementById('play-btn');
  if (animRaf !== null) {
    cancelAnimationFrame(animRaf);
    animRaf = null; animT = null; animStart = null;
    btn.textContent = '▶ Play';
    render();
  } else {
    btn.textContent = '⏹ Stop';
    animStart = null;
    function frame(ts) {
      if (!animStart) animStart = ts;
      const elapsed = ts - animStart;
      const progress = (elapsed % animDuration) / animDuration;
      animT = tMin + (tMax - tMin) * progress;
      render();
      animRaf = requestAnimationFrame(frame);
    }
    animRaf = requestAnimationFrame(frame);
  }
}

// ── Boot ───────────────────────────────────────────────────────────────────

window.addEventListener('DOMContentLoaded', () => {
  init();
  resetViews();
  render();
});
