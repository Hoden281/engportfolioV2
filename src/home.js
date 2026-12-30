import './styles/site.css';
import { setupMode, setupHeader, setupAnchors, mode } from './mode.js';
import { startWashes } from './washes.js';
import { startCursor } from './cursor.js';
import { startSpiral } from './spiral.js';
import { startIntro } from './intro.js';

setupMode();
setupHeader();
setupAnchors();

const $ = (selector) => document.querySelector(selector);
const top = (selector) => () => $(selector).getBoundingClientRect().top + scrollY;
startCursor($('.cursor'), startWashes($('.washes')));
const spiral = startSpiral($('.spiral'), {
  slot: $('.max-spiral'),
  stage: $('.intro-stage'),
  stops: (tall) => [
    { at: () => 0, ink: 1 }, // the eye stays where the intro put it
    tall ? { at: top('.say'), x: 0.56, y: 0.74, ink: 0.95 } : { at: top('.say'), x: 0.76, y: 0.55, ink: 0.95 },
    tall ? { at: top('.stage'), x: 0.5, y: 0.57, ink: 0.6, hole: 110 } : { at: top('.stage'), x: 0.5, y: 0.54, ink: 0.7, hole: 250 },
    { at: top('.xp'), x: 0.82, y: 0.5, ink: 0.42 },
    { at: () => Infinity, x: 0.8, y: 0.62, ink: 0.5 },
  ],
});
startIntro($('.hero'), spiral.extend);

// three.js is only fetched once the projects are about to scroll into view.
const stage = document.querySelector('.stage');
const load = async () => {
  try {
    const { mountStage } = await import('./three/stage.js');
    await mountStage(stage);
  } catch (error) {
    console.error(error);
    stage.classList.add('no-3d'); // names, summaries, and links still work
  }
};
const watcher = new IntersectionObserver((entries) => {
  if (mode() !== 'full' || !entries.some((e) => e.isIntersecting)) return;
  watcher.disconnect();
  load();
}, { rootMargin: '150% 0px' });
watcher.observe(stage);
