import cv from '../../data/cv.json';

/** Find a section or an item (incl. skills rows) by id, with the section it sits in. */
export function lookup(id) {
  for (const page of cv.pages) {
    for (const sec of page.sections) {
      if (sec.id === id) return { kind: 'section', sec, page };
      const it = [...(sec.items || []), ...(sec.rows || [])].find((x) => x.id === id && !x.hidden);
      if (it) return { kind: 'item', it, sec, page };
    }
  }
  return null;
}

export const sections = cv.pages.flatMap((p) => p.sections);

// Full wording from the PDF: a separate chunk, fetched the first time a panel is
// wanted (or hinted at by hovering a clickable line), never on first paint.
let detailsPromise = null;
export const loadDetails = () => (detailsPromise ??= import('../../data/cv-details.json').then((m) => m.default));
