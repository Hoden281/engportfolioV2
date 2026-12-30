/* A greeting whose letters now and then slip into another typeface.
   import { greeting } from './greeting.js';
   const hello = greeting(element, { text: 'Hello, I am Max' });
   hello.replay();  hello.dispose();
   Hover over or tap a letter to change it yourself. Fonts come from Google Fonts, trimmed to the letters used. */

const BASE = { family: 'Unbounded', weight: 800 };
const OTHERS = [
  { family: 'Pacifico' }, { family: 'Bungee Shade' }, { family: 'Abril Fatface' }, { family: 'Press Start 2P' },
  { family: 'Monoton' }, { family: 'Rubik Glitch' }, { family: 'Graduate' }, { family: 'Shrikhand' },
  { family: 'UnifrakturCook', weight: 700 }, { family: 'Black Ops One' }, { family: 'Caveat Brush' },
];

// Left to right across the words: [on light, on dark]. `options.colours` replaces them with one list, used all the time.
const COLOURS = [['#d9482f', '#ff8168'], ['#c06a00', '#ffab4d'], ['#967800', '#f6d55f'], ['#4f7d1f', '#b5de7f'], ['#1f7f66', '#58c9a8'], ['#1a7488', '#4fbcd4'], ['#275799', '#7fb0f5'], ['#4a3bb0', '#a99cff']];

const MARKS = ",.'’!"; // punctuation keeps its typeface

export function greeting(host, options = {}) {
  const text = options.text ?? 'Hello, I am Max';
  const colours = options.colours?.map(c => [c, c]) ?? COLOURS;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const css = (f, px) => `${f.weight ?? 400} ${px}px "${f.family}"`;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?' + [BASE, ...OTHERS].map(f => 'family=' + f.family.replaceAll(' ', '+') + (f.weight ? ':wght@' + f.weight : '')).join('&') +
    '&display=swap&text=' + encodeURIComponent([...new Set(text)].join(''));

  // Screen readers get the sentence once; the letters are decoration.
  const line = document.createElement('span');
  line.setAttribute('aria-hidden', 'true');
  host.setAttribute('aria-label', text);
  const letters = [];
  text.split(' ').forEach((word, i) => {
    if (i) line.append(' ');
    const w = document.createElement('span');
    w.className = 'word';
    w.style.cssText = 'display:inline-block;white-space:nowrap';
    for (const char of word) {
      // The slot glides to each new width, so neighbours make room instead of jumping.
      const slot = document.createElement('span'), glyph = document.createElement('span');
      slot.style.cssText = 'display:inline-block;transition:width .28s cubic-bezier(.3,1.5,.5,1);opacity:0';
      glyph.style.cssText = 'display:inline-block;white-space:pre;line-height:1;transform-origin:50% 70%';
      glyph.textContent = char;
      slot.append(glyph);
      w.append(slot);
      letters.push({ char, slot, glyph, font: null, timer: 0 });
    }
    line.append(w);
  });
  letters.forEach((l, i) => { l.colour = colours[Math.round(i / Math.max(1, letters.length - 1) * (colours.length - 1))]; });
  host.append(line);

  // Match every face to the base font's capital height, and note each letter's width in em.
  const pen = document.createElement('canvas').getContext('2d');
  const capital = f => { pen.font = css(f, 200); return pen.measureText('M').actualBoundingBoxAscent; };
  let fonts = [], timers = new Set(), next = 0, last = null, visible = true, gone = false, begun = false;
  function set(l, font) {
    l.font = font;
    const scale = font.scale ?? 1;
    pen.font = css(font, 200);
    l.slot.style.width = (pen.measureText(l.char).width / 200 * scale).toFixed(3) + 'em';
    l.glyph.style.font = `${font.weight ?? 400} ${scale.toFixed(3)}em/1 "${font.family}", system-ui, sans-serif`;
    l.glyph.style.color = font === BASE && !options.colours ? '' : `light-dark(${l.colour[0]}, ${l.colour[1]})`;
  }
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const drop = id => { clearTimeout(id); timers.delete(id); };
  const pick = list => list[Math.floor(Math.random() * list.length)];

  function change(l, font) {
    set(l, font);
    const tilt = (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 7);
    l.glyph.animate([{ transform: `translateY(-.1em) scale(.72, 1.22) rotate(${tilt}deg)` }, { transform: 'scale(1.1, .92)', offset: .55 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
  }
  function play(l) { // borrow another face for a while, then come home
    if (!fonts.length) return;
    drop(l.timer);
    change(l, pick(fonts.filter(f => f !== l.font)));
    l.timer = later(() => change(l, BASE), 1500 + Math.random() * 1700);
  }
  function tick() {
    next = later(tick, 380 + Math.random() * 520);
    if (!visible || document.hidden) return;
    const away = letters.filter(l => l.font !== BASE), home = letters.filter(l => l.font === BASE && l !== last && !MARKS.includes(l.char));
    if (away.length < Math.max(2, letters.length * .3) && home.length) play(last = pick(home)); // most letters stay put, so it always reads
  }

  function replay() {
    if (!begun || gone) return;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    letters.forEach((l, i) => {
      l.slot.getAnimations().forEach(a => a.cancel());
      set(l, BASE);
      l.slot.style.opacity = 1;
      if (still.matches) return;
      const wait = i * 55;
      l.slot.animate([{ opacity: 0, transform: 'translateY(.55em) scale(.3)' }, { opacity: 1, transform: 'translateY(-.08em) scale(1.08)', offset: .6 }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: wait, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      if (fonts.length && !MARKS.includes(l.char)) { set(l, pick(fonts)); l.timer = later(() => change(l, BASE), wait + 520 + Math.random() * 260); }
    });
    if (!still.matches) next = later(tick, letters.length * 55 + 1500);
  }

  for (const l of letters) l.slot.addEventListener('pointerenter', () => { if (begun && !still.matches) play(l); });
  const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  watch.observe(host);

  // Wait for the fonts, but never hold the greeting back for more than 1.5 seconds.
  const ready = (async () => {
    const loaded = (async () => {
      await new Promise((ok, no) => { link.onload = ok; link.onerror = no; document.head.append(link); });
      const has = async f => (await document.fonts.load(css(f, 40), text)).length > 0;
      if (!(await has(BASE))) return;
      const measure = () => { if (begun) for (const l of letters) if (l.font === BASE) set(l, BASE); };
      measure(); // the base font can arrive well before the rest
      const height = capital(BASE), found = await Promise.all(OTHERS.map(f => has(f).catch(() => false)));
      fonts = OTHERS.filter((f, i) => found[i]);
      for (const f of fonts) f.scale = Math.min(1.35, height / capital(f));
      measure();
    })().catch(() => {});
    await Promise.race([loaded, new Promise(ok => setTimeout(ok, 1500))]);
    begun = true;
  })();

  return { ready, replay, dispose() { gone = true; for (const id of timers) clearTimeout(id); watch.disconnect(); line.remove(); link.remove(); host.removeAttribute('aria-label'); } };
}
