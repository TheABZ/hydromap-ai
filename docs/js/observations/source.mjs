/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { scenarios } from './boreholes.mjs';
import { opt } from '../ui.mjs';

export function source(s, d) {
  const names = { ...scenarios };
  if (!d.hasLocal) delete names.local;
  const duplicates = d.records.length - d.sites.length;
  const flagged = d.records.filter((r) => r.flags.length).length;
  return `<section class="card source"><div class="controls">
    <label>Borehole dataset<span class="scenario">${opt('scenario', names, s.scenario)}${s.scenario === 'ondo' ? '<span aria-hidden="true">Ondo State · 36 observed sites</span>' : ''}</span></label>
    <button data-upload="boreholes" class="primary">Import boreholes</button>
    ${s.scenario === 'local' ? '<button data-clear="boreholes">Clear data</button>' : ''}
    </div>${
      s.scenario === 'malawi'
        ? `<p><strong>${d.records.length} tests · ${d.sites.length} rounded locations</strong> · Maximum step rate (L/s). Only positive borehole rates are included. Coordinates rounded to 0.01° may merge different wells. Each site is a location mean on an approximate local grid in metres. Datum unknown.</p>
    <p>Adapted from <a href="https://doi.org/10.5281/zenodo.15800110">Mhango, Paterson &amp; Kumpukwe · BASEFlow</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="./data/malawi.json" download>Data &amp; provenance ↓</a></p>`
        : d.label
          ? `<p>${d.records.length} records · ${d.sites.length} sites · ${duplicates} duplicate${duplicates === 1 ? '' : 's'} · ${flagged} flagged${s.scenario === 'local' ? ' · Local to this tab' : ''}</p>`
          : ''
    }</section>`;
}
export function uploadDialog(kind, s) {
  const sounding = kind === 'sounding';
  const spacing =
    s.array === 'wenner' ? 'Wenner a' : 'Schlumberger AB/2, default MN/AB = ' + s.ratio;
  return `<form method="dialog" class="stack">
    <div class="heading"><h2 id="import-title">Import ${sounding ? 'sounding' : 'boreholes'}</h2><button value="cancel" aria-label="Close import">Close</button></div>
    <p>${
      sounding
        ? `Use spacing in metres (${spacing}) and apparent resistivity in Ω·m. Supply 4–100 rows with at least four distinct spacings.`
        : 'Use projected x, y in metres and discharge in L/s. Convert longitude and latitude before import. Optional columns in order are drawdown, elevation, geology, total_depth and screen_length. Use metres for lengths. Up to 1,000 rows.'
    }</p>
    ${sounding ? `<p>${s.array === 'schlumberger' ? 'Add <code>mn2</code> for MN/2 in metres per reading (MN/AB from 0.001 to 0.2). ' : ''}Optional <code>sigma_log</code> is the standard deviation of ln(ρₐ). Use a header and fill each optional column for every row.</p>` : ''}
    <a download href="./examples/${sounding ? s.array : 'boreholes'}-synthetic.csv">Download synthetic example CSV ↓</a>
    <label>Local CSV · up to 512 KiB<input type="file" accept=".csv,text/csv" id="csv-file"></label>
    <label>Or paste comma-separated rows<textarea id="csv-text" spellcheck="false" rows="6" maxlength="524289" placeholder="${sounding ? 'spacing,rho_a\n1,90\n5,94\n10,111\n50,322' : 'x,y,discharge,drawdown\n0,0,2.4,6\n120,0,1.8,5\n0,180,3.1,8'}"></textarea></label>
    <p>Basic rows can omit the header in the order shown. Processing stays in this tab. Reloading clears imported data.</p>
    <p id="import-status" role="alert"></p>
    <button type="button" class="primary" id="apply-csv">${sounding ? 'Load sounding' : 'Load & validate'}</button>
  </form>`;
}
