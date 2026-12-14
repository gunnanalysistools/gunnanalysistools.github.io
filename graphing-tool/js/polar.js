// polar.js — renders the Polar (r = f(θ)) panel

class PolarPanel {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.originX = 0;
    this.originY = 0;
    this.scale = 60;
    this._dragging = false;
    this._lastMouse = null;
    this._bindEvents();
  }

  reset() {
    this.originX = this.canvas.clientWidth / 2;
    this.originY = this.canvas.clientHeight / 2;
    this.scale = Math.min(this.canvas.clientWidth, this.canvas.clientHeight) / 6;
  }

  toCanvas(x, y) {
    return {
      cx: this.originX + x * this.scale,
      cy: this.originY - y * this.scale,
    };
  }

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
      if (this._dragging && this._lastMouse) {
        const rect = c.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        if (mx >= 0 && mx <= c.clientWidth) {
          const dx = e.clientX - this._lastMouse.x;
          const dy = e.clientY - this._lastMouse.y;
          this.originX += dx;
          this.originY += dy;
          this._lastMouse = { x: e.clientX, y: e.clientY };
          this._onChange();
        }
      }
    });

    window.addEventListener('mouseup', () => {
      this._dragging = false;
      this._lastMouse = null;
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

    // Pair boundary rays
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
    const { cx: ox, cy: oy } = this.toCanvas(0, 0);

    for (const pair of pairs) {
      const t1 = Math.min(pair.t1, pair.t2);
      const t2 = Math.max(pair.t1, pair.t2);

      for (const eq of equations) {
        if (!eq.visible || !eq.points) continue;

        const relevantPoints = eq.points.filter(p => p.t >= t1 - 1e-9 && p.t <= t2 + 1e-9);

        // Split at breaks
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

        ctx.save();
        ctx.fillStyle = pair.color + '28';

        for (const s of segments) {
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          for (const p of s) {
            const { x, y } = polarToCartesian(p.r, p.t);
            const { cx, cy } = this.toCanvas(x, y);
            ctx.lineTo(cx, cy);
          }
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }

  _drawPairBoundaries(ctx, pairs) {
    const { cx: ox, cy: oy } = this.toCanvas(0, 0);
    const len = Math.max(this.canvas.clientWidth, this.canvas.clientHeight);

    for (const pair of pairs) {
      for (const t of [pair.t1, pair.t2]) {
        ctx.save();
        ctx.strokeStyle = pair.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(t) * len, oy - Math.sin(t) * len);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  _drawPendingMarker(ctx, t) {
    const { cx: ox, cy: oy } = this.toCanvas(0, 0);
    const len = Math.max(this.canvas.clientWidth, this.canvas.clientHeight);
    ctx.save();
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(t) * len, oy - Math.sin(t) * len);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawGrid(ctx, w, h) {
    ctx.save();

    const maxR = Math.max(w, h) / this.scale;
    const rStep = this._niceStep();
    ctx.strokeStyle = GRAPH.major;
    ctx.lineWidth = 1;
    for (let r = rStep; r <= maxR * 1.5; r += rStep) {
      const { cx: ox, cy: oy } = this.toCanvas(0, 0);
      ctx.beginPath();
      ctx.arc(ox, oy, r * this.scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = GRAPH.major;
    for (let deg = 0; deg < 360; deg += 30) {
      const theta = (deg * Math.PI) / 180;
      const len = Math.sqrt(w * w + h * h);
      const { cx: ox, cy: oy } = this.toCanvas(0, 0);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(theta) * len, oy - Math.sin(theta) * len);
      ctx.stroke();
    }

    ctx.fillStyle = GRAPH.label;
    ctx.font = GRAPH.font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    for (let r = rStep; r <= maxR * 1.5; r += rStep) {
      const { cx: ox, cy: oy } = this.toCanvas(0, 0);
      const label = r % 1 === 0 ? String(r) : r.toFixed(1);
      GRAPH.text(ctx, label, ox + r * this.scale + 2, oy - 2);
    }

    ctx.restore();
  }

  _drawAxes(ctx, w, h) {
    ctx.save();
    const { cx: ox, cy: oy } = this.toCanvas(0, 0);

    ctx.strokeStyle = GRAPH.axis;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(w, oy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox, h);
    ctx.stroke();

    ctx.fillStyle = GRAPH.label;
    ctx.font = GRAPH.font;
    const labels = [
      { theta: 0, label: '0', align: 'left', base: 'middle', dx: 6, dy: 0 },
      { theta: Math.PI / 2, label: 'π/2', align: 'center', base: 'bottom', dx: 0, dy: -5 },
      { theta: Math.PI, label: 'π', align: 'right', base: 'middle', dx: -6, dy: 0 },
      { theta: 3 * Math.PI / 2, label: '3π/2', align: 'center', base: 'top', dx: 0, dy: 5 },
    ];
    const labelR = Math.min(w, h) / 2 - 15;
    for (const { theta, label, align, base, dx, dy } of labels) {
      const lx = ox + Math.cos(theta) * labelR + dx;
      const ly = oy - Math.sin(theta) * labelR + dy;
      ctx.textAlign = align;
      ctx.textBaseline = base;
      GRAPH.text(ctx, label, lx, ly);
    }

    ctx.restore();
  }

  _drawCurve(ctx, points, color) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    let inPath = false;
    let inNegative = false;

    const flushAndStart = () => {
      if (inPath) ctx.stroke();
      ctx.beginPath();
      inPath = false;
    };

    for (const p of points) {
      const isNeg = isFinite(p.r) && p.r < 0;

      if (!p.valid || p.breakBefore) {
        flushAndStart();
        inNegative = false;
      }

      if (!p.valid) continue;

      if (isNeg !== inNegative) {
        flushAndStart();
        inNegative = isNeg;
        if (isNeg) {
          ctx.strokeStyle = color + '80';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
        }
      }

      const { x, y } = polarToCartesian(p.r, p.t);
      const { cx, cy } = this.toCanvas(x, y);

      if (!inPath) {
        ctx.moveTo(cx, cy);
        inPath = true;
      } else {
        ctx.lineTo(cx, cy);
      }
    }
    if (inPath) ctx.stroke();

    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawHoverMarker(ctx, equations, t) {
    for (const eq of equations) {
      if (!eq.visible || !eq.fn) continue;
      const r = eq.fn(t);
      if (!isFinite(r)) continue;

      const { cx: ox, cy: oy } = this.toCanvas(0, 0);
      const { x, y } = polarToCartesian(r, t);
      const { cx, cy } = this.toCanvas(x, y);

      ctx.save();

      ctx.strokeStyle = eq.color;
      ctx.lineWidth = 1.5;
      if (r < 0) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = eq.color + '80';
      }
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = eq.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#666';
      ctx.beginPath();
      ctx.arc(ox, oy, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _niceStep() {
    const targetPx = 60;
    const rawStep = targetPx / this.scale;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
    const norm = rawStep / magnitude;
    if (norm < 2) return magnitude;
    if (norm < 5) return 2 * magnitude;
    return 5 * magnitude;
  }
}
