/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { maxBytes } from './csv.mjs';
import { uploadDialog } from './source.mjs';

export function importData(kind, s, apply) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'import-title');
  dialog.innerHTML = uploadDialog(kind, s);
  document.body.append(dialog);
  const file = dialog.querySelector('#csv-file'),
    paste = dialog.querySelector('#csv-text'),
    status = dialog.querySelector('#import-status'),
    submit = dialog.querySelector('#apply-csv');
  let worker, timer;
  function stop() {
    clearTimeout(timer);
    worker?.terminate();
  }
  function fail(message) {
    stop();
    status.textContent = message;
    submit.disabled = file.disabled = paste.disabled = false;
  }
  file.onchange = () => {
    if (file.files.length) paste.value = '';
    status.textContent = '';
  };
  paste.oninput = () => {
    file.value = '';
    status.textContent = '';
  };
  dialog.onclose = () => {
    stop();
    dialog.remove();
  };
  submit.onclick = async () => {
    submit.disabled = file.disabled = paste.disabled = true;
    try {
      const selected = file.files[0];
      if (selected && (!/\.csv$/i.test(selected.name) || selected.size > maxBytes))
        return fail('Select a .csv file no larger than 512 KiB.');
      status.textContent = 'Checking measurements…';
      const text = selected ? await selected.text() : paste.value;
      if (!dialog.open) return;
      worker = new Worker(new URL('../compute.worker.mjs', import.meta.url), { type: 'module' });
      timer = setTimeout(() => fail('Calculation took too long. Try fewer rows.'), 15000);
      worker.onerror = () => fail('Could not start the data worker.');
      worker.onmessage = ({ data: { result, error } }) => {
        if (!dialog.open) return;
        if (error) return fail(error);
        dialog.close();
        apply(result);
      };
      worker.postMessage(
        kind === 'sounding'
          ? { task: 'parseSounding', args: [text, s.array] }
          : { task: 'survey', args: ['local', text] },
      );
    } catch {
      fail('Cannot read this file. Choose a UTF-8 CSV or paste the rows.');
    }
  };
  dialog.showModal();
}
