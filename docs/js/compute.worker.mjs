/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { flow } from './flow.mjs';
import { invert } from './resistivity.mjs';
self.onmessage = ({ data: { task, args } }) => {
  try {
    postMessage({ result: { flow, invert }[task](...args) });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
