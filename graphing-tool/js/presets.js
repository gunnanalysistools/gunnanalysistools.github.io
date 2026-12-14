// presets.js — predefined equations

const PRESETS = [
  { label: 'Circle',               expr: '2' },
  { label: 'Cardioid',             expr: '1 + cos(t)' },
  { label: 'Rose (3 petals)',      expr: 'sin(3*t)' },
  { label: 'Rose (4 petals)',      expr: 'cos(2*t)' },
  { label: 'Archimedean Spiral',   expr: 't / 2' },
  { label: 'Limaçon',             expr: '1 + 2*cos(t)' },
  { label: 'Lemniscate-style',     expr: 'sqrt(abs(cos(2*t)))' },
  { label: 'Sine wave',            expr: 'sin(t)' },
  { label: 'Damped sine',          expr: 'exp(-t/4) * sin(4*t)' },
  { label: 'Parabola-ish',         expr: 't^2 / 10' },
];
