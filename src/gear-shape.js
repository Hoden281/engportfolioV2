// One gear profile, shared by the background, the scroll pinion, and the icon.
// Real spur-gear proportions: addendum = 1 module, dedendum = 1.25 modules.
export function gearPoints(teeth, module) {
  const pitch = (teeth * module) / 2;
  const tip = pitch + module;
  const root = pitch - 1.25 * module;
  const step = (Math.PI * 2) / teeth;
  const flank = [[root, -0.36], [pitch, -0.26], [tip, -0.14], [tip, 0.14], [pitch, 0.26], [root, 0.36]];
  const points = [];
  for (let i = 0; i < teeth; i++) {
    for (const [r, a] of flank) {
      const angle = (i + a) * step;
      points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
  }
  return points;
}

const circle = (x, y, r) => `M${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}Z`;

// SVG path data with a bore, plus lightening holes on gears big enough for them.
// Fill with the evenodd rule.
export function gearPath(teeth, module, { bore = 0.3, holes = 0 } = {}) {
  const pitch = (teeth * module) / 2;
  const outline = `M${gearPoints(teeth, module).map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
  let d = outline + circle(0, 0, pitch * bore);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    d += circle(Math.cos(a) * pitch * 0.56, Math.sin(a) * pitch * 0.56, pitch * 0.13);
  }
  return d;
}
