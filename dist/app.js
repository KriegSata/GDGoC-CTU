const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const pointerPreference = window.matchMedia('(pointer: fine)');
const root = document.documentElement;
const stage = document.querySelector('.hero-stage');
const motionButton = document.querySelector('.motion-toggle');
let motionEnabled = !motionPreference.matches;
let frame = 0;

function renderScroll() {
  frame = 0;
  root.style.setProperty('--scroll', Math.min(1, Math.max(0, window.scrollY / Math.max(1, stage.offsetHeight))));
  root.style.setProperty('--page-scroll', Math.min(1, Math.max(0, window.scrollY / Math.max(1, root.scrollHeight - window.innerHeight))));
}

function setMotion(enabled) {
  motionEnabled = enabled;
  document.body.classList.toggle('motion-off', !enabled);
  motionButton.disabled = motionPreference.matches;
  motionButton.title = motionPreference.matches ? 'Automatic animation is off for reduced motion. You can still drag the logo.' : 'Toggle automatic animation. You can always drag the logo.';
  motionButton.setAttribute('aria-pressed', String(enabled));
  motionButton.querySelector('.motion-label').textContent = enabled ? 'Auto motion on' : 'Auto motion off';
  root.style.setProperty('--px', '0');
  root.style.setProperty('--py', '0');
  renderScroll();
  window.dispatchEvent(new Event('motionchange'));
}

motionButton.addEventListener('click', () => setMotion(!motionEnabled && !motionPreference.matches));
motionPreference.addEventListener('change', () => setMotion(!motionPreference.matches));
window.addEventListener('scroll', () => {
  if (motionEnabled && !frame) frame = window.requestAnimationFrame(renderScroll);
}, { passive: true });
window.addEventListener('pointermove', event => {
  if (!motionEnabled || !pointerPreference.matches) return;
  root.style.setProperty('--px', Math.max(-1, Math.min(1, event.clientX / Math.max(1, window.innerWidth) * 2 - 1)));
  root.style.setProperty('--py', Math.max(-1, Math.min(1, event.clientY / Math.max(1, window.innerHeight) * 2 - 1)));
});
window.addEventListener('blur', () => {
  root.style.setProperty('--px', '0');
  root.style.setProperty('--py', '0');
});
window.addEventListener('resize', renderScroll, { passive: true });
setMotion(motionEnabled);
