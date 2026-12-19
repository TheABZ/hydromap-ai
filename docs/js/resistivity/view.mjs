/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { layers } from '../resistivity.mjs';
import { intro, options, chart, panel, num, fmt, stats, legend } from '../ui.mjs';
import { axes, line, path, dot, teal, amber, slate } from '../plot.mjs';
import { curveType, factor } from './arrays.mjs';
import { response, soundingSamples } from './forward.mjs';

export const presets = {
  H: [300, 40, 800],
  K: [90, 650, 80],
  A: [60, 220, 900],
  Q: [900, 220, 60],
};
function logAxis(values) {
  const lo = Math.log10(Math.min(...values)),
    hi = Math.log10(Math.max(...values));
  const pad = Math.max(0.07, (hi - lo) * 0.06, (0.5 - hi + lo) / 2);
  const domain = [10 ** (lo - pad), 10 ** (hi + pad)];
  const ticks = Array.from(
    { length: 5 },
    (_, i) => +(10 ** (lo - pad + (i * (hi - lo + 2 * pad)) / 4)).toPrecision(2),
  );
  return { domain, ticks };
}
function diagnostics(fit) {
  if (!fit) return 'Forward model only';
  return (
    stats([
      ['Fitted ρ₁', fmt(fit.params[0]), 'Ω·m'],
      ['Fitted ρ₂', fmt(fit.params[1]), 'Ω·m'],
      ['Fitted h', fmt(fit.params[2]), 'm'],
      ['Log RMS', fit.rms.toPrecision(4)],
    ]) +
    `<p>${fit.converged ? 'Converged' : 'Unconverged'} · ${fit.distinct} distinct spacings · ${fit.iterations} iterations · ${fit.hits.some(Boolean) ? 'Bound reached' : 'No boundary hits'}</p>` +
    fit.warnings.map((w) => `<p class="badge">${w}</p>`).join('')
  );
}
export function resistivity(s, d, fit) {
  const three = s.earth === 'three',
    local = s.sound === 'local',
    wenner = s.array === 'wenner';
  const name = wenner ? 'Wenner' : 'Schlumberger',
    spacing = wenner ? 'a' : 'AB/2';
  const a = d.sounding.map((t) => t.spacing_m),
    obs = soundingSamples(s, d.sounding);
  const model = [s.r1, s.r2, s.h];
  const trial = a.map((x) => response(x, s, model)),
    pred = fit ? a.map((x) => response(x, s, fit.params)) : trial;
  // Sample the continuous forward curve independently of irregular field readings.
  const mesh = Array.from({ length: 81 }, (_, i) => a[0] * (a.at(-1) / a[0]) ** (i / 80));
  const initialMesh = mesh.map((x) => response(x, s, model));
  const modelMesh = fit ? mesh.map((x) => response(x, s, fit.params)) : initialMesh;
  const xaxis = logAxis(a),
    yaxis = logAxis([...obs, ...trial, ...pred, ...modelMesh, ...initialMesh]);
  const plot = axes(xaxis.domain, yaxis.domain, `${name} ${spacing} (m)`, 'Apparent ρ (Ω·m)', {
    log: true,
    xt: xaxis.ticks,
    yt: yaxis.ticks,
    w: 540,
    h: 330,
  });
  const points = (v, xs = a) => v.map((r, i) => [plot.x(xs[i]), plot.y(r)]);
  plot.body += path(points(initialMesh, mesh), fit ? slate : teal);
  if (fit) plot.body += path(points(modelMesh, mesh), teal);
  points(obs).forEach(
    ([x, y], i) => (plot.body += dot(x, y, amber, 4, a[i] + ' m · ' + fmt(obs[i]) + ' Ω·m')),
  );
  const err = obs.map((v, i) => Math.log(pred[i] / v)),
    bound = Math.max(0.01, ...err.map(Math.abs)) * 1.1;
  const end = Math.max(...a) * 1.04;
  const residual = axes([0, end], [-bound, bound], spacing + ' (m)', 'Log error', {
    w: 540,
    h: 230,
    yt: [-bound * 0.95, 0, bound * 0.95].map((x) => +x.toPrecision(2)),
  });
  residual.body += line(residual.x(0), residual.y(0), 518, residual.y(0), slate);
  err.forEach((v, i) => (residual.body += dot(residual.x(a[i]), residual.y(v), teal, 4)));
  const type = curveType(s.r1, s.r2, s.r3);
  const source = local
    ? 'Local sounding'
    : `Synthetic · 90 Ω·m over 650 Ω·m at 12 m · log noise σ = ${s.noise === 'clean' ? 0 : 0.025}`;
  const meta = `${source} · ${name} ${spacing}${wenner ? '' : ' · MN/AB ' + s.ratio} · ρ (Ω·m) ${s.r1}, ${s.r2}${three ? ', ' + s.r3 + ' (' + type + ')' : ''} · h (m) ${s.h}${three ? ', ' + s.h2 : ''}${fit ? ' · Fit ' + fit.params.map((v) => fmt(v)).join(', ') : ''}`;
  const rows = [
    ['spacing_m', 'sample_ohmm', 'initial_ohmm', 'model_ohmm', 'log_error'],
    ...a.map((x, i) => [x, obs[i], trial[i], pred[i], err[i]]),
  ];
  const [S, T] = layers(s.h, s.r1),
    [S2, T2] = three ? layers(s.h2, s.r2) : [0, 0];
  const K = factor(s.a, s.array, s.ratio);
  return (
    intro(
      local ? 'Local field data · this tab' : 'Synthetic reference · two layers',
      'Electrical resistivity',
      'Compare measured and modeled soundings or explore how a buried layer changes the curve.',
      '<div class="array-type"><span class="label">Array type</span>' +
        options('array', { wenner: 'Wenner', schlumberger: 'Schlumberger' }, s) +
        '</div>',
    ) +
    `<section class="card source"><div class="controls">
      ${options('earth', { two: '2 layers', three: '3 layers' }, s)}
      ${local ? '<button data-clear="sounding">Restore synthetic</button>' : options('noise', { noisy: 'Noisy', clean: 'Noiseless' }, s)}
      <button data-upload="sounding" class="primary">Import sounding</button></div>
      <p>${source} · ${a.length} samples · ${spacing} in metres${wenner ? '' : ' · Assumes constant MN/AB'}</p></section>` +
    panel(
      s,
      three ? 'Three-layer explorer' : 'Starting model',
      `${three ? `<div class="controls"><span class="label">Load curve</span>${options('preset', { H: 'H', K: 'K', A: 'A', Q: 'Q' }, { preset: type })}</div>` : ''}
    <div class="controls model">${num('r1', 'ρ₁ (Ω·m)', s)}${num('r2', 'ρ₂ (Ω·m)', s)}${three ? num('r3', 'ρ₃ (Ω·m)', s) : ''}
    ${num('h', 'h₁ (m)', s)}${three ? num('h2', 'h₂ (m)', s) : ''}
    ${wenner ? '' : num('ratio', 'MN/AB', s)}
    ${three ? '' : '<button class="primary" id="invert">Run inversion</button>'}</div>
    <div id="solver" role="status">${three ? `<b>${type === 'Merged' ? 'Merged layers' : type + ' curve'}</b> · Forward only · H trough, K peak, A rising, Q falling` : diagnostics(fit)}</div>`,
      three
        ? 'H has a conductive middle layer, K a resistive one. A and Q increase and decrease with depth. Equal adjacent resistivities remove an interface. Thickness and sampled spacings can obscure the expected shape. The two-layer samples remain a comparison when using the synthetic data.'
        : 'The worker minimizes squared log residuals with damped least squares. Resistivities are bounded to 10–5,000 Ω·m and thickness to 0.1–200 m. Vary the starting point to check sensitivity. Low misfit does not prove uniqueness.',
    ) +
    `<div class="columns">${chart(
      s,
      name + ' response',
      meta + ' · Orange samples, teal model' + (fit ? ', grey initial' : ''),
      plot,
      rows,
      'The forward calculation uses a horizontal isotropic earth and the selected electrode distances. Both axes are logarithmic. Curves use 81 log-spaced model evaluations. Residuals and CSV rows use the actual measurement spacings.',
      legend([
        ['●', 'Samples', amber],
        ['━', fit ? 'Recovered' : 'Forward', teal],
        ...(fit ? [['━', 'Initial', slate]] : []),
      ]),
    )}
    ${chart(s, 'Log residuals', meta + ' · ln(model / sample)', residual, rows, 'Zero denotes agreement. Equal proportional changes above and below the observations give opposite log errors.')}</div>
    <div class="columns">${panel(
      s,
      name + ' geometric factor',
      `<div class="controls">${num('a', spacing + ' (m)', s)}${num('r', 'Resistance R (Ω)', s)}</div>
    <div class="formula">K = ${wenner ? '2πa' : 'π(L² − l²) / (2l)'} = ${fmt(K)} m<br>ρₐ = KR = ${fmt(K * s.r)} Ω·m</div>`,
      'R = ΔV/I. For Schlumberger, L = AB/2 and l = MN/2. The sounding and calculator share the MN/AB ratio. Use one ratio per survey. The resistance here is independent of the measurements.',
    )}
    ${panel(
      s,
      'Dar Zarrouk parameters',
      '<p>Finite layers of the starting model</p><div class="formula">S = ' +
        (S + S2).toPrecision(5) +
        ' S<br>T = ' +
        fmt(T + T2, 2) +
        ' Ω·m²</div>',
      'Sum h/ρ for longitudinal conductance and hρ for transverse resistance across finite layers. Exclude the infinite half-space. Electrical T is distinct from hydraulic transmissivity.',
    )}</div>`
  );
}
