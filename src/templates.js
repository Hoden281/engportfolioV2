// Turns content.js into HTML at build time (see vite.config.js), so the text is
// in the page before any script runs.
import { profile, education, jobs, activities, experienceIntro, skills, projects } from './content.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const list = (points, attrs = '') => `<ul${attrs}>${points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;

const contact = () => [
  `<a href="${profile.linkedin}">LinkedIn</a>`,
  profile.email && `<a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>`,
].filter(Boolean).join(' ');

const modeSwitch = `
  <button class="switch" type="button" data-mode-toggle aria-pressed="false">
    <span class="switch-track" aria-hidden="true"><span class="switch-lever"></span></span>
    <span class="switch-label">Simple mode</span>
  </button>`;

const header = (home, links) => `
  <header class="pendant">
    <nav aria-label="Main">
      <a class="pendant-name" href="${home}">${esc(profile.name)}</a>
      ${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}
    </nav>
    ${modeSwitch}
  </header>`;

const footer = () => `
  <footer class="foot">
    <p>${esc(profile.name)}</p>
    <p class="foot-links">${contact()}</p>
  </footer>`;

// One line of the experience table: when, what and where, details.
const xpRow = ({ when, title, where, points }) => `
  <article class="xp-row">
    <p class="xp-when">${esc(when)}</p>
    <div class="xp-what"><h3>${esc(title)}</h3><p>${esc(where)}</p></div>
    ${points ? list(points) : ''}
  </article>`;

// The ink washes, the spiral over them, and the ring that follows the cursor.
const backdrop = `
  <div class="washes" aria-hidden="true"><canvas></canvas></div>
  <canvas class="spiral" aria-hidden="true"></canvas>
  <canvas class="cursor" aria-hidden="true"></canvas>`;

/* ---------- home ---------- */

const bay = (p) => `
  <li class="bay" data-project="${p.id}" data-color="${p.color}" style="--accent: var(--${p.color})">
    <h3>${esc(p.name)}</h3>
    <p>${esc(p.summary)}</p>
    <a class="button" href="./projects/${p.id}.html" aria-label="View more details about ${esc(p.name)}">View more details</a>
    <p class="standin" data-standin="${p.id}">Stand-in model until the CAD is ready.</p>
  </li>`;

const fullHome = () => `
  <main class="full">
    <section class="hero" id="top">
      <h1 class="max-greeting"></h1>
      <p>${esc(profile.title)}</p>
      <div class="max-spiral"><div class="intro-stage"></div></div>
    </section>

    <section class="say">
      <p>${profile.statement.map((s) => `<span>${esc(s)}</span>`).join(' ')}</p>
    </section>

    <section class="stage" id="projects" aria-labelledby="projects-title">
      <div class="stage-head">
        <h2 id="projects-title">Projects</h2>
        <p>
          <span class="for-mouse">Hover over one to run it, then drag it to turn it.</span>
          <span class="for-tap">Tap one to run it, then drag it to turn it.</span>
        </p>
      </div>
      <canvas class="stage-canvas" aria-hidden="true"></canvas>
      <ol class="bays">${projects.map(bay).join('')}</ol>
    </section>

    <div class="slab">
      <section class="xp" id="experience">
        <div class="xp-head"><h2>Experience</h2><p>${esc(experienceIntro)}</p></div>
        ${[...jobs, ...activities].map((e) => xpRow({ when: e.when, title: e.role, where: e.org, points: e.points })).join('')}
        ${xpRow({ when: education.when, title: education.degree, where: `Iowa State University, ${education.place}` })}
        <dl class="chips">${skills.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><ul>${v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></dd></div>`).join('')}</dl>
      </section>
      ${footer()}
    </div>
  </main>`;

const row = (left, right) => `<div class="cv-row"><span>${left}</span>${right ? `<span>${right}</span>` : ''}</div>`;

const simpleHome = () => `
  <main class="simple cv">
    <header class="cv-head">
      <h1>${esc(profile.name)}</h1>
      <p>${esc(profile.title)}</p>
      <p>${contact()}</p>
    </header>

    <section>
      <h2>Education</h2>
      ${row(esc(education.school), esc(education.when))}
      ${row(`${esc(education.degree)}; ${esc(education.place)}`, `GPA: ${esc(education.gpa)}`)}
    </section>

    <section data-anchor="experience">
      <h2>Professional Experience</h2>
      ${jobs.map((j) => `${row(`<strong>${esc(j.org)}</strong>`, esc(j.when))}<p><em>${esc(j.role)}</em></p>${list(j.points)}`).join('')}
    </section>

    <section data-anchor="projects">
      <h2>Projects</h2>
      ${projects.map((p) => `${row(`<a href="./projects/${p.id}.html">${esc(p.name)}</a>`, esc(p.when))}<p>${esc(p.intro)}</p>${p.sections.some((s) => s.points) ? list(p.sections.flatMap((s) => s.points ?? [])) : ''}`).join('')}
    </section>

    <section>
      <h2>Activities</h2>
      ${activities.map((j) => `${row(`<strong>${esc(j.org)}</strong>`, esc(j.when))}<p><em>${esc(j.role)}</em></p>${list(j.points)}`).join('')}
    </section>

    <section>
      <h2>Skills</h2>
      <ul>${skills.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v.join(', '))}</li>`).join('')}</ul>
    </section>
  </main>`;

export const homePage = () => `
  ${backdrop}
  ${header('#top', [['#projects', 'Projects'], ['#experience', 'Experience']])}
  ${fullHome()}
  ${simpleHome()}`;

/* ---------- project pages ---------- */

export const projectPage = (id) => {
  const i = projects.findIndex((p) => p.id === id);
  if (i < 0) throw new Error(`projects/${id}.html has no matching project in src/content.js`);
  const p = projects[i];
  const next = projects[(i + 1) % projects.length];
  const sections = p.sections.length
    ? p.sections.map((s) => `
        <article class="entry">
          <header><h2>${esc(s.title)}</h2></header>
          ${s.points ? list(s.points) : `<p>${esc(s.text)}</p>`}
        </article>`).join('')
    : `<article class="entry">
          <header><h2>Write-up</h2></header>
          <p>The full write-up for this one is on its way.</p>
        </article>`;
  return `
  ${backdrop}
  ${header('../index.html', [['../index.html#projects', 'Projects'], ['../index.html#experience', 'Experience']])}
  <main class="project" data-project="${p.id}" data-color="${p.color}" style="--accent: var(--${p.color})">
    <section class="bench">
      <div class="bench-text">
        <h1>${esc(p.name)}</h1>
        ${p.when ? `<p class="when">${esc(p.when)}</p>` : ''}
        <p class="bench-intro">${esc(p.intro)}</p>
      </div>
      <div class="viewer">
        <canvas class="viewer-canvas" tabindex="0" role="img" aria-label="3D model of ${esc(p.name)}. Drag or use the arrow keys to turn it."></canvas>
      </div>
      <div class="controls">
        <button class="button" type="button" data-run>${esc(p.action)}</button>
        <label class="explode">Pull it apart <input type="range" min="0" max="1" step="0.01" value="0" data-explode></label>
        <p class="controls-hint">Drag the model to turn it. <span data-standin="${p.id}">This is a stand-in until the CAD is ready.</span></p>
      </div>
    </section>
    <div class="slab">
      <div class="block">
        ${sections}
        <p class="next"><a href="./${next.id}.html">Next project: ${esc(next.name)}</a></p>
      </div>
      ${footer()}
    </div>
  </main>`;
};

export const describe = (id) => projects.find((p) => p.id === id);
