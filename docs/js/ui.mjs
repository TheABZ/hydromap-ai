/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { esc } from './exports.mjs';
import { ranges } from './state.mjs';
export const charts = [];
export const fmt = (x, n = 3) =>
  x == null
    ? '—'
    : (Math.abs(x) >= 1e5 || (x !== 0 && Math.abs(x) < 10 ** -n)
        ? x.toExponential(2)
        : x.toFixed(n)
      ).replace('-', '−');
export const opt = (k, list, value) =>
  `<select data-key="${k}">${Object.entries(list)
    .map(
      ([v, t]) =>
        `<option value="${esc(v)}" ${String(value) === v ? 'selected' : ''}>${esc(t)}</option>`,
    )
    .join('')}</select>`;
export const select = (k, label, list, s) => `<label>${label}${opt(k, list, s[k])}</label>`;
export const num = (k, label, s, slider = false) =>
  `<label>${label}${slider ? ' · ' + s[k] : ''}<input type="${slider ? 'range' : 'number'}" data-key="${k}" min="${ranges[k][0]}" max="${ranges[k][1]}" step="${slider ? 1 : 'any'}" value="${s[k]}" required><span class="field-error" role="alert">Enter a value from ${ranges[k][0]} to ${ranges[k][1]}.</span></label>`;
export const options = (k, list, s) =>
  `<div class="seg">${Object.entries(list)
    .map(
      ([v, t]) =>
        `<button data-set="${k}" value="${v}" aria-pressed="${String(s[k]) === v}">${t}</button>`,
    )
    .join('')}</div>`;
export const guide = (s, body) =>
  `<details ${s.guides === 'show' ? 'open' : ''}><summary>How to read this</summary><div>${body}</div></details>`;
export const stats = (items) =>
  `<div class="stats">${items.map(([name, value, unit = '']) => `<div><span>${name}</span><strong>${value}</strong> <small>${unit}</small></div>`).join('')}</div>`;
export const intro = (tag, title, description, extra = '') =>
  `<section class="intro"><div><div class="kicker">${tag}</div><h1>${title}</h1><p>${description}</p></div>${extra}</section>`;
export const panel = (s, title, body, note) =>
  `<section class="card"><h2>${title}</h2>${body}${guide(s, note)}</section>`;
export const malawiCredit =
  ' · Maximum step rate · positive subset · approximate grid, rounded locations · Adapted from Mhango, Paterson & Kumpukwe · BASEFlow · CC BY 4.0 · https://doi.org/10.5281/zenodo.15800110';
export function chart(s, title, meta, plot, rows, note, top = '', bottom = '') {
  if (s.scenario === 'ondo' && (s.tab === 'observations' || s.tab === 'validation'))
    meta +=
      ' · Adapted from Table 1, Water Corporation of Ondo State, CC BY 3.0 · DOI 10.1088/1755-1315/445/1/012022';
  if (s.scenario === 'malawi' && ['observations', 'validation'].includes(s.tab))
    meta += malawiCredit;
  const id = charts.push({ ...plot, title, meta, rows }) - 1;
  const { body, w, h } = plot;
  return `<section class="card"><div class="heading"><h2>${title}</h2><div class="save">${['svg', 'png', 'csv'].map((type) => `<button data-save="${id}" value="${type}" aria-label="Download ${title} ${type.toUpperCase()}">${type.toUpperCase()}</button>`).join('')}</div></div>
 ${top}<svg class="plot" data-chart="${id}" role="img" aria-label="${esc(title + ' · ' + meta)}" viewBox="0 0 ${w} ${h}">${body}</svg>${bottom}${guide(s, note)}</section>`;
}
export const legend = (items) =>
  `<div class="legend">${items.map(([symbol, label, c]) => `<span><b style="color:${c}">${symbol}</b> ${label}</span>`).join('')}</div>`;
