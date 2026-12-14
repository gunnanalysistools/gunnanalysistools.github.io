// cartesian.js — renders the Cartesian (y = f(t)) panel

class CartesianPanel {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.originX = 0;
    this.originY = 0;
    this.scale = 60;
    this._dragging = false;
    this._lastMouse = null;
    this._bindEvents();
    this.hoverT = null;
    this.equations = [];
  }

  // ── View helpers ──────────────────────────────────────────────────────────

  reset(tMax) {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.scale = (w * 0.85) / tMax;
    this.originX = w * 0.08;
    this.originY = h / 2;
  }

  toCanvas(t, y) {
    return {
      cx: this.originX + t * this.scale,
      cy: this.originY - y * this.scale,
    };
  }

  toWorld(cx, cy) {
    return {
      t: (cx - this.originX) / this.scale,
      y: -(cy - this.originY) / this.scale,
    };
  }

  // ── Events ────────────────────────────────────────────────────────────────

  _bindEvents() {
    const c = this.canvas;

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = c.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      this.zoomAt(mx, my, GRAPH.wheelFactor(e));
    }, { passive: false });

    c.addEventListener('mousedown', (e) => {
      // Allow external handler (e.g. region boundary drag) to consume the event
      if (this.onMousedown && this.onMousedown(e) === true) return;
      if (e.button === 0) {
        this._dragging = true;
        this._lastMouse = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mousemove', (e) => {
      const rect = c.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (this._dragging && this._lastMouse) {
        const dx = e.clientX - this._lastMouse.x;
        const dy = e.clientY - this._lastMouse.y;
        this.originX += dx;
        this.originY += dy;
        this._lastMouse = { x: e.clientX, y: e.clientY };
        this._onChange();
      }

      if (mx >= 0 && mx <= c.clientWidth && my >= 0 && my <= c.clientHeight) {
        this.hoverT = this.toWorld(mx, my).t;
      } else {
        this.hoverT = null;
      }
      this._onChange();
    });

    window.addEventListener('mouseup', () => {
      this._dragging = false;
      this._lastMouse = null;
    });

    c.addEventListener('mouseleave', () => {
      this.hoverT = null;
      this._onChange();
    });
  }

  zoomAt(x, y, factor) {
    const next = GRAPH.clampScale(this.scale * factor);
    const k = next / this.scale;
    this.originX = x - (x - this.originX) * k;
    this.originY = y - (y - this.originY) * k;
    this.scale = next;
    this._onChange();
  }

  _onChange() {
    if (this.onRedrawNeeded) this.onRedrawNeeded();
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  draw(equations, hoverT, animT, pairs, pendingT) {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;

    ctx.clearRect(0, 0, w, h);

    this._drawGrid(ctx, w, h);

    // Regions underneath curves
    if (pairs && pairs.length > 0) {
      this._drawRegions(ctx, pairs, equations);
    }

    this._drawAxes(ctx, w, h);

    for (const eq of equations) {
      if (!eq.visible || !eq.points) continue;
      this._drawCurve(ctx, eq.points, eq.color);
    }

    this._drawCriticalPoints(ctx, equations);

    // Pair boundary markers
    if (pairs && pairs.length > 0) {
      this._drawPairBoundaries(ctx, pairs);
    }

    // Pending point marker
    if (pendingT !== null && pendingT !== undefined) {
      this._drawPendingMarker(ctx, pendingT);
    }

    const activeT = animT !== null ? animT : hoverT;
    if (activeT !== null) {
      this._drawHoverMarker(ctx, equations, activeT);
    }
  }

  _drawRegions(ctx, pairs, equations) {
    for (const pair of pairs) {
      const t1 = Math.min(pair.t1, pair.t2);
      const t2 = Math.max(pair.t1, pair.t2);

      for (const eq of equations) {
        if (!eq.visible || !eq.points) continue;

        ctx.save();
        ctx.fillStyle = pair.color + '28';

        // Build a filled shape: down from axis at t1, trace curve, back to axis at t2
        const relevantPoints = eq.points.filter(p => p.t >= t1 - 1e-9 && p.t <= t2 + 1e-9);

        // Split at breaks/invalid segments
        const segments = [];
        let seg = [];
        for (const p of relevantPoints) {
          if (!p.valid || p.breakBefore) {
            if (seg.length > 1) segments.push(seg);
            seg = [];
          }
          if (p.valid) seg.push(p);
        }
        if (seg.length > 1) segments.push(seg);

        for (const s of segments) {
          ctx.beginPath();
          const { cx: startX, cy: axisY } = this.toCanvas(s[0].t, 0);
          ctx.moveTo(startX, axisY);
          for (const p of s) {
            const { cx, cy } = this.toCanvas(p.t, p.r);
            ctx.lineTo(cx, cy);
          }
          const { cx: endX, cy: endAxisY } = this.toCanvas(s[s.length - 1].t, 0);
          ctx.lineTo(endX, endAxisY);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }

  _drawPairBoundaries(ctx, pairs) {
    const h = this.canvas.clientHeight;
    for (const pair of pairs) {
      for (const t of [pair.t1, pair.t2]) {
        const { cx } = this.toCanvas(t, 0);
        ctx.save();
        ctx.strokeStyle = pair.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
        ctx.setLineDash([]);

        // Small circle on axis
        const { cy } = this.toCanvas(t, 0);
        ctx.fillStyle = pair.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  _drawPendingMarker(ctx, t) {
    const h = this.canvas.clientHeight;
    const { cx, cy } = this.toCanvas(t, 0);
    ctx.save();
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hollow circle on axis
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawGrid(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = GRAPH.major;
    ctx.lineWidth = 1;

    const gridT = this._niceGridStep(PI / 2, this.scale);
    const gridY = this._niceGridStep(1, this.scale);

    // faint minor lines, four to each major one
    ctx.strokeStyle = GRAPH.minor;
    const [left, right] = [this.toWorld(0, 0).t, this.toWorld(w, 0).t];
    for (let t = Math.floor(left / gridT) * gridT; t <= right; t += gridT / 4) {
      const { cx } = this.toCanvas(t, 0);
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
    }
    for (let y = Math.floor(this.toWorld(0, h).y / gridY) * gridY; y <= this.toWorld(0, 0).y; y += gridY / 4) {
      const { cy } = this.toCanvas(0, y);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
    }
    ctx.strokeStyle = GRAPH.major;

    const tStart = Math.floor(this.toWorld(0, 0).t / gridT) * gridT;
    const tEnd = this.toWorld(w, 0).t;
    for (let t = tStart; t <= tEnd + gridT; t += gridT) {
      const { cx } = this.toCanvas(t, 0);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
    }

    const yTop = this.toWorld(0, 0).y;
    const yBot = this.toWorld(0, h).y;
    const yStart = Math.floor(yBot / gridY) * gridY;
    for (let y = yStart; y <= yTop + gridY; y += gridY) {
      const { cy } = this.toCanvas(0, y);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawAxes(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = GRAPH.axis;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, this.originY);
    ctx.lineTo(w, this.originY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.originX, 0);
    ctx.lineTo(this.originX, h);
    ctx.stroke();

    ctx.fillStyle = GRAPH.label;
    ctx.font = GRAPH.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const gridT = this._niceGridStep(PI / 2, this.scale);
    const tStart = Math.floor(this.toWorld(0, 0).t / gridT) * gridT;
    const tEnd = this.toWorld(w, 0).t;

    for (let t = tStart; t <= tEnd + gridT; t += gridT) {
      if (Math.abs(t) < 1e-9) continue;
      const { cx } = this.toCanvas(t, 0);
      if (cx < 15 || cx > w - 5) continue;
      const label = formatRadian(t);
      const labelY = Math.min(Math.max(this.originY + 4, 4), h - 16);
      GRAPH.text(ctx, label, cx, labelY);
      ctx.strokeStyle = GRAPH.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, this.originY - 3);
      ctx.lineTo(cx, this.originY + 3);
      ctx.stroke();
      ctx.strokeStyle = GRAPH.axis;
      ctx.lineWidth = 1.5;
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const gridY = this._niceGridStep(1, this.scale);
    const yTop = this.toWorld(0, 0).y;
    const yBot = this.toWorld(0, h).y;
    const yStart = Math.floor(yBot / gridY) * gridY;

    for (let y = yStart; y <= yTop + gridY; y += gridY) {
      if (Math.abs(y) < 1e-9) continue;
      const { cy } = this.toCanvas(0, y);
      if (cy < 5 || cy > h - 5) continue;
      const labelX = Math.max(this.originX - 5, 30);
      GRAPH.text(ctx, y % 1 === 0 ? y : y.toFixed(1), labelX, cy);
      ctx.strokeStyle = GRAPH.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.originX - 3, cy);
      ctx.lineTo(this.originX + 3, cy);
      ctx.stroke();
      ctx.strokeStyle = GRAPH.axis;
      ctx.lineWidth = 1.5;
    }

    ctx.fillStyle = '#333';
    ctx.font = 'italic 13px serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('t', w - 14, this.originY - 4);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y', this.originX + 5, 4);

    ctx.font = GRAPH.font;
    ctx.fillStyle = GRAPH.label;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    const ox = Math.min(Math.max(this.originX - 3, 10), w - 10);
    const oy = Math.min(Math.max(this.originY + 3, 3), h - 14);
    ctx.fillText('0', ox, oy);

    ctx.restore();
  }

  _drawCurve(ctx, points, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    let inPath = false;
    ctx.beginPath();

    for (const p of points) {
      if (!p.valid || p.breakBefore) {
        if (inPath) ctx.stroke();
        ctx.beginPath();
        inPath = false;
      }
      if (!p.valid) continue;

      const { cx, cy } = this.toCanvas(p.t, p.r);
      if (!inPath) {
        ctx.moveTo(cx, cy);
        inPath = true;
      } else {
        ctx.lineTo(cx, cy);
      }
    }
    if (inPath) ctx.stroke();
    ctx.restore();
  }

  _drawHoverMarker(ctx, equations, t) {
    for (const eq of equations) {
      if (!eq.visible || !eq.fn) continue;
      const r = eq.fn(t);
      if (!isFinite(r)) continue;

      const { cx, cy } = this.toCanvas(t, r);
      const { cx: _x0, cy: y0 } = this.toCanvas(t, 0);

      ctx.save();

      ctx.strokeStyle = eq.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, y0);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = eq.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#666';
      ctx.beginPath();
      ctx.arc(cx, y0, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawCriticalPoints(ctx, equations) {
    for (const eq of equations) {
      if (!eq.visible || !eq.criticalPoints) continue;
      for (const cp of eq.criticalPoints) {
        const { cx, cy } = this.toCanvas(cp.t, cp.r);
        // Skip if off-canvas
        if (cx < -10 || cx > this.canvas.clientWidth + 10 || cy < -10 || cy > this.canvas.clientHeight + 10) continue;

        ctx.save();
        ctx.lineWidth = 1.5;

        if (cp.type === 'zero') {
          // Hollow circle on the axis
          ctx.strokeStyle = eq.color;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Filled diamond for max/min
          const s = 5;
          ctx.fillStyle = eq.color;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, cy - s);   // top
          ctx.lineTo(cx + s, cy);   // right
          ctx.lineTo(cx, cy + s);   // bottom
          ctx.lineTo(cx - s, cy);   // left
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }
  }

  _niceGridStep(_baseUnit, scale) {
    const targetPx = 80;
    const rawStep = targetPx / scale;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalized = rawStep / magnitude;
    let step;
    if (normalized < 2) step = magnitude;
    else if (normalized < 5) step = 2 * magnitude;
    else step = 5 * magnitude;
    const piSteps = [PI / 6, PI / 4, PI / 3, PI / 2, PI, 2 * PI];
    for (const ps of piSteps) {
      if (Math.abs(ps - step) / step < 0.3) return ps;
    }
    return step;
  }
}
