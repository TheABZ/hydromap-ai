/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
// Fixed schema. Bundled CSV files contain unquoted numeric or identifier columns only.
export function parse(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/),
    keys = header.split(',');
  return lines.map((line) => {
    const parts = line.split(',');
    if (parts.length !== keys.length) throw Error('Invalid fixture row');
    return Object.fromEntries(
      keys.map((key, i) => {
        const v = parts[i];
        if (['site_id', 'scheme', 'model'].includes(key) && /^[a-zA-Z0-9_]+$/.test(v))
          return [key, v];
        if (!v.trim() || !Number.isFinite(+v)) throw Error('Expected finite value');
        return [key, +v];
      }),
    );
  });
}
export async function load() {
  const files = [
    'records',
    'sites',
    'splits',
    'physics',
    'manifest',
    'references',
    'malawi',
    'predictions.csv',
    'sounding.csv',
    'flow.csv',
  ];
  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => {
        const csv = file.endsWith('.csv');
        const r = await fetch(new URL('../data/' + file + (csv ? '' : '.json'), import.meta.url));
        if (!r.ok) throw Error('Cannot load ' + file);
        return [file.split('.')[0], csv ? parse(await r.text()) : await r.json()];
      }),
    ),
  );
}
