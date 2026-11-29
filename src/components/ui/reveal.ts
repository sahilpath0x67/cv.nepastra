/**
 * Scrolls the nearest scrollable ancestor so `el` is visible. Used instead of
 * scrollIntoView, which also scrolls `overflow: hidden` ancestors such as the
 * app shell, nudging the top bar out of view when the inner pane can't scroll
 * far enough.
 */
export function reveal(el: HTMLElement, align: 'start' | 'center' = 'start', margin = 12) {
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) {
    box = box.parentElement;
  }
  if (!box) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  const target = align === 'center' ? top - (box.clientHeight - el.offsetHeight) / 2 : top - margin;
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  box.scrollTo({ top: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
}
