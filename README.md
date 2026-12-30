# Max Hoden's portfolio

A portfolio site with working 3D models, plus a plain black and white version that
reads like a resume. The switch in the top right goes between them.

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints. Changes show up as you save.

## Change the words

Everything written on the site is in `src/content.js`: your intro, jobs, skills, and
project text. Both versions of the site read from it.
Words in [brackets] in the first two screens are printed in colour. Another internship is another
entry in `jobs`.

Corn Cobbler, the SO-101 arm, the can crusher, and the 1 lb robot have no write-up
yet. Fill in `sections` for each one (the tennis ball machine shows the format), and
the "on its way" line goes away.

## Add your CAD

Put STL files in `models/<project>/`. Each folder has a README with the file names it
expects, and `models/README.md` covers exporting. A project shows a stand-in model
until its files are there.

## Add a project

1. Add an entry to `projects` in `src/content.js`.
2. Copy a file in `projects/`, name it after the new `id`, and edit its title.
3. Add a model in `src/three/rigs/` and list it in `src/three/rigs/index.js` and in
   `look` at the top of `src/three/stage.js`.

## Put it online

```bash
npm run build
```

This writes the finished site to `dist/`. All links are relative, so it works on
GitHub Pages, Netlify, or any other static host.

## Good to know

- Visitors whose computer is set to reduce motion get simple mode first. The switch
  still works, and the site remembers their choice.
- Colours are in `src/styles/theme.css`. The intro, the spiral, and the models read them
  too. Each project's own colour is its `color` in `src/content.js`.
- The drifting ink behind the page is `src/washes.js`. `WASHES` sets each patch's colour,
  place, and size, `STRENGTH` fades them all, and `DARKEST` keeps text on them readable.
- `src/cursor.js` draws the dot and ring. They take the colour of the wash under them, and
  are left out on touch screens and for visitors who reduce motion.
- The first screen is the intro in `src/max-intro/`. `src/intro.js` picks its colours.
- `src/spiral.js` carries the intro's golden spiral on down the page. `stops` in
  `src/home.js` sets where its centre sits and how strong it is in each section.
- The greeting's changing letters load from Google Fonts. Without them it shows in a
  system font.
