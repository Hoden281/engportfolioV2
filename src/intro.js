// The first screen: Max's intro (src/max-intro) in the site's colours.
import { theme, mix } from './theme.js';

// Smallest square to largest, picked so each object stands out from its wall.
// The raised corners are the same colour, faded.
const WALLS = ['green', 'red', 'sage', 'orange', 'cobalt', 'sky', 'yellow', 'pink'];
// The letters use the same colours, a little deeper so they read on white.
const LETTERS = [['red', 0], ['orange', 0], ['apricot', 0.22], ['yellow', 0.26], ['sage', 0.3], ['green', 0], ['sky', 0.3], ['cobalt', 0]];

export function startIntro(hero, onDrawn) {
  const words = hero.querySelector('.max-greeting');
  const stage = hero.querySelector('.intro-stage');
  let begun = false;
  const begin = async () => {
    if (begun || document.documentElement.dataset.mode !== 'full') return;
    begun = true;
    try {
      const { maxIntro } = await import('./max-intro/intro.js');
      hero.intro = maxIntro({ // kept for tests and for poking at from the console
        greeting: words,
        text: words.dataset.text,
        spiral: stage,
        letters: LETTERS.map(([name, deeper]) => mix(theme[name], theme.ink, deeper)),
        squares: WALLS.map((name) => [theme[name], mix(theme[name], theme.paper, 0.4)]),
        onDrawn,
      });
    } catch (error) {
      console.error(error);
      if (!words.childElementCount) words.textContent = words.dataset.text;
      onDrawn();
    }
  };
  addEventListener('modechange', begin); // simple mode never loads it
  begin();
}
