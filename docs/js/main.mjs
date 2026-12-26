/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { tabs, restore, share } from './state.mjs';
import { references } from './references.mjs';
import { charts } from './ui.mjs';
import { load } from './data.mjs';
import { download } from './exports.mjs';
import { validation } from './validation.mjs';
import { observations } from './observations.mjs';
import { resistivity, ambiguity, hydraulic } from './labs.mjs';

import { importData } from './observations/import.mjs';
import { soundingSamples } from './resistivity/forward.mjs';
import { geometry } from './resistivity/arrays.mjs';
import { presets } from './resistivity/view.mjs';

const surveys = new Map();
let localSound;
const boreholeView = () => ['validation', 'observations'].includes(s.tab);
const soundRows = () => (s.sound === 'local' ? localSound : data.sounding);
const $ = (id) => document.getElementById(id),
  app = $('app');
const names = ['Validation', 'Observations', 'Resistivity', 'Ambiguity', 'Flow'];
const icons = [
  'M3 3v18h18 M7 15l4-5 4 3 6-8 M7 8h.1 M17 18h.1',
  'M12 2 Q4 12 4 15a8 8 0 0 0 16 0Q20 12 12 2 M8 15q0 3 3 4',
  'M2 12h5l3-9 4 18 3-9h5',
  'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  'M2 6q5-4 10 0t10 0 M2 12q5-4 10 0t10 0 M2 18q5-4 10 0t10 0',
];
const icon = (d) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
let s = restore(location.href),
  worker,
  timer,
  toastTimer,
  fit,
  flow,
  data;
function notice(x) {
  $('toast').textContent = x;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 3500);
}
function sync() {
  // A tab link changes the fragment before the hashchange handler runs.
  // Keep that destination if a control or worker updates the outgoing view.
  const target = location.hash.slice(1);
  const tab = tabs.includes(target) ? target : s.tab;
  history.replaceState(null, '', share(location.href, { ...s, tab }));
}
function mast() {
  document.documentElement.dataset.theme = s.theme;
  $('theme').innerHTML =
    icon(
      s.theme === 'light'
        ? 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z'
        : 'M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1 M18 18l1 1 M19 5l-1 1 M5 19l1-1 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    ) + (s.theme === 'light' ? 'Dark' : 'Light');
  $('guide').innerHTML =
    icon('M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14') +
    'Guides: ' +
    (s.guides === 'hide' ? 'Show' : 'Hide');
  $('guide').setAttribute('aria-pressed', s.guides === 'show');
  $('copy').innerHTML =
    icon('M10 14l4-4 M7 12l-2 2a4 4 0 0 0 6 6l3-3 M10 7l3-3a4 4 0 0 1 6 6l-2 2') +
    'Copy Shareable Link';
  $('tabs').innerHTML = tabs
    .map(
      (t, i) =>
        `<a href="#${t}" ${s.tab === t ? 'aria-current="page"' : ''}>${icon(icons[i])}${names[i]}</a>`,
    )
    .join('');
}
function stop() {
  worker?.terminate();
  worker = null;
  clearTimeout(timer);
}
function run(task, args) {
  stop();
  const w = new Worker(new URL('./compute.worker.mjs', import.meta.url), { type: 'module' });
  worker = w;
  function fail(msg) {
    if (worker !== w) return;
    stop();
    if (task === 'sensitivity') {
      $('grid-status').textContent = msg;
      $('grid-form').querySelector('button').disabled = false;
      return;
    }
    $('solver').textContent = msg;
    if ($('invert')) $('invert').disabled = false;
  }
  timer = setTimeout(() => fail('Solver time limit reached. Check parameters.'), 15000);
  w.onerror = () => fail('Worker unavailable. Reload the page.');
  w.onmessage = ({ data: { result, error } }) => {
    if (w !== worker) return;
    if (error) return fail(error);
    stop();
    if (task === 'sensitivity') {
      surveys.get(s.scenario).gridCheck = result;
      render();
      $('grid-status').textContent = 'Grid check complete. Results are shown below.';
      $('grid-form').querySelector('button').focus({ preventScroll: true });
      $('grid-check').scrollIntoView({ block: 'start' });
      return;
    }
    if (task === 'invert') {
      fit = result;
      s.fit = 'on';
    } else if (task === 'survey') surveys.set(s.scenario, result);
    else flow = result;
    render();
  };
  w.postMessage({ task, args });
}
// Keep both open and closed overrides through partial worker renders.
const guides = new Map();
function solveFlow() {
  run('flow', [
    data.flow.map((t) => (s.grid === 'uniform' ? 10 : t.T_m2_day)),
    s.left,
    s.right,
    s.well === 'on' ? { x: s.wx, y: s.wy, rate: s.rate } : null,
  ]);
}
function render(live) {
  if (!data) return;
  let current = data;
  if (boreholeView()) {
    const active = surveys.get(s.scenario);
    if (!active) {
      app.innerHTML = '<p id="solver" role="status">Computing site predictions…</p>';
      // Navigation may cancel this worker. Persist the choice before it starts.
      sync();
      run('survey', [s.scenario, s.scenario === 'malawi' ? data.malawi : undefined]);
      return;
    }
    current = { ...active, hasLocal: surveys.has('local') };
    if (!current.splits[s.scheme]) s.scheme = 'random';
    if (current.label && !['idw', 'mean'].includes(s.model)) s.model = 'idw';
    s.fold = Math.min(s.fold, current.splits[s.scheme]?.folds.length ?? 1);
    if (!current.sites.some((t) => t.site_id === 'S' + s.site))
      s.site = Number(current.sites[0].site_id.slice(1));
  }
  if (s.tab === 'resistivity') {
    current = { sounding: soundRows() };
    if (current.sounding[0].mn2_m !== undefined) s.array = 'schlumberger';
  }
  const focused = document.activeElement;
  const { key, set, compare, reset } = focused.dataset;
  const selector = key
    ? `[data-key="${key}"]`
    : set
      ? `[data-set="${set}"][value="${focused.value}"]`
      : compare
        ? `[data-compare="${compare}"]`
        : reset
          ? `[data-reset="${reset}"]`
          : null;
  app.querySelectorAll('details').forEach((guide, index) => {
    guides.set(app.dataset.tab + (guide.id || index), guide.open);
  });
  app.dataset.tab = s.tab;
  charts.length = 0;
  const views = { validation, observations, resistivity, ambiguity, flow: hydraulic };
  const html =
    views[s.tab](s, current, s.tab === 'flow' ? flow : fit) + references(s.tab, data.references);
  if (live) {
    // Keep the focused input and its caret while updating dependent figures.
    const next = document.createElement('div');
    next.innerHTML = html;
    const nodes = next.querySelectorAll('.formula,.card:has(.plot),#solver');
    app
      .querySelectorAll('.formula,.card:has(.plot),#solver')
      .forEach((node, i) => node.replaceWith(nodes[i]));
    if ($('invert'))
      $('invert').disabled =
        !!worker || !!$('invert').closest('.controls').querySelector(':invalid');
    const presets = next.querySelector('[data-set=preset]')?.parentElement;
    if (presets) app.querySelector('[data-set=preset]').parentElement.replaceWith(presets);
  } else if (
    s.tab === 'flow' &&
    flow &&
    app.querySelector('.flow-controls') &&
    app.dataset.updating
  ) {
    // Keep the original slider node under the pointer during a drag.
    const next = document.createElement('div');
    next.innerHTML = html;
    $('solver').replaceWith(next.querySelector('#solver'));
    while (app.children.length > 2) app.lastElementChild.remove();
    app.append(...Array.from(next.children).slice(2));
    delete app.dataset.updating;
  } else {
    delete app.dataset.updating;
    app.innerHTML = html;
  }
  app.querySelectorAll('details').forEach((guide, index) => {
    guide.open = guides.get(s.tab + (guide.id || index)) ?? s.guides === 'show';
  });
  if (selector && !live) app.querySelector(selector)?.focus({ preventScroll: true });
  sync();
  if (s.tab === 'flow' && !flow) solveFlow();
}
function change(k, v, live = false) {
  if (!['a', 'r'].includes(k)) stop();
  if (k !== 'preset') s[k] = typeof s[k] === 'number' ? Number(v) : v;
  if (k === 'scenario') {
    s.fold = 3;
    s.scheme = 'random';
    s.model = 'idw';
    s.site = v === 'ondo' ? 4 : 1;
    s.mode = 'raw';
  }
  if (k === 'preset') [s.r1, s.r2, s.r3] = presets[v];
  if (
    ['r1', 'r2', 'r3', 'h', 'h2', 'noise', 'ratio', 'array', 'earth', 'sound', 'preset'].includes(k)
  ) {
    fit = null;
    s.fit = 'off';
  }
  if (['left', 'right', 'grid', 'wx', 'wy', 'well', 'rate'].includes(k)) flow = null;
  render(live);
}
$('theme').onclick = () => {
  s.theme = s.theme === 'light' ? 'dark' : 'light';
  mast();
  sync();
};
$('guide').onclick = () => {
  s.guides = s.guides === 'hide' ? 'show' : 'hide';
  guides.clear();
  app.querySelectorAll('details').forEach((t) => (t.open = s.guides === 'show'));
  mast();
  sync();
};
$('copy').onclick = async () => {
  if (app.querySelector('input[data-key]:invalid')) {
    app.querySelector('input[data-key]:invalid').reportValidity();
    return;
  }
  if (
    (boreholeView() && s.scenario === 'local') ||
    (s.tab === 'resistivity' && s.sound === 'local')
  )
    return notice('Local measurements stay in this tab. Export a chart or CSV instead.');
  const copy = { ...s };
  if (copy.scenario === 'local')
    Object.assign(copy, { scenario: 'ondo', site: 4, scheme: 'random', fold: 3 });
  if (copy.sound === 'local') Object.assign(copy, { sound: 'reference', fit: 'off' });
  const url = share(location.href, copy);
  try {
    await navigator.clipboard.writeText(url);
    notice('Link copied');
  } catch {
    prompt('Copy shareable link', url);
  }
};
function navigate() {
  stop();
  document.querySelector('dialog[open]')?.close();
  s = restore(location.href);
  if (s.scenario === 'local' && !surveys.has('local')) {
    Object.assign(s, { scenario: 'ondo', site: 4, scheme: 'random', fold: 3 });
    notice('Local data cleared. Showing Ondo.');
  }
  if (s.sound === 'local' && !localSound) {
    s.sound = 'reference';
    s.fit = 'off';
    notice('Local sounding cleared. Showing synthetic data.');
  }
  fit = null;
  flow = null;
  mast();
  render();
  if (s.tab === 'resistivity' && s.fit === 'on' && data) $('invert').click();
  window.scrollTo(0, 0);
}
window.onhashchange = navigate;
app.onsubmit = (e) => {
  if (e.target.id !== 'grid-form') return;
  e.preventDefault();
  const form = e.target,
    active = surveys.get(s.scenario);
  const values = new FormData(form);
  form.querySelector('button').disabled = true;
  $('grid-status').textContent = 'Testing four grid positions…';
  $('grid-results').replaceChildren();
  delete active.gridCheck;
  run('sensitivity', [active.sites, Number(values.get('width')), Number(values.get('buffer'))]);
};
app.oninput = ({ target: t }) => {
  if (t.form?.id === 'grid-form') {
    stop();
    t.form.querySelector('button').disabled = false;
    $('grid-status').textContent = '';
    $('grid-results').replaceChildren();
    delete surveys.get(s.scenario).gridCheck;
    return;
  }
  if (t.type === 'range')
    t.parentNode.firstChild.textContent =
      t.parentNode.firstChild.textContent.split(' · ')[0] + ' · ' + t.value;
  if (t.type === 'range' && s.tab === 'flow') {
    stop();
    s[t.dataset.key] = Number(t.value);
    flow = null;
    app.dataset.updating = '1';
    $('solver').textContent = 'Updating…';
    app.querySelectorAll('[data-save]').forEach((button) => (button.disabled = true));
    sync();
    timer = setTimeout(solveFlow, 45);
  }
  if (t.type === 'number') {
    t.setAttribute('aria-invalid', String(!t.validity.valid));
    if (t.validity.valid) change(t.dataset.key, t.value, true);
    else if (t.closest('.controls').querySelector('#invert')) {
      stop();
      $('invert').disabled = true;
    }
  }
};
app.onchange = ({ target: t }) => {
  if (t.form?.id === 'grid-form') return;
  if (t.type === 'range' && s.tab === 'flow') return;
  if (t.type !== 'number' && t.reportValidity()) change(t.dataset.key, t.value);
};
app.onclick = async (e) => {
  const t = e.target.closest('button,[data-site]');
  if (t) {
    const { save, set, site, reset, upload, clear } = t.dataset;
    if (t.id === 'jump-grid') {
      $('grid-check').scrollIntoView({ block: 'start' });
      $('grid-form').querySelector('button').focus({ preventScroll: true });
      return;
    }
    if (upload)
      return importData(upload, s, (result) => {
        if (upload === 'sounding') {
          localSound = result;
          s.earth = 'two';
          change('sound', 'local');
        } else {
          surveys.set('local', result);
          change('scenario', 'local');
        }
        app.querySelector('.source')?.scrollIntoView({ block: 'nearest' });
      });
    if (clear === 'sounding') {
      localSound = null;
      return change('sound', 'reference');
    }
    if (clear === 'boreholes') {
      surveys.delete('local');
      return change('scenario', 'ondo');
    }
    if (save !== undefined) {
      try {
        await download(charts[save], t.value);
      } catch (err) {
        notice(err.message);
      }
    }
    if (t.dataset.compare) {
      s.model = 'idw';
      s.fold = 3;
      change('scheme', t.dataset.compare);
    }
    if (set) change(set, t.value);
    if (site) change('site', site);
    if (reset) {
      s.right = 10;
      change('left', 20);
    }
    if (t.id === 'invert') {
      if (
        ![...t.closest('.controls').querySelectorAll('input')].every((input) =>
          input.reportValidity(),
        )
      )
        return;
      t.disabled = true;
      $('solver').textContent = 'Fitting in log space…';
      const { ratios, sigma } = geometry(soundRows(), s);
      run('invert', [
        soundRows().map((x) => x.spacing_m),
        soundingSamples(s, soundRows()),
        [s.r1, s.r2, s.h],
        s.array,
        ratios,
        sigma,
      ]);
    }
    return;
  }
  const svg = e.target.closest('.plot');
  if (svg && svg.dataset.chart === '0' && s.tab === 'flow' && s.well === 'on') {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (pt.x >= 56 && pt.x < 536 && pt.y >= 12 && pt.y < 252) {
      s.wx = Math.round(2.5 * (Math.floor((pt.x - 56) / 6) + 0.5));
      change('wy', Math.round(2.5 * (Math.floor((252 - pt.y) / 6) + 0.5)));
    }
  }
  if (svg && s.tab === 'ambiguity') {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (pt.x >= 56 && pt.x < 336 && pt.y >= 12 && pt.y < 292) {
      s.i = Math.floor((pt.x - 56) / 4);
      change('j', 69 - Math.floor((pt.y - 12) / 4));
    }
  }
};
mast();
try {
  data = await load();
  surveys.set('ondo', data);
  navigate();
} catch (e) {
  app.textContent = e.message;
  console.error(e);
}
