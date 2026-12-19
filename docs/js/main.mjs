/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { tabs, restore, share } from './state.mjs';
import { charts } from './ui.mjs';
import { load } from './data.mjs';
import { download } from './exports.mjs';
import { validation } from './validation.mjs';
import { observations } from './observations.mjs';
import { resistivity, ambiguity, hydraulic } from './labs.mjs';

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
  history.replaceState(null, '', share(location.href, s));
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
    $('solver').textContent = msg;
    if ($('invert')) $('invert').disabled = false;
  }
  timer = setTimeout(() => fail('Solver time limit reached. Check parameters.'), 15000);
  w.onerror = () => fail('Worker unavailable. Reload the page.');
  w.onmessage = ({ data: { result, error } }) => {
    if (w !== worker) return;
    if (error) return fail(error);
    stop();
    if (task === 'invert') {
      fit = result;
      s.fit = 'on';
    } else flow = result;
    render();
  };
  w.postMessage({ task, args });
}
// Keep both open and closed overrides through partial worker renders.
const guides = new Map();
function render(live) {
  if (!data) return;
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
    guides.set(app.dataset.tab + index, guide.open);
  });
  app.dataset.tab = s.tab;
  charts.length = 0;
  const views = { validation, observations, resistivity, ambiguity, flow: hydraulic };
  const html = views[s.tab](s, data, s.tab === 'flow' ? flow : fit);
  if (live) {
    // Keep the focused input and its caret while updating dependent figures.
    const next = document.createElement('div');
    next.innerHTML = html;
    const nodes = next.querySelectorAll('.formula,.card:has(.plot),#solver');
    app
      .querySelectorAll('.formula,.card:has(.plot),#solver')
      .forEach((node, i) => node.replaceWith(nodes[i]));
    if ($('invert'))
      $('invert').disabled = !!$('invert').closest('.controls').querySelector(':invalid');
  } else app.innerHTML = html;
  app.querySelectorAll('details').forEach((guide, index) => {
    guide.open = guides.get(s.tab + index) ?? s.guides === 'show';
  });
  if (selector && !live) app.querySelector(selector)?.focus({ preventScroll: true });
  sync();
  if (s.tab === 'flow' && !flow)
    run('flow', [data.flow.map((t) => (s.grid === 'uniform' ? 10 : t.T_m2_day)), s.left, s.right]);
}
function change(k, v, live = false) {
  stop();
  s[k] = typeof s[k] === 'number' ? Number(v) : v;
  if (['r1', 'r2', 'h', 'noise'].includes(k)) {
    fit = null;
    s.fit = 'off';
  }
  if (['left', 'right', 'grid'].includes(k)) flow = null;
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
  if (app.querySelector('input:invalid')) {
    app.querySelector('input:invalid').reportValidity();
    return;
  }
  try {
    await navigator.clipboard.writeText(location.href);
    notice('Link copied');
  } catch {
    prompt('Copy shareable link', location.href);
  }
};
function navigate() {
  stop();
  s = restore(location.href);
  fit = null;
  flow = null;
  mast();
  render();
  if (s.tab === 'resistivity' && s.fit === 'on' && data) $('invert').click();
  window.scrollTo(0, 0);
}
window.onhashchange = navigate;
app.oninput = ({ target: t }) => {
  if (t.type === 'range')
    t.parentNode.firstChild.textContent =
      t.parentNode.firstChild.textContent.split(' · ')[0] + ' · ' + t.value;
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
  if (t.type !== 'number' && t.reportValidity()) change(t.dataset.key, t.value);
};
app.onclick = async (e) => {
  const t = e.target.closest('button,[data-site]');
  if (t) {
    const { save, set, site, reset } = t.dataset;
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
      run('invert', [
        data.sounding.map((x) => x.spacing_m),
        data.sounding.map((x) => (s.noise === 'clean' ? x.true_ohmm : x.observed_ohmm)),
        [s.r1, s.r2, s.h],
      ]);
    }
    return;
  }
  const svg = e.target.closest('.plot');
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
  navigate();
} catch (e) {
  app.textContent = e.message;
  console.error(e);
}
