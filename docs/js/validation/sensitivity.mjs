/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { partition, evaluateFolds } from './cv.mjs';

// Keep the number of folds and exclusion radius common across the four layouts.
// Coordinate sorting removes dependence on input row order and discharge.
export function sensitivity(input, width, buffer) {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(buffer) || buffer < 0)
    throw Error('Enter a positive block width and a nonnegative buffer in metres.');
  if (input.length < 2 || input.length > 1000) throw Error('Use 2–1,000 distinct sites.');
  const sites = [...input].sort((a, b) => a.easting_m - b.easting_m || a.northing_m - b.northing_m);
  const xMin = sites[0].easting_m,
    yMin = Math.min(...sites.map((t) => t.northing_m));
  const span = Math.max(
    sites.at(-1).easting_m - xMin,
    Math.max(...sites.map((t) => t.northing_m)) - yMin,
  );
  if (!(span > 0) || span / width > 1e9 || width > span || buffer > 2 * span)
    throw Error('Keep block width within the survey span. Reduce the buffer or check units.');
  const layouts = [
    [0, 0],
    [0.5, 0],
    [0, 0.5],
    [0.5, 0.5],
  ].map(([dx, dy]) => {
    const blocks = new Map();
    for (const site of sites) {
      const col = Math.floor((site.easting_m - xMin) / width - dx);
      const row = Math.floor((site.northing_m - yMin) / width - dy);
      const key = col + ',' + row;
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key).push(site);
    }
    return { dx, dy, blocks: [...blocks.values()] };
  });
  const k = Math.min(5, ...layouts.map((l) => l.blocks.length));
  if (k < 2) throw Error('Use a smaller width so each layout has at least two blocks.');
  const results = layouts.map(({ dx, dy, blocks }) => {
    const info = { dx, dy, occupied: blocks.length };
    const tests = partition(blocks, k);
    try {
      const { folds, predictions, metrics } = evaluateFolds(sites, tests, buffer);
      const errors = predictions.idw.map((p, i) => ({
        ...p,
        mean: predictions.mean[i].predicted_ls,
        training: folds[p.fold - 1].train.length,
        excluded: folds[p.fold - 1].excluded.length,
      }));
      return {
        ...info,
        metrics,
        errors,
        nearest: Math.min(...errors.map((t) => t.near)),
        minTraining: Math.min(...folds.map((f) => f.train.length)),
      };
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      return { ...info, reason: e.message };
    }
  });
  return { width, buffer, k, xMin, yMin, results };
}
