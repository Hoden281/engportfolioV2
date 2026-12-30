import './styles/site.css';
import { setupMode, setupHeader } from './mode.js';
import { startSpiral } from './spiral.js';
import { startRack } from './rack.js';

setupMode();
setupHeader();
startSpiral(document.querySelector('.spiral'), {
  from: 6,
  stops: (tall) => [
    { at: () => 0, x: tall ? 0.5 : 0.655, y: tall ? 0.6 : 0.52, ink: 0.45, hole: tall ? 90 : 240 },
    { at: () => Infinity, x: 0.8, y: 0.6, ink: 0.3 },
  ],
});
startRack();

import('./three/viewer.js')
  .then(({ mountViewer }) => mountViewer(document.querySelector('.project')))
  .catch((error) => {
    console.error(error);
    document.querySelector('.bench').classList.add('no-3d');
  });
