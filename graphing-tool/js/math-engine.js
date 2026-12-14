// math-engine.js — parsing, evaluation, and sampling
// Uses math.js loaded globally via CDN

const SAMPLE_COUNT = 2000;

/**
 * Compile an expression string into a reusable evaluator function.
 * Returns { fn, error } where fn(t) => number or NaN.
 */
function compileExpression(exprStr) {
  try {
    const scope = {};
    const node = math.parse(exprStr.trim());
    const compiled = node.compile();
    const fn = (t) => {
      try {
        scope.t = t;
        scope.x = t;
        scope.theta = t;
        const val = compiled.evaluate(scope);
        if (typeof val !== 'number') return NaN;
        return val;
      } catch {
        return NaN;
      }
    };
    // Test evaluate to catch obvious errors early
    fn(1);
    return { fn, error: null };
  } catch (e) {
    return { fn: null, error: e.message };
  }
}

/**
 * Sample the function over [tMin, tMax] into an array of {t, r} points.
 * Marks segments where r is NaN or where there's a large discontinuity jump.
 */
function sampleFunction(fn, tMin, tMax, count = SAMPLE_COUNT) {
  const points = [];
  const dt = (tMax - tMin) / (count - 1);

  for (let i = 0; i < count; i++) {
    const t = tMin + i * dt;
    const r = fn(t);
    points.push({ t, r, valid: isFinite(r) });
  }

  // Mark discontinuities: big jumps relative to the overall range
  const validRs = points.filter(p => p.valid).map(p => p.r);
  if (validRs.length < 2) return points;

  const rMin = Math.min(...validRs);
  const rMax = Math.max(...validRs);
  const rRange = rMax - rMin || 1;
  const jumpThreshold = rRange * 0.3;

  for (let i = 1; i < points.length; i++) {
    if (points[i].valid && points[i - 1].valid) {
      if (Math.abs(points[i].r - points[i - 1].r) > jumpThreshold) {
        points[i].breakBefore = true;
      }
    }
  }

  return points;
}

/**
 * Find zeros and local extrema from a sampled points array.
 * Returns array of { t, r, type: 'zero' | 'max' | 'min' }.
 * Zeros use linear interpolation; extrema use the peak sample point.
 */
function findCriticalPoints(points) {
  const result = [];

  // Zeros: sign changes between consecutive valid samples
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1], p1 = points[i];
    if (!p0.valid || !p1.valid || p1.breakBefore) continue;
    if (p0.r !== 0 && p1.r !== 0 && p0.r * p1.r < 0) {
      const t = p0.t - p0.r * (p1.t - p0.t) / (p1.r - p0.r);
      result.push({ t, r: 0, type: 'zero' });
    } else if (Math.abs(p1.r) < 1e-10) {
      result.push({ t: p1.t, r: 0, type: 'zero' });
    }
  }

  // Extrema: slope changes sign between consecutive valid samples
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1], p1 = points[i], p2 = points[i + 1];
    if (!p0.valid || !p1.valid || !p2.valid) continue;
    if (p1.breakBefore || p2.breakBefore) continue;
    const d1 = p1.r - p0.r;
    const d2 = p2.r - p1.r;
    if (d1 > 0 && d2 < 0) result.push({ t: p1.t, r: p1.r, type: 'max' });
    else if (d1 < 0 && d2 > 0) result.push({ t: p1.t, r: p1.r, type: 'min' });
  }

  // Deduplicate: remove any critical points closer than a small t-gap
  result.sort((a, b) => a.t - b.t);
  const tSpan = (points[points.length - 1]?.t ?? 0) - (points[0]?.t ?? 0);
  const minGap = tSpan / 500;
  const deduped = [];
  for (const cp of result) {
    const last = deduped[deduped.length - 1];
    if (!last || cp.t - last.t > minGap) deduped.push(cp);
  }

  return deduped;
}

/**
 * Convert polar (r, theta) to Cartesian (x, y).
 * When r < 0, the point is in the opposite direction.
 */
function polarToCartesian(r, theta) {
  return {
    x: r * Math.cos(theta),
    y: r * Math.sin(theta),
  };
}

/**
 * Format a radian value as a string like "π/2", "π", "3π/2", "2π", etc.
 */
function formatRadian(val) {
  const pi = Math.PI;
  const tolerance = 1e-9;
  // Check common fractions of pi
  const fractions = [
    [0, '0'],
    [pi / 6, 'π/6'], [pi / 4, 'π/4'], [pi / 3, 'π/3'],
    [pi / 2, 'π/2'], [2 * pi / 3, '2π/3'], [3 * pi / 4, '3π/4'],
    [5 * pi / 6, '5π/6'], [pi, 'π'],
    [7 * pi / 6, '7π/6'], [5 * pi / 4, '5π/4'], [4 * pi / 3, '4π/3'],
    [3 * pi / 2, '3π/2'], [5 * pi / 3, '5π/3'], [7 * pi / 4, '7π/4'],
    [11 * pi / 6, '11π/6'], [2 * pi, '2π'],
    [3 * pi, '3π'], [4 * pi, '4π'], [5 * pi, '5π'],
    [6 * pi, '6π'], [7 * pi, '7π'], [8 * pi, '8π'],
  ];
  for (const [v, label] of fractions) {
    if (Math.abs(val - v) < tolerance) return label;
  }
  const n = val / pi;
  if (Math.abs(n - Math.round(n)) < 1e-9) return `${Math.round(n)}π`;
  return val.toFixed(2);
}
