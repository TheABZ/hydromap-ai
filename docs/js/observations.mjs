/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { esc } from './exports.mjs';
import { capacity } from './science.mjs';
import { intro, options, chart, panel, num, fmt } from './ui.mjs';
import { bars, axes, line, dot } from './plot.mjs';
export function observations(s, d) {
  const raw = s.mode === 'raw',
    set = raw ? d.records : d.sites;
  const meta = `Published Ondo pumping tests · Elemile et al. (2020) · ${raw ? '37 records' : '36 coordinate means'}`;
  const dist = Array.from({ length: 6 }, (_, i) => [
    `${i / 2}–${(i + 1) / 2}`,
    set.filter((t) => Math.floor(2 * t.yield_ls) === i).length,
  ]);
  const geo = [...new Set(set.map((r) => r.geology))]
    .sort()
    .map((g) => [g, set.filter((r) => r.geology === g).length]);
  const sorted = [...d.sites].sort((a, b) => a.bootstrap_sd_ls - b.bootstrap_sd_ls);
  const a = axes([0, 37], [0, 0.32], 'Site rank', 'Ridge SD (L/s)', {
    w: 590,
    h: 225,
    xt: [1, 9, 18, 27, 36],
  });
  sorted.forEach((t, i) => {
    a.body +=
      line(a.x(i + 1), a.y(0), a.x(i + 1), a.y(t.bootstrap_sd_ls)) +
      dot(
        a.x(i + 1),
        a.y(t.bootstrap_sd_ls),
        undefined,
        4,
        t.site_id + ' · ' + fmt(t.bootstrap_sd_ls),
      );
  });
  const head = raw
    ? [
        'Record',
        'E (m)',
        'N (m)',
        'Geology',
        'Elevation (m)',
        'Q (L/s)',
        'Drawdown (m)',
        'C (m³/day/m)',
        'Depth (m)',
        'Install (m)',
        'Static level (m)',
        'Screen (m)',
      ]
    : ['Site', 'E (m)', 'N (m)', 'Geology', 'Elevation (m)', 'Q (L/s)', 'Records', 'SD (L/s)'];
  const rows = set.map((r) => [
    r.id ?? r.site_id,
    r.easting_m,
    r.northing_m,
    r.geology,
    r.elevation_m,
    r.yield_ls,
    ...(raw
      ? [
          r.drawdown_m,
          fmt(capacity(r.yield_ls, r.drawdown_m), 2),
          r.total_depth_m,
          r.installation_depth_m,
          r.static_water_level_m,
          r.screen_length_m,
        ]
      : [r.records.join(', '), fmt(r.bootstrap_sd_ls)]),
  ]);
  return (
    intro(
      'Published observations · Ondo State',
      'Groundwater observations',
      'Explore reported pumping-test discharge and inspect the source records.',
      options('mode', { raw: '37 records', sites: '36 sites' }, s),
    ) +
    `<div class="columns">${chart(s, 'Discharge distribution', meta, bars(dist, 'Discharge bins (L/s) · count'), [['bin_ls', 'count'], ...dist], 'Each bin includes its lower limit. Only positive discharges were reported, so drilling success cannot be estimated.')}
 ${chart(s, 'Geology breakdown', meta, bars(geo, 'Geological code · count'), [['code', 'count'], ...geo], 'Source codes are retained. MIXED marks conflicting rock codes at one coordinate.')}</div>
 <div class="columns">${panel(s, 'Specific capacity', `<div class="controls">${num('q', 'Discharge Q (L/s)', s)}${num('s', 'Drawdown s (m)', s)}</div><div class="formula">C = 86.4 Q / s<br><strong>${fmt(capacity(s.q, s.s), 2)}</strong> m³/day/m</div>`, 'One litre per second is 86.4 m³ per day. Divide by drawdown to characterize the well at its test conditions. This alone cannot identify transmissivity.')}
 ${panel(
   s,
   'Coincident records',
   `<p>822618 E · 819599 N (m)</p>${d.records
     .filter((r) => [8, 18].includes(r.id))
     .map((r) => `<p>Record ${r.id} · ${esc(r.geology)} · ${r.yield_ls} L/s</p>`)
     .join('')}<div class="formula">S8 · MIXED · 1.255 L/s</div>`,
   'Both records survive in the source table. Taking their mean and flagging disagreement keeps one coordinate from appearing on both sides of a split.',
 )}</div>
 <div class="columns">${chart(s, 'Bootstrap sensitivity', 'Derived · Elemile et al. (2020) · 36 Ondo sites · ridge · 80 resamples · seed 9', a, [['site', 'sd_ls'], ...sorted.map((t) => [t.site_id, t.bootstrap_sd_ls])], 'The standard deviation of 80 ridge fits measures sensitivity to resampling sites. Spatial dependence and measurement noise are omitted. These are not prediction intervals.')}
 ${panel(
   s,
   'Source quality flags',
   d.records
     .filter((t) => t.flags.length)
     .map((t) => `<p><span class="badge">Record ${t.id}</span> ${esc(t.flags[0])}</p>`)
     .join(''),
   'Review screen lengths exceeding total depth and elevation differences above 50 m within 20 m horizontally. Values remain unchanged. Screen length is excluded from regression.',
 )}</div>
 ${panel(s, raw ? 'Source records' : 'Aggregated sites', `<div class="table" tabindex="0"><table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, 'Easting and northing are in reported metres. The datum and zone are unconfirmed. The site table averages exact duplicates only.')}`
  );
}
