/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { flow } from './flow.mjs';
import { invert } from './resistivity.mjs';
import { survey } from './validation/cv.mjs';
import { parseSounding } from './resistivity/arrays.mjs';
self.onmessage = ({ data: { task, args } }) => {
  try {
    postMessage({ result: { flow, invert, survey, parseSounding }[task](...args) });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
