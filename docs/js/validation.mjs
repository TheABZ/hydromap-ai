/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { models as referenceModels, designs as referenceDesigns } from './state.mjs';
import { score, distance, idw, mean } from './science.mjs';
import { axes, dot, text, line, teal, amber, blue, slate } from './plot.mjs';
import { intro, guide, fmt, stats, chart, panel, select, options, legend } from './ui.mjs';

import { gridCheck } from './validation/check-view.mjs';
import { siteMap } from './validation/map.mjs';
import { source } from './observations/source.mjs';
export function validation(s, d) {
  const local = !!d.label;
  const designs = local
    ? { random: 'Random', block: 'Spatial blocks', buffered: 'Buffered spatial' }
    : referenceDesigns;
  const models = local ? { idw: 'IDW', mean: 'Training mean' } : referenceModels;
  if (d.sites.length < 2)
    return (
      intro(
        d.label,
        'Spatial validation',
        'Use at least two distinct locations for held-out predictions.',
      ) + source(s, d)
    );
  const buffered = local ? 'buffered' : 'spatial_15km_buffer2';
  const origin = local ? ` · Origin (${d.xmin}, ${d.ymin}) m` : '';

  const design = d.splits[s.scheme],
    fold = design.folds[s.fold - 1];
  const calculated = local ? new Map(design.predictions[s.model].map((p) => [p.site_id, p])) : null;
  const data = d.sites.map((site) => {
    const prediction =
      calculated?.get(site.site_id) ??
      d.predictions.find(
        (r) => r.scheme === s.scheme && r.site_id === site.site_id && r.model === s.model,
      );
    const split = design.folds[prediction.fold - 1];
    const train = local ? null : d.sites.filter((t) => split.train.includes(t.site_id));
    const predicted = local
      ? prediction.predicted_ls
      : s.model === 'idw'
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
      near: prediction.near ?? Math.min(...train.map((t) => distance(t, site))),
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
    `<div><span class="label">Map fold</span>${options('fold', Object.fromEntries(design.folds.map((f) => [f.fold, f.fold])), s)}</div>`;
  const meta = `${d.label ?? 'Ondo · Elemile et al. (2020)'}${origin} · ${models[s.model]} · ${designs[s.scheme]} · Teal train, orange test, blue excluded · Map fold ${s.fold} · Held-out estimates across ${design.folds.length} folds · ${design.width_km ? 'width ' + design.width_km + ' km · buffer ' + design.buffer_km + ' km' : 'random split'}`;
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
  const { map, X: mapX, Y: mapY, radius } = siteMap(d, data, design);
  const width = design.width_km;
  const lengthLabel = (km) =>
    local && d.span < 100000 ? fmt(km * 1000, 1) + ' m' : +km.toPrecision(5) + ' km';
  const lim = local ? Math.max(1e-8, ...data.map((t) => t.yield_ls)) * 1.06 : 3.2;
  const bound = local ? Math.max(lim * 0.05, ...data.map((t) => Math.abs(t.error))) * 1.05 : 2.4;
  const scatter = axes([0, lim], [0, lim], 'Observed (L/s)', 'Predicted (L/s)');
  scatter.body += line(
    scatter.x(0),
    scatter.y(0),
    scatter.x(lim),
    scatter.y(lim),
    slate,
    '5 5',
    1.5,
  );
  const err = axes([0, lim], [-bound, bound], 'Observed (L/s)', 'Error (L/s)', { w: 500, h: 220 });
  err.body += line(err.x(0), err.y(0), err.x(lim), err.y(0), slate, '4 4');
  for (const t of [...data.filter((t) => t !== active), active]) {
    const X = mapX(t),
      Y = mapY(t),
      id = t.site_id.slice(1),
      color = t.role === 'Train' ? teal : t.role === 'Test' ? amber : blue;
    const tip = `${t.site_id} · ${t.role} · ${t.yield_ls} L/s · held out in fold ${t.fold}`;
    if (t.role === 'Test' && design.buffer_km)
      map.body += `<circle cx="${X}" cy="${Y}" r="${radius}" stroke="${amber}" fill="${amber}" fill-opacity=".08" stroke-dasharray="3 2"/>`;
    function mark(X, Y, r) {
      if (data.length > 150) r = 3;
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
    .map(([icon, name, c], i) =>
      text(map.w / 2 + (i - 1) * 140, map.h + 18, icon + ' ' + name, 'middle', 14, c),
    )
    .join('');
  map.h += 26;
  const details = `<div class="inspect">${select('site', 'Inspect site', Object.fromEntries(data.map((t) => [t.site_id.slice(1), t.site_id + ' · ' + (s.scenario === 'malawi' ? fmt(t.yield_ls, 2) + ' L/s' : t.geology)])), s)}
<div><small>Observed</small><b>${fmt(active.yield_ls)}</b></div><div><small>Predicted</small><b>${fmt(active.predicted)}</b></div><div><small>Error · L/s</small><b>${fmt(active.error)}</b></div></div><p>${active.role} here · Held out in fold ${active.fold} · Nearest training site in that split ${active.near < 1000 ? fmt(active.near, 1) + ' m' : fmt(active.near / 1000) + ' km'}</p>`;
  const comparison = panel(
    s,
    'All validation designs',
    `<div class="table" tabindex="0"><table><caption>Pooled R² · ${data.length} sites per design</caption><thead><tr><th>Design</th><th>Min. distance</th><th>Test sites by fold</th>${Object.values(
      models,
    )
      .map((name) => `<th>${name}</th>`)
      .join('')}</tr></thead><tbody>${Object.entries(designs)
      .map(([key, label]) => {
        const row = d.splits[key],
          gap = Math.min(...row.folds.map((f) => f.nearest_train_km));
        return `<tr><th scope="row">${label}</th><td>${gap < 1 ? fmt(gap * 1000, 1) + ' m' : fmt(gap) + ' km'}</td><td>${row.folds.map((f) => f.test.length).join(' · ')}</td>${Object.keys(
          models,
        )
          .map(
            (m) =>
              `<td class="${key === s.scheme && m === s.model ? 'selected' : ''}">${fmt(row.metrics[m].r2)}</td>`,
          )
          .join('')}</tr>`;
      })
      .join('')}</tbody></table></div>`,
    local
      ? 'Coordinates are grouped into square blocks one quarter of the longest survey span wide. The buffer excludes training sites closer than one third of a block to any test site. Its radius is reduced only if needed to retain training data in every fold. Compare the spatial rows to isolate the effect of the buffer. A dash means constant discharge leaves R² undefined.'
      : 'Minimum distance here spans all five folds. Block width alone cannot guarantee separation. Compare the two 15 km rows to isolate the effect of removing training sites within 2 km of a test site. These are sensitivity experiments on a single sample.',
  );
  return (
    intro(
      local ? d.label + ' · ' + d.sites.length + ' sites' : 'Ondo State, Nigeria · 36 sites',
      'Spatial validation',
      s.scenario === 'malawi'
        ? 'How well can we predict maximum step rates at other rounded locations?'
        : 'How well does a model predict discharge away from familiar sites?',
      `<aside><div class="label">IDW · pooled R²</div><div class="compare"><button data-compare="random" title="Show random IDW">${fmt(d.splits.random.metrics.idw.r2)}<small>Random</small></button><span>⟶</span><button data-compare="${buffered}" title="Show buffered IDW">${fmt(d.splits[buffered].metrics.idw.r2)}<small>Buffered</small></button></div></aside>`,
    ) +
    source(s, d) +
    `<section class="card filter"><div class="controls">${controls}<div class="gap"><span class="label">Min. separation · fold ${s.fold}</span><b>${fold.nearest_train_km < 1 ? fmt(fold.nearest_train_km * 1000, 1) + ' m' : fmt(fold.nearest_train_km) + ' km'}</b></div></div>
${stats([
  ['Pooled R²', fmt(metrics.r2)],
  ['MAE', fmt(metrics.mae_ls), 'L/s'],
  ['RMSE', fmt(metrics.rmse_ls), 'L/s'],
  ['Bias', fmt(metrics.bias_ls), 'L/s'],
])}
<button type="button" id="jump-grid">Check grid sensitivity ↓</button>
${guide(s, 'Each site contributes one prediction made while it was held out. Changing the fold changes the highlighted partition only. R² = 1 − SSE/SST uses the global observed mean. Negative scores are possible. MAE averages absolute errors, RMSE weights large errors more strongly, and positive bias means overprediction. Mean and inverse-square IDW use training sites only. Ridge and forest estimates are available only for Ondo and replay Python fits.')}</section>
<div class="columns"><div>${chart(s, 'Borehole sites', meta, map, rows, local ? 'Axes show offsets from the minimum x and y. The CSV retains metre coordinates. Shading marks test blocks. Circles show the exclusion distance. Each coordinate contributes a single mean discharge.' : 'The grid uses reported metre coordinates divided by 1,000. CRS unconfirmed. Shaded blocks contain test sites. A 2 km buffer removes nearby training sites across block edges. Overlapping markers remain individually selectable in the inspector. No interpolation surface is implied.', `<p>${width ? 'Blocks ' + lengthLabel(width) + (design.buffer_km ? ' · buffer ' + lengthLabel(design.buffer_km) : '') : 'Shuffled ' + design.folds.length + '-fold split'}${local ? origin : ' · CRS unconfirmed'} · Select a marker</p>`, details)}</div>
<div class="stack">${chart(s, 'Observed vs. predicted', meta, scatter, rows, 'The dashed diagonal represents perfect predictions. Each point uses its own held-out fold. Marker colours follow the selected map fold.', legend(labels))}${chart(s, 'Residuals', meta, err, rows, 'Prediction minus observed discharge. Below zero, the model underestimates discharge. Look for systematic errors at the highest measured rates.')}</div></div>${comparison}${gridCheck(s, d)}`
  );
}
