// The switch between the full site and simple mode.
const root = document.documentElement;

export const mode = () => root.dataset.mode;

export function setupMode() {
  const buttons = document.querySelectorAll('[data-mode-toggle]');
  const paint = () => {
    const simple = mode() === 'simple';
    for (const b of buttons) b.setAttribute('aria-pressed', String(simple));
  };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      root.dataset.mode = mode() === 'simple' ? 'full' : 'simple';
      try { localStorage.setItem('mode', mode()); } catch { /* private browsing */ }
      paint();
      if (document.querySelector('main.simple')) scrollTo({ top: 0, behavior: 'instant' });
      dispatchEvent(new Event('modechange'));
    });
  }
  paint();
}

// #projects and #experience point at the full page. In simple mode, send them to
// the matching resume section instead.
export function setupAnchors() {
  const go = () => {
    if (mode() !== 'simple' || location.hash.length < 2) return;
    document.querySelector(`.simple [data-anchor="${CSS.escape(location.hash.slice(1))}"]`)?.scrollIntoView();
  };
  addEventListener('hashchange', go);
  document.querySelector('.pendant nav').addEventListener('click', () => setTimeout(go));
  go();
}

// The header holds only the switch until the visitor leaves the first screen,
// and changes colour when it passes over the dark slab.
export function setupHeader() {
  const header = document.querySelector('.pendant');
  const slab = document.querySelector('.slab');
  const hero = document.querySelector('.hero');
  const update = () => {
    header.classList.toggle('is-open', !hero || scrollY > innerHeight * 0.55);
    header.classList.toggle('on-slab', !!slab && slab.getBoundingClientRect().top < 48);
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  addEventListener('modechange', update);
  update();
}
