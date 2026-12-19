/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { weights, step, start } from './hankel.mjs';
import { distances } from './arrays.mjs';
import { positive } from '../science.mjs';
import { forward } from '../resistivity.mjs';
const nodes = weights.map((_, i) => Math.exp(step * (start + i)));

// r times the surface potential kernel, evaluated at electrode offset r.
// Recurse from the basement to the surface at each radial wavenumber.
function potential(r, r1, r2, r3, h1, h2) {
  let sum = 0;
  for (let i = 0; i < nodes.length; i++) {
    const lambda = nodes[i] / r;
    const t2 = Math.tanh(lambda * h2);
    const middle = (r2 * (r3 + r2 * t2)) / (r2 + r3 * t2);
    const t1 = Math.tanh(lambda * h1);
    sum += (weights[i] * r1 * (middle + r1 * t1)) / (r1 + middle * t1);
  }
  return sum;
}
export function threeLayer(a, r1, r2, r3, h1, h2, array = 'wenner', ratio = 0.1) {
  positive(a, r1, r2, r3, h1, h2);
  const [p, q] = distances(array, ratio);
  const u = (x) => potential(x * a, r1, r2, r3, h1, h2);
  const response = (q * u(p) - p * u(q)) / (q - p);
  positive(response);
  return response;
}

export function soundingSamples(s, rows) {
  if (s.sound === 'local') return rows.map((t) => t.observed_ohmm);
  return rows.map((t) => {
    const truth =
      s.array === 'wenner'
        ? t.true_ohmm
        : forward(t.spacing_m, 90, 650, 12, 50000, s.array, s.ratio);
    return s.noise === 'clean' ? truth : truth * (t.observed_ohmm / t.true_ohmm);
  });
}
export function response(a, s, parameters, ratio = s.ratio) {
  if (s.earth === 'three') return threeLayer(a, s.r1, s.r2, s.r3, s.h, s.h2, s.array, ratio);
  return forward(a, ...parameters, 50000, s.array, ratio);
}
