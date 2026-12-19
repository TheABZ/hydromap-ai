/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { darcy, face, wellCell, nx, ny } from './flow/flux.mjs';
// Cell-centred, square 2.5 m cells. Both boundary rates are positive eastward.
const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
export function flow(T, left = 20, right = 10, well = null) {
  const n = nx * ny,
    cell = well ? wellCell(well) : -1,
    rate = well?.rate ?? 0;
  if (
    T.length !== n ||
    !T.every((t) => Number.isFinite(t) && t > 0 && t <= 1e6) ||
    ![left, right].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e5)
  )
    throw Error('Invalid flow domain');
  const vector = () => new Float64Array(n);
  const east = vector(),
    north = vector(),
    D = vector(),
    b = vector(),
    H = vector(),
    z = vector(),
    r = vector(),
    p = vector(),
    Ap = vector();

  for (let i = 0; i < n; i++) {
    const j = i % nx;
    if (j < nx - 1) east[i] = face(T[i], T[i + 1]);
    if (i < n - nx) north[i] = face(T[i], T[i + nx]);
    const boundary = j === 0 || j === nx - 1 ? 2 * T[i] : 0;
    D[i] = boundary + east[i] + north[i] + (j ? east[i - 1] : 0) + (i >= nx ? north[i - nx] : 0);
    b[i] = boundary * (j ? right : left);
    H[i] = left + ((right - left) * (j + 0.5)) / nx;
  }
  if (well) b[cell] -= rate;
  function apply(x, out) {
    for (let i = 0; i < n; i++)
      out[i] =
        D[i] * x[i] -
        (east[i] ? east[i] * x[i + 1] : 0) -
        (north[i] ? north[i] * x[i + nx] : 0) -
        (i % nx ? east[i - 1] * x[i - 1] : 0) -
        (i >= nx ? north[i - nx] * x[i - nx] : 0);
  }
  // Diagonally preconditioned conjugate gradients, initialized with the analytical profile.
  apply(H, Ap);
  for (let i = 0; i < n; i++) {
    r[i] = b[i] - Ap[i];
    p[i] = z[i] = r[i] / D[i];
  }
  let rz = dot(r, z),
    iterations = 0;
  while (dot(r, r) > 1e-20 && iterations++ < 1500) {
    apply(p, Ap);
    const alpha = rz / dot(p, Ap);
    for (let i = 0; i < n; i++) {
      H[i] += alpha * p[i];
      r[i] -= alpha * Ap[i];
      z[i] = r[i] / D[i];
    }
    const next = dot(r, z);
    for (let i = 0; i < n; i++) p[i] = z[i] + (next / rz) * p[i];
    rz = next;
  }
  apply(H, Ap);
  const maxResidual = Math.max(...Ap.map((v, i) => Math.abs(v - b[i])));
  let west = 0,
    eastRate = 0;
  for (let i = 0; i < n; i += nx) {
    west += 2 * T[i] * (left - H[i]);
    const j = i + nx - 1;
    eastRate += 2 * T[j] * (H[j] - right);
  }
  const balance = Math.abs(west - eastRate - rate);
  if (!(maxResidual < 1e-8 && balance < 1e-8)) throw Error('Flow failed conservation checks');
  const baseline = well && rate ? flow(T, left, right).H : H;
  return {
    H,
    ...darcy(T, H, left, right),
    cell,
    rate,
    drawdown: baseline.map((v, i) => v - H[i]),
    west,
    east: eastRate,
    balance,
    maxResidual,
    iterations,
  };
}
