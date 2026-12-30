// The first screen: Max's intro (src/max-intro) in the site's colours.
import { theme, mix } from './theme.js';

// Smallest square to largest, picked so each object stands out from its wall.
// The raised corners are the same colour, faded.
const WALLS = ['green', 'red', 'sage', 'orange', 'cobalt', 'sky', 'yellow', 'pink'];
// The letters use the same colours, a little deeper so they read on white.
const LETTERS = [['red', 0], ['orange', 0], ['apricot', 0.22], ['yellow', 0.26], ['sage', 0.3], ['green', 0], ['sky', 0.3], ['cobalt', 0]];

// The line under the greeting: its words bounce in like the letters, right after them.
function showTitle(hero, wait) {
  const line = hero.querySelector('p');
  hero.classList.add('is-on');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const texts = [];
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode);
  const words = [];
  for (const text of texts) {
    text.replaceWith(...text.data.split(/(\s+)/).filter(Boolean).map((part) => {
      if (!part.trim()) return part;
      const word = document.createElement('span');
      word.className = 'pop';
      word.textContent = part;
      words.push(word);
      return word;
    }));
  }
  words.forEach((word, i) => word.animate([
    { opacity: 0, transform: 'translateY(.8em) scale(.4)' },
    { opacity: 1, transform: 'translateY(-.12em) scale(1.06)', offset: 0.6 },
    { opacity: 1, transform: 'none' },
  ], { duration: 420, delay: wait + i * 60, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
}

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
      await hero.intro.ready;
      showTitle(hero, words.dataset.text.length * 55);
    } catch (error) {
      console.error(error);
      if (!words.childElementCount) words.textContent = words.dataset.text;
      showTitle(hero, 0);
      onDrawn();
    }
  };
  addEventListener('modechange', begin); // simple mode never loads it
  begin();
}
