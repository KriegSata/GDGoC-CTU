const pointerPreference = window.matchMedia('(pointer: fine)');
const root = document.documentElement;
const stage = document.querySelector('.hero-stage');
let frame = 0;

function renderScroll() {
  frame = 0;
  root.style.setProperty('--scroll', Math.min(1, Math.max(0, window.scrollY / Math.max(1, stage.offsetHeight))));
  root.style.setProperty('--page-scroll', Math.min(1, Math.max(0, window.scrollY / Math.max(1, root.scrollHeight - window.innerHeight))));
}

window.addEventListener('scroll', () => {
  if (!frame) frame = window.requestAnimationFrame(renderScroll);
}, { passive: true });
window.addEventListener('pointermove', event => {
  if (!pointerPreference.matches) return;
  root.style.setProperty('--px', Math.max(-1, Math.min(1, event.clientX / Math.max(1, window.innerWidth) * 2 - 1)));
  root.style.setProperty('--py', Math.max(-1, Math.min(1, event.clientY / Math.max(1, window.innerHeight) * 2 - 1)));
});
window.addEventListener('blur', () => {
  root.style.setProperty('--px', '0');
  root.style.setProperty('--py', '0');
});
window.addEventListener('resize', renderScroll, { passive: true });
renderScroll();

const title = document.querySelector('.hero-title');
if (title?.children?.length) {
  function fitHeadline() {
    // Use one font size for all three words, preserving the font's proportions.
    title.style.fontSize = '100px';
    const widest = Math.max(...Array.from(title.children, word => word.offsetWidth));
    const size = Math.min(title.clientWidth * .98 / widest, title.clientHeight / (3 * 90)) * 100;
    title.style.fontSize = `${size}px`;
  }
  new ResizeObserver(fitHeadline).observe(title);
  document.fonts?.ready.then(fitHeadline);
  fitHeadline();
}
