/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { field, fields } from './science.mjs';
import { intro, chart, panel, num, fmt } from './ui.mjs';
import { heat, profile } from './plot.mjs';
export { resistivity } from './resistivity/view.mjs';
export { hydraulic } from './flow/view.mjs';
const grid = Array.from({ length: 4900 }, (_, k) => field(k % 70, Math.floor(k / 70)));
export function ambiguity(s) {
  const here = grid[s.j * 70 + s.i],
    keys = Object.keys(fields);
  const meta = `Synthetic · 70 × 70 nodes · x = ${fmt(here.x)}, y = ${fmt(here.y)} · normalized coordinates`;
  const notes = [
    'A diagonal Gaussian ridge represents fractures. Greater intensity increases permeability in the toy model.',
    'A Gaussian clay patch suppresses permeability while increasing electrical conduction.',
    'A bounded fraction responds to fracture intensity and a smooth north–south variation.',
    'A smooth weathering basin and a smaller fracture contribution set the available thickness.',
    'ρ = 600 / (1 + 7 saturation + 12 clay). Saturation and clay can each lower resistivity.',
    'T* = K × thickness × saturation. K = 0.1 + 4 fracture × (1 − 0.9 clay) in assumed m/day. This field is independent of the flow experiment.',
  ];
  return (
    intro(
      'Synthetic · dimensionless domain',
      'Hydrogeophysical ambiguity',
      'A conductive zone can reflect saturation or clay. Compare the same location across all six properties.',
    ) +
    panel(
      s,
      'Linked transect',
      `<div class="controls">${num('i', 'Column', s, true)}${num('j', 'Row', s, true)}<div class="formula">x ${fmt(here.x)} · y ${fmt(here.y)}</div></div><p>Select any map cell. The profiles sample the horizontal line through the crosshair.</p>`,
      'All fields share 70 × 70 nodes. These arbitrary coordinates have no geographic meaning. Changing a row updates every profile.',
    ) +
    `<div class="triple">${keys
      .map((key, k) => {
        const [name, unit] = fields[key],
          values = grid.map((t) => t[key]);
        const a = heat(values, 70, 70, unit, s),
          pr = profile(values.slice(s.j * 70, s.j * 70 + 70), unit, s.i);
        a.body += `<g transform="translate(0 ${a.h}) scale(${a.w / pr.w})">${pr.body}</g>`;
        a.h += (a.w / pr.w) * pr.h;
        return chart(
          s,
          name,
          meta + ' · ' + unit,
          a,
          [
            ['x', 'y', key + ' (' + unit + ')', 'on_profile'],
            ...grid.map((t, n) => [t.x, t.y, t[key], Math.floor(n / 70) === s.j ? 1 : 0]),
          ],
          notes[k],
          `<p class="reading">${fmt(here[key])} ${unit}</p>`,
        );
      })
      .join('')}</div>`
  );
}
