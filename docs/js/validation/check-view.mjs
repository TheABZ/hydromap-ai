/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { fmt, chart, guide, legend } from '../ui.mjs';
import { teal, amber, slate, line, text, dot } from '../plot.mjs';

const labels = ['Unshifted', 'East ½', 'North ½', 'Both ½'];
const header = [
  'offset_x_blocks',
  'offset_y_blocks',
  'status',
  'occupied_blocks',
  'site',
  'test_fold',
  'training_n',
  'excluded_n',
  'nearest_train_m',
  'observed_ls',
  'idw_ls',
  'mean_ls',
  'idw_r2',
  'mean_r2',
  'idw_rmse_ls',
  'mean_rmse_ls',
];
function rowsFor({ dx, dy, occupied, reason, metrics, errors }) {
  if (reason) return [[dx, dy, reason, occupied, ...Array(header.length - 4).fill(null)]];
  const { mean, idw } = metrics;
  return errors.map((t) => [
    dx,
    dy,
    'complete',
    occupied,
    t.site_id,
    t.fold,
    t.training,
    t.excluded,
    t.near,
    t.observed_ls,
    t.predicted_ls,
    t.mean,
    idw.r2,
    mean.r2,
    idw.rmse_ls,
    mean.rmse_ls,
  ]);
}

function comparison(s, d, check) {
  const { results, k, width, buffer, xMin, yMin } = check;
  const valid = results.filter((r) => r.metrics);
  if (!valid.length)
    return '<p class="badge">Every layout lost a training fold. Reduce the buffer to run the comparison.</p>';
  const scores = valid.flatMap((r) => [r.metrics.idw.rmse_ls, r.metrics.mean.rmse_ls]);
  const min = Math.min(...scores),
    max = Math.max(...scores);
  const pad = Math.max((max - min) * 0.1, max * 0.005) || 1;
  const lo = Math.max(0, min - pad),
    span = max + pad - lo;
  const x = (v) => 109 + ((v - lo) / span) * 325;
  let body = '';
  for (let i = 0; i <= 4; i++) {
    const value = lo + (span * i) / 4;
    body +=
      line(x(value), 14, x(value), 212) +
      text(x(value), 231, value === 0 ? '0' : value.toPrecision(4).replace('e+', 'e'));
  }
  results.forEach((r, i) => {
    const y = 40 + 48 * i;
    body += text(93, y + 5, labels[i], 'end');
    if (r.reason) {
      body += text(120, y + 5, 'No training sites in a fold', 'start');
      return;
    }
    const a = x(r.metrics.idw.rmse_ls),
      b = x(r.metrics.mean.rmse_ls);
    body +=
      line(a, y - 6, b, y + 6, slate, '', 1.6) +
      dot(a, y - 6, teal, 5.5) +
      dot(b, y + 6, amber, 5.5);
  });
  body += text(272, 258, 'Held-out RMSE (L/s) · lower is better');
  const wins = valid.filter((t) => t.metrics.idw.rmse_ls < t.metrics.mean.rmse_ls).length;
  const meta = `${d.label ?? 'Ondo · Elemile et al. (2020)'} · ${d.sites.length} sites · ${k} folds · seed 42 · origin (${xMin}, ${yMin}) m · blocks ${width} m · buffer ${buffer} m · half-block shifts · teal IDW, orange mean`;
  const table = `<div class="table" tabindex="0"><table><caption>Training support and pooled IDW results</caption>
    <thead><tr><th>Grid</th><th>Min. train</th><th>Min. gap (m)</th><th>RMSE (L/s)</th><th>R²</th></tr></thead>
    <tbody>${results.map((r, i) => `<tr><th scope="row">${labels[i]}</th>${r.reason ? '<td colspan="4">Empty training fold</td>' : `<td>${r.minTraining}</td><td>${fmt(r.nearest, 1)}</td><td>${fmt(r.metrics.idw.rmse_ls, 4)}</td><td>${fmt(r.metrics.idw.r2)}</td>`}</tr>`).join('')}</tbody></table></div>`;
  const summary = `<p class="finding">IDW has lower RMSE than the training mean in <b>${wins} of ${valid.length}</b> valid layouts. ${wins > 0 && wins < valid.length ? 'The ranking changes with grid placement.' : ''}</p>
    <p>${k} folds · ${d.sites.length} sites per valid layout · ${4 - valid.length} unavailable</p>`;
  return (
    '<div class="columns">' +
    chart(
      s,
      'Error by grid position',
      meta,
      { body, w: 480, h: 268 },
      [header, ...results.flatMap(rowsFor)],
      'Each pair compares models on exactly the same test sites. Offsets shift the grid by half a block from the coordinate minima. See the CSV for each site’s held-out predictions, fold size and training distance.',
      legend([
        ['●', 'IDW', teal],
        ['●', 'Training mean', amber],
      ]),
    ) +
    `<section class="card"><h2>Does the ranking hold?</h2>${summary}${table}${guide(s, 'The smallest training set and nearest train–test pair across all folds indicate the support behind each result. A missing R² means discharge was constant. Layouts reuse the same sites, so the range is descriptive and cannot serve as a confidence interval.')}</section></div>`
  );
}

export function gridCheck(s, d) {
  const check = d.gridCheck;
  const width = check?.width ?? (d.label ? +(d.span / 4).toPrecision(7) : 15000);
  const buffer =
    check?.buffer ?? (d.label ? +(d.splits.buffered.buffer_km * 1000).toPrecision(7) : 2000);
  return `<section class="card grid-check" id="grid-check">
    <h2>Grid sensitivity</h2>
    <p>Does moving the block boundaries change which model wins? Compare IDW and the training mean across four grid positions.</p>
    <form class="controls" id="grid-form">
    <label>Block width (m)<input name="width" value="${width}" type="number" min="0.000000000000001" step="any" required></label>
    <label>Exclusion buffer (m)<input name="buffer" value="${buffer}" type="number" min="0" step="any" required></label>
    <button type="submit" class="primary">Run grid check</button>
    </form>
    <p role="status" id="grid-status"></p>
    ${guide(s, 'Choose distances for the intended prediction area before reading the scores. Half-block shifts in x, y and both axes test the effect of grid placement. Folds are rebuilt with seed 42. All layouts use the same number of folds and requested buffer. This separate experiment leaves the reference splits unchanged. Export the results to keep this check.')}
    </section><div id="grid-results">${check ? comparison(s, d, check) : ''}</div>`;
}
