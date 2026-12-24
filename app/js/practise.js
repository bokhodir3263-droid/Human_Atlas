// Practice on the real recordings. Every answer comes from the data: a label, a grade, a landmark or a stored report.
// The questions follow one number, so a shared link asks the same ones.
import { el } from './ui.js';
import { icon } from './icons.js';
import { subject, spineCases, landmarks, eyeMuscles, catalog } from './explore-load.js';
import { eyeTurns } from './explore-facts.mjs';
import { regions, cross, sub, dot } from './volume-plane.mjs';
import { slicer } from './slice.js';
import { stage, T } from './stage3d.js';
import { panel, partFacts } from './case-view.js';
import { say } from './language.js';
import { recordings, strip } from './rhythm.js';
import { rhythms } from './rhythm-paths.mjs';
import { signals, signalPlot, muscleNames, muscleFacts } from './walk-signals.js';

// A small repeatable random source
export function dice(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (lo, hi) => lo + next() * (hi - lo),
    one = (list) => list[Math.floor(next() * list.length)];
  const mix = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { next, between, one, mix };
}

export async function practiseView(root, ctx) {
  const { view, settings, signal, facts, changed } = ctx;
  const ask = el('div', { class: 'ex-ask' }),
    text = el('p', { role: 'status' }),
    score = el('span', { class: 'score' }),
    next = el('button', { type: 'button', class: 'btn accent', onclick: () => go(at + 1) }, el('span', { text: 'Next' }), icon('arrow')),
    help = el('button', { type: 'button', class: 'btn small', hidden: '' }, 'Show choices');
  ask.append(text, help, score, next);
  const place = el('div', { class: 'ex-panels', 'data-n': 1 }),
    answers = el('div', { class: 'ex-answers', hidden: '' });
  root.append(ask, place, answers, el('div', { class: 'tray' }, el('span', { class: 'ex-hint', text: 'The number keys answer, Enter opens the next question' })));
  const first = Math.max(1, Math.round(+settings.q || 1 + Math.floor(Math.random() * 9999)));
  let at = first,
    asked = 0,
    right = 0,
    open = false,
    current = null;
  const game = await games[view.quiz]({ ...ctx, place });
  signal.throwIfAborted();
  // A question can have more than one right answer, for example two herniated discs.
  const fits = (id) => (current.answers || [current.answer]).includes(id);
  function done(good, words) {
    if (!open) return;
    open = false;
    asked++;
    if (good) right++;
    ask.dataset.result = good ? 'right' : 'wrong';
    text.textContent = words;
    score.textContent = say('Right') + ': ' + right + ' / ' + asked;
    help.hidden = true;
    for (const b of answers.children) {
      b.disabled = true;
      if (fits(b.dataset.answer)) b.dataset.is = 'right';
      else if (b.dataset.chosen) b.dataset.is = 'wrong';
    }
    current.reveal?.(good);
    next.focus({ preventScroll: true });
  }
  function choices(list) {
    answers.hidden = false;
    answers.replaceChildren(
      ...list.map(([id, name], i) =>
        el('button', {
          type: 'button',
          class: 'btn',
          'data-answer': id,
          onclick: (e) => {
            e.currentTarget.dataset.chosen = '1';
            const good = fits(id);
            done(good, current.after(good, id));
          },
        }, el('kbd', { text: String(i + 1) }), el('span', { text: name })),
      ),
    );
  }
  async function go(n) {
    at = n;
    open = false;
    delete ask.dataset.result;
    answers.hidden = true;
    answers.replaceChildren();
    facts.replaceChildren();
    current = await game.question(dice(at * 7919), done);
    signal.throwIfAborted();
    text.textContent = current.text;
    score.textContent = asked ? say('Right') + ': ' + right + ' / ' + asked : '';
    help.hidden = !current.letters;
    help.onclick = () => {
      choices(current.letters());
      help.hidden = true;
    };
    if (current.choices) choices(current.choices);
    open = true;
    root.dataset.question = at;
    changed({ q: at });
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target.closest?.('input,select,textarea') || document.querySelector('dialog[open]')) return;
      const b = /^[1-9]$/.test(e.key) && answers.children[+e.key - 1];
      if (b && !b.disabled) b.click();
    },
    { signal },
  );
  await go(at);
  return {
    set: (n) => ('q' in n ? go(n.q) : n.answer && open && done(fits(n.answer), current.after(fits(n.answer), n.answer))),
    report: () => ({ quiz: view.quiz, question: at, text: current.text, answer: open ? null : current.answer, right, asked, ...(open ? {} : current.state?.()) }),
  };
}

// ---------------------------------------------------------------- click the part on the cut
async function find({ view, place, signal, facts }) {
  const box = panel('');
  place.append(box);
  let subjectNow, labels, gray, shown, answerOn = null, hit;
  const slice = slicer(box, { label: 'A cut through the scan. Click the part that is asked for, or show the choices.', signal, unit: view.subject === 'muscle' ? 'µm' : 'mm', body: !['muscle', 'volunteers'].includes(view.subject), onPick: (h) => hit?.(h) });
  const cases = view.subject === 'spine' ? (await spineCases()).map((c) => c.patient) : view.subject === 'muscle' ? ['GT073_A3', 'GT109_A1'] : view.subject === 'volunteers' ? (await catalog('heart-films')).people.map((p) => p.id) : [null];
  let queue = [];
  function draw(names) {
    slice.draw({ ...shown, gray, labels, fine: subjectNow.fine, parts: subjectNow.parts, selected: names ? answerOn : null, outlines: !!names, tint: 0, names: !!names, words: say, clear: true });
  }
  return {
    async question(d, done) {
      const id = d.one(cases);
      if (!subjectNow || (id && subjectNow.id !== id)) subjectNow = await subject(view.subject, id, signal);
      const s = subjectNow,
        frame = s.frames ? Math.floor(d.between(0, s.frames.length)) : 0,
        key = s.images?.length ? s.images[0].key : null;
      [labels, gray] = await Promise.all([s.labels(frame), s.gray?.(key, frame)]);
      const inside = regions(labels);
      const wanted = s.parts.filter((p) => !p.small && (!view.only || view.only.includes(p.key)) && inside.has(p.label));
      let part, areas;
      // Take a part, cut through it, and keep the cut only if the part can really be seen.
      for (let i = 0; i < 24; i++) {
        part = d.one(wanted.filter((p) => !queue.includes(p.key)).length ? wanted.filter((p) => !queue.includes(p.key)) : wanted);
        const side = d.one(view.views),
          plane = s.planes.find((p) => p.id === side),
          zero = plane.at({ slide: 0, turn: 0, tilt: 0 }),
          n = cross(zero.across, zero.down);
        const far = dot(sub(inside.get(part.label).centre, zero.centre), n);
        shown = { frame: plane, plane: plane.at({ slide: Math.max(plane.slide[0], Math.min(plane.slide[1], far + d.between(-4, 4) * (s.unit === 'mm' ? 1 : 0.1))), turn: 0, tilt: 0 }) };
        draw(false);
        areas = slice.areas();
        const all = slice.image.width * slice.image.height;
        if ((areas[part.label] || 0) > all * 0.0012) break;
      }
      queue = [part.key, ...queue].slice(0, 4);
      answerOn = part.key;
      box.name.textContent = say(shown.frame.title);
      const name = (l) => s.parts.find((p) => p.label === l)?.title;
      const wrong = (l) => (l ? 'That is: ' + name(l) + '. The right place is marked now.' : 'Nothing is labelled there. The right place is marked now.');
      hit = (h) => {
        if (!h) return;
        const good = h.label === part.label;
        done(good, good ? 'Right: ' + part.title : wrong(h.label));
      };
      return {
        text: 'Click on: ' + part.title,
        answer: part.key,
        // The same question for the keyboard: letters stand on the picture
        letters() {
          const spots = slice.places().filter((p) => p.area > 40),
            mine = spots.find((p) => p.label === part.label),
            others = d.mix(spots.filter((p) => p !== mine)).slice(0, 3),
            list = d.mix([mine, ...others].filter(Boolean));
          const fake = list.map((p, i) => ({ key: 'k' + i, label: p.label, title: 'ABCD'[i], color: '#ffcb54' }));
          slice.draw({ ...shown, gray, labels, fine: s.fine, parts: s.parts.map((p) => fake.find((f) => f.label === p.label) && { ...p, title: fake.find((f) => f.label === p.label).title, small: false }).filter(Boolean), selected: null, outlines: false, names: true, words: say, clear: true });
          return list.map((p, i) => [s.parts.find((x) => x.label === p.label).key, 'ABCD'[i]]);
        },
        after: (good, key) => (good ? 'Right: ' + part.title : wrong(s.parts.find((p) => p.key === key)?.label)),
        reveal() {
          draw(true);
          facts.replaceChildren(partFacts(part, s));
        },
        state: () => ({ part: part.key, view: shown.frame.id, unit: slice.unit, areas }),
      };
    },
  };
}

// ---------------------------------------------------------------- which standard view is it
async function plane({ view, place, signal }) {
  const s = await subject(view.subject, null, signal),
    box = panel('');
  place.append(box);
  const slice = slicer(box, { label: 'A cut through the heart', signal });
  return {
    async question(d) {
      const p = d.one(s.planes),
        frame = Math.floor(d.between(0, s.frames.length)),
        labels = await s.labels(frame);
      const shown = { frame: p, plane: p.at({ slide: d.between(-5, 5), turn: d.between(-7, 7), tilt: d.between(-5, 5) }) };
      const draw = (names) => slice.draw({ ...shown, labels, gray: null, parts: s.parts, names, words: say, fan: p.fan });
      draw(false);
      return {
        text: 'Which view of the heart is this?',
        answer: p.id,
        choices: s.planes.map((x) => [x.id, x.title]),
        after: (good) => (good ? 'Right: ' : 'It is: ') + p.title,
        reveal: () => draw(true),
        state: () => ({ view: p.id, areas: slice.areas() }),
      };
    },
  };
}

// ---------------------------------------------------------------- which disc is herniated
async function grade({ view, place, signal, facts }) {
  const cases = (await spineCases()).filter((c) => c.parts.some((p) => p.grades?.['disc-herniation'])),
    box = panel('');
  place.append(box);
  let hit;
  const slice = slicer(box, { label: 'MRI of a lower back from the side. Click a disc, or show the choices.', signal, onPick: (h) => hit?.(h) });
  let last;
  return {
    async question(d, done) {
      let c = d.one(cases);
      if (c === last) c = cases[(cases.indexOf(c) + 1) % cases.length];
      last = c;
      const s = await subject(view.subject, c.patient, signal);
      const [labels, gray] = await Promise.all([s.labels(), s.gray('t2')]);
      const bad = s.parts.filter((p) => p.grades?.['disc-herniation']),
        discs = s.parts.filter((p) => p.kind === 'disc' && p.grades),
        frame = s.planes.find((p) => p.id === 'sagittal'),
        zero = frame.at({ slide: 0, turn: 0, tilt: 0 }),
        at = regions(labels).get(bad[0].label).centre;
      const plane = frame.at({ slide: dot(sub(at, zero.centre), cross(zero.across, zero.down)), turn: 0, tilt: 0 });
      const draw = (names, chosen) => slice.draw({ plane, frame, gray, labels, parts: s.parts, outlines: names, names, selected: chosen, words: say, clear: true });
      draw(false);
      box.name.textContent = s.title;
      const name = bad.map((p) => p.title).join(', ');
      const words = (good) => (good ? 'Right: ' : 'The radiologist marked: ') + name;
      hit = (h) => {
        const p = s.parts.find((x) => x.label === h?.label);
        if (p?.kind === 'disc') done(bad.includes(p), words(bad.includes(p)));
      };
      return {
        text: 'Click the disc that is herniated',
        answer: bad[0].key,
        answers: bad.map((p) => p.key),
        letters: () => discs.map((p) => [p.key, p.title]),
        after: (_, key) => words(bad.some((p) => p.key === key)),
        reveal() {
          draw(true);
          facts.replaceChildren(...bad.map((p) => partFacts(p, s)));
        },
        state: () => ({ patient: c.patient, herniated: bad.map((p) => p.key) }),
      };
    },
  };
}

// ---------------------------------------------------------------- name the landmark
async function mark({ view, place, signal }) {
  const s = await subject(view.subject, 'micro', signal),
    box = panel(s.title);
  place.append(box);
  const three = await stage(box, { files: [s.glb], parts: s.parts, signal, label: 'Labyrinth of the inner ear with one marked point', yaw: s.look.yaw, pitch: s.look.pitch });
  const point = new T.Mesh(new T.SphereGeometry(0.0004, 24, 16), new T.MeshBasicMaterial({ color: 0xc4541b, depthTest: false, transparent: true }));
  point.renderOrder = 9;
  three.add(point);
  let last;
  return {
    async question(d) {
      let m = d.one(s.marks);
      if (m === last) m = s.marks[(s.marks.indexOf(m) + 1) % s.marks.length];
      last = m;
      point.position.set(...m.at.map((v) => v / 1000));
      three.redraw();
      return {
        text: 'Which landmark is marked?',
        answer: m.key,
        choices: d.mix(Object.entries(landmarks).filter(([k]) => k !== m.key)).slice(0, 3).concat([[m.key, landmarks[m.key]]]).sort((a, b) => a[1].localeCompare(b[1])),
        after: (good) => (good ? 'Right: ' : 'It is: ') + landmarks[m.key],
        state: () => ({ landmark: m.key, model: three.report() }),
      };
    },
  };
}

// ---------------------------------------------------------------- muscles of the eye: the marked one, or the one for a movement
const asks = { up: 'up', down: 'down', inward: 'toward the nose', outward: 'away from the nose' };
async function turn({ view, place, signal, facts }) {
  const s = await subject('eye-around', null, signal),
    box = panel(s.title),
    keys = Object.keys(eyeMuscles);
  place.append(box);
  const three = await stage(box, { files: [s.glb], parts: s.parts, signal, label: 'A left eye with its six muscles', yaw: s.look.yaw, pitch: s.look.pitch });
  let last;
  return {
    async question(d) {
      const key = d.one(keys.filter((k) => k !== last)),
        { main } = eyeTurns[key],
        named = d.next() < 0.5,
        name = eyeMuscles[key][0];
      last = key;
      three.select(named ? key : null);
      return {
        text: named ? 'Which muscle is marked?' : main in asks ? 'Which muscle mainly turns the eye ' + asks[main] + '?' : 'Which muscle mainly rolls the top of the eye ' + (main === 'top inward' ? 'toward the nose?' : 'away from the nose?'),
        answer: key,
        choices: d.mix([key, ...d.mix(keys.filter((k) => k !== key)).slice(0, 3)]).map((k) => [k, eyeMuscles[k][0]]),
        after: (good) => (good ? 'Right: ' : 'It is: ') + name,
        reveal() {
          three.select(key);
          facts.replaceChildren(partFacts(s.parts.find((p) => p.key === key), s));
        },
        state: () => ({ muscle: key, named, view: view.id, model: three.report() }),
      };
    },
  };
}

// ---------------------------------------------------------------- name the rhythm
async function rhythm({ place, signal, facts }) {
  const data = await recordings(signal),
    box = panel('');
  place.append(box);
  const paper = strip(box, { signal, label: 'ECG strip over ten seconds' });
  let last;
  return {
    async question(d) {
      let r = d.one(data.records);
      if (r === last) r = data.records[(data.records.indexOf(r) + 1) % data.records.length];
      last = r;
      const it = rhythms[r.id],
        name = (id) => rhythms[id].also || rhythms[id].title,
        rows = [1, 6, 10];
      paper.draw({ record: r, rows, leads: data.leads, quiet: true });
      const others = d.mix(data.records.filter((x) => x !== r)).slice(0, 3);
      return {
        text: 'Which rhythm is this?',
        answer: r.id,
        choices: d.mix([r, ...others]).map((x) => [x.id, name(x.id)]),
        after: (good) => (good ? 'Right: ' : 'It is: ') + name(r.id),
        reveal() {
          paper.draw({ record: r, rows, leads: data.leads });
          facts.replaceChildren(el('h2', { text: name(r.id) }), el('p', { class: 'quiet' }, el('span', { text: 'Stored report: ' }), el('q', { translate: 'no', text: r.report })), el('a', { href: '#/explore/heart/move/rhythm?case=' + r.id, text: 'See its path step by step' }));
        },
        state: () => ({ record: r.id, title: it.title }),
      };
    },
  };
}

// ---------------------------------------------------------------- which muscle makes this signal
const kinds = [['VM', 'VL', 'RF'], ['ST', 'BF'], ['TA'], ['GM', 'GL', 'SO', 'PL'], ['MA', 'ME', 'FL']];
async function emg({ place, signal, facts }) {
  const d0 = await signals(signal),
    box = el('div', { class: 'ex-walk ex-one' });
  place.append(box);
  let last;
  return {
    async question(d) {
      let key = d.one(d0.muscles);
      if (key === last) key = d0.muscles[(d0.muscles.indexOf(key) + 1) % d0.muscles.length];
      last = key;
      box.replaceChildren(signalPlot(d0, d0.muscles.indexOf(key), [0]).plot);
      // Muscles that work together look alike, so the other answers come from other groups.
      const own = kinds.find((k) => k.includes(key)),
        others = d.mix(kinds.filter((k) => k !== own)).slice(0, 3).map((k) => d.one(k));
      return {
        text: 'Which muscle is active like this while walking?',
        answer: key,
        choices: d.mix([key, ...others]).map((k) => [k, muscleNames[k]]),
        after: (good) => (good ? 'Right: ' : 'It is: ') + muscleNames[key],
        reveal: () => facts.replaceChildren(muscleFacts(d0, key, [0])),
        state: () => ({ muscle: key }),
      };
    },
  };
}
const games = { find, plane, grade, mark, turn, rhythm, emg };
