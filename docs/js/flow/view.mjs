/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { intro, panel, num, options, stats, fmt, chart } from '../ui.mjs';
import { radialCheck } from './flux.mjs';
import { heat } from '../plot.mjs';

export function hydraulic(s, d, result) {
  const uniform = s.grid === 'uniform',
    enabled = s.well === 'on';
  const header =
    intro(
      'Synthetic · 200 × 100 m',
      'Groundwater flow',
      'Trace how a confined aquifer responds to boundary heads, pumping and injection.',
      options('grid', { uniform: 'Uniform', heterogeneous: 'Heterogeneous' }, s),
    ) +
    panel(
      s,
      'Boundary heads & pumping',
      `<div class="controls flow-controls">${num('left', 'West head (m)', s, true)}${num('right', 'East head (m)', s, true)}<button data-reset="heads">Reset heads</button>
    <div><span class="label">Darcy arrows</span>${options('vectors', { off: 'Off', on: 'On' }, s)}</div>
    <div><span class="label">Pumping well</span>${options('well', { off: 'Off', on: 'On' }, s)}</div></div>
    ${
      enabled
        ? `<div class="controls">${num('wx', 'Well x (m)', s, true)}${num('wy', 'Well y (m)', s, true)}${num('rate', 'Q (m³/day)', s, true)}</div>
    <p>Positive Q extracts water. Negative Q injects it. Tap the head map to move the well.</p>`
        : ''
    }
    <p id="solver" role="status">${result ? 'Converged · ' + result.iterations + ' iterations · 80 × 40 cells' : 'Solving the water balance…'}</p>`,
      'The west and east heads are fixed. North and south are sealed. The steady finite-volume solver uses harmonic transmissivity at faces. A well acts on the 2.5 m cell containing the specified point, measured from the southwest corner. The cell head cannot resolve borehole losses.',
    );
  if (!result) return header;
  const { H, west, east, balance, maxResidual, cell, rate, qx, qy, drawdown } = result;
  const location = d.flow[cell];
  const meta = `Synthetic · ${s.grid} T · 80 × 40 · 2.5 m cells · west ${s.left} m · east ${s.right} m · no N/S flux · ${enabled ? 'well cell (' + location.x_m + ', ' + location.y_m + ') m · Q ' + rate + ' m³/day (+ extraction)' : 'no well'} · Darcy arrows ${s.vectors}`;
  const T = d.flow.map((t) => (uniform ? 10 : t.T_m2_day));
  const check = enabled && uniform ? radialCheck(result, T[cell]) : null;
  const benchmark = !enabled
    ? ''
    : !uniform
      ? '<p>Choose Uniform for the Thiem radial comparison.</p>'
      : check
        ? `<div id="thiem" class="formula"><strong>Thiem comparison · s(${check.inner} m) − s(${check.outer} m)</strong><br>
      Radial solution ${fmt(check.analytic)} m · Grid ${fmt(check.model)} m · Difference ${fmt(check.model - check.analytic)} m</div>`
        : '<p id="thiem">Move the well at least 20 m from every edge for the Thiem comparison.</p>';
  const rows = [
    [
      'x_m',
      'y_m',
      'T_m2_day',
      'head_m',
      'qx_m2_day',
      'qy_m2_day',
      'withdrawal_m3_day',
      'drawdown_m',
    ],
    ...d.flow.map((t, i) => [
      t.x_m,
      t.y_m,
      T[i],
      H[i],
      qx[i],
      qy[i],
      i === cell ? rate : 0,
      drawdown[i],
    ]),
  ];
  const error = Math.max(
    ...d.flow.map((t, i) => Math.abs(H[i] - (s.left + ((s.right - s.left) * t.x_m) / 200))),
  );
  const summary = enabled
    ? `Well cell (${location.x_m}, ${location.y_m}) m · Head ${fmt(H[cell])} m · ${rate < 0 ? 'Rise' : 'Drawdown'} ${fmt(Math.abs(drawdown[cell]))} m relative to no well · Q = ${rate} m³/day`
    : uniform
      ? `Analytical Q = T Lᵧ ΔH / Lₓ = ${5 * (s.left - s.right)} m³/day · Maximum head error ${error.toExponential(2)} m`
      : 'The uniform analytical formula does not apply to this variable T field.';
  const head = heat(H, 80, 40, 'm', { contour: true, flux: result, vectors: s.vectors === 'on' });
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
        `<p class="well-summary">${summary}</p>` +
        benchmark,
      'Both boundaries are positive eastward. Imbalance = |west − east − Q|. Local residuals check every cell, including the well. A confined, steady model assumes the aquifer stays saturated. It cannot predict sustainable pumping rates.' +
        (check
          ? ' The Thiem difference Q ln(r₂/r₁)/(2πT) assumes radial flow to a fully penetrating well in a uniform confined aquifer. The grid averages four cardinal samples at each radius from the well cell centre. Rectangular boundaries and finite cells affect the difference.'
          : ''),
    ) +
    `<div class="columns flow-maps">${chart(
      s,
      'Hydraulic head',
      meta,
      head,
      rows,
      'White contours divide the head range into tenths. Arrows show depth-integrated flux q = −T∇H in m²/day, averaged from face flows. Length is compressed for visibility. CSV exports contain the signed components. Pore velocity also requires thickness and porosity.',
      `<p>White contours · equal head${s.vectors === 'on' ? ' · Arrows follow flow' : ''}${enabled ? ' · Ring marks well' : ''}</p>`,
    )}
    ${chart(
      s,
      enabled ? 'Head change from pumping' : 'Transmissivity',
      meta,
      enabled ? heat(drawdown, 80, 40, 'm', { contour: true }) : heat(T, 80, 40, 'm²/day'),
      rows,
      enabled
        ? 'Drawdown equals head without pumping minus head with the well. Negative values indicate injection. The reference solution uses identical boundary heads and transmissivity.'
        : 'Transmissivity integrates conductivity over thickness. The heterogeneous case contains a conductive channel and a low-T inclusion.',
      enabled ? '<p>Drawdown (+) · rise (−) relative to no well</p>' : '',
    )}
    </div>` +
    (enabled
      ? chart(
          s,
          'Transmissivity',
          meta,
          heat(T, 80, 40, 'm²/day'),
          rows,
          'Compare the high-T channel and low-T inclusion with the flow directions.',
        )
      : '')
  );
}
