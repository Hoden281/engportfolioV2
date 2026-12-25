// Scroll position as a rack and pinion on the right edge. The pinion rolls
// without slipping: angle = travel / pitch radius. Drag it to scroll.
import { gearPath } from './gear-shape.js';

const M = 2.7;
const TEETH = 18;
const R = (M * TEETH) / 2;
const CP = Math.PI * M;

export function startRack() {
  const el = document.createElement('div');
  el.className = 'rack';
  el.setAttribute('aria-hidden', 'true');
  const tooth = `M12 0H${(2.2 * M).toFixed(2)}V${(CP * 0.19).toFixed(2)}L0 ${(CP * 0.37).toFixed(2)}V${(CP * 0.63).toFixed(2)}L${(2.2 * M).toFixed(2)} ${(CP * 0.81).toFixed(2)}V${CP.toFixed(3)}H12Z`;
  el.innerHTML = `
    <svg class="rack-teeth" width="12"><defs><pattern id="rack-tooth" width="12" height="${CP.toFixed(3)}" patternUnits="userSpaceOnUse"><path d="${tooth}"/></pattern></defs><rect width="12" height="100%" fill="url(#rack-tooth)"/></svg>
    <svg class="pinion" width="${2 * (R + M)}" height="${2 * (R + M)}" viewBox="${-(R + M)} ${-(R + M)} ${2 * (R + M)} ${2 * (R + M)}"><path fill-rule="evenodd" d="${gearPath(TEETH, M, { bore: 0.2, holes: 6 })}"/></svg>`;
  document.body.append(el);
  const pinion = el.querySelector('.pinion');
  const pad = 88 + R; // start below the header
  const room = () => innerHeight - pad - R - M - 6;
  const range = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);

  const place = () => {
    const travel = (scrollY / range()) * room();
    const y = pad + travel;
    // Line a pinion gap up with a rack tooth at the contact height.
    const phase = Math.PI / TEETH - (pad - CP / 2) / R;
    pinion.style.transform = `translateY(${y - R - M}px) rotate(${-(travel / R) + phase}rad)`;
  };

  let grab = null;
  pinion.addEventListener('pointerdown', (e) => {
    grab = { y: e.clientY, s: scrollY };
    pinion.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  pinion.addEventListener('pointermove', (e) => {
    if (grab) scrollTo({ top: grab.s + ((e.clientY - grab.y) / room()) * range(), behavior: 'instant' });
  });
  const drop = () => { grab = null; };
  pinion.addEventListener('pointerup', drop);
  pinion.addEventListener('pointercancel', drop);

  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  new ResizeObserver(place).observe(document.body);
  place();
}
