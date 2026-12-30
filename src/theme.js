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

const light = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

// A palette colour, made richer and darker until its contrast against white
// reaches `contrast`. Returns [r, g, b].
export function deepen(name, contrast) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(theme[name].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min || 1;
  const hue = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const sat = Math.max(0.55, d / (1 - Math.abs(max + min - 1) || 1));
  for (let l = (max + min) / 2; ; l -= 0.01) {
    const rgb = [0, 8, 4].map((n) => {
      const k = (n + hue / 30) % 12;
      return 255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    });
    if (l < 0.05 || 1.05 / (light(rgb) + 0.05) >= contrast) return rgb;
  }
}
