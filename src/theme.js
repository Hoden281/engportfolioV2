// Colours from src/styles/theme.css, for the canvas and 3D code.
const css = getComputedStyle(document.documentElement);
const names = ['paper', 'mist', 'line', 'ash', 'slate', 'ink', 'red', 'orange', 'apricot', 'yellow', 'sage', 'green', 'sky', 'cobalt', 'pink'];
// The build shortens #ffffff to #fff, so spell it out again.
const full = (hex) => (hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex);
export const theme = Object.fromEntries(names.map((n) => [n, full(css.getPropertyValue(`--${n}`).trim())]));

// Mix two #rrggbb colours. 0 gives a, 1 gives b.
export const mix = (a, b, t) => `#${[1, 3, 5].map((i) => {
  const [p, q] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
  return Math.round(p + (q - p) * t).toString(16).padStart(2, '0');
}).join('')}`;
