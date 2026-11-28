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
