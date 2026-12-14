'use strict';

// ---------------------------------------------------------------------------
// Shared helpers for problem text, solution steps and SVG rendering
// ---------------------------------------------------------------------------

const NAMES = ['Amy', 'Bella', 'Carl', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivan', 'Jo', 'Kai', 'Lena'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♦', '♣'];
const PIPS = {
  1: [[.5, .5]],
  2: [[.27, .27], [.73, .73]],
  3: [[.27, .27], [.5, .5], [.73, .73]],
  4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]],
  5: [[.27, .27], [.73, .27], [.5, .5], [.27, .73], [.73, .73]],
  6: [[.27, .25], [.73, .25], [.27, .5], [.73, .5], [.27, .75], [.73, .75]],
};

const nm = (i) => `<span class="nm nm${i}">${NAMES[i]}</span>`;
const fr = (a, b) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`;
const big = (n) => BigInt(n).toLocaleString('en-US');
const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
const svgOpen = (w, h) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
const f1 = (x) => +x.toFixed(1);
const nCr = (n, r) => `<span class="nt"><sub>${n}</sub>C<sub>${r}</sub></span>`;
const nPr = (n, r) => `<span class="nt"><sub>${n}</sub>P<sub>${r}</sub></span>`;
const pct = (f) => M.fmtPct(M.toNumber(f));

const suitOf = (c) => Math.floor(c / 13);
const rankOf = (c) => c % 13;
const cardName = (c) => RANKS[rankOf(c)] + SUITS[suitOf(c)];

// ---------------------------------------------------------------------------
// Glossary: vocabulary + formulas. Steps reference terms with T(key).
// ---------------------------------------------------------------------------

const GLOSSARY = {
  'sample-space': {
    term: 'Sample space',
    formula: 'S = the set of all possible outcomes',
    def: 'The set of every possible outcome of an experiment. |S| means the number of outcomes in it.',
  },
  'event': {
    term: 'Event',
    formula: 'A ⊆ S',
    def: 'A set of outcomes we care about, like rolling at least one six.',
  },
  'equally-likely': {
    term: 'Equally likely outcomes',
    formula: `P(A) = ${fr('|A|', '|S|')} = ${fr('favorable outcomes', 'total outcomes')}`,
    def: 'When every outcome has the same chance, the probability of an event is favorable outcomes divided by total outcomes.',
  },
  'counting-principle': {
    term: 'Fundamental counting principle',
    formula: 'm ways, then n ways → m · n ways',
    def: 'If one choice can be made in m ways and a second in n ways, the two choices together can be made in m times n ways.',
  },
  'factorial': {
    term: 'Factorial',
    formula: 'n! = n · (n − 1) · … · 2 · 1',
    def: 'The number of ways to arrange n different objects in a row. By definition 0! = 1.',
  },
  'permutation': {
    term: 'Permutation',
    formula: `${nPr('n', 'r')} = ${fr('n!', '(n − r)!')}`,
    def: 'An arrangement where order matters: the number of ways to line up r objects chosen from n.',
  },
  'circular': {
    term: 'Circular permutation',
    formula: '(n − 1)!',
    def: 'Arrangements around a circle, where rotations count as the same. Fix one person and arrange the other n − 1.',
  },
  'combination': {
    term: 'Combination',
    formula: `${nCr('n', 'r')} = ${fr('n!', 'r! (n − r)!')}`,
    def: 'A selection where order does not matter: the number of ways to choose r objects from n. Also written C(n, r) or (n choose r).',
  },
  'block': {
    term: 'Block method',
    formula: '(units)! × (orders inside block)!',
    def: 'To keep items together, glue them into one unit, arrange the units, then multiply by the ways to arrange inside the block.',
  },
  'complement': {
    term: 'Complement',
    formula: 'P(A<sup>c</sup>) = 1 − P(A)',
    def: 'The event that A does not happen. When A is hard to count, count its complement and subtract from 1.',
  },
  'mutually-exclusive': {
    term: 'Mutually exclusive',
    formula: 'P(A or B) = P(A) + P(B)',
    def: 'Events that cannot happen at the same time (also called disjoint). Their probabilities simply add.',
  },
  'addition-rule': {
    term: 'Addition rule',
    formula: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)',
    def: 'For A or B, add the two probabilities, then subtract the overlap so outcomes in both are not counted twice.',
  },
  'union-intersection': {
    term: 'Union and intersection',
    formula: 'A ∪ B = A or B,  A ∩ B = A and B',
    def: 'The union contains outcomes in A or B (or both). The intersection contains outcomes in both A and B.',
  },
  'independent': {
    term: 'Independent events',
    formula: 'P(A and B) = P(A) · P(B)',
    def: 'Events where one happening does not change the probability of the other.',
  },
  'dependent': {
    term: 'Dependent events',
    formula: 'P(A and B) = P(A) · P(B | A)',
    def: 'Events where the first changes the probability of the second, as when drawing without replacement.',
  },
  'conditional': {
    term: 'Conditional probability',
    formula: `P(B | A) = ${fr('P(A ∩ B)', 'P(A)')}`,
    def: 'P(B | A) is the probability of B given that A has already happened.',
  },
  'with-replacement': {
    term: 'With replacement',
    formula: 'each draw: same probabilities',
    def: 'Each item is put back before the next draw, so the draws are independent.',
  },
  'without-replacement': {
    term: 'Without replacement',
    formula: 'each draw: one fewer item',
    def: 'Items are not put back, so each draw changes what is left. The draws are dependent.',
  },
  'inclusion-exclusion': {
    term: 'Inclusion–exclusion',
    formula: '|A ∪ B ∪ C| = Σ|A| − Σ|A ∩ B| + |A ∩ B ∩ C|',
    def: 'Count a union by adding single sets, subtracting pairwise overlaps, adding back triple overlaps, and so on.',
  },
  'derangement': {
    term: 'Derangement',
    formula: `D<sub>n</sub> = n! (1 − ${fr(1, '1!')} + ${fr(1, '2!')} − … ± ${fr(1, 'n!')})`,
    def: 'A permutation where no item ends up in its original position.',
  },
  'binomial': {
    term: 'Binomial probability',
    formula: `P(X = k) = ${nCr('n', 'k')} p<sup>k</sup> (1 − p)<sup>n − k</sup>`,
    def: 'The chance of exactly k successes in n independent trials, each with success probability p.',
  },
  'hypergeometric': {
    term: 'Hypergeometric probability',
    formula: `P(X = k) = ${fr(`${nCr('K', 'k')} · ${nCr('N − K', 'n − k')}`, nCr('N', 'n'))}`,
    def: 'The chance of exactly k successes when drawing n items without replacement from N items, K of which are successes.',
  },
  'overcounting': {
    term: 'Overcounting',
    formula: 'divide by the number of times each is counted',
    def: 'Counting the same outcome more than once, often by treating an unordered choice as ordered.',
  },
};

// Inline vocabulary term with a hover/focus definition.
const T = (key, text) => {
  const g = GLOSSARY[key];
  return `<span class="term" tabindex="0" data-def="${g.term}: ${g.def}">${text || g.term.toLowerCase()}</span>`;
};

// ---------------------------------------------------------------------------
// SVG pieces
// ---------------------------------------------------------------------------

function dayName(d) {
  let m = 0;
  while (d >= MONTH_LEN[m]) d -= MONTH_LEN[m++];
  return `${MONTHS[m]} ${d + 1}`;
}

function personSVG(x, y, r, i, fill) {
  const cls = fill ? 'person' : `person p${i < 3 ? i : 'x'}`;
  const style = fill ? ` style="fill:${fill}"` : '';
  return `<g class="${cls}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}"${style}/>` +
    `<text x="${f1(x)}" y="${f1(y)}" dy="0.35em" font-size="${Math.round(r * 0.95)}">${NAMES[i][0]}</text></g>`;
}

// A translucent capsule behind two points: used to show "these are together".
function pillSVG(x1, y1, x2, y2, r, cls) {
  return `<line class="pill ${cls}" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke-width="${2 * r + 14}"/>`;
}

function rowSVG(order, pill) {
  const n = order.length, gap = 50, w = n * gap + 20, h = 104, y = 42, r = 20;
  const x = (i) => 10 + gap / 2 + i * gap;
  let s = svgOpen(w, h);
  if (pill) s += pillSVG(x(pill.lo), y, x(pill.hi), y, r, pill.cls);
  order.forEach((who, i) => {
    s += `<rect class="chair" x="${x(i) - 16}" y="${y + 27}" width="32" height="7" rx="3"/>`;
    s += personSVG(x(i), y, r, who);
    s += `<text class="seatno" x="${x(i)}" y="${y + 52}">${i + 1}</text>`;
  });
  return s + '</svg>';
}

function dieSVG(x, y, size, v, hl) {
  let s = `<g class="die${hl ? ' hl' : ''}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.18}"/>`;
  for (const [px, py] of PIPS[v]) s += `<circle cx="${f1(x + px * size)}" cy="${f1(y + py * size)}" r="${f1(size * 0.09)}"/>`;
  return s + '</g>';
}

function cardSVG(x, y, c, hl) {
  const suit = suitOf(c), red = suit === 1 || suit === 2;
  return `<g class="pcard${red ? ' red' : ''}${hl ? ' hl' : ''}">` +
    `<rect x="${x}" y="${y}" width="52" height="74" rx="7"/>` +
    `<text class="rk" x="${x + 7}" y="${y + 18}">${RANKS[rankOf(c)]}</text>` +
    `<text class="st" x="${x + 26}" y="${y + 44}" dy="0.35em">${SUITS[suit]}</text></g>`;
}

// Lay out `count` items in rows of `perRow`.
function gridPos(count, perRow, itemW, itemH, gap, pad) {
  const cols = Math.min(count, perRow), rows = Math.ceil(count / perRow);
  const pos = M.range(count).map((i) => [pad + (i % perRow) * (itemW + gap), pad + Math.floor(i / perRow) * (itemH + gap)]);
  return { pos, w: pad * 2 + cols * itemW + (cols - 1) * gap, h: pad * 2 + rows * itemH + (rows - 1) * gap };
}

function cardsRowSVG(cards, hlFn, labels) {
  const g = gridPos(cards.length, 5, 52, 74, 10, 8);
  const top = labels ? 18 : 0;
  let s = svgOpen(g.w, g.h + top);
  cards.forEach((c, i) => {
    const [x, y] = g.pos[i];
    if (labels) s += `<text class="svglabel" x="${x + 26}" y="14">${labels[i]}</text>`;
    s += cardSVG(x, y + top, c, hlFn(c, i));
  });
  return s + '</svg>';
}

// Draw `count` distinct random cards.
function dealCards(count) {
  const set = new Set();
  while (set.size < count) set.add(M.randInt(52));
  return [...set];
}

function marbleBagSVG(r, b, ghosts, drawn, drawnLabel, numbered) {
  const tot = r + b, cols = 5, sp = 26, mr = 10;
  const rows = Math.ceil(tot / cols), jarW = cols * sp + 16, jarH = rows * sp + 16;
  const k = drawn.length, dCols = Math.min(k, 5), dx = jarW + 64, drows = Math.ceil(k / cols);
  const w = dx + dCols * sp + 10, h = Math.max(jarH, drows * (sp + (numbered ? 12 : 0)) + 16) + 34;
  let s = svgOpen(w, h);
  s += `<text class="svglabel" x="${8 + jarW / 2}" y="14">Bag</text><text class="svglabel" x="${dx + (dCols * sp) / 2}" y="14">${drawnLabel}</text>`;
  s += `<rect class="jar" x="8" y="26" width="${jarW}" height="${jarH}" rx="14"/>`;
  for (let i = 0; i < tot; i++) {
    const cx = 16 + sp / 2 + (i % cols) * sp, cy = 34 + sp / 2 + Math.floor(i / cols) * sp;
    s += `<circle class="${ghosts.has(i) ? 'ghost' : `marble ${i < r ? 'red' : 'blue'}`}" cx="${cx}" cy="${cy}" r="${mr}"/>`;
  }
  s += `<text class="svgop" x="${jarW + 36}" y="${26 + Math.min(jarH, drows * sp + 16) / 2}" dy="0.35em">→</text>`;
  drawn.forEach((isRed, i) => {
    const cx = dx + sp / 2 + (i % cols) * sp, cy = 34 + sp / 2 + Math.floor(i / cols) * (sp + (numbered ? 12 : 0));
    s += `<circle class="marble ${isRed ? 'red' : 'blue'}" cx="${cx}" cy="${cy}" r="${mr}"/>`;
    if (numbered) s += `<text class="seatno" x="${cx}" y="${cy + mr + 10}">${i + 1}</text>`;
  });
  return s + '</svg>';
}

// ---------------------------------------------------------------------------
// Card scenario data
// ---------------------------------------------------------------------------

const isHeart = (c) => suitOf(c) === 1;
const isSpade = (c) => suitOf(c) === 0;
const isRed = (c) => suitOf(c) === 1 || suitOf(c) === 2;
const isKing = (c) => rankOf(c) === 12;
const isFace = (c) => rankOf(c) >= 10;

const SETS = {
  heart: { a: 'heart', many: 'hearts', test: isHeart, n: 13 },
  spade: { a: 'spade', many: 'spades', test: isSpade, n: 13 },
  red: { a: 'red card', many: 'red cards (♥ and ♦)', test: isRed, n: 26 },
  king: { a: 'king', many: 'kings', test: isKing, n: 4 },
  face: { a: 'face card', many: 'face cards (J, Q, K)', test: isFace, n: 12 },
};

const ONE_CARD = {
  'heart-king': { label: 'a heart or a king', A: SETS.heart, B: SETS.king, both: 1, bothDesc: 'the K♥' },
  'red-face': { label: 'a red card or a face card', A: SETS.red, B: SETS.face, both: 6, bothDesc: 'the 6 red face cards' },
  'heart-spade': { label: 'a heart or a spade', A: SETS.heart, B: SETS.spade, both: 0 },
  'neither': { label: 'neither a heart nor a face card', A: SETS.heart, B: SETS.face, both: 3, bothDesc: 'J♥, Q♥ and K♥', neither: true },
};

const TWO_CARD = {
  'both-aces': { label: 'both aces', test: (a, b) => rankOf(a) === 0 && rankOf(b) === 0 },
  'same-suit': { label: 'the same suit', test: (a, b) => suitOf(a) === suitOf(b) },
  'pair': { label: 'a pair (the same rank)', test: (a, b) => rankOf(a) === rankOf(b) },
  'red-black': { label: 'one red and one black', test: (a, b) => isRed(a) !== isRed(b) },
};

// Poker: each hand is built choice by choice (counting principle).
const POKER = {
  'pair': {
    label: 'One pair',
    build: [
      ['Rank for the pair', nCr(13, 1), 13],
      ['Two suits for the pair', nCr(4, 2), 6],
      ['Three other ranks, all different (not the pair rank)', nCr(12, 3), 220],
      ['A suit for each of those three cards', '4<sup>3</sup>', 64],
    ],
    tip: `Why ${nCr(12, 3)} and not 12 · 11 · 10? The three single cards have no order: 5, 8, J is the same hand as J, 8, 5. Using 12 · 11 · 10 would be ${'%OC%'}, counting every hand 3! = 6 times.`,
  },
  'two-pair': {
    label: 'Two pair',
    build: [
      ['Ranks for the two pairs', nCr(13, 2), 78],
      ['Suits for the higher pair', nCr(4, 2), 6],
      ['Suits for the lower pair', nCr(4, 2), 6],
      ['Rank of the fifth card (not either pair rank)', nCr(11, 1), 11],
      ['Suit of the fifth card', nCr(4, 1), 4],
    ],
    tip: `Choose the two pair ranks together with ${nCr(13, 2)}, not 13 · 12. "Kings and fives" is the same hand as "fives and kings", so 13 · 12 would be ${'%OC%'} by a factor of 2.`,
  },
  'three': {
    label: 'Three of a kind',
    build: [
      ['Rank for the triple', nCr(13, 1), 13],
      ['Three suits for the triple', nCr(4, 3), 4],
      ['Two other ranks, different from each other', nCr(12, 2), 66],
      ['A suit for each of those two cards', '4<sup>2</sup>', 16],
    ],
    tip: 'The two leftover cards must have different ranks. If they matched, the hand would be a full house instead.',
  },
  'straight': {
    label: 'Straight',
    build: [
      ['Lowest card of the run (A-2-3-4-5 up through 10-J-Q-K-A)', '10', 10],
      ['A suit for each of the 5 cards', '4<sup>5</sup>', 1024],
    ],
    sub: 40,
    subDesc: 'straight flushes (10 runs × 4 suits where all 5 cards share a suit), because those count as a better hand',
    tip: 'Aces can be high or low, which is why there are 10 possible runs, not 9.',
  },
  'flush': {
    label: 'Flush',
    build: [
      ['The suit', nCr(4, 1), 4],
      ['Five ranks from that suit', nCr(13, 5), 1287],
    ],
    sub: 40,
    subDesc: 'straight flushes, where the five ranks also happen to form a run',
    tip: 'Flushes and straights overlap in the straight flushes. Removing that overlap is the same idea as the addition rule.',
  },
  'full-house': {
    label: 'Full house',
    build: [
      ['Rank for the triple', nCr(13, 1), 13],
      ['Three suits for the triple', nCr(4, 3), 4],
      ['Rank for the pair (different from the triple)', nCr(12, 1), 12],
      ['Two suits for the pair', nCr(4, 2), 6],
    ],
    tip: `Here 13 · 12 is right, not ${nCr(13, 2)}. The two ranks play different roles: kings over fives (KKK55) is a different hand from fives over kings (555KK). Order matters, so this is a permutation, ${nPr(13, 2)}.`,
  },
  'four': {
    label: 'Four of a kind',
    build: [
      ['Rank for the four', nCr(13, 1), 13],
      ['All four suits of that rank', nCr(4, 4), 1],
      ['The fifth card: any of the other 48', nCr(48, 1), 48],
    ],
    tip: 'Only 624 of the 2,598,960 hands. Even at max speed, the simulator needs a while to find these.',
  },
};
for (const h of Object.values(POKER)) {
  h.count = h.build.reduce((p, b) => p * b[2], 1) - (h.sub || 0);
  h.tip = h.tip.replace('%OC%', T('overcounting'));
}
const HAND_NAMES = {
  'straight-flush': 'a straight flush', 'four': 'four of a kind', 'full-house': 'a full house', 'flush': 'a flush',
  'straight': 'a straight', 'three': 'three of a kind', 'two-pair': 'two pair', 'pair': 'one pair', 'high': 'high card (nothing)',
};

function classifyHand(cards) {
  const rc = Array(13).fill(0), sc = Array(4).fill(0);
  for (const c of cards) { rc[rankOf(c)]++; sc[suitOf(c)]++; }
  const counts = rc.filter((x) => x).sort((a, b) => b - a);
  const flush = sc.includes(5);
  let straight = false;
  if (counts.length === 5) {
    const ranks = rc.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    straight = ranks[4] - ranks[0] === 4 || ranks.join() === '0,9,10,11,12';
  }
  if (straight && flush) return 'straight-flush';
  if (counts[0] === 4) return 'four';
  if (counts[0] === 3 && counts[1] === 2) return 'full-house';
  if (flush) return 'flush';
  if (straight) return 'straight';
  if (counts[0] === 3) return 'three';
  if (counts[0] === 2 && counts[1] === 2) return 'two-pair';
  if (counts[0] === 2) return 'pair';
  return 'high';
}

// ---------------------------------------------------------------------------
// Problem library
//
// Each problem:
//   params:   [{ key, label, min, max, def, quiz:[lo,hi] }]  numeric slider (min/max may be fn(p))
//             [{ key, label, type:'choice', options:{value: label}, def }]  dropdown
//   concepts: glossary keys shown in the solution's formula panel
//   quiz:     false to keep a problem out of quiz mode
//   text(p)    -> HTML word problem
//   exact(p)   -> exact probability as {n, d} BigInt fraction
//   steps(p)   -> array of HTML solution steps (app appends the final answer)
//   trial(p)   -> one random outcome, with .hit = did the event happen?
//   caption(o) -> short description of an outcome
//   render(o,p)-> SVG string of an outcome
// ---------------------------------------------------------------------------

const PROBLEMS = [
  // ---------------------------------------------------------------- Seating
  {
    id: 'circle-apart',
    category: 'Seating',
    title: 'Round table: keep two apart',
    concepts: ['sample-space', 'circular', 'factorial', 'complement', 'counting-principle', 'equally-likely'],
    params: [{ key: 'n', label: 'People at the table', min: 4, max: 12, def: 10, quiz: [5, 12] }],
    text: (p) => `${p.n} people, including ${nm(0)} and ${nm(1)}, sit down in random seats around a round table. What is the probability that Amy does <em>not</em> sit next to Bella?`,
    exact: (p) => M.frac(p.n - 3, p.n - 1),
    steps: ({ n }) => [
      `<h4>Size of the sample space</h4><p>The ${T('sample-space')} S is every way to seat ${n} people around the table. Rotating everyone one seat over gives the same seating, so this is a ${T('circular', 'circular permutation')}: fix Amy's seat and arrange the other ${n - 1}.</p><p class="eq">|S| = (${n} − 1)! = ${n - 1}! = ${big(M.fact(n - 1))}</p>`,
      `<h4>Use the complement</h4><p>Let A = "Amy and Bella are <em>not</em> neighbors." Its ${T('complement')}, A<sup>c</sup> = "they <em>are</em> neighbors", is much easier to count.</p><p class="eq">P(A) = 1 − P(A<sup>c</sup>)</p>`,
      `<h4>Count the complement</h4><p>With Amy seated, use the ${T('counting-principle', 'fundamental counting principle')}: Bella has <b>2</b> choices (Amy's left or right), then the other ${n - 2} people can be arranged in (${n - 2})! ways.</p><p class="eq">|A<sup>c</sup>| = 2 · ${n - 2}! = 2 · ${big(M.fact(n - 2))} = ${big(2n * M.fact(n - 2))}</p>`,
      `<h4>Probability of the complement</h4><p>All seatings are ${T('equally-likely')}, so divide:</p><p class="eq">P(A<sup>c</sup>) = ${fr('|A<sup>c</sup>|', '|S|')} = ${fr(`2 · ${n - 2}!`, `${n - 1}!`)} = ${fr(2, n - 1)}</p><p class="tip">Shortcut: once Amy sits, Bella is equally likely to be in any of the ${n - 1} other seats, and 2 of them touch Amy.</p>`,
      `<h4>Subtract from 1</h4><p class="eq">P(A) = 1 − ${fr(2, n - 1)} = ${fr(n - 3, n - 1)}</p>`,
    ],
    trial: ({ n }) => {
      const seats = M.shuffle(M.range(n));
      const a = seats.indexOf(0), b = seats.indexOf(1);
      const d = (a - b + n) % n;
      const adj = d === 1 || d === n - 1;
      return { seats, a, b, adj, hit: !adj };
    },
    caption: (o) => (o.hit ? 'Amy and Bella are apart' : 'Amy and Bella are neighbors'),
    render: (o, { n }) => {
      const c = 160, R = 122, r = n > 10 ? 18 : 21;
      const pt = (i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
        return [c + R * Math.cos(a), c + R * Math.sin(a)];
      };
      let s = svgOpen(320, 320) + `<circle class="table" cx="${c}" cy="${c}" r="${R - r - 18}"/>`;
      if (o.adj) s += pillSVG(...pt(o.a), ...pt(o.b), r, 'miss');
      o.seats.forEach((who, i) => (s += personSVG(...pt(i), r, who)));
      return s + '</svg>';
    },
  },

  {
    id: 'line-apart',
    category: 'Seating',
    title: 'In a row: keep two apart',
    concepts: ['sample-space', 'factorial', 'permutation', 'block', 'complement', 'equally-likely'],
    params: [{ key: 'n', label: 'People in the row', min: 3, max: 12, def: 8, quiz: [4, 12] }],
    text: (p) => `${p.n} people, including ${nm(0)} and ${nm(1)}, line up in a random order. What is the probability that Amy and Bella are <em>not</em> standing next to each other?`,
    exact: (p) => M.frac(p.n - 2, p.n),
    steps: ({ n }) => [
      `<h4>Size of the sample space</h4><p>Lining up ${n} different people is a ${T('permutation')} of all ${n}, so the count is a ${T('factorial')}:</p><p class="eq">|S| = ${n}! = ${big(M.fact(n))}</p>`,
      `<h4>Use the complement</h4><p>Let A = "Amy and Bella are apart". Count its ${T('complement')} A<sup>c</sup> = "they are side by side", then use P(A) = 1 − P(A<sup>c</sup>).</p>`,
      `<h4>Count the complement with the block method</h4><p>Use the ${T('block', 'block method')}: glue Amy and Bella into one unit. That leaves ${n - 1} units to arrange, in (${n - 1})! ways. Inside the block they can stand as AB or BA, which is 2! = 2 ways.</p><p class="eq">|A<sup>c</sup>| = 2! · ${n - 1}! = 2 · ${big(M.fact(n - 1))} = ${big(2n * M.fact(n - 1))}</p>`,
      `<h4>Probability of the complement</h4><p class="eq">P(A<sup>c</sup>) = ${fr(`2 · ${n - 1}!`, `${n}!`)} = ${fr(2, n)}</p><p class="tip">Since ${n}! = ${n} · ${n - 1}!, the (${n - 1})! cancels.</p>`,
      `<h4>Subtract from 1</h4><p class="eq">P(A) = 1 − ${fr(2, n)} = ${fr(n - 2, n)}</p><p class="tip">Compare with the round table, where it was 1 − ${fr(2, n - 1)}. In a row, the people on the ends have only one neighbor, so being apart is a little more likely.</p>`,
    ],
    trial: ({ n }) => {
      const order = M.shuffle(M.range(n));
      const a = order.indexOf(0), b = order.indexOf(1);
      const adj = Math.abs(a - b) === 1;
      return { order, a, b, adj, hit: !adj };
    },
    caption: (o) => (o.hit ? 'Amy and Bella are apart' : 'Amy and Bella are side by side'),
    render: (o) => rowSVG(o.order, o.adj ? { lo: Math.min(o.a, o.b), hi: Math.max(o.a, o.b), cls: 'miss' } : null),
  },

  {
    id: 'line-block',
    category: 'Seating',
    title: 'In a row: three together',
    concepts: ['sample-space', 'factorial', 'block', 'equally-likely'],
    params: [{ key: 'n', label: 'People in the row', min: 4, max: 12, def: 7, quiz: [5, 10] }],
    text: (p) => `${p.n} people, including ${nm(0)}, ${nm(1)} and ${nm(2)}, line up in a random order. What is the probability that Amy, Bella and Carl are all standing together (in any order)?`,
    exact: (p) => M.frac(6, p.n * (p.n - 1)),
    steps: ({ n }) => [
      `<h4>Size of the sample space</h4><p>${n} people in a row: |S| = ${n}! = <b>${big(M.fact(n))}</b> ${T('equally-likely')} orders.</p>`,
      `<h4>Glue the three into a block</h4><p>Use the ${T('block', 'block method')}: treat Amy, Bella and Carl as one unit. With the other ${n - 3} people that makes ${n - 2} units, arranged in (${n - 2})! = ${big(M.fact(n - 2))} ways.</p>`,
      `<h4>Arrange inside the block</h4><p>Inside the block, the three can stand in 3! = 6 orders. By the ${T('counting-principle', 'counting principle')}, multiply:</p><p class="eq">|A| = 3! · ${n - 2}! = 6 · ${big(M.fact(n - 2))} = ${big(6n * M.fact(n - 2))}</p>`,
      `<h4>Divide</h4><p class="eq">P(A) = ${fr('|A|', '|S|')} = ${fr(`3! · ${n - 2}!`, `${n}!`)} = ${fr(6, `${n} · ${n - 1}`)} = ${fr(6, n * (n - 1))}</p><p class="tip">${n}! ÷ ${n - 2}! cancels down to ${n} · ${n - 1}. Spotting cancellations like this saves a lot of arithmetic.</p>`,
    ],
    trial: ({ n }) => {
      const order = M.shuffle(M.range(n));
      const ps = [0, 1, 2].map((i) => order.indexOf(i));
      const lo = Math.min(...ps), hi = Math.max(...ps);
      return { order, lo, hi, hit: hi - lo === 2 };
    },
    caption: (o) => (o.hit ? 'All three are together' : 'The three are split up'),
    render: (o) => rowSVG(o.order, o.hit ? { lo: o.lo, hi: o.hi, cls: 'hit' } : null),
  },

  // --------------------------------------------------------------- Matching
  {
    id: 'hats',
    category: 'Matching',
    title: 'Hat check: nobody gets their own',
    concepts: ['factorial', 'complement', 'mutually-exclusive', 'inclusion-exclusion', 'combination', 'derangement'],
    params: [{ key: 'n', label: 'People', min: 2, max: 10, def: 5, quiz: [3, 7] }],
    text: (p) => `${p.n} people check their hats at a party. At the end of the night, the hats are handed back completely at random. What is the probability that <em>nobody</em> gets their own hat back?`,
    exact: (p) => M.frac(M.derange(p.n), M.fact(p.n)),
    steps: ({ n }) => {
      const terms = M.range(n + 1).map((k) => (k === 0 ? '1' : `${k % 2 ? '−' : '+'} ${fr(1, `${k}!`)}`)).join(' ');
      return [
        `<h4>Size of the sample space</h4><p>Handing back ${n} hats is a ${T('permutation')}: |S| = ${n}! = <b>${big(M.fact(n))}</b>.</p>`,
        `<h4>Name the events</h4><p>Let A<sub>i</sub> = "person i gets their own hat." We want none of them to happen, which is the ${T('complement')} of the union:</p><p class="eq">P(no matches) = 1 − P(A<sub>1</sub> ∪ A<sub>2</sub> ∪ … ∪ A<sub>${n}</sub>)</p><p>These events are <b>not</b> ${T('mutually-exclusive')} (two people can both get their own hats), so we can't just add their probabilities. We need ${T('inclusion-exclusion')}.</p>`,
        `<h4>Count the overlaps</h4><p>If k specific people get their own hats, the other ${n} − k hats can go anywhere: (${n} − k)! ways. There are ${nCr(n, 'k')} ways to pick which k people (a ${T('combination')}), and the product simplifies:</p><p class="eq">${nCr(n, 'k')} · (${n} − k)! = ${fr(`${n}!`, 'k! (n − k)!')} · (${n} − k)! = ${fr(`${n}!`, 'k!')}</p>`,
        `<h4>Apply inclusion–exclusion</h4><p>Add the k = 1 terms, subtract k = 2, add k = 3, and so on, then divide by ${n}!. The probability of <em>no</em> matches is:</p><p class="eq">${terms}</p><p>So <b>${big(M.derange(n))}</b> of the ${big(M.fact(n))} hand-backs have no matches. Each of these is a ${T('derangement')}.</p>`,
        `<h4>A surprising limit</h4><p class="tip">The series 1 − 1 + 1/2! − 1/3! + … is the series for 1/e ≈ 0.3679. Whether there are 5 people or 5,000, the chance is almost exactly the same: about 37%.</p>`,
      ];
    },
    trial: ({ n }) => {
      const perm = M.shuffle(M.range(n));
      const matches = perm.filter((h, i) => h === i).length;
      return { perm, matches, hit: matches === 0 };
    },
    caption: (o) => (o.hit ? 'Nobody got their own hat' : `${plural(o.matches, 'person', 'people')} got their own hat back`),
    render: (o, { n }) => {
      const gap = 54, w = n * gap + 16, h = 150;
      const hue = (i) => `hsl(${Math.round((i * 360) / n + 12)} 62% 55%)`;
      let s = svgOpen(w, h);
      o.perm.forEach((owner, i) => {
        const x = 8 + gap / 2 + i * gap;
        if (owner === i) s += `<rect class="matchcol" x="${x - 24}" y="4" width="48" height="${h - 8}" rx="10"/>`;
        s += personSVG(x, 34, 19, i, hue(i));
        s += `<line class="handoff" x1="${x}" y1="58" x2="${x}" y2="78"/>`;
        s += `<g class="hat" style="fill:${hue(owner)}"><rect x="${x - 13}" y="86" width="26" height="28" rx="4"/><rect x="${x - 21}" y="111" width="42" height="7" rx="3"/></g>`;
        s += `<text class="hatlabel" x="${x}" y="100" dy="0.35em">${NAMES[owner][0]}</text>`;
      });
      return s + '</svg>';
    },
  },

  {
    id: 'birthday',
    category: 'Matching',
    title: 'The birthday problem',
    quiz: false, // the exact fractions are enormous
    concepts: ['sample-space', 'counting-principle', 'independent', 'permutation', 'complement', 'combination'],
    params: [{ key: 'k', label: 'People in the room', min: 2, max: 60, def: 23 }],
    text: (p) => `There are ${p.k} people in a room. Assuming every birthday is equally likely (ignore Feb 29), what is the probability that at least two of them share a birthday?`,
    exact: (p) => M.oneMinus(M.frac(M.perm(365, p.k), M.pow(365, p.k))),
    steps: ({ k }) => {
      const allDiff = M.toNumber(M.frac(M.perm(365, k), M.pow(365, k)));
      const prod = k <= 4 ? M.range(k).map((i) => 365 - i).join(' · ') : `365 · 364 · 363 · … · ${366 - k}`;
      return [
        `<h4>Size of the sample space</h4><p>Each person's birthday is ${T('independent')} of the others, with 365 options. By the ${T('counting-principle', 'counting principle')}:</p><p class="eq">|S| = 365 · 365 · … · 365 = 365<sup>${k}</sup></p>`,
        `<h4>Use the complement</h4><p>"At least two share" includes many cases: one pair, two pairs, a triple, and more. Its ${T('complement')} is a single clean case: <b>everyone's birthday is different</b>.</p>`,
        `<h4>Count "all different"</h4><p>Person 1 has 365 choices, person 2 has 364 left, person 3 has 363, and so on down to ${366 - k} for person ${k}. Order matters (who gets which day), so this is the ${T('permutation')} ${nPr(365, k)}:</p><p class="eq">P(all different) = ${fr(nPr(365, k), `365<sup>${k}</sup>`)} = ${fr(prod, `365<sup>${k}</sup>`)} ≈ ${allDiff.toFixed(4)}</p>`,
        `<h4>Subtract from 1</h4><p class="eq">P(some shared birthday) = 1 − ${allDiff.toFixed(4)} ≈ ${(1 - allDiff).toFixed(4)}</p>`,
        `<h4>Why is it so high?</h4><p class="tip">It isn't about matching <em>your</em> birthday. ${k} people form ${nCr(k, 2)} = <b>${(k * (k - 1)) / 2}</b> different pairs (a ${T('combination')}), and every pair is a chance for a match. With just 23 people, the probability passes 50%.</p>`,
      ];
    },
    trial: ({ k }) => {
      const days = M.range(k).map(() => M.randInt(365));
      const seen = new Set(), shared = new Set();
      for (const d of days) (seen.has(d) ? shared : seen).add(d);
      return { days, shared: [...shared].sort((a, b) => a - b), hit: shared.size > 0 };
    },
    caption: (o) => {
      if (!o.hit) return `All ${o.days.length} birthdays are different`;
      const list = o.shared.slice(0, 2).map(dayName).join(', ');
      return `Shared birthday: ${list}${o.shared.length > 2 ? ` +${o.shared.length - 2} more` : ''}`;
    },
    render: (o) => {
      const cell = 12, x0 = 30, y0 = 6, w = x0 + 31 * cell + 4, h = y0 + 12 * cell + 4;
      const counts = new Map();
      o.days.forEach((d) => counts.set(d, (counts.get(d) || 0) + 1));
      let s = svgOpen(w, h), day = 0;
      MONTH_LEN.forEach((len, m) => {
        const y = y0 + m * cell;
        s += `<text class="mlabel" x="${x0 - 6}" y="${y + 5}" dy="0.35em">${MONTHS[m]}</text>`;
        for (let d = 0; d < len; d++, day++) {
          const c = Math.min(counts.get(day) || 0, 2);
          s += `<rect class="day c${c}" x="${x0 + d * cell}" y="${y}" width="${cell - 2}" height="${cell - 2}" rx="2"/>`;
        }
      });
      return s + '</svg>';
    },
  },

  // ------------------------------------------------------------------- Dice
  {
    id: 'dice-six',
    category: 'Dice',
    title: 'At least one six',
    concepts: ['sample-space', 'counting-principle', 'independent', 'complement', 'mutually-exclusive'],
    params: [{ key: 'n', label: 'Number of dice', min: 1, max: 10, def: 4, quiz: [1, 4] }],
    text: (p) => `You roll ${plural(p.n, 'fair six-sided die', 'fair six-sided dice')}. What is the probability of getting at least one 6?`,
    exact: (p) => M.oneMinus(M.frac(M.pow(5, p.n), M.pow(6, p.n))),
    steps: ({ n }) => [
      `<h4>Size of the sample space</h4><p>Each die has 6 faces. By the ${T('counting-principle', 'counting principle')}:</p><p class="eq">|S| = 6<sup>${n}</sup> = ${big(M.pow(6, n))}</p>`,
      `<h4>Use the complement</h4><p>"At least one 6" could mean one, two, three or more sixes. Its ${T('complement')} is a single case: <b>no sixes at all</b>.</p>`,
      `<h4>Multiply for independent dice</h4><p>The dice are ${T('independent')}, and each one avoids a 6 with probability ${fr(5, 6)}. Multiply:</p><p class="eq">P(no sixes) = (${fr(5, 6)})<sup>${n}</sup> = ${fr(`5<sup>${n}</sup>`, `6<sup>${n}</sup>`)} = ${fr(big(M.pow(5, n)), big(M.pow(6, n)))}</p>`,
      `<h4>Subtract from 1</h4><p class="eq">P(at least one 6) = 1 − ${fr(`5<sup>${n}</sup>`, `6<sup>${n}</sup>`)}</p><p class="tip">Common trap: "${n} dice × ${fr(1, 6)} = ${fr(n, 6)}." The events "die 1 shows 6", "die 2 shows 6", … are <b>not</b> ${T('mutually-exclusive')} (both dice can show 6), so their probabilities can't simply be added. For 7 or more dice, that trap would give a probability over 1!</p>`,
    ],
    trial: ({ n }) => {
      const dice = M.range(n).map(() => 1 + M.randInt(6));
      return { dice, hit: dice.includes(6) };
    },
    caption: (o) => {
      const sixes = o.dice.filter((d) => d === 6).length;
      return sixes ? `Rolled ${plural(sixes, 'six', 'sixes')}` : 'No sixes';
    },
    render: (o) => {
      const g = gridPos(o.dice.length, 5, 52, 52, 14, 10);
      return svgOpen(g.w, g.h) + o.dice.map((v, i) => dieSVG(...g.pos[i], 52, v, v === 6)).join('') + '</svg>';
    },
  },

  {
    id: 'dice-sum',
    category: 'Dice',
    title: 'Sum of two dice',
    concepts: ['sample-space', 'counting-principle', 'equally-likely', 'mutually-exclusive'],
    params: [{ key: 's', label: 'Target sum', min: 2, max: 12, def: 8 }],
    text: (p) => `You roll two fair six-sided dice. What is the probability that they add up to exactly ${p.s}?`,
    exact: (p) => M.frac(6 - Math.abs(p.s - 7), 36),
    steps: ({ s }) => {
      const c = 6 - Math.abs(s - 7);
      const pairs = [];
      let grid = '<table class="grid36"><tr><th></th>' + M.range(6).map((b) => `<th>${b + 1}</th>`).join('') + '</tr>';
      for (let a = 1; a <= 6; a++) {
        grid += `<tr><th>${a}</th>`;
        for (let b = 1; b <= 6; b++) {
          if (a + b === s) pairs.push(`(${a}, ${b})`);
          grid += `<td class="${a + b === s ? 'on' : ''}">${a + b}</td>`;
        }
        grid += '</tr>';
      }
      grid += '</table>';
      return [
        `<h4>Size of the sample space</h4><p>Imagine one die is red and one is blue. By the ${T('counting-principle', 'counting principle')}, there are 6 · 6 = <b>36</b> ordered pairs, and they're ${T('equally-likely')}.</p><p class="tip">Treat the dice as different! If you count unordered sums like {3, 5}, the outcomes aren't equally likely: (4, 4) can happen one way, but {3, 5} can happen two ways.</p>`,
        `<h4>Find the outcomes in the event</h4><p>Rows are the red die, columns the blue die:</p>${grid}<p>That's <b>${c}</b> outcome${c === 1 ? '' : 's'}: ${pairs.join(', ')}. They are ${T('mutually-exclusive')}, so their probabilities add.</p>`,
        `<h4>Divide</h4><p class="eq">P(sum = ${s}) = ${fr('|A|', '|S|')} = ${fr(c, 36)}</p><p class="tip">Sums near the middle can be made more ways. 7 is the most likely sum with 6 ways; 2 and 12 have only one way each.</p>`,
      ];
    },
    trial: ({ s }) => {
      const a = 1 + M.randInt(6), b = 1 + M.randInt(6);
      return { a, b, hit: a + b === s };
    },
    caption: (o) => `${o.a} + ${o.b} = ${o.a + o.b}`,
    render: (o) => svgOpen(260, 92) + dieSVG(14, 14, 64, o.a, o.hit) + `<text class="svgop" x="97" y="46" dy="0.35em">+</text>` +
      dieSVG(116, 14, 64, o.b, o.hit) + `<text class="svgop${o.hit ? ' hit' : ''}" x="222" y="46" dy="0.35em">= ${o.a + o.b}</text></svg>`,
  },

  // ------------------------------------------------------------------ Cards
  {
    id: 'cards-one',
    category: 'Cards',
    title: 'One card: "or" questions',
    concepts: ['sample-space', 'equally-likely', 'union-intersection', 'mutually-exclusive', 'addition-rule', 'complement'],
    params: [{ key: 'q', label: 'The card is…', type: 'choice', options: Object.fromEntries(Object.entries(ONE_CARD).map(([k, v]) => [k, v.label])), def: 'heart-king' }],
    text: (p) => `You draw one card at random from a standard 52-card deck. What is the probability that it is <b>${ONE_CARD[p.q].label}</b>?`,
    exact: (p) => {
      const o = ONE_CARD[p.q], u = o.A.n + o.B.n - o.both;
      return M.frac(o.neither ? 52 - u : u, 52);
    },
    steps: (p) => {
      const o = ONE_CARD[p.q], { A, B } = o, u = A.n + B.n - o.both;
      const steps = [
        `<h4>Sample space</h4><p>|S| = 52 cards, all ${T('equally-likely')}. Let A = "${A.a}" and B = "${B.a}".</p><p class="eq">P(A) = ${fr(A.n, 52)} (the ${A.many}), &nbsp; P(B) = ${fr(B.n, 52)} (the ${B.many})</p>`,
      ];
      if (o.both === 0) {
        steps.push(`<h4>Can a card be both?</h4><p>No. A card can't be a ${A.a} and a ${B.a} at the same time, so A and B are ${T('mutually-exclusive')}: A ∩ B is empty, and the probabilities simply add.</p><p class="eq">P(A ∪ B) = P(A) + P(B) = ${fr(A.n, 52)} + ${fr(B.n, 52)} = ${fr(u, 52)}</p>`);
      } else {
        steps.push(`<h4>Can a card be both?</h4><p>Yes: ${o.bothDesc} ${o.both === 1 ? 'is' : 'are'} in both groups. So A and B are <b>not</b> ${T('mutually-exclusive')}. The ${T('union-intersection', 'intersection')} A ∩ B has ${o.both} card${o.both === 1 ? '' : 's'}: P(A ∩ B) = ${fr(o.both, 52)}.</p>`);
        steps.push(`<h4>Apply the addition rule</h4><p>Adding P(A) + P(B) would count ${o.bothDesc} twice. The ${T('addition-rule')} subtracts the overlap once:</p><p class="eq">P(A ∪ B) = ${fr(A.n, 52)} + ${fr(B.n, 52)} − ${fr(o.both, 52)} = ${fr(u, 52)}</p>`);
      }
      if (o.neither) {
        steps.push(`<h4>Take the complement</h4><p>"Neither A nor B" is the ${T('complement')} of "A or B":</p><p class="eq">P(neither) = 1 − P(A ∪ B) = 1 − ${fr(u, 52)} = ${fr(52 - u, 52)}</p>`);
      }
      return steps;
    },
    trial: (p) => {
      const o = ONE_CARD[p.q], c = M.randInt(52);
      const inU = o.A.test(c) || o.B.test(c);
      return { c, hit: o.neither ? !inU : inU };
    },
    caption: (r, p) => {
      const { A, B } = ONE_CARD[p.q], a = A.test(r.c), b = B.test(r.c);
      const what = a && b ? `a ${A.a} and a ${B.a}` : a ? `a ${A.a}` : b ? `a ${B.a}` : `neither a ${A.a} nor a ${B.a}`;
      return `${cardName(r.c)} is ${what}`;
    },
    render: (r, p) => {
      const { A, B } = ONE_CARD[p.q];
      const cw = 30, ch = 40, gap = 3, x0 = 8, y0 = 8;
      const w = x0 * 2 + 13 * cw + 12 * gap, gh = 4 * ch + 3 * gap;
      let s = svgOpen(w, y0 + gh + 34);
      for (let c = 0; c < 52; c++) {
        const x = x0 + rankOf(c) * (cw + gap), y = y0 + suitOf(c) * (ch + gap);
        const a = A.test(c), b = B.test(c), set = a && b ? 'sab' : a ? 'sa' : b ? 'sb' : '';
        s += `<g class="mini ${set}${isRed(c) ? ' red' : ''}${c === r.c ? ' drawn' : ''}"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="4"/>` +
          `<text x="${x + cw / 2}" y="${y + 14}">${RANKS[rankOf(c)]}</text><text x="${x + cw / 2}" y="${y + 30}">${SUITS[suitOf(c)]}</text></g>`;
      }
      const ly = y0 + gh + 20;
      const key = [['sa', `A: ${A.many.split(' (')[0]}`], ['sb', `B: ${B.many.split(' (')[0]}`], ['sab', 'both']];
      let lx = x0;
      for (const [cls, label] of key) {
        s += `<g class="mini ${cls}"><rect x="${lx}" y="${ly - 7}" width="14" height="14" rx="3"/></g><text class="legend" x="${lx + 20}" y="${ly}" dy="0.35em">${label}</text>`;
        lx += 30 + label.length * 7;
      }
      return s + '</svg>';
    },
  },

  {
    id: 'cards-two',
    category: 'Cards',
    title: 'Two cards in a row',
    concepts: ['without-replacement', 'dependent', 'conditional', 'combination', 'mutually-exclusive'],
    params: [{ key: 'q', label: 'The two cards are…', type: 'choice', options: Object.fromEntries(Object.entries(TWO_CARD).map(([k, v]) => [k, v.label])), def: 'same-suit' }],
    text: (p) => `You draw two cards from a shuffled 52-card deck, one after the other, without putting the first one back. What is the probability that they are <b>${TWO_CARD[p.q].label}</b>?`,
    exact: (p) => ({ 'both-aces': M.frac(1, 221), 'same-suit': M.frac(12, 51), 'pair': M.frac(3, 51), 'red-black': M.frac(26, 51) }[p.q]),
    steps: (p) => {
      const intro = `<h4>The draws are dependent</h4><p>Drawing ${T('without-replacement')} means the first card changes what's left: after it, only 51 cards remain. The draws are ${T('dependent')}, so we use the multiplication rule with a ${T('conditional', 'conditional probability')}:</p><p class="eq">P(1st and 2nd) = P(1st) · P(2nd | 1st)</p>`;
      const total = `${nCr(52, 2)} = 1,326`;
      switch (p.q) {
        case 'both-aces': return [intro,
          `<h4>Method 1: multiply step by step</h4><p>P(1st is an ace) = ${fr(4, 52)}. Given that, 3 aces remain among 51 cards, so P(2nd is an ace | 1st is an ace) = ${fr(3, 51)}.</p><p class="eq">P(both aces) = ${fr(4, 52)} · ${fr(3, 51)} = ${fr(12, '2,652')} = ${fr(1, 221)}</p>`,
          `<h4>Method 2: count with combinations</h4><p>As an unordered hand, there are ${total} two-card hands (a ${T('combination')}). Hands with two aces: ${nCr(4, 2)} = 6.</p><p class="eq">P = ${fr(nCr(4, 2), nCr(52, 2))} = ${fr(6, '1,326')} = ${fr(1, 221)}</p><p class="tip">Two different methods give the same answer, which is a great way to check your work.</p>`];
        case 'same-suit': return [intro,
          `<h4>Method 1: the first card is free</h4><p>The first card can be anything: probability 1. Whatever its suit, 12 of the remaining 51 cards share it.</p><p class="eq">P(same suit) = 1 · P(2nd matches | 1st) = ${fr(12, 51)} = ${fr(4, 17)}</p>`,
          `<h4>Method 2: count with combinations</h4><p>Pick the suit (${nCr(4, 1)} = 4), then 2 cards from its 13 (${nCr(13, 2)} = 78). The four suits are ${T('mutually-exclusive')} cases, so they add: 4 · 78 = 312 hands out of ${total}.</p><p class="eq">P = ${fr(`${nCr(4, 1)} · ${nCr(13, 2)}`, nCr(52, 2))} = ${fr(312, '1,326')} = ${fr(4, 17)}</p>`];
        case 'pair': return [intro,
          `<h4>Method 1: the first card is free</h4><p>The first card can be anything. Given it, 3 of the remaining 51 cards share its rank.</p><p class="eq">P(pair) = 1 · ${fr(3, 51)} = ${fr(1, 17)}</p>`,
          `<h4>Method 2: count with combinations</h4><p>Pick the rank (${nCr(13, 1)} = 13), then 2 of its 4 suits (${nCr(4, 2)} = 6): 78 hands out of ${total}.</p><p class="eq">P = ${fr(`${nCr(13, 1)} · ${nCr(4, 2)}`, nCr(52, 2))} = ${fr(78, '1,326')} = ${fr(1, 17)}</p>`];
        default: return [intro,
          `<h4>Split into mutually exclusive orders</h4><p>"One red, one black" happens as red-then-black <em>or</em> black-then-red. These can't both happen, so they're ${T('mutually-exclusive')} and their probabilities add.</p>`,
          `<h4>Compute each order</h4><p class="eq">P(red, then black) = ${fr(26, 52)} · ${fr(26, 51)} = ${fr(13, 51)}</p><p class="eq">P(black, then red) = ${fr(26, 52)} · ${fr(26, 51)} = ${fr(13, 51)}</p><p class="eq">P = ${fr(13, 51)} + ${fr(13, 51)} = ${fr(26, 51)}</p>`,
          `<h4>Check with combinations</h4><p class="eq">P = ${fr(`${nCr(26, 1)} · ${nCr(26, 1)}`, nCr(52, 2))} = ${fr(676, '1,326')} = ${fr(26, 51)}</p><p class="tip">A common mistake is ${fr(26, 52)} · ${fr(26, 51)} alone, which forgets the second order and gives half the answer.</p>`];
      }
    },
    trial: (p) => {
      const [a, b] = dealCards(2);
      return { cards: [a, b], hit: TWO_CARD[p.q].test(a, b) };
    },
    caption: (o) => `Drew ${cardName(o.cards[0])}, then ${cardName(o.cards[1])}`,
    render: (o) => cardsRowSVG(o.cards, () => o.hit, ['1st', '2nd']),
  },

  {
    id: 'cards-ace',
    category: 'Cards',
    title: 'Draw at least one ace',
    concepts: ['sample-space', 'combination', 'complement', 'without-replacement', 'dependent'],
    params: [{ key: 'k', label: 'Cards drawn', min: 1, max: 10, def: 5, quiz: [1, 3] }],
    text: (p) => `You draw ${plural(p.k, 'card')} at random from a shuffled standard 52-card deck. What is the probability that you get at least one ace?`,
    exact: (p) => M.oneMinus(M.frac(M.choose(48, p.k), M.choose(52, p.k))),
    steps: ({ k }) => {
      const prod = M.range(k).map((i) => fr(48 - i, 52 - i)).join(' · ');
      return [
        `<h4>Size of the sample space</h4><p>A hand has no order, so count ${T('combination', 'combinations')}:</p><p class="eq">|S| = ${nCr(52, k)} = ${big(M.choose(52, k))}</p>`,
        `<h4>Use the complement</h4><p>The ${T('complement')} of "at least one ace" is "<b>no aces</b>", which is much easier to count.</p>`,
        `<h4>Count ace-free hands</h4><p>Choose all ${k} cards from the 48 non-aces:</p><p class="eq">P(no aces) = ${fr(nCr(48, k), nCr(52, k))} = ${fr(big(M.choose(48, k)), big(M.choose(52, k)))}</p><p class="tip">Same thing as ${T('dependent')} draws, one at a time ${T('without-replacement')}: ${prod}</p>`,
        `<h4>Subtract from 1</h4><p class="eq">P(at least one ace) = 1 − ${fr(nCr(48, k), nCr(52, k))}</p>`,
      ];
    },
    trial: ({ k }) => {
      const cards = dealCards(k);
      const aces = cards.filter((c) => rankOf(c) === 0).length;
      return { cards, aces, hit: aces > 0 };
    },
    caption: (o) => (o.aces ? `Drew ${plural(o.aces, 'ace')}` : 'No aces'),
    render: (o) => cardsRowSVG(o.cards, (c) => rankOf(c) === 0),
  },

  {
    id: 'poker',
    category: 'Cards',
    title: 'Poker hands',
    concepts: ['sample-space', 'combination', 'permutation', 'counting-principle', 'overcounting', 'equally-likely'],
    params: [{ key: 'hand', label: 'Hand', type: 'choice', options: Object.fromEntries(Object.entries(POKER).map(([k, v]) => [k, v.label])), def: 'pair' }],
    text: (p) => `You are dealt 5 cards from a shuffled standard 52-card deck. What is the probability that your hand is exactly <b>${POKER[p.hand].label.toLowerCase()}</b> (and nothing better)?`,
    exact: (p) => M.frac(POKER[p.hand].count, M.choose(52, 5)),
    steps: (p) => {
      const h = POKER[p.hand];
      const product = h.build.reduce((x, b) => x * b[2], 1);
      const rows = h.build.map(([what, how, n]) => `<tr><td>${what}</td><td>${how}</td><td>${big(n)}</td></tr>`).join('');
      const steps = [
        `<h4>Size of the sample space</h4><p>A poker hand has no order, so it's a ${T('combination')}:</p><p class="eq">|S| = ${nCr(52, 5)} = ${fr('52!', '5! · 47!')} = 2,598,960</p>`,
        `<h4>Build the hand one choice at a time</h4><p>Use the ${T('counting-principle', 'counting principle')}: make each choice in order and multiply.</p><table class="build"><tr><th>Choice</th><th>Ways</th><th></th></tr>${rows}<tr class="total"><td colspan="2">Multiply</td><td>${big(product)}</td></tr></table>`,
      ];
      if (h.sub) steps.push(`<h4>Remove the better hands</h4><p>That count includes ${h.sub} ${h.subDesc}. Subtract them:</p><p class="eq">${big(product)} − ${h.sub} = ${big(h.count)}</p>`);
      steps.push(`<h4>Watch out</h4><p class="tip">${h.tip}</p>`);
      steps.push(`<h4>Divide</h4><p class="eq">P = ${fr(big(h.count), '2,598,960')}</p>`);
      return steps;
    },
    trial: (p) => {
      const cards = dealCards(5);
      const type = classifyHand(cards);
      return { cards, type, hit: type === p.hand };
    },
    caption: (o, p) => (o.hit ? `${POKER[p.hand].label}!` : `Got ${HAND_NAMES[o.type]}`),
    render: (o) => {
      const rc = Array(13).fill(0);
      o.cards.forEach((c) => rc[rankOf(c)]++);
      const all = ['straight', 'flush', 'straight-flush'].includes(o.type);
      return cardsRowSVG(o.cards, (c) => o.hit && (all || rc[rankOf(c)] >= 2));
    },
  },

  // ---------------------------------------------------------------- Marbles
  {
    id: 'urn',
    category: 'Marbles',
    title: 'Marbles without replacement',
    concepts: ['without-replacement', 'combination', 'counting-principle', 'hypergeometric', 'equally-likely'],
    params: [
      { key: 'r', label: 'Red marbles in the bag', min: 1, max: 10, def: 5, quiz: [2, 7] },
      { key: 'b', label: 'Blue marbles in the bag', min: 1, max: 10, def: 4, quiz: [2, 7] },
      { key: 'k', label: 'Marbles drawn', min: 1, max: (p) => Math.min(10, p.r + p.b), def: 3, quiz: [2, 4] },
      { key: 'j', label: 'Exactly how many red?', min: (p) => Math.max(0, p.k - p.b), max: (p) => Math.min(p.k, p.r), def: 2 },
    ],
    text: (p) => `A bag holds ${p.r} <span class="nm red">red</span> and ${p.b} <span class="nm blue">blue</span> marbles. You reach in and pull out ${plural(p.k, 'marble')} at random, without putting any back. What is the probability that exactly ${p.j} of them ${p.j === 1 ? 'is' : 'are'} red?`,
    exact: ({ r, b, k, j }) => M.frac(M.choose(r, j) * M.choose(b, k - j), M.choose(r + b, k)),
    steps: ({ r, b, k, j }) => {
      const fav = M.choose(r, j) * M.choose(b, k - j);
      return [
        `<h4>Size of the sample space</h4><p>Drawing ${T('without-replacement')} and ignoring order, you choose ${k} of the ${r + b} marbles: a ${T('combination')}. (Imagine the marbles are numbered so each one is distinct, which makes every handful ${T('equally-likely')}.)</p><p class="eq">|S| = ${nCr(r + b, k)} = ${big(M.choose(r + b, k))}</p>`,
        `<h4>Count the favorable handfuls</h4><p>Choose ${j} of the ${r} red: ${nCr(r, j)} = ${big(M.choose(r, j))}. Choose the other ${k - j} from the ${b} blue: ${nCr(b, k - j)} = ${big(M.choose(b, k - j))}.</p><p>By the ${T('counting-principle', 'counting principle')}, multiply: <b>${big(fav)}</b>.</p>`,
        `<h4>Divide</h4><p class="eq">P = ${fr(`${nCr(r, j)} · ${nCr(b, k - j)}`, nCr(r + b, k))} = ${fr(big(fav), big(M.choose(r + b, k)))}</p><p class="tip">This pattern (choose some from group A, the rest from group B, divide by all choices) is the ${T('hypergeometric', 'hypergeometric distribution')}. It shows up for committees, card suits, defective items and more.</p>`,
      ];
    },
    trial: ({ r, b, k, j }) => {
      const drawn = M.shuffle(M.range(r + b)).slice(0, k);
      const reds = drawn.filter((m) => m < r).length;
      return { drawn, reds, hit: reds === j };
    },
    caption: (o, p) => `Drew ${o.reds} red, ${p.k - o.reds} blue`,
    render: (o, { r, b }) => marbleBagSVG(r, b, new Set(o.drawn), o.drawn.map((m) => m < r), 'Drawn', false),
  },

  {
    id: 'urn-replace',
    category: 'Marbles',
    title: 'Marbles with replacement',
    concepts: ['with-replacement', 'independent', 'counting-principle', 'combination', 'mutually-exclusive', 'binomial'],
    params: [
      { key: 'r', label: 'Red marbles in the bag', min: 1, max: 10, def: 3, quiz: [1, 5] },
      { key: 'b', label: 'Blue marbles in the bag', min: 1, max: 10, def: 2, quiz: [1, 5] },
      { key: 'n', label: 'Number of draws', min: 1, max: 8, def: 4, quiz: [2, 4] },
      { key: 'j', label: 'Exactly how many red?', min: 0, max: (p) => p.n, def: 2 },
    ],
    text: (p) => `A bag holds ${p.r} <span class="nm red">red</span> and ${p.b} <span class="nm blue">blue</span> marbles. You draw a marble, note its color, and <em>put it back</em>. You do this ${plural(p.n, 'time')}. What is the probability that exactly ${p.j} of the draws ${p.j === 1 ? 'is' : 'are'} red?`,
    exact: ({ r, b, n, j }) => M.frac(M.choose(n, j) * M.pow(r, j) * M.pow(b, n - j), M.pow(r + b, n)),
    steps: ({ r, b, n, j }) => {
      const t = r + b, seq = 'R'.repeat(j) + 'B'.repeat(n - j);
      const one = M.frac(M.pow(r, j) * M.pow(b, n - j), M.pow(t, n));
      const steps = [
        `<h4>Each draw is independent</h4><p>Drawing ${T('with-replacement')} puts the bag back the way it was, so the draws are ${T('independent')} and every draw has the same chances:</p><p class="eq">p = P(red) = ${fr(r, t)}, &nbsp; P(blue) = ${fr(b, t)}</p>`,
        `<h4>One specific order</h4><p>Take one particular sequence with ${j} red, like <b>${seq}</b>. For independent events, multiply:</p><p class="eq">P(${seq}) = (${fr(r, t)})<sup>${j}</sup> · (${fr(b, t)})<sup>${n - j}</sup> = ${fr(big(one.n), big(one.d))}</p>`,
        `<h4>How many orders?</h4><p>The ${j} red draws could be any ${j} of the ${n} draws. Choosing which positions are red is a ${T('combination')}:</p><p class="eq">${nCr(n, j)} = ${big(M.choose(n, j))} orders</p>`,
        `<h4>Add up the orders</h4><p>Different orders are ${T('mutually-exclusive')} and each has the same probability, so multiply by the number of orders. This is the ${T('binomial', 'binomial probability')} formula:</p><p class="eq">P = ${nCr(n, j)} · (${fr(r, t)})<sup>${j}</sup> · (${fr(b, t)})<sup>${n - j}</sup></p>`,
      ];
      if (n <= t && j <= r && n - j <= b) {
        const wo = M.frac(M.choose(r, j) * M.choose(b, n - j), M.choose(t, n));
        steps.push(`<h4>Compare: without replacement</h4><p class="tip">If you <em>didn't</em> put marbles back, it would be ${T('hypergeometric')}: ${fr(`${nCr(r, j)} · ${nCr(b, n - j)}`, nCr(t, n))} ≈ ${pct(wo)}, compared with ≈ ${pct(M.frac(M.choose(n, j) * M.pow(r, j) * M.pow(b, n - j), M.pow(t, n)))} here.</p>`);
      }
      return steps;
    },
    trial: ({ r, b, n, j }) => {
      const draws = M.range(n).map(() => M.randInt(r + b) < r);
      const reds = draws.filter(Boolean).length;
      return { draws, reds, hit: reds === j };
    },
    caption: (o, p) => `Drew ${o.reds} red, ${p.n - o.reds} blue (every marble went back)`,
    render: (o, { r, b }) => marbleBagSVG(r, b, new Set(), o.draws, 'Draws, in order', true),
  },
];
