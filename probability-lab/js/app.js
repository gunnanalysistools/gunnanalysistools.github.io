'use strict';

const $ = (s) => document.querySelector(s);

const SPEEDS = [
  { label: 'Slow · 1/s', tps: 1 },
  { label: 'Relaxed · 2/s', tps: 2 },
  { label: 'Medium · 5/s', tps: 5 },
  { label: 'Fast · 30/s', tps: 30 },
  { label: 'Turbo · 300/s', tps: 300 },
  { label: 'Max · 3000/s', tps: 3000 },
];
const MAX_HISTORY = 3000;
const RECENT = 60;
const BEST_KEY = 'probability-lab.bestStreak';
const THEME_KEY = 'probability-lab.theme';
const QUIZ_MAX_DEN = 5000n; // keep quiz fractions hand-computable

const state = {
  mode: 'explore',
  prob: null,
  params: null,
  exact: null,
  steps: [],
  stepsShown: 0,
  sim: null,
  running: false,
  speed: 2,
  showExact: false,
  explore: { prob: null, params: null },
  quiz: { active: null, guessed: false, score: 0, round: 0, streak: 0, best: loadBest() },
};

// ---------------------------------------------------------------- storage

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- params

const resolve = (v, p) => (typeof v === 'function' ? v(p) : v);

function constrain(prob, p) {
  for (const d of prob.params) {
    if (d.type === 'choice') continue;
    const lo = resolve(d.min, p), hi = resolve(d.max, p);
    p[d.key] = Math.min(hi, Math.max(lo, p[d.key]));
  }
  return p;
}

function defaultParams(prob) {
  const p = {};
  for (const d of prob.params) p[d.key] = d.def;
  return constrain(prob, p);
}

function randomParams(prob) {
  const p = {};
  for (const d of prob.params) {
    if (d.type === 'choice') {
      const keys = Object.keys(d.options);
      p[d.key] = keys[M.randInt(keys.length)];
      continue;
    }
    const min = resolve(d.min, p), max = resolve(d.max, p);
    let lo = min, hi = max;
    if (d.quiz) { lo = Math.max(lo, d.quiz[0]); hi = Math.min(hi, d.quiz[1]); }
    if (lo > hi) { lo = min; hi = max; }
    p[d.key] = lo + M.randInt(hi - lo + 1);
  }
  return constrain(prob, p);
}

function exactVisible() {
  return state.mode === 'quiz' ? state.quiz.guessed : state.showExact;
}

// ---------------------------------------------------------------- problem

function buildProblemList() {
  const nav = $('#problem-list');
  const cats = [...new Set(PROBLEMS.map((p) => p.category))];
  nav.innerHTML = cats.map((c) => `<h3>${c}</h3>` + PROBLEMS.filter((p) => p.category === c)
    .map((p) => `<button data-id="${p.id}">${p.title}</button>`).join('')).join('');
  nav.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-id]');
    if (!btn) return;
    const prob = PROBLEMS.find((p) => p.id === btn.dataset.id);
    selectProblem(prob, defaultParams(prob));
  });
}

function selectProblem(prob, params) {
  stop();
  state.prob = prob;
  state.params = params;
  if (state.mode === 'explore') state.explore = { prob, params };
  document.querySelectorAll('#problem-list button').forEach((b) => b.classList.toggle('active', b.dataset.id === prob.id));
  $('#p-category').textContent = prob.category;
  $('#p-title').textContent = prob.title;
  renderParams();
  refreshProblem();
}

function refreshProblem() {
  const { prob, params } = state;
  $('#p-text').innerHTML = prob.text(params);
  state.exact = prob.exact(params);
  state.steps = [...prob.steps(params), answerStep()];
  state.stepsShown = 0;
  $('#concept-list').innerHTML = prob.concepts.map((k) => {
    const g = GLOSSARY[k];
    return `<div class="concept"><dt>${g.term}</dt><dd class="formula">${g.formula}</dd><dd>${g.def}</dd></div>`;
  }).join('');
  resetSim();
  renderSteps();
}

function renderParams() {
  const box = $('#p-params');
  box.innerHTML = '';
  for (const d of state.prob.params) {
    const lab = document.createElement('label');
    const choice = d.type === 'choice';
    lab.className = choice ? 'param choice' : 'param';
    lab.innerHTML = choice
      ? `<span class="param-label">${d.label}</span><select class="btn" data-key="${d.key}">${Object.entries(d.options).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`
      : `<span class="param-label">${d.label}</span><output></output><input type="range" step="1" data-key="${d.key}">`;
    lab.querySelector('[data-key]').addEventListener(choice ? 'change' : 'input', (e) => {
      state.params[d.key] = choice ? e.target.value : Number(e.target.value);
      constrain(state.prob, state.params);
      syncParams();
      refreshProblem();
    });
    box.appendChild(lab);
  }
  syncParams();
}

function syncParams() {
  for (const d of state.prob.params) {
    if (d.type === 'choice') {
      $(`#p-params select[data-key="${d.key}"]`).value = state.params[d.key];
      continue;
    }
    const input = $(`#p-params input[data-key="${d.key}"]`);
    input.min = resolve(d.min, state.params);
    input.max = resolve(d.max, state.params);
    input.value = state.params[d.key];
    input.disabled = input.min === input.max;
    input.previousElementSibling.textContent = state.params[d.key];
  }
}

// ---------------------------------------------------------------- simulation

function resetSim() {
  stop();
  state.sim = { trials: 0, hits: 0, history: [], recent: [] };
  showOutcome(state.prob.trial(state.params), true);
  updateStats();
  drawChart();
}

function runTrials(count) {
  const { prob, params, sim } = state;
  let o;
  for (let i = 0; i < count; i++) {
    o = prob.trial(params);
    sim.trials++;
    if (o.hit) sim.hits++;
    sim.recent.push(o.hit);
    sim.history.push({ t: sim.trials, v: sim.hits / sim.trials });
    if (sim.history.length > MAX_HISTORY) sim.history = sim.history.filter((_, j) => j % 2 === 1);
  }
  if (sim.recent.length > RECENT) sim.recent.splice(0, sim.recent.length - RECENT);
  showOutcome(o, false);
  updateStats();
  drawChart();
}

function showOutcome(o, preview) {
  $('#stage').innerHTML = state.prob.render(o, state.params);
  $('#caption').innerHTML = `<span class="badge ${o.hit ? 'hit' : 'miss'}">${o.hit ? 'Yes' : 'No'}</span> ` +
    state.prob.caption(o, state.params) + (preview ? ' <em class="muted">· sample, not counted</em>' : '');
}

let lastTick = 0, acc = 0;
function play() {
  if (state.running) return;
  state.running = true;
  lastTick = performance.now();
  acc = 1; // run one trial right away
  updatePlayBtn();
  requestAnimationFrame(tick);
}
function stop() {
  state.running = false;
  updatePlayBtn();
}
function tick(now) {
  if (!state.running) return;
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  acc += dt * SPEEDS[state.speed].tps;
  const n = Math.floor(acc);
  if (n > 0) {
    acc -= n;
    runTrials(n);
  }
  requestAnimationFrame(tick);
}
function updatePlayBtn() {
  const btn = $('#btn-play');
  if (btn) btn.textContent = state.running ? '❚❚ Pause' : '▶ Play';
}

function updateStats() {
  const { trials, hits, recent } = state.sim;
  $('#st-trials').textContent = trials.toLocaleString();
  $('#st-hits').textContent = hits.toLocaleString();
  $('#st-emp').textContent = trials ? M.fmtPct(hits / trials) : '—';
  $('#st-exact').textContent = exactVisible() ? M.fmtPct(M.toNumber(state.exact)) : '?';
  $('#recent').innerHTML = recent.map((h) => `<i class="${h ? 'hit' : 'miss'}"></i>`).join('');
}

// ---------------------------------------------------------------- chart

function drawChart() {
  const cv = $('#chart');
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const css = getComputedStyle(document.documentElement);
  const col = (n) => css.getPropertyValue(n).trim();
  const { history, trials } = state.sim;
  const showEx = exactVisible();
  const ex = M.toNumber(state.exact);

  // Zoom the y-axis for small probabilities so the line isn't squashed.
  let maxV = 0;
  for (const h of history) if (h.t >= 20 && h.v > maxV) maxV = h.v;
  if (showEx) maxV = Math.max(maxV, ex);
  let top = 1;
  if (history.length || showEx) for (const c of [0.1, 0.25, 0.5, 1]) if (maxV <= c * 0.9 || c === 1) { top = c; break; }

  const L = 44, R = 14, T = 12, B = 26, pw = W - L - R, ph = H - T - B;
  const maxT = Math.max(trials, 10);
  const X = (t) => L + (t / maxT) * pw;
  const Y = (v) => T + ph - (Math.min(v, top) / top) * ph;

  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = (top * i) / 4, y = Math.round(Y(v)) + 0.5;
    ctx.strokeStyle = col('--border');
    ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke();
    ctx.fillStyle = col('--muted');
    ctx.textAlign = 'right';
    ctx.fillText(`${+(v * 100).toFixed(1)}%`, L - 6, y);
  }
  ctx.textAlign = 'left';
  ctx.fillText('0', L, H - 10);
  ctx.textAlign = 'right';
  ctx.fillText(`${maxT.toLocaleString()} trials`, W - R, H - 10);

  if (showEx) {
    ctx.save();
    ctx.strokeStyle = col('--accent');
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L, Y(ex)); ctx.lineTo(W - R, Y(ex)); ctx.stroke();
    ctx.restore();
    const label = `exact ${M.fmtPct(ex)}`, lw = ctx.measureText(label).width + 12;
    const ly = Math.max(T + 9, Math.min(T + ph - 9, Y(ex)));
    ctx.fillStyle = col('--surface');
    ctx.fillRect(W - R - lw, ly - 9, lw, 18);
    ctx.fillStyle = col('--accent');
    ctx.textAlign = 'right';
    ctx.fillText(label, W - R - 6, ly);
  }

  if (!history.length) {
    ctx.fillStyle = col('--muted');
    ctx.textAlign = 'center';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Press Play to start the experiment', L + pw / 2, Y(top * 0.875));
    return;
  }

  ctx.save();
  ctx.beginPath(); ctx.rect(L, T - 2, pw, ph + 4); ctx.clip();
  ctx.strokeStyle = col('--hit');
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(X(0), Y(history[0].v));
  for (const h of history) ctx.lineTo(X(h.t), Y(h.v));
  ctx.stroke();
  const last = history[history.length - 1];
  ctx.fillStyle = col('--hit');
  ctx.beginPath(); ctx.arc(X(last.t), Y(last.v), 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- solution

function answerHTML(f) {
  const v = M.toNumber(f);
  const approx = `${v.toFixed(4)} = <b>${M.fmtPct(v)}</b>`;
  return f.d.toString().length <= 16 ? `P = ${fr(big(f.n), big(f.d))} ≈ ${approx}` : `P ≈ ${approx}`;
}

function answerStep() {
  return `<h4>Answer</h4><p class="eq">${answerHTML(state.exact)}</p>`;
}

function renderSteps() {
  const { steps, stepsShown } = state;
  const done = stepsShown >= steps.length;
  $('#steps').innerHTML = steps.slice(0, stepsShown)
    .map((h, i) => `<li class="step${i === steps.length - 1 ? ' answer' : ''}">${h}</li>`).join('');
  $('#steps-empty').hidden = stepsShown > 0;
  const next = $('#btn-next-step');
  next.disabled = done;
  next.textContent = stepsShown === 0 ? 'Start solution' : done ? 'Done' : `Next step (${stepsShown + 1}/${steps.length})`;
  $('#btn-all-steps').disabled = done;
}

function revealSteps(all) {
  state.stepsShown = all ? state.steps.length : state.stepsShown + 1;
  renderSteps();
  if (state.stepsShown >= state.steps.length && state.mode === 'explore' && !state.showExact) {
    state.showExact = true;
    $('#show-exact').checked = true;
    updateStats();
    drawChart();
  }
  const items = document.querySelectorAll('#steps li');
  if (items.length) items[items.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---------------------------------------------------------------- quiz

function pickQuizProblem() {
  const pool = PROBLEMS.filter((p) => p.quiz !== false && p !== state.quiz.active?.prob);
  for (let i = 0; i < 300; i++) {
    const prob = pool[M.randInt(pool.length)];
    const params = randomParams(prob), f = prob.exact(params);
    if (f.n > 0n && f.n < f.d && f.d <= QUIZ_MAX_DEN) return { prob, params };
  }
  const prob = PROBLEMS.find((p) => p.id === 'dice-sum');
  return { prob, params: defaultParams(prob) };
}

function readAnswer() {
  const nRaw = $('#ans-num').value.trim(), dRaw = $('#ans-den').value.trim();
  if (!nRaw || !dRaw) return { error: 'Fill in both the top and the bottom of the fraction.' };
  if (!/^\d+$/.test(nRaw) || !/^\d+$/.test(dRaw)) return { error: 'Use whole numbers only, like 3 over 8.' };
  const n = BigInt(nRaw), d = BigInt(dRaw);
  if (d === 0n) return { error: "The bottom can't be 0." };
  if (n > d) return { error: "A probability can't be more than 1, so the top can't be bigger than the bottom." };
  return { n, d };
}

function updateAnswerPreview() {
  const a = readAnswer();
  $('#ans-preview').textContent = a.error ? '' : `≈ ${M.fmtPct(Number(a.n) / Number(a.d))}`;
  $('#ans-error').hidden = true;
}

function startQuizRound() {
  const { prob, params } = pickQuizProblem();
  Object.assign(state.quiz, { active: { prob, params }, guessed: false });
  state.quiz.round++;
  $('#ans-num').value = $('#ans-den').value = '';
  $('#ans-num').disabled = $('#ans-den').disabled = false;
  $('#ans-preview').textContent = '';
  $('#ans-error').hidden = true;
  $('#guess-btn').hidden = false;
  $('#next-btn').hidden = true;
  $('#quiz-result').hidden = true;
  selectProblem(prob, params);
  applyLocks();
  updateScoreboard();
  $('#ans-num').focus({ preventScroll: true });
}

function submitGuess() {
  const q = state.quiz;
  if (q.guessed) return;
  const ans = readAnswer();
  if (ans.error) {
    $('#ans-error').textContent = ans.error;
    $('#ans-error').hidden = false;
    return;
  }
  const ex = state.exact;
  const correct = ans.n * ex.d === ex.n * ans.d;
  const simplified = M.gcd(ans.n, ans.d) === 1n;
  const g = (Number(ans.n) / Number(ans.d)) * 100;
  const actual = M.toNumber(ex) * 100;
  const diff = Math.abs(g - actual);
  const pts = correct ? 100 : Math.max(0, Math.round(50 - 2.5 * diff));
  q.guessed = true;
  q.score += pts;
  q.streak = correct ? q.streak + 1 : 0;
  if (q.streak > q.best) { q.best = q.streak; saveBest(q.best); }

  const verdict = correct
    ? (simplified ? 'Exactly right! 🎯' : `Correct! It simplifies to ${ex.n}/${ex.d}.`)
    : diff <= 2 ? 'Very close, but not exact.'
      : diff <= 10 ? 'In the right neighborhood, but not exact.'
        : 'Not quite. Walk through the solution to see the method.';
  const res = $('#quiz-result');
  res.innerHTML = `
    <div class="verdict ${correct ? 'right' : ''}">${verdict} <span class="pts">+${pts}</span></div>
    <div class="answer-compare">
      <div><span>Your answer</span>${fr(big(ans.n), big(ans.d))}<em>≈ ${M.fmtPct(g / 100)}</em></div>
      <div class="exact"><span>Exact answer</span>${fr(big(ex.n), big(ex.d))}<em>≈ ${M.fmtPct(actual / 100)}</em></div>
    </div>
    ${correct ? '' : `<div class="gauge">
      <div class="gauge-mark you" style="left:${g}%"><span>You ${M.fmtPct(g / 100)}</span></div>
      <div class="gauge-mark ans" style="left:${actual}%"><span>Answer ${M.fmtPct(actual / 100)}</span></div>
    </div>`}
    <p class="muted">The simulator and the step-by-step solution are unlocked below.</p>`;
  res.hidden = false;
  $('#ans-num').disabled = $('#ans-den').disabled = true;
  $('#guess-btn').hidden = true;
  $('#next-btn').hidden = false;
  $('#next-btn').focus();
  applyLocks();
  updateStats();
  drawChart();
  updateScoreboard();
}

function updateScoreboard() {
  const q = state.quiz;
  $('#q-score').textContent = q.score;
  $('#q-round').textContent = q.round;
  $('#q-streak').textContent = q.streak;
  $('#q-best').textContent = q.best;
}

function applyLocks() {
  const locked = state.mode === 'quiz' && !state.quiz.guessed;
  $('#sim-card').classList.toggle('locked', locked);
  $('#solution-card').classList.toggle('locked', locked);
  document.querySelectorAll('#sim-card button, #sim-card select, #solution-card button').forEach((el) => {
    if (locked) el.setAttribute('tabindex', '-1'); else el.removeAttribute('tabindex');
  });
  if (!locked) renderSteps();
}

// ---------------------------------------------------------------- modes

function setMode(m) {
  if (state.mode === m) return;
  stop();
  state.mode = m;
  document.body.dataset.mode = m;
  $('#mode-explore').classList.toggle('active', m === 'explore');
  $('#mode-quiz').classList.toggle('active', m === 'quiz');
  $('#mode-explore').setAttribute('aria-selected', m === 'explore');
  $('#mode-quiz').setAttribute('aria-selected', m === 'quiz');
  if (m === 'quiz') {
    if (state.quiz.active) selectProblem(state.quiz.active.prob, state.quiz.active.params);
    else startQuizRound();
  } else {
    selectProblem(state.explore.prob, state.explore.params);
  }
  applyLocks();
  drawChart();
}

// ---------------------------------------------------------------- theme

function currentTheme() {
  return document.documentElement.dataset.theme || 'light'; // light by default, like the other tools
}

function updateThemeBtn() {
  const dark = currentTheme() === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  const btn = $('#theme-btn');
  btn.textContent = dark ? '☀︎' : '☾';
  btn.title = label;
  btn.setAttribute('aria-label', label);
}

function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  updateThemeBtn();
  drawChart();
}

// ---------------------------------------------------------------- init

function init() {
  buildProblemList();
  $('#speed').innerHTML = SPEEDS.map((s, i) => `<option value="${i}">${s.label}</option>`).join('');
  $('#speed').value = state.speed;

  $('#mode-explore').addEventListener('click', () => setMode('explore'));
  $('#mode-quiz').addEventListener('click', () => setMode('quiz'));

  $('#btn-once').addEventListener('click', () => { stop(); runTrials(1); });
  $('#btn-play').addEventListener('click', () => (state.running ? stop() : play()));
  $('#btn-1000').addEventListener('click', () => runTrials(1000));
  $('#btn-reset').addEventListener('click', resetSim);
  $('#speed').addEventListener('change', (e) => { state.speed = Number(e.target.value); });

  $('#show-exact').addEventListener('change', (e) => {
    state.showExact = e.target.checked;
    updateStats();
    drawChart();
  });

  $('#btn-next-step').addEventListener('click', () => revealSteps(false));
  $('#btn-all-steps').addEventListener('click', () => revealSteps(true));

  for (const id of ['#ans-num', '#ans-den']) {
    $(id).addEventListener('input', updateAnswerPreview);
    $(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitGuess();
      // Typing "/" in the top box jumps to the bottom box.
      if (e.key === '/' && id === '#ans-num') { e.preventDefault(); $('#ans-den').focus(); }
    });
  }
  $('#guess-btn').addEventListener('click', submitGuess);
  $('#next-btn').addEventListener('click', startQuizRound);

  let resizeT;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(drawChart, 60); });
  $('#help-btn').addEventListener('click', () => $('#help').showModal());
  $('#theme-btn').addEventListener('click', toggleTheme);
  updateThemeBtn();

  document.body.dataset.mode = 'explore';
  const first = PROBLEMS[0];
  selectProblem(first, defaultParams(first));
  updateScoreboard();
}

document.addEventListener('DOMContentLoaded', init);
