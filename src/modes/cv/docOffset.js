/** Position in the document from layout alone: ignores transforms (unlike getBoundingClientRect),
 *  so it's right even while the sheet is mid-animation out of the hero. */
export default function docOffset(el) {
  let x = 0;
  let y = 0;
  for (let n = el; n; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y };
}
