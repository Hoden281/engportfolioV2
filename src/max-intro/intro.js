/* The whole intro in one call: the greeting leads, the golden spiral follows.

   import { maxIntro } from './intro.js';
   const intro = maxIntro({ greeting: h1Element, spiral: divElement });
   intro.replay();   // play again from the start
   intro.dispose();  // call this when the elements are removed from the page

   Browser only: call it after the elements exist, never during server rendering. */
import { goldenSpiral } from './golden-spiral.js';
import { greeting } from './greeting.js';

export function maxIntro({ greeting: words, spiral: stage, text = 'Hello, I am Max', delay = 200, lead = 650, letters, squares: walls, onDrawn }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const hello = greeting(words, { text, colours: letters });
  const squares = goldenSpiral(stage, { stagger: delay, autoplay: false, colours: walls, onDrawn });
  let gone = false;
  const replay = () => { if (!gone) { hello.replay(); squares.replay(lead); } };
  hello.ready.then(() => {
    if (gone) return;
    if (calm.matches) { hello.replay(); squares.seek(16000); } else replay(); // reduced motion: show the finished picture
  });
  return { ready: hello.ready, replay, seek: squares.seek, dispose() { gone = true; hello.dispose(); squares.dispose(); } };
}
