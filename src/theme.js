// Colours from src/styles/theme.css, for the canvas and 3D code.
const css = getComputedStyle(document.documentElement);
const read = (name) => css.getPropertyValue(`--${name}`).trim();
export const theme = Object.fromEntries(['raven', 'soot', 'slate', 'ash', 'silver', 'motion'].map((n) => [n, read(n)]));
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
