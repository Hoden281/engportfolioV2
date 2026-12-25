import './styles/site.css';
import { setupMode, setupHeader } from './mode.js';
import { startGears } from './gears.js';
import { startRack } from './rack.js';

setupMode();
setupHeader();
startGears(document.querySelector('.gears'));
startRack();

import('./three/viewer.js')
  .then(({ mountViewer }) => mountViewer(document.querySelector('.project')))
  .catch((error) => {
    console.error(error);
    document.querySelector('.bench').classList.add('no-3d');
  });
