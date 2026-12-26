/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { esc } from './exports.mjs';

export function references(tab, { sources }) {
  const items = sources
    .filter((item) => item.modules.includes(tab))
    .map(({ title, url, note }) => {
      const link = new URL(url);
      if (
        !['https://doi.org', 'https://github.com'].includes(link.origin) ||
        link.username ||
        link.password
      )
        throw Error('Unexpected research link');
      return `<li><a href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a><p>${esc(note)}</p></li>`;
    });
  return `<details id="references" class="card"><summary>Methods &amp; sources · ${items.length}</summary><ul>${items.join('')}</ul></details>`;
}
