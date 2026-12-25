import './styles/site.css';
import { setupMode, setupHeader, setupAnchors, mode } from './mode.js';
import { startGears } from './gears.js';
import { startRack } from './rack.js';

setupMode();
setupHeader();
setupAnchors();
startGears(document.querySelector('.gears'));
startRack();

// three.js is only fetched once the projects are about to scroll into view.
const stage = document.querySelector('.stage');
const load = async () => {
  try {
    const { mountStage } = await import('./three/stage.js');
    await mountStage(stage);
  } catch (error) {
    console.error(error);
    stage.classList.add('no-3d'); // names, summaries, and links still work
    dispatchEvent(new Event('scroll'));
  }
};
const watcher = new IntersectionObserver((entries) => {
  if (mode() !== 'full' || !entries.some((e) => e.isIntersecting)) return;
  watcher.disconnect();
  load();
}, { rootMargin: '150% 0px' });
watcher.observe(stage);
