/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { capacity, mean } from '../science.mjs';
import { readRows } from './csv.mjs';
export const scenarios = {
  ondo: 'Ondo State — Basement Complex (Observed, 36 sites)',
  malawi: 'Malawi — Step tests [Observed]',
  alluvial: 'Alluvial Basin [Synthetic]',
  ridge: 'Fractured Ridge [Synthetic]',
  local: 'Custom boreholes · local CSV',
};
export function parseBoreholes(text) {
  const rows = readRows(
    text,
    ['x', 'y', 'discharge'],
    ['drawdown', 'elevation', 'geology', 'total_depth', 'screen_length'],
    1000,
  );
  return groupBoreholes(rows);
}

export function malawiSurvey({ records }) {
  const dataset = groupBoreholes(records);
  dataset.records.forEach((record, i) => {
    const { sourceRow, latitude, longitude, passed, stabilised } = records[i];
    Object.assign(record, { sourceRow, latitude, longitude, passed, stabilised });
    if (stabilised !== 'Yes')
      record.flags.push(
        stabilised === 'No' ? 'Level did not stabilise' : 'Stabilisation status N/A',
      );
  });
  return dataset;
}

function groupBoreholes(rows) {
  const groups = new Map();
  const records = rows.map((r, i) => {
    const record = {
      id: i + 1,
      easting_m: r.x,
      northing_m: r.y,
      yield_ls: r.discharge,
      geology: r.geology ?? 'Unknown',
      elevation_m: r.elevation,
      drawdown_m: r.drawdown,
      capacity: r.drawdown ? capacity(r.discharge, r.drawdown) : null,
      total_depth_m: r.total_depth,
      screen_length_m: r.screen_length,
      flags: r.screen_length > r.total_depth ? ['Screen length exceeds total depth'] : [],
    };
    const key = [r.x, r.y].join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
    return record;
  });
  const sites = Array.from(groups.values(), (group) => {
    const first = group[0],
      elevations = group.map((t) => t.elevation_m).filter(Number.isFinite);
    return {
      site_id: 'S' + first.id,
      easting_m: first.easting_m,
      northing_m: first.northing_m,
      geology: group.every((t) => t.geology === first.geology) ? first.geology : 'MIXED',
      elevation_m: elevations.length ? mean(elevations) : null,
      yield_ls: mean(group.map((t) => t.yield_ls)),
      records: group.map((t) => t.id),
    };
  });
  return { records, sites };
}

// Paired sites near block boundaries make the effect of buffering observable.
// Both fields use the same sampling geometry and deterministic small-scale variation.
export function benchmark(name) {
  const rows = ['x,y,discharge,geology'];
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 10; i++) {
      const x = 1000 + Math.floor(i / 2) * 3000 + (i % 2) * 260,
        y = 600 + j * 2400 + 180 * Math.sin(i * 8 + j);
      const noise = 0.15 * Math.sin(i * 63 + j * 23);
      const q =
        name === 'alluvial'
          ? 1 + 4 * Math.exp(-(((x - 7200) / 5400) ** 2 + ((y - 6100) / 6000) ** 2))
          : 0.6 + 5 * Math.exp(-(((x - y - 900) / 850) ** 2));
      rows.push(
        [
          x,
          Math.round(y),
          +(q + noise).toFixed(4),
          name === 'alluvial' ? 'Alluvium' : 'Bedrock',
        ].join(),
      );
    }
  return parseBoreholes(rows.join('\n'));
}
