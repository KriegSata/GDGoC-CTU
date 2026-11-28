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
  const measure = document.createElement('canvas').getContext('2d');
  function fitHeadline() {
    const lineHeight = title.clientHeight / title.children.length;
    for (const word of title.children) {
      if (!word.offsetWidth || !word.offsetHeight) continue;
      const style = getComputedStyle(word);
      measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const metrics = measure.measureText(word.textContent);
      const ascent = metrics.actualBoundingBoxAscent;
      const descent = metrics.actualBoundingBoxDescent;
      const fontAscent = metrics.fontBoundingBoxAscent ?? ascent;
      const fontDescent = metrics.fontBoundingBoxDescent ?? descent;
      const baseline = (word.offsetHeight - fontAscent - fontDescent) / 2 + fontAscent;
      const scaleY = lineHeight * .92 / Math.max(1, ascent + descent);
      word.style.setProperty('--word-scale-x', title.clientWidth * .99 / word.offsetWidth);
      word.style.setProperty('--word-scale-y', scaleY);
      word.style.setProperty('--word-shift-y', (word.offsetHeight / 2 - baseline - (descent - ascent) / 2) * scaleY);
    }
  }
  new ResizeObserver(fitHeadline).observe(title);
  document.fonts?.ready.then(fitHeadline);
  fitHeadline();
}
