import { useEffect, useRef } from 'react';

/** Scale a fixed-size child (a full-size static sheet) down to its box's width. */
export default function useFit() {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    const inner = box?.firstElementChild;
    if (!inner) return;
    const ro = new ResizeObserver(() => {
      const s = box.clientWidth / inner.offsetWidth;
      inner.style.transform = `scale(${s})`;
      box.style.height = `${inner.offsetHeight * s}px`;
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return ref;
}
