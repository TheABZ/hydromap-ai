/** @author Gabriel Chiazor Unomah · THEABZBRAND */
export const maxBytes = 512 * 1024;

// One record per line. Quotes may contain delimiters or escaped double quotes.
function fields(line, row) {
  const result = [];
  const cell = /\s*(?:"((?:[^"]|"")*)"\s*|([^",]*))(,|$)/y;
  while (true) {
    const match = cell.exec(line);
    if (!match || result.length >= 8)
      throw Error(`Line ${row} has invalid quotes or too many columns.`);
    result.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    if (!match[3]) return result;
  }
}
const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

export function readRows(text, required, optional, limit, { requireOptionalHeader = false } = {}) {
  if (typeof text !== 'string' || !text.trim())
    throw Error('Choose a CSV file or paste some rows.');
  if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes)
    throw Error('Use a CSV of at most 512 KiB.');
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(text)) throw Error('Use plain UTF-8 CSV text.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  let keys;
  const rows = [];
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    if (line.length > 2048) throw Error(`Line ${i + 1} is too long.`);
    const values = fields(line, i + 1);
    if (!keys) {
      if (!decimal.test(values[0])) {
        keys = values.map((v) => v.toLowerCase());
        if (
          new Set(keys).size !== keys.length ||
          !required.every((k) => keys.includes(k)) ||
          !keys.every((k) => [...required, ...optional].includes(k))
        )
          throw Error(
            'Check column names. Include ' +
              required.join(', ') +
              ' exactly once and only listed optional fields.',
          );
        continue;
      }
      if (requireOptionalHeader && values.length > required.length)
        throw Error('Use a header to identify mn2 or sigma_log.');
      keys = [...required, ...optional].slice(0, Math.max(required.length, values.length));
    }
    if (rows.length >= limit) throw Error(`Use at most ${limit} measurements.`);
    if (values.length !== keys.length) throw Error(`Line ${i + 1} needs ${keys.length} columns.`);
    const record = {};
    keys.forEach((key, j) => {
      const value = values[j],
        n = Number(value);
      if (!value && optional.includes(key)) return;
      if (key === 'geology') {
        if (value.length > 80)
          throw Error(`Line ${i + 1} has a geology label longer than 80 characters.`);
        record[key] = value;
        return;
      }
      if (
        !decimal.test(value) ||
        !Number.isFinite(n) ||
        Math.abs(n) > 1e9 ||
        (Math.abs(n) < 1e-9 && /[1-9]/.test(value.split(/e/i)[0])) ||
        (['spacing', 'rho_a', 'drawdown', 'total_depth'].includes(key) && n <= 0) ||
        (['discharge', 'screen_length'].includes(key) && n < 0)
      )
        throw Error(`Line ${i + 1} has an invalid ${key}. Check units, sign and numeric range.`);
      record[key] = n;
    });
    rows.push(record);
  }
  if (!rows.length) throw Error('Add at least one data row.');
  return rows;
}
