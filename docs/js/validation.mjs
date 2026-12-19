/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { models, designs } from './state.mjs';
import { score, distance, idw, mean } from './science.mjs';
import { axes, dot, text, rect, line, teal, amber, blue, slate, soft } from './plot.mjs';
import { intro, guide, fmt, stats, chart, panel, select, options, legend } from './ui.mjs';

export function validation(s, d) {
  const design = d.splits[s.scheme],
    fold = design.folds[s.fold - 1];
  const data = d.sites.map((site) => {
    const prediction = d.predictions.find(
      (r) => r.scheme === s.scheme && r.site_id === site.site_id && r.model === s.model,
    );
    const split = design.folds[prediction.fold - 1];
    const train = d.sites.filter((t) => split.train.includes(t.site_id));
    const predicted =
      s.model === 'idw'
        ? idw(train, site)
        : s.model === 'mean'
          ? mean(train.map((x) => x.yield_ls))
          : prediction.predicted_ls;
    const role = fold.test.includes(site.site_id)
      ? 'Test'
      : fold.excluded.includes(site.site_id)
        ? 'Excluded'
        : 'Train';
    return {
      ...site,
      role,
      predicted,
      fold: prediction.fold,
      error: predicted - site.yield_ls,
      near: Math.min(...train.map((t) => distance(t, site))),
    };
  });
  const active = data.find((t) => t.site_id === 'S' + s.site);
  const metrics = score(
    data.map((t) => t.yield_ls),
    data.map((t) => t.predicted),
  );
  const controls =
    select('scheme', 'Validation design', designs, s) +
    select('model', 'Estimator', models, s) +
    `<div><span class="label">Map fold</span>${options('fold', { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }, s)}</div>`;
  const meta = `Ondo · Elemile et al. (2020) · ${models[s.model]} · ${designs[s.scheme]} · Teal train, orange test, blue excluded · Map fold ${s.fold} · Held-out estimates across five folds`;
  const rows = [
    [
      'site',
      'map_role',
      'test_fold',
      'easting_m',
      'northing_m',
      'observed_ls',
      'predicted_ls',
      'residual_ls',
      'nearest_train_m',
    ],
    ...data.map((t) => [
      t.site_id,
      t.role,
      t.fold,
      t.easting_m,
      t.northing_m,
      t.yield_ls,
      t.predicted,
      t.error,
      t.near,
    ]),
  ];
  const map = axes([776, 839], [790, 854], 'Reported easting (km)', 'Northing (km)', {
    w: 490,
    h: 480,
    xt: [780, 790, 800, 810, 820, 830],
    yt: [790, 800, 810, 820, 830, 840, 850],
  });
  const { x, y } = map;
  const width = design.width_km;
  if (width) {
    const cells = new Set();
    for (const t of data.filter((t) => t.role === 'Test')) {
      const a = Math.floor(t.easting_m / 1000 / width) * width,
        b = Math.floor(t.northing_m / 1000 / width) * width;
      if (cells.has([a, b].join())) continue;
      cells.add([a, b].join());
      const l = x(Math.max(776, a)),
        r = x(Math.min(839, a + width)),
        u = y(Math.min(854, b + width)),
        v = y(Math.max(790, b));
      map.body += rect(l, u, r - l, v - u, soft);
    }
    for (let i = Math.ceil(776 / width) * width; i < 839; i += width)
      map.body += line(x(i), 17, x(i), 426, slate, '4 5');
    for (let j = Math.ceil(790 / width) * width; j < 854; j += width)
      map.body += line(65, y(j), 468, y(j), slate, '4 5');
  }
  const scatter = axes([0, 3.2], [0, 3.2], 'Observed (L/s)', 'Predicted (L/s)', {
    xt: [0, 0.5, 1, 1.5, 2, 2.5, 3],
    yt: [0, 0.5, 1, 1.5, 2, 2.5, 3],
  });
  scatter.body += line(
    scatter.x(0),
    scatter.y(0),
    scatter.x(3.2),
    scatter.y(3.2),
    slate,
    '5 5',
    1.5,
  );
  const err = axes([0, 3.2], [-2.4, 2.4], 'Observed (L/s)', 'Error (L/s)', {
    w: 500,
    h: 220,
    xt: [0, 0.5, 1, 1.5, 2, 2.5, 3],
  });
  err.body += line(65, err.y(0), 478, err.y(0), slate, '4 4');
  for (const t of [...data.filter((t) => t !== active), active]) {
    const X = x(t.easting_m / 1000),
      Y = y(t.northing_m / 1000),
      id = t.site_id.slice(1),
      color = t.role === 'Train' ? teal : t.role === 'Test' ? amber : blue;
    const tip = `${t.site_id} · ${t.role} · ${t.yield_ls} L/s · held out in fold ${t.fold}`;
    if (t.role === 'Test' && design.buffer_km)
      map.body += `<circle cx="${X}" cy="${Y}" r="12.8" stroke="${amber}" fill="${amber}" fill-opacity=".08" stroke-dasharray="3 2"/>`;
    function mark(X, Y, r) {
      const ring =
        t === active
          ? `<circle cx="${X}" cy="${Y}" r="${r + 4}" stroke="${slate}" stroke-width="2" fill="none"/>`
          : '';
      if (t.role === 'Train') return ring + dot(X, Y, color, r, tip, id);
      return (
        ring +
        `<rect data-site="${id}" x="${X - r}" y="${Y - r}" width="${2 * r}" height="${2 * r}" transform="rotate(${t.role === 'Test' ? 45 : 0} ${X} ${Y})" fill="${color}" stroke="white"><title>${tip}</title></rect>`
      );
    }
    map.body += mark(X, Y, 6);
    scatter.body += mark(scatter.x(t.yield_ls), scatter.y(t.predicted), 5);
    err.body += mark(err.x(t.yield_ls), err.y(t.error), 4);
  }
  const labels = [
    ['●', 'Train ' + fold.train.length, teal],
    ['◆', 'Test ' + fold.test.length, amber],
    ['■', 'Excluded ' + fold.excluded.length, blue],
  ];
  map.body += labels
    .map(([icon, name, c], i) => text(125 + 122 * i, 499, icon + ' ' + name, 'middle', 14, c))
    .join('');
  map.h += 26;
  const details = `<div class="inspect">${select('site', 'Inspect site', Object.fromEntries(data.map((t) => [t.site_id.slice(1), t.site_id + ' · ' + t.geology])), s)}
<div><small>Observed</small><b>${fmt(active.yield_ls)}</b></div><div><small>Predicted</small><b>${fmt(active.predicted)}</b></div><div><small>Error · L/s</small><b>${fmt(active.error)}</b></div></div><p>${active.role} here · Held out in fold ${active.fold} · Nearest training site in that split ${active.near < 1000 ? fmt(active.near, 1) + ' m' : fmt(active.near / 1000) + ' km'}</p>`;
  const comparison = panel(
    s,
    'All validation designs',
    `<div class="table" tabindex="0"><table><caption>Pooled R² · 36 sites per design</caption><thead><tr><th>Design</th><th>Min. distance</th>${Object.values(
      models,
    )
      .map((name) => `<th>${name}</th>`)
      .join('')}</tr></thead><tbody>${Object.entries(designs)
      .map(([key, label]) => {
        const row = d.splits[key],
          gap = Math.min(...row.folds.map((f) => f.nearest_train_km));
        return `<tr><th scope="row">${label}</th><td>${gap < 1 ? fmt(gap * 1000, 1) + ' m' : fmt(gap) + ' km'}</td>${Object.keys(
          models,
        )
          .map(
            (m) =>
              `<td class="${key === s.scheme && m === s.model ? 'selected' : ''}">${fmt(row.metrics[m].r2)}</td>`,
          )
          .join('')}</tr>`;
      })
      .join('')}</tbody></table></div>`,
    'Minimum distance here spans all five folds. Block width alone cannot guarantee separation. Compare the two 15 km rows to isolate the effect of removing training sites within 2 km of a test site. These are sensitivity experiments on a single sample.',
  );
  return (
    intro(
      'Ondo State, Nigeria · 36 sites',
      'Spatial validation',
      'How well does a model predict discharge away from familiar sites?',
      `<aside><div class="label">IDW · pooled R²</div><div class="compare"><button data-compare="random" title="Show random IDW">0.668<small>Random</small></button><span>⟶</span><button data-compare="spatial_15km_buffer2" title="Show buffered IDW">−0.422<small>Buffered</small></button></div></aside>`,
    ) +
    `<section class="card filter"><div class="controls">${controls}<div class="gap"><span class="label">Min. separation · fold ${s.fold}</span><b>${fold.nearest_train_km < 1 ? fmt(fold.nearest_train_km * 1000, 1) + ' m' : fmt(fold.nearest_train_km) + ' km'}</b></div></div>
${stats([
  ['Pooled R²', fmt(metrics.r2)],
  ['MAE', fmt(metrics.mae_ls), 'L/s'],
  ['RMSE', fmt(metrics.rmse_ls), 'L/s'],
  ['Bias', fmt(metrics.bias_ls), 'L/s'],
])}
${guide(s, 'Each site contributes one prediction made while it was held out. Changing the fold changes the highlighted partition only. R² = 1 − SSE/SST uses the global observed mean. Negative scores are possible. MAE averages absolute errors, RMSE weights large errors more strongly, and positive bias means overprediction. The mean and inverse-square IDW are recalculated here. Ridge and forest replay Python fits using elevation and geology.')}</section>
<div class="columns"><div>${chart(s, 'Borehole sites', meta, map, rows, 'The grid uses reported metre coordinates divided by 1,000. CRS unconfirmed. Shaded blocks contain test sites. A 2 km buffer removes nearby training sites across block edges. Overlapping markers remain individually selectable in the inspector. No interpolation surface is implied.', `<p>${width ? 'Block width ' + width + ' km' : 'Shuffled five-fold split'} · CRS unconfirmed · Select a marker</p>`, details)}</div>
<div class="stack">${chart(s, 'Observed vs. predicted', meta, scatter, rows, 'The dashed diagonal represents perfect predictions. Each point uses its own held-out fold. Marker colours follow the selected map fold.', legend(labels))}${chart(s, 'Residuals', meta, err, rows, 'Prediction minus observed discharge. Below zero, the model underestimates discharge. The high-yield cluster is a useful check on transfer.')}</div></div>${comparison}`
  );
}
