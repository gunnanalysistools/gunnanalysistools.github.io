'use strict';

// Exact arithmetic (BigInt fractions) + randomness helpers.
const M = {
  gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a;
  },

  frac(n, d) {
    n = BigInt(n);
    d = BigInt(d);
    if (d < 0n) { n = -n; d = -d; }
    const g = M.gcd(n, d) || 1n;
    return { n: n / g, d: d / g };
  },

  oneMinus(f) {
    return M.frac(f.d - f.n, f.d);
  },

  toNumber(f) {
    return Number(f.n) / Number(f.d);
  },

  fact(n) {
    let r = 1n;
    for (let i = 2n; i <= BigInt(n); i++) r *= i;
    return r;
  },

  choose(n, k) {
    if (k < 0 || k > n) return 0n;
    k = Math.min(k, n - k);
    let r = 1n;
    for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
    return r;
  },

  // n * (n-1) * ... * (n-k+1)
  perm(n, k) {
    let r = 1n;
    for (let i = 0; i < k; i++) r *= BigInt(n - i);
    return r;
  },

  pow(b, e) {
    return BigInt(b) ** BigInt(e);
  },

  // Derangements: D(0)=1, D(1)=0, D(n)=(n-1)(D(n-1)+D(n-2))
  derange(n) {
    if (n === 0) return 1n;
    let a = 1n, b = 0n;
    for (let i = 2; i <= n; i++) [a, b] = [b, BigInt(i - 1) * (a + b)];
    return b;
  },

  randInt(n) {
    return Math.floor(Math.random() * n);
  },

  range(n) {
    return Array.from({ length: n }, (_, i) => i);
  },

  shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  fmtPct(x) {
    if (x === 0) return '0%';
    const p = x * 100;
    if (p < 0.1) return p.toPrecision(2) + '%';
    if (p < 10) return p.toFixed(2) + '%';
    return p.toFixed(1) + '%';
  },
};
