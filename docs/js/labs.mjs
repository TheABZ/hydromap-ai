/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { field, fields } from './science.mjs';
import { forward, wenner, layers } from './resistivity.mjs';
import { intro, options, chart, panel, num, fmt, stats, legend } from './ui.mjs';
import { axes, line, path, heat, profile, dot, teal, amber, slate } from './plot.mjs';

export function resistivity(s, d, fit) {
  const a = d.sounding.map((t) => t.spacing_m),
    obs = d.sounding.map((t) => (s.noise === 'clean' ? t.true_ohmm : t.observed_ohmm));
  const initial = [s.r1, s.r2, s.h],
    trial = a.map((x) => forward(x, ...initial)),
    pred = fit ? a.map((x) => forward(x, ...fit.params)) : trial;
  const lo = 10 ** Math.floor(Math.log10(Math.min(...obs, ...trial, ...pred)) - 0.01),
    hi = 10 ** Math.ceil(Math.log10(Math.max(...obs, ...trial, ...pred)) + 0.01);
  const plot = axes([0.9, 180], [lo, hi], 'Wenner spacing (m)', 'Apparent ρ (Ω·m)', {
    log: true,
    xt: [1, 2, 5, 10, 20, 50, 100, 150],
    yt: [1, 10, 100, 1000, 10000].filter((x) => x >= lo && x <= hi),
    w: 540,
    h: 330,
  });
  const points = (v) => v.map((r, i) => [plot.x(a[i]), plot.y(r)]);
  plot.body += path(points(trial), fit ? slate : teal);
  if (fit) plot.body += path(points(pred), teal);
  points(obs).forEach(([x, y]) => (plot.body += dot(x, y, amber, 4)));
  const err = obs.map((v, i) => Math.log(pred[i] / v)),
    bound = +Math.max(0.01, ...err.map(Math.abs)).toPrecision(3) * 1.05;
  const residual = axes([0, 150], [-bound, bound], 'Spacing (m)', 'Log error', {
    w: 540,
    h: 230,
    xt: [0, 30, 60, 90, 120, 150],
    yt: [-bound, 0, bound].map((x) => +x.toPrecision(2)),
  });
  residual.body += line(residual.x(0), residual.y(0), 518, residual.y(0), slate);
  err.forEach((v, i) => (residual.body += dot(residual.x(a[i]), residual.y(v), teal, 4)));
  const meta = `Synthetic · σ = ${s.noise === 'clean' ? 0 : 0.025} · Initial ρ₁, ρ₂ (Ω·m), h (m) = ${initial.join(', ')}${fit ? ' · Fit ' + fit.params.map((x) => fmt(x)).join(', ') : ''} · Orange samples, teal model${fit ? ', grey initial' : ''}`;
  const rows = [
    ['spacing_m', 'sample_ohmm', 'initial_ohmm', 'model_ohmm', 'log_error'],
    ...a.map((x, i) => [x, obs[i], trial[i], pred[i], err[i]]),
  ];
  const [S, T] = layers(s.h, s.r1);
  return (
    intro(
      'Synthetic · two horizontal layers',
      'Electrical resistivity',
      'Change the starting earth model, then recover parameters from a fixed synthetic sounding.',
      options('noise', { noisy: 'Noisy', clean: 'Noiseless' }, s),
    ) +
    panel(
      s,
      'Starting model',
      `<div class="controls">${num('r1', 'Upper ρ₁ (Ω·m)', s)}${num('r2', 'Lower ρ₂ (Ω·m)', s)}${num('h', 'Thickness h (m)', s)}<button class="primary" id="invert">Run inversion</button></div>
 <p>Reference earth · 90 Ω·m over 650 Ω·m at 12 m · 30 spacings · log noise σ = ${s.noise === 'clean' ? 0 : 0.025}</p><div id="solver" role="status">${
   fit
     ? `${stats([
         ['Fitted ρ₁', fmt(fit.params[0]), 'Ω·m'],
         ['Fitted ρ₂', fmt(fit.params[1]), 'Ω·m'],
         ['Fitted h', fmt(fit.params[2]), 'm'],
         ['Log RMS', fit.rms.toPrecision(4)],
       ])}<p>${fit.converged ? 'Converged' : 'Unconverged'} · ${fit.distinct} distinct spacings · ${fit.iterations} iterations · ${fit.hits.some(Boolean) ? 'Bound reached' : 'No boundary hits'}</p>${fit.warnings.map((w) => `<p class="badge">${w}</p>`).join('')}`
     : 'Forward model only'
 }</div>`,
      'The worker minimizes squared log residuals with damped least squares. Resistivities are bounded to 10–5,000 Ω·m and thickness to 0.1–200 m. Check sensitivity by changing the starting point. A low misfit does not prove uniqueness.',
    ) +
    `<div class="columns">${chart(s, 'Wenner response', meta, plot, rows, 'The reflection coefficient k = (ρ₂ − ρ₁)/(ρ₂ + ρ₁) controls reflected images. Small spacings sense the top layer, large spacings tend toward the basement. Both axes are logarithmic.', legend([['●', 'Samples', amber], ['━', fit ? 'Recovered' : 'Forward', teal], ...(fit ? [['━', 'Initial', slate]] : [])]))}
 <div class="stack">${chart(s, 'Log residuals', meta.split(' · Orange')[0] + ' · ln(model / sample)', residual, rows, 'Zero denotes agreement. Equal proportional departures above and below the sample have opposite log errors.')}</div></div>
 <div class="columns">${panel(s, 'Wenner geometric factor', `<div class="controls">${num('a', 'Spacing a (m)', s)}${num('r', 'Resistance R (Ω)', s)}</div><div class="formula">K = 2πa = ${fmt(2 * Math.PI * s.a)} m<br>ρₐ = KR = ${fmt(wenner(s.a, s.r))} Ω·m</div>`, 'For four equally spaced surface electrodes, R = ΔV/I. Multiplying by the geometric factor gives apparent resistivity. This calculator is independent of the sounding.')}
 ${panel(s, 'Dar Zarrouk parameters', `<p>Finite upper layer of the starting model</p><div class="formula">S = h / ρ₁ = ${S.toPrecision(5)} S<br>T = hρ₁ = ${fmt(T, 2)} Ω·m²</div>`, 'Sum h/ρ for longitudinal conductance and hρ for transverse resistance across finite layers. Exclude the infinite lower half-space. Electrical T is distinct from hydraulic transmissivity.')}</div>`
  );
}
const grid = Array.from({ length: 4900 }, (_, k) => field(k % 70, Math.floor(k / 70)));
export function ambiguity(s) {
  const here = grid[s.j * 70 + s.i],
    keys = Object.keys(fields);
  const meta = `Synthetic · 70 × 70 nodes · x = ${fmt(here.x)}, y = ${fmt(here.y)} · normalized coordinates`;
  const notes = [
    'A diagonal Gaussian ridge represents fractures. Greater intensity increases permeability in the toy model.',
    'A Gaussian clay patch suppresses permeability while increasing electrical conduction.',
    'A bounded fraction responds to fracture intensity and a smooth north–south variation.',
    'A smooth weathering basin and a smaller fracture contribution set the available thickness.',
    'ρ = 600 / (1 + 7 saturation + 12 clay). Saturation and clay can each lower resistivity.',
    'T* = K × thickness × saturation. K = 0.1 + 4 fracture × (1 − 0.9 clay) in assumed m/day. This field is independent of the flow experiment.',
  ];
  return (
    intro(
      'Synthetic · dimensionless domain',
      'Hydrogeophysical ambiguity',
      'A conductive zone can reflect saturation or clay. Compare the same location across all six properties.',
    ) +
    panel(
      s,
      'Linked transect',
      `<div class="controls">${num('i', 'Column', s, true)}${num('j', 'Row', s, true)}<div class="formula">x ${fmt(here.x)} · y ${fmt(here.y)}</div></div><p>Select any map cell. The profiles sample the horizontal line through the crosshair.</p>`,
      'All fields share 70 × 70 nodes. These arbitrary coordinates have no geographic meaning. Changing a row updates every profile.',
    ) +
    `<div class="triple">${keys
      .map((key, k) => {
        const [name, unit] = fields[key],
          values = grid.map((t) => t[key]);
        const a = heat(values, 70, 70, unit, s),
          pr = profile(values.slice(s.j * 70, s.j * 70 + 70), unit, s.i);
        a.body += `<g transform="translate(0 ${a.h}) scale(${a.w / pr.w})">${pr.body}</g>`;
        a.h += (a.w / pr.w) * pr.h;
        return chart(
          s,
          name,
          meta + ' · ' + unit,
          a,
          [
            ['x', 'y', key + ' (' + unit + ')', 'on_profile'],
            ...grid.map((t, n) => [t.x, t.y, t[key], Math.floor(n / 70) === s.j ? 1 : 0]),
          ],
          notes[k],
          `<p class="reading">${fmt(here[key])} ${unit}</p>`,
        );
      })
      .join('')}</div>`
  );
}
export function hydraulic(s, d, result) {
  const analytic = 5 * (s.left - s.right),
    uniform = s.grid === 'uniform';
  const controls = panel(
    s,
    'Fixed boundary heads',
    `<div class="controls">${num('left', 'West head (m)', s, true)}${num('right', 'East head (m)', s, true)}<button data-reset="heads">Reset heads</button></div><p id="solver" role="status">${result ? 'Converged · ' + result.iterations + ' iterations · signed positive eastward' : 'Solving the water balance…'}</p>`,
    'For steady confined flow, ∇·(T∇H) = 0. The west and east boundaries have fixed heads. North and south are sealed. No pumping wells or recharge are included. The worker uses harmonic face transmissivity and half-cell boundary distances.',
  );
  const header =
    intro(
      'Synthetic · 200 × 100 m',
      'Groundwater flow',
      'Explore a steady confined aquifer on an 80 × 40 finite-volume grid.',
      options('grid', { uniform: 'Uniform', heterogeneous: 'Heterogeneous' }, s),
    ) + controls;
  if (!result) return header;
  const { west, east, H, balance, maxResidual } = result;
  const meta = `Synthetic · ${s.grid} T · 80 × 40 · 2.5 m cells · west ${s.left} m · east ${s.right} m · no N/S flux`;
  const T = d.flow.map((r) => (uniform ? 10 : r.T_m2_day));
  const rows = [
    ['x_m', 'y_m', 'T_m2_day', 'head_m'],
    ...d.flow.map((r, i) => [r.x_m, r.y_m, T[i], H[i]]),
  ];
  const err = Math.max(
    ...d.flow.map((r, i) => Math.abs(H[i] - (s.left + ((s.right - s.left) * r.x_m) / 200))),
  );
  return (
    header +
    panel(
      s,
      'Water balance',
      stats([
        ['West · signed', fmt(west), 'm³/day'],
        ['East · signed', fmt(east), 'm³/day'],
        ['Imbalance', balance.toExponential(2), 'm³/day'],
        ['Max cell residual', maxResidual.toExponential(2), 'm³/day'],
      ]) +
        `<p>${uniform ? 'Analytical Q = T Lᵧ ΔH / Lₓ = ' + analytic + ' m³/day · Maximum head error ' + err.toExponential(2) + ' m' : 'The uniform analytical formula does not apply to this variable T field.'}</p>`,
      'Both signed rates are positive from west to east. Negative values indicate westward flow. Their absolute difference measures global imbalance, while the largest cell residual checks local conservation.',
    ) +
    `<div class="columns">${chart(s, 'Transmissivity', meta, heat(T, 80, 40, 'm²/day'), rows, 'Transmissivity integrates hydraulic conductivity over saturated thickness. Compare T = 10 m²/day with a sinuous conductive channel and low-T inclusion.')}
 ${chart(s, 'Hydraulic head', meta, heat(H, 80, 40, 'm', { contour: true }), rows, 'White lines are equipotentials at tenths of the cell-head range. Closer spacing indicates a steeper hydraulic gradient. Equal boundary heads yield a constant field.')}</div>`
  );
}
