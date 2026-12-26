/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { esc } from './exports.mjs';
import { capacity } from './science.mjs';
import { intro, options, malawiCredit, chart, charts, panel, num, fmt } from './ui.mjs';
import { bars, axes, line, dot } from './plot.mjs';
import { source } from './observations/source.mjs';
export function observations(s, d) {
  const malawi = s.scenario === 'malawi';
  const raw = s.mode === 'raw',
    set = raw ? d.records : d.sites;
  const meta = d.label
    ? d.label + ' · ' + set.length + (raw ? ' records' : ' coordinate means')
    : `Published Ondo pumping tests · Elemile et al. (2020) · ${raw ? '37 records' : '36 coordinate means'}`;
  const step = d.label ? Math.max(...set.map((t) => t.yield_ls), 1e-8) / 6 : 0.5;
  const label = (n) => +n.toPrecision(3);
  const dist = Array.from({ length: 6 }, (_, i) => [
    `${label(i * step)}–${label((i + 1) * step)}`,
    set.filter((t) => Math.min(5, Math.floor(t.yield_ls / step)) === i).length,
  ]);
  const geo = [...new Set(set.map((r) => r.geology))]
    .sort()
    .map((g) => [g, set.filter((r) => r.geology === g).length]);
  const categories =
    geo.length > 10
      ? [...geo.slice(0, 9), ['Remaining', geo.slice(9).reduce((sum, t) => sum + t[1], 0)]]
      : geo;
  const sorted = d.label ? [] : [...d.sites].sort((a, b) => a.bootstrap_sd_ls - b.bootstrap_sd_ls);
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
  const head = [raw ? 'Record' : 'Site', 'E (m)', 'N (m)', 'Geology', 'Elevation (m)', 'Q (L/s)'];
  if (malawi) {
    head.splice(
      1,
      head.length - 1,
      'Local x (m)',
      'Local y (m)',
      raw ? 'Max Q (L/s)' : 'Mean max Q (L/s)',
      ...(raw ? ['Source row', 'Lat (°)', 'Lon (°)', 'Passed', 'Stabilised'] : ['Records']),
    );
  } else if (raw) {
    head.push('Drawdown (m)', 'C (m³/day/m)', 'Depth (m)');
    if (!d.label) head.push('Install (m)', 'Static level (m)');
    head.push('Screen (m)');
    if (d.label) head.push('Flags');
  } else {
    head.push('Records');
    if (!d.label) head.push('SD (L/s)');
  }
  const rows = set.map((r) => {
    if (malawi)
      return [
        r.id ?? r.site_id,
        r.easting_m,
        r.northing_m,
        r.yield_ls,
        ...(raw
          ? [r.sourceRow, r.latitude, r.longitude, r.passed, r.stabilised]
          : [r.records.join(', ')]),
      ];
    const row = [
      r.id ?? r.site_id,
      r.easting_m,
      r.northing_m,
      r.geology,
      r.elevation_m,
      r.yield_ls,
    ];
    if (raw) {
      row.push(
        r.drawdown_m,
        r.drawdown_m ? (r.capacity ?? capacity(r.yield_ls, r.drawdown_m)) : null,
        r.total_depth_m,
      );
      if (!d.label) row.push(r.installation_depth_m, r.static_water_level_m);
      row.push(r.screen_length_m);
      if (d.label) row.push(r.flags.join(', '));
    } else {
      row.push(r.records.join(', '));
      if (!d.label) row.push(r.bootstrap_sd_ls);
    }
    return row;
  });
  const title = raw ? 'Source records' : 'Aggregated sites';
  const tableExport = () => {
    if (!d.label) return '';
    const id =
      charts.push({ title, meta: malawi ? meta + malawiCredit : meta, rows: [head, ...rows] }) - 1;
    return `<div class="save"><button data-save="${id}" value="csv" aria-label="Download ${title} CSV">Export table CSV</button></div>`;
  };
  const display = (v, i) => (v == null ? '—' : !malawi && i === 7 ? fmt(v, raw ? 2 : 3) : esc(v));
  const duplicates = d.sites.filter((t) => t.records.length > 1);
  const flagged = d.records.filter((r) => r.flags.length);
  return (
    intro(
      d.label ?? 'Published observations · Ondo State',
      'Groundwater observations',
      malawi
        ? 'Inspect maximum pumping rates and original test flags. These rates depend on test conditions and equipment.'
        : 'Inspect discharge, drawdown and the records behind each site.',
      options('mode', { raw: d.records.length + ' records', sites: d.sites.length + ' sites' }, s),
    ) +
    source(s, d) +
    `<div class="columns">${chart(s, 'Discharge distribution', meta, bars(dist, 'Discharge bins (L/s) · count'), [['bin_ls', 'count'], ...dist], 'Bins include their lower limit. The final bin also includes its upper limit. Counts alone cannot establish drilling success.')}
 ${
   malawi
     ? panel(
         s,
         'Test conditions',
         `<p>Step-drawdown tests increase pumping in stages. The maximum recorded rate does not establish sustainable yield.</p><p>${d.records.filter((t) => t.passed === 'NA').length} tests lack a pass status. The table preserves the original codes.</p>`,
         'The published subset supplies no geology or paired drawdown for this analysis. The specific capacity calculator below is independent.',
       )
     : chart(
         s,
         'Geology breakdown',
         meta,
         bars(
           categories.map(([g, n]) => [g.length > 11 ? g.slice(0, 10) + '…' : g, n]),
           'Geological code · count',
         ),
         [['code', 'count'], ...geo],
         'CSV includes all unabridged labels. The display groups categories beyond the first nine if there are more than ten. MIXED marks conflicting rock codes at one coordinate.',
       )
 }</div>
 <div class="columns">${panel(s, 'Specific capacity', `<div class="controls">${num('q', 'Discharge Q (L/s)', s)}${num('s', 'Drawdown s (m)', s)}</div><div class="formula">C = 86.4 Q / s<br><strong>${fmt(capacity(s.q, s.s), 2)}</strong> m³/day/m</div>`, 'One litre per second is 86.4 m³ per day. Divide by drawdown to characterize the well at its test conditions. This alone cannot identify transmissivity.')}
 ${panel(
   s,
   'Coincident records',
   d.label
     ? duplicates
         .map(
           (t) => `<p>${t.site_id} · Records ${t.records.join(', ')} · ${fmt(t.yield_ls)} L/s</p>`,
         )
         .join('') || '<p>No repeated coordinates.</p>'
     : `<p>822618 E · 819599 N (m)</p>${d.records
         .filter((r) => [8, 18].includes(r.id))
         .map((r) => `<p>Record ${r.id} · ${esc(r.geology)} · ${r.yield_ls} L/s</p>`)
         .join('')}<div class="formula">S8 · MIXED · 1.255 L/s</div>`,
   'All records remain in the source table. Averaging repeated measurements keeps one coordinate from appearing on both sides of a split.',
 )}</div>
 <div class="columns">${malawi ? panel(s, 'Location precision', '<p>Positions are approximate to about a kilometre. Use the grid to compare regional validation designs. Individual well locations cannot be recovered.</p>', 'The local spherical grid uses a standard parallel of 14° S. Rounding can change nearest neighbours and block assignments.') : d.label ? panel(s, 'Coverage', `<p>${d.records.filter((t) => t.drawdown_m).length} of ${d.records.length} records have drawdown. Missing values are marked —.</p>`, 'Capacity is calculated only for measured drawdown. Exact coordinate matches share one mean discharge during validation.') : chart(s, 'Bootstrap sensitivity', 'Derived · Elemile et al. (2020) · 36 Ondo sites · ridge · 80 resamples · seed 9', a, [['site', 'sd_ls'], ...sorted.map((t) => [t.site_id, t.bootstrap_sd_ls])], 'The standard deviation of 80 ridge fits measures sensitivity to resampling sites. Spatial dependence and measurement noise are omitted. These are not prediction intervals.')}
 ${panel(
   s,
   'Source quality flags',
   flagged
     .map((t) => `<p><span class="badge">Record ${t.id}</span> ${esc(t.flags[0])}</p>`)
     .join('') || '<p>No flags detected.</p>',
   malawi
     ? 'The list highlights stabilisation codes No and N/A. All included rates remain in the analysis.'
     : d.label
       ? 'A screen longer than the reported total depth is flagged. Missing depths cannot be checked. Flagged measurements are retained.'
       : 'Review screen lengths exceeding total depth and elevation differences above 50 m within 20 m horizontally. Values remain unchanged. Screen length is excluded from regression.',
 )}</div>
 ${panel(s, title, `${tableExport()}<div class="table" tabindex="0"><table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => `<td>${display(x, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, malawi ? 'Source row numbers start at 1 after the CSV header. Local grid origin 34° E, 14° S. Latitude and longitude are rounded to two decimal places. Site rates average all tests at each rounded coordinate.' : d.label ? 'Coordinates are projected metres. Site values average available observations at identical coordinates.' : 'Easting and northing are in reported metres. The datum and zone are unconfirmed. The site table averages exact duplicates only.')}`
  );
}
