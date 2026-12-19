/** @author Gabriel Chiazor Unomah · THEABZBRAND */
export const nx = 80,
  ny = 40,
  size = 2.5;
export const face = (a, b) => Math.min(a, b) * (2 / (1 + Math.min(a, b) / Math.max(a, b)));
export function wellCell({ x, y, rate }) {
  if (
    ![x, y, rate].every(Number.isFinite) ||
    x <= 0 ||
    x >= nx * size ||
    y <= 0 ||
    y >= ny * size ||
    Math.abs(rate) > 1e5
  )
    throw Error('Place the well inside the domain and check its rate.');
  return Math.floor(x / size) + nx * Math.floor(y / size);
}

// Average the same signed face flows as the discrete balance, per unit width.
// Components are vertically integrated discharge (m²/day), positive east and north.
export function darcy(T, H, left, right) {
  const qx = new Float64Array(H.length),
    qy = new Float64Array(H.length);
  for (let i = 0; i < H.length; i++) {
    const j = i % nx;
    const e = j < nx - 1 ? face(T[i], T[i + 1]) * (H[i] - H[i + 1]) : 2 * T[i] * (H[i] - right);
    const w = j ? face(T[i], T[i - 1]) * (H[i - 1] - H[i]) : 2 * T[i] * (left - H[i]);
    const n = i < H.length - nx ? face(T[i], T[i + nx]) * (H[i] - H[i + nx]) : 0;
    const s = i >= nx ? face(T[i], T[i - nx]) * (H[i - nx] - H[i]) : 0;
    qx[i] = (w + e) / (2 * size);
    qy[i] = (n + s) / (2 * size);
  }
  return { qx, qy };
}
