/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { positive, mean } from './science.mjs';
import { distances } from './resistivity/arrays.mjs';
export function layers(h, rho) {
  positive(h, rho);
  return [h / rho, h * rho];
}
export function wenner(a, r) {
  positive(a, r);
  return 2 * Math.PI * a * r;
}
export function forward(a, r, b, h, limit = 50000, array = 'wenner', ratio = 0.1) {
  positive(a, r, b, h);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) throw Error('Invalid term budget');
  const [near, far] = distances(array, ratio);
  const q = Math.min(r, b) / Math.max(r, b),
    k = (Math.sign(b - r) * (1 - q)) / (1 + q);
  if (Math.abs(k) >= 1) throw Error('Unresolvable contrast');
  let sum = 1,
    c = 0,
    power = 1;
  for (let n = 1; n <= limit + 1; n++) {
    const z = (h / a) * (2 * n),
      u = Math.hypot(near, z),
      v = Math.hypot(far, z);
    power *= k;
    const term = (2 * near * far * (near + far) * power) / u / v / (u + v);
    // Monotonically decreasing geometry gives a geometric or alternating tail bound.
    if (
      Math.abs(term) / (k > 0 ? 1 - k : 1) <= 1e-13 * sum &&
      Number.isFinite(sum * r) &&
      sum * r > 0
    )
      return sum * r;
    const y = term - c,
      t = sum + y;
    c = t - sum - y;
    sum = t;
  }
  throw Error('Series did not converge within the term budget');
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
function solve(A, b) {
  const m = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) {
    const pivot = m[i][i];
    if (!(pivot > 0)) throw Error('Singular inversion');
    m[i] = m[i].map((x) => x / pivot);
    for (let j = 0; j < 3; j++)
      if (j !== i) {
        const s = m[j][i];
        m[j] = m[j].map((x, k) => x - s * m[i][k]);
      }
  }
  return m.map((r) => r[3]);
}
export const bounds = [
  [10, 5000],
  [10, 5000],
  [0.1, 200],
];
export function invert(
  a,
  y,
  initial = [150, 500, 10],
  array = 'wenner',
  ratio = 0.1,
  sigma = null,
) {
  const distinct = new Set(a).size;
  if (
    a.length !== y.length ||
    distinct < 4 ||
    a.length > 100 ||
    initial.length !== 3 ||
    initial.some((x, i) => x < bounds[i][0] || x > bounds[i][1])
  )
    throw Error('Check initial model and distinct spacings');
  positive(...a, ...y, ...initial);
  const ratios = Array.isArray(ratio) ? ratio : a.map(() => ratio);
  if (ratios.length !== a.length || ratios.some((v) => !Number.isFinite(v)))
    throw Error('Supply one array geometry per reading.');
  if (
    sigma !== null &&
    (!Array.isArray(sigma) ||
      sigma.length !== a.length ||
      sigma.some((v) => !Number.isFinite(v) || v < 1e-6 || v > 2))
  )
    throw Error('Supply a positive log standard deviation for each measurement.');
  // One common scale keeps damping independent of the units of uncertainty.
  const precision = sigma ? sigma.map((v) => 1 / v) : a.map(() => 1);
  const scale = Math.sqrt(dot(precision, precision) / a.length);
  const clamp = (x, i) => Math.max(Math.log(bounds[i][0]), Math.min(Math.log(bounds[i][1]), x));
  const errors = (x) => {
    const model = x.map(Math.exp);
    return a.map(
      (s, i) => Math.log(forward(s, ...model, 50000, array, ratios[i])) - Math.log(y[i]),
    );
  };
  const residual = (x) => errors(x).map((v, i) => v * (precision[i] / scale));
  const jac = (x, e) =>
    x.map((_, j) =>
      residual(x.map((v, i) => v + (i === j ? 1e-5 : 0))).map((v, i) => (v - e[i]) / 1e-5),
    );
  let x = initial.map(Math.log),
    e = residual(x),
    cost = dot(e, e),
    lambda = 0.001,
    converged = false,
    iterations = 0;
  for (; iterations < 80; iterations++) {
    const J = jac(x, e),
      g = J.map((col) => -dot(col, e)),
      A = J.map((col, i) => J.map((other, j) => dot(col, other) + (i === j ? lambda : 0)));
    if (Math.max(...g.map((v, i) => Math.abs(clamp(x[i] + v, i) - x[i]))) < 1e-7) {
      converged = true;
      break;
    }
    const step = solve(A, g),
      trial = x.map((v, i) => clamp(v + step[i], i)),
      r = residual(trial),
      next = dot(r, r);
    if (next < cost) {
      converged = cost - next < 1e-15;
      x = trial;
      e = r;
      cost = next;
      lambda = Math.max(lambda / 3, 1e-12);
      if (converged) break;
    } else lambda *= 8;
  }
  const hits = x.map((v, i) => bounds[i].some((t) => Math.abs(Math.log(t) - v) < 1e-5));
  const warnings = [];
  if (!converged) warnings.push('Iteration limit reached');
  if (hits.some(Boolean))
    warnings.push('At bound: ' + ['ρ₁', 'ρ₂', 'h'].filter((_, i) => hits[i]).join(', '));
  const J = jac(x, e),
    basis = [];
  for (const col of J) {
    let v = col;
    for (const u of basis) {
      const p = dot(u, v);
      v = v.map((x, i) => x - p * u[i]);
    }
    const length = Math.sqrt(dot(v, v));
    if (length < 1e-5 * Math.sqrt(a.length)) break;
    basis.push(v.map((x) => x / length));
  }
  if (Math.abs(x[0] - x[1]) < 0.001 || basis.length < 3)
    warnings.push('Weak sensitivity · unresolved layer parameters');
  const raw = errors(x);
  return {
    params: x.map(Math.exp),
    rms: Math.sqrt(mean(raw.map((v) => v * v))),
    normalizedRms: sigma ? Math.sqrt(mean(raw.map((v, i) => (v / sigma[i]) ** 2))) : null,
    converged,
    distinct,
    hits,
    warnings,
    iterations,
  };
}
