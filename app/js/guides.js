import { el, pageHead } from './ui.js';
import { choice } from './field.js';
import { locate, pageById } from './site-map.mjs';

const guidePaths = {
  kidney: {
    name: 'Kidney to aquaporin',
    cover: 'kidney',
    subtitle: 'Follow water channels through eleven views, from an entire body to a carbon atom.',
    steps: [
      ['body/male', 'Whole body', 'Start with the male Visible Human reference model from HuBMAP.'],
      [
        'body/male/VH_M_urinary_system',
        'Urinary system',
        'Same model. The selected group is a branch of the reference anatomy.',
      ],
      ['body/male/VH_M_kidney', 'Kidney', 'Same model. Inspect the two kidneys before switching specimens.'],
      [
        'scan/kidney-s-20-28-whole',
        'Whole kidney · 400 µm',
        'New donor S-20-28. Each step along an axis spans 400 µm in this HiP-CT volume.',
      ],
      [
        'scan/kidney-s-20-28-voi04-10um',
        'Regional scan · 10 µm',
        'Same donor. The exact position of this region in the whole scan remains unverified.',
      ],
      [
        'scan/kidney-s-20-28-voi04-2.5um',
        'Fine detail · 2.5 µm',
        'Same data grid. The smaller piece is located inside the previous scan.',
      ],
      [
        'tissue/2d-ftu-kidney-cortical-collecting-duct',
        'Collecting duct',
        'Switch to an expert illustration. Its cells have no assigned positions in the scan.',
      ],
      [
        'tissue/2d-ftu-kidney-cortical-collecting-duct/Cortical_Collecting_Duct_Principal_Cell',
        'Principal cell',
        'Same drawing. The HRA marker table lists AQP2 as a predicted marker, a guide to this cell type.',
      ],
      [
        'microscope/kidney',
        'AQP2 staining',
        'Separate kidney tissue. HPA046834 supplies staining evidence without assigning a cell identity to individual pixels.',
      ],
      ['molecule/4NEF', 'Aquaporin 2', 'New experiment. PDB 4NEF models human AQP2 produced in yeast.'],
      [
        'molecule/4NEF/494',
        'One carbon atom',
        'Same structure. Atom 494 is the alpha carbon of asparagine 68 on chain A. The atom inspector lists its coordinates.',
      ],
    ],
    quiz: [
      'Which pair has a verified spatial relationship?',
      ['Kidney model to CT', '10 µm region to 2.5 µm piece', 'Principal cell drawing to slide'],
      1,
      'The two pieces are levels of the same regional scan. Their positions are known.',
      '../data/catalog/scans.json',
    ],
  },
  pancreas: {
    name: 'Pancreas to insulin',
    cover: 'pancreas',
    subtitle: 'Find a β cell, compare its granules and inspect an insulin crystal structure.',
    steps: [
      ['body/female', 'Whole body', 'Begin with the female Visible Human reference model from HuBMAP.'],
      [
        'body/female/VH_F_pancreas',
        'Pancreas',
        'Same model. Select a part or orbit the pancreas to explore its shape.',
      ],
      [
        'radiology/ct/pancreas',
        'Pancreas in CT',
        'Independent scan. The orange segmentation comes from case s0768. Change plane to explore the region.',
      ],
      [
        'tissue/2d-ftu-pancreas-endocrine-pancreas/Pancreatic_B_Cell',
        'Pancreatic β cell',
        'Expert illustration from the HRA. The highlighted cell type has no coordinate match to the CT.',
      ],
      [
        'microscope/pancreas',
        'Insulin staining',
        'Separate section. Look at the distribution of staining with antibody HPA004932.',
      ],
      [
        'microscope/islet',
        'Secretory granules',
        'Separate published specimens. In panel c, the authors identify β-cell granules in electron micrographs and elemental maps.',
      ],
      [
        'molecule/3I40',
        'Insulin',
        'New experiment. X-ray diffraction of engineered human insulin underlies this model.',
      ],
      [
        'molecule/3I40/2',
        'One carbon atom',
        'Same structure. Serial 2 is the alpha carbon of glycine 1 in chain A. Try measuring its distance to serial 1.',
      ],
    ],
    quiz: [
      'Which step shows granules by electron microscopy?',
      ['The INS stain', 'The CT mask', 'Panel c of the islet figure'],
      2,
      'The authors identified cell types using granule morphology and elemental maps.',
      'https://doi.org/10.1038/s41467-020-16287-5',
    ],
  },
  blood: {
    name: 'Hemoglobin and iron',
    cover: 'hbb',
    subtitle: 'Move from a bone marrow stain to the iron in a heme group.',
    steps: [
      ['microscope/hbb', 'Bone marrow', 'Human Protein Atlas tissue stained with antibody HPA043234 against HBB.'],
      [
        'molecule/4HHB',
        'Hemoglobin',
        'Independent crystal structure. HBB connects the stain to a subunit of this protein.',
      ],
      [
        'molecule/4HHB/4475',
        'Iron in heme',
        'Same structure. Find the iron atom in heme 148, chain B, with serial number 4475.',
      ],
    ],
    quiz: [
      'What identifies the iron atom in this example?',
      ['4HHB, serial 4475', '3I40, serial 2', '4NEF, serial 494'],
      0,
      'The HETATM record gives element Fe in HEM B 148.',
      '../data/molecule/4HHB.pdb',
    ],
  },
};
const ext = (text, href) => el('a', { text, href, target: '_blank', rel: 'noopener' });
const btn = (text, onclick, accent = false) =>
  el('button', { class: 'btn' + (accent ? ' accent' : ''), text, onclick });
const set = (key, v) => localStorage.setItem('atlas.' + key, JSON.stringify(v));
function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('atlas.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
const saveKey = 'presentation.v1';
// Only addresses of this atlas, with their settings. A lesson can never lead to another site.
const valid = (path) =>
  typeof path === 'string' &&
  path.length < 16384 &&
  /^(explore|organ|lab|reference|anatomy|sections|body|scan|tissue|cell|molecule|microscope|radiology|physiology|compare|research)(\/[-a-zA-Z0-9._,%@]+)*(\?[-a-zA-Z0-9._,%@=&+~*:]*)?$/.test(
    path,
  );
const steps = (list) =>
  list
    .filter((s) => Array.isArray(s) && valid(s[0]) && typeof s[1] === 'string')
    .slice(0, 50)
    .map(([path, title, note]) => [path, title.slice(0, 90), ...(typeof note === 'string' && note ? [note.slice(0, 600)] : [])]);
function deck() {
  const saved = get(saveKey, null);
  return Array.isArray(saved)
    ? steps(saved)
    : [
        ['body/bp3d', 'BodyParts3D'],
        ['radiology/ct/liver', 'Liver in CT'],
        ['tissue/2d-ftu-liver-liver-lobule', 'Illustrated liver lobule'],
        ['microscope/em/mito', 'Independent HeLa sample'],
        ['molecule/4HHB/4431', 'Iron in 4HHB'],
      ];
}
function currentPath() {
  return location.hash.slice(2);
}
// A lesson travels inside its link, so it needs no account and no server.
const pack = (lesson) => {
  const bytes = new TextEncoder().encode(JSON.stringify([1, lesson.name, lesson.steps]));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const lessonLink = (lesson) => '#/present/lesson/' + pack(lesson);
export function readLesson(code) {
  try {
    const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const [version, name, list] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    const good = version === 1 && Array.isArray(list) ? steps(list) : [];
    return good.length ? { name: String(name || 'Lesson').slice(0, 90), steps: good } : null;
  } catch {
    return null;
  }
}
export function addStep(step) {
  const d = deck();
  if (d.some((s) => s[0] === step[0])) return 'Already in presentation';
  if (d.length >= 50) return 'Presentation full · 50 views';
  const [good] = steps([step]);
  if (!good) return 'Open an atlas view first';
  set(saveKey, [...d, good]);
  return 'Added to presentation';
}
let session = null,
  timer,
  context;
function stop() {
  session = null;
  clearTimeout(timer);
  delete document.body.dataset.guide;
  document.querySelector('#sequence')?.remove();
  document.querySelector('#mini-guide')?.remove();
}
export function leaveSequence() {
  stop();
}
function play(source, index = 0, auto = false) {
  stop();
  context.tourEnd();
  if (!source.steps.length) return;
  session = { ...source, index, auto };
  document.body.dataset.guide = source.name;
  showStep();
}
function showStep() {
  clearTimeout(timer);
  const { index, steps, name, auto, id } = session;
  const [path, title, caption] = steps[index];
  const target = '#/' + path;
  const root =
    document.querySelector('#sequence') || el('section', { id: 'sequence', 'aria-label': 'Current step' });
  const mini = document.querySelector('#mini-guide') || el('button', { id: 'mini-guide', hidden: true });
  mini.textContent = 'Show step ' + (index + 1);
  mini.onclick = () => {
    mini.hidden = true;
    root.hidden = false;
  };
  const minimize = btn('−', () => {
    mini.hidden = false;
    root.hidden = true;
  });
  minimize.setAttribute('aria-label', 'Minimize step');
  const jump = choice(
    'Go to step',
    steps.map((s, i) => [i, i + 1 + ' / ' + steps.length + '   ' + s[1]]),
    index,
    (i) => {
      session.index = +i;
      showStep();
    },
  );
  // Discrete steps are associations except where the source records a registration.
  // Use a separate control so wheel/pinch in a specimen remains ordinary local zoom.
  let rail = null;
  if (id) {
    const position = el('input', {
      type: 'range',
      min: 1,
      max: steps.length,
      value: index + 1,
      'aria-label': 'Zoom through the journey',
      'aria-valuetext': title,
    });
    const preview = el('output', { text: 'Step ' + (index + 1) + ' of ' + steps.length });
    position.oninput = () => {
      const text = steps[+position.value - 1][1];
      position.setAttribute('aria-valuetext', text);
      preview.textContent = text;
    };
    position.onchange = () => {
      if (session) {
        session.index = +position.value - 1;
        showStep();
      }
    };
    position.onwheel = (e) => {
      e.preventDefault();
      if (!session || Math.abs(e.deltaY) < 3 || performance.now() - (session.wheel || -500) < 450) return;
      const target = Math.max(0, Math.min(steps.length - 1, session.index + Math.sign(e.deltaY)));
      if (target !== session.index) {
        session.index = target;
        session.wheel = performance.now();
        showStep();
      }
    };
    rail = el(
      'div',
      { class: 'scale-track', title: 'Scroll or drag to change steps. Each stop names its evidence.' },
      position,
      preview,
    );
  }
  const prev = btn('Previous', () => {
    session.index--;
    showStep();
  });
  prev.disabled = index === 0;
  const go = () => {
    if (index === steps.length - 1) {
      if (auto) {
        session.index = 0;
        showStep();
        return;
      }
      stop();
      if (id) location.hash = '#/learn/' + id + '/quiz';
      else location.hash = '#/present';
      return;
    }
    session.index++;
    showStep();
  };
  const step = btn(index === steps.length - 1 ? (auto ? 'Restart' : id ? 'Quiz' : 'Finish') : 'Next', go, true);
  const actions = el('div', { class: 'tools' }, prev, step, btn('End', stop));
  if (!id)
    actions.append(
      btn(auto ? 'Pause' : 'Auto', () => {
        session.auto = !auto;
        showStep();
      }),
    );
  root.replaceChildren(
    el(
      'div',
      { class: 'step-main' },
      el('small', { class: 'kicker', text: name }),
      jump,
      rail,
      caption ? el('p', { text: caption }) : null,
    ),
    actions,
    minimize,
  );
  if (!root.isConnected) document.body.append(root, mini);
  if (id) {
    set('progress.' + id, index);
    const source = path.split('/')[0];
    const label = {
      body: 'HuBMAP · CC BY 4.0',
      scan: 'ESRF · CC BY 4.0',
      tissue: 'HRA · CC BY 4.0',
      molecule: 'RCSB PDB · CC0',
      radiology: 'TotalSegmentator · CC BY 4.0',
      microscope: path.endsWith('islet') ? 'de Boer et al. · CC BY 4.0' : 'HPA · CC BY 4.0',
    }[source];
    root.querySelector('.kicker').textContent = name + '   /   ' + label;
  }
  if (location.hash !== target) location.hash = target;
  if (context.state.level === 'body' && path.startsWith('body/') && path.split('/').length === 2)
    context.getBody()?.resetView(0);
  if (auto) timer = setTimeout(go, Number(localStorage.getItem('atlas.interval') || 12) * 1000);
}
export function syncGuide() {
  if (!session) return;
  const [expected] = session.steps[session.index];
  // Turning a cut or picking a part changes the settings behind the question mark, not the step.
  if (currentPath().split('?')[0] !== expected.split('?')[0]) stop();
}
export function guideStart(id = 'kidney', index = 0) {
  if (!Object.hasOwn(guidePaths, id)) return;
  const source = guidePaths[id];
  play({ ...source, id }, Math.min(Math.max(index, 0), source.steps.length - 1));
}
export function setupGuides(ctx) {
  context = ctx;
  document.addEventListener('keydown', (e) => {
    if (
      !session ||
      e.defaultPrevented ||
      e.target.matches('input,select,textarea,canvas,button') ||
      document.querySelector('dialog[open]')
    )
      return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      stop();
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      document.querySelectorAll('#sequence .tools button')[e.key === 'ArrowLeft' ? 0 : 1]?.click();
  });
}
export function saveCurrent() {
  const snapshot = {};
  document
    .querySelector('#regional')
    ?.contentWindow.dispatchEvent(new CustomEvent('atlas-view', { detail: snapshot }));
  const path = snapshot.url ? new URL(snapshot.url).hash.slice(2) : currentPath();
  if (!valid(path)) return 'Open an atlas view first';
  const d = deck();
  if (d.some((s) => s[0] === path)) return 'Already in presentation';
  if (d.length >= 50) return 'Presentation full · 50 views';
  const name =
    snapshot.name ||
    document.querySelector('.view:not([hidden]) .right .title, .view:not([hidden]) h1')?.textContent ||
    path.split('/').pop().replaceAll('_', ' ');
  d.push([path, name]);
  set(saveKey, d);
  return 'Added to presentation';
}
// The page a saved address belongs to, in the words of the menu.
const pageName = (path) => {
  const parts = path.split('/');
  return pageById.get(locate(parts[0], parts))?.title || 'Open view';
};
export function present(root, parts) {
  const d = deck();
  if (parts[1] === 'lesson') return openLesson(root, parts[2], d);
  if (parts[1] === 'play' && d.length) {
    play({ steps: d, name: 'Presentation' });
    return;
  }
  const run = btn('Present', () => play({ steps: d, name: 'Presentation' }), true);
  run.disabled = !d.length;
  const interval = choice(
    'Seconds per view',
    [6, 12, 20, 40, 60].map((n) => [n, n + ' s per view']),
    localStorage.getItem('atlas.interval') || 12,
    (v) => localStorage.setItem('atlas.interval', v),
  );
  const reset = () => {
    set(saveKey, d);
    root.replaceChildren();
    present(root, []);
  };
  root.append(
    pageHead(
      'Presentation',
      [
        'Your own sequence of views, saved in this browser. To add one, open any page and choose All views, then ',
        el('b', { text: 'Add view to presentation' }),
        '. Settings that are not part of a page address start fresh.',
      ],
      interval,
      run,
    ),
    lessonTools(d),
  );
  if (!d.length) root.append(el('a', { class: 'btn', href: '#/body', text: 'Explore the body' }));
  d.forEach(([path, title], i) => {
    const input = el('input', {
      type: 'text',
      value: title,
      maxlength: 90,
      'aria-label': 'Name of step ' + (i + 1),
      onchange: (e) => {
        d[i][1] = e.target.value.trim() || title;
        set(saveKey, d);
      },
    });
    const move = (by) => {
      const other = d.splice(i, 1);
      d.splice(i + by, 0, ...other);
      reset();
    };
    const up = btn('↑', () => move(-1)),
      down = btn('↓', () => move(1));
    up.disabled = i === 0;
    down.disabled = i === d.length - 1;
    up.setAttribute('aria-label', 'Move up');
    down.setAttribute('aria-label', 'Move down');
    const note = el('textarea', {
      rows: 2,
      maxlength: 600,
      placeholder: 'What to say here',
      'aria-label': 'Note for step ' + (i + 1),
      onchange: (e) => {
        d[i] = [d[i][0], d[i][1], ...(e.target.value.trim() ? [e.target.value.trim()] : [])];
        set(saveKey, d);
      },
    });
    note.value = d[i][2] || '';
    root.append(
      el(
        'div',
        { class: 'deck-row' },
        el('span', { text: String(i + 1) }),
        el('div', { class: 'deck-words' }, input, note),
        el('a', { href: '#/' + path }, pageName(path), el('small', { text: path })),
        el(
          'div',
          { class: 'tools' },
          up,
          down,
          btn('Remove', () => {
            d.splice(i, 1);
            reset();
          }),
        ),
      ),
    );
  });
}
// Sharing a sequence: a link that holds the whole lesson, or a file.
function lessonTools(d) {
  const status = el('span', { role: 'status' });
  const name = el('input', { type: 'text', maxlength: 90, value: get('lesson.name', ''), placeholder: 'Name of the lesson', 'aria-label': 'Name of the lesson', onchange: (e) => set('lesson.name', e.target.value.trim()) });
  const lesson = () => ({ name: name.value.trim() || 'Lesson', steps: d });
  const share = btn('Copy lesson link', async () => {
    const link = location.href.split('#')[0] + lessonLink(lesson());
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Copied. Anyone with the link can open the lesson.';
    } catch {
      status.textContent = 'This browser did not allow copying. Save the lesson as a file instead.';
    }
  });
  const save = btn('Save as file', () => {
    const { name, steps } = lesson();
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ humanAtlasLesson: 1, name, steps }, null, 1)], { type: 'application/json' })), download: 'human-atlas-lesson.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const file = el('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: '',
    onchange: async () => {
      try {
        const read = JSON.parse(await file.files[0].text()),
          good = read.humanAtlasLesson === 1 && Array.isArray(read.steps) ? steps(read.steps) : [];
        if (!good.length) throw Error();
        location.hash = lessonLink({ name: String(read.name || 'Lesson'), steps: good }).slice(1);
      } catch {
        status.textContent = 'This file holds no lesson of the atlas.';
      }
    },
  });
  share.disabled = save.disabled = !d.length;
  return el('div', { class: 'deck-share' }, name, share, save, btn('Open a file', () => file.click()), file, status);
}
// A lesson from a link is shown first. It replaces nothing until that is asked for.
function openLesson(root, code, d) {
  const lesson = readLesson(code || '');
  if (!lesson) {
    root.append(pageHead('This lesson link is not complete', 'Copy the whole link again, from its first to its last character.', el('a', { class: 'btn', href: '#/present', text: 'Your presentation' })));
    return;
  }
  const keepIt = btn('Copy into my presentation', () => {
    const known = new Set(d.map((s) => s[0]));
    set(saveKey, [...d, ...lesson.steps.filter((s) => !known.has(s[0]))].slice(0, 50));
    location.hash = '#/present';
  });
  root.append(
    pageHead(lesson.name, 'A lesson of ' + lesson.steps.length + ' views.', keepIt, btn('Start', () => play({ steps: lesson.steps, name: lesson.name }), true)),
    el('ol', { class: 'lesson-steps' }, ...lesson.steps.map(([path, title, note]) => el('li', {}, el('a', { href: '#/' + path }, el('b', { text: title })), note ? el('p', { text: note }) : null))),
  );
}
export function learn(root, parts) {
  const id = Object.hasOwn(guidePaths, parts[1]) ? parts[1] : 'kidney';
  const path = guidePaths[id];
  const screen = el('div', { class: 'field-guide' });
  const photo = el(
    'figure',
    {},
    el('img', {
      src: '../data/field/' + path.cover + '.jpg',
      alt: 'Immunohistochemistry · ' + context.data.field.slides[path.cover].marker,
    }),
    el(
      'figcaption',
      {},
      ext('Human Protein Atlas · Uhlén et al. · CC BY 4.0', context.data.field.slides[path.cover].image),
    ),
  );
  const copy = el('article', {}, el('h1', { text: path.name }), el('p', { text: path.subtitle }));
  if (parts[2] === 'quiz') {
    const [q, opts, correct, why, url] = path.quiz;
    const feedback = el('p', { role: 'status' });
    copy.append(
      el('h2', { text: q }),
      ...opts.map((a, i) =>
        btn(a, () => {
          feedback.replaceChildren(
            i === correct ? 'Correct. ' + why + ' ' : 'Try again. ',
            ext('Check the evidence', url),
          );
        }),
      ),
      feedback,
    );
  }
  const options = el(
    'div',
    { class: 'tools' },
    btn('Start · ' + path.steps.length + ' views', () => guideStart(id), true),
  );
  const saved = get('progress.' + id, 0);
  if (saved > 0 && saved < path.steps.length)
    options.append(btn('Resume at view ' + (saved + 1), () => guideStart(id, saved)));
  if (parts[2] !== 'quiz') options.append(el('a', { class: 'btn', href: '#/learn/' + id + '/quiz', text: 'Quiz' }));
  copy.append(
    options,
    el('p', {
      class: 'boundary',
      text: 'Each step identifies its source. These examples span independent specimens and experiments.',
    }),
  );
  const menu = el('nav', { class: 'guide-menu', 'aria-label': 'Guided paths' });
  for (const [key, value] of Object.entries(guidePaths))
    menu.append(el('a', { class: id === key ? 'active' : '', href: '#/learn/' + key, text: value.name }));
  const tour = btn('Play the kidney journey in 3D', () => document.querySelector('#btn-tour').click());
  tour.title = 'Nine to eleven steps from the body to a molecule. Each step names the source of its link.';
  menu.append(tour);
  screen.append(menu, copy, photo);
  root.append(screen);
}
export async function research(root, data, signal) {
  const form = el('input', {
    type: 'search',
    'aria-label': 'Filter scientific records',
    placeholder: 'Search sources',
  });
  const results = el('div', { class: 'records' });
  root.append(
    pageHead(
      'Sources and files',
      'Every data source in the atlas with its license, what was changed and where to find the original.',
      form,
    ),
    el(
      'nav',
      { class: 'file-links', 'aria-label': 'Data files' },
      ...[
        ['Anatomical tables', 'data/catalog/reference.json'],
        ['Claim checks', 'data/catalog/evidence.json'],
        ['Regional model', 'data/catalog/regional.json'],
        ['Visible Human CT', 'data/catalog/sections.json'],
        ['Volume, slide and ECG records', 'data/catalog/field.json'],
        ['Geometry detail', 'data/catalog/detail.json'],
        ['Coordinates', 'data/catalog/molecule-files.json'],
        ['Marker evidence', 'data/catalog/journey.json'],
        ['Provenance', 'data/PROVENANCE.md'],
        ['Attribution', 'ATTRIBUTION.md'],
      ].map(([label, path]) => ext(label, '../' + path)),
    ),
    results,
  );
  const records = [
    [
      'HuBMAP · anatomy, cell types and markers',
      'CC BY 4.0',
      '37 tables and five relationship crosswalks in HRA v2.6. Inspect the original record, its identifiers and associated references.',
      'https://humanatlas.io/asctb-tables',
      '#/reference',
    ],
    [
      'Visible Human CT · University of Iowa and NLM',
      'CC0 1.0',
      '1,734 axial sections of the female donor and 1,245 of the male donor. Cross-plane views use reduced display grids.',
      'https://doi.org/10.7910/DVN/3JDZCT',
      '#/sections/F/chest',
    ],
    [
      'Z-Anatomy · open regional model',
      'CC BY-SA 4.0',
      'Filtered 2026 release. Separate coordinates, decimated meshes and left upper limb attachment markers.',
      'https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97',
      '#/anatomy',
    ],
    [
      'Musi · Live Anatomy Atlas',
      'GPL-3.0-or-later',
      'Modified standalone viewer with 273 study profiles, maps and quizzes. All teaching entries remain drafts.',
      'https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e',
      '#/anatomy/biceps-brachii',
    ],
  ];
  for (const [key, it] of Object.entries({ ...data.field.slides, ...data.field.volumes, ecg: data.field.ecg })) {
    const file = data.field.files[it.file];
    const href =
      '#/' + (key === 'ecg' ? 'physiology' : ['ct', 'mr'].includes(key) ? 'radiology' : 'microscope') + '/' + key;
    records.push([it.title + ' · ' + it.source, it.license, file.operation, it.url, href, file]);
  }
  for (const [key, f] of Object.entries(data.moleculeFiles.files))
    records.push([
      key + ' · ' + data.molecules.items.find((x) => x.id === key)?.name,
      'CC0',
      'Deposited coordinates · RCSB PDB',
      f.from,
      '#/molecule/' + key,
      f,
    ]);
  try {
    const list = await (await fetch('../research/sources.json', { signal })).json();
    for (const src of list.sources.filter((s) => s.used_in_atlas !== 'no'))
      records.push([src.name, src.license, src.used_in_atlas + ' · ' + src.level.join(', '), src.url]);
  } catch (e) {
    if (signal.aborted) return;
    root.append('Source registry unavailable. Showing local files only.');
  }
  function render() {
    results.replaceChildren();
    for (const [name, license, method, url, href, file] of records) {
      if (![name, license, method, file?.sha256].join(' ').toLowerCase().includes(form.value.toLowerCase()))
        continue;
      const row = el(
        'article',
        {},
        el('div', {}, el('b', { text: name }), el('p', { text: method })),
        el('small', { text: license }),
        el(
          'div',
          { class: 'tools' },
          ext('Source', url),
          href ? el('a', { class: 'btn', href, text: 'View' }) : null,
        ),
      );
      if (file)
        row.append(
          el(
            'details',
            {},
            el('summary', { text: 'File and SHA-256' }),
            el('a', { href: '../data/' + file.file, download: '', text: file.file }),
            el('code', { text: file.sha256 }),
          ),
        );
      results.append(row);
    }
    if (!results.childElementCount) results.textContent = 'No matching record.';
  }
  form.oninput = render;
  render();
}
