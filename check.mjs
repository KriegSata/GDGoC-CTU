import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./dist/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('./dist/app.js', import.meta.url), 'utf8');
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'IDs must be unique');
for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
  assert(ids.includes(target), `Missing navigation target: ${target}`);
}
for (const [, asset] of html.matchAll(/(?:src|href)="([^#][^"]*\.(?:svg|css|js))"/g)) {
  assert(existsSync(new URL(`./dist/${asset}`, import.meta.url)), `Missing asset: ${asset}`);
}
assert.match(html, /<h1[^>]*>\s*<span>Connect<\/span><span>Build<\/span><span>Impact<\/span>/);

const handlers = {};
const style = new Map();
const classes = new Set();
const label = {};
const pressed = {};
const preference = { matches: false, addEventListener: (_, handler) => { handlers.preference = handler; } };
const pointer = { matches: true };
const stage = { offsetHeight: 500, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }), addEventListener: (event, handler) => { handlers[event] = handler; } };
const button = { setAttribute: (name, value) => { pressed[name] = value; }, querySelector: () => label, addEventListener: (_, handler) => { handlers.click = handler; } };
const window = { scrollY: 0, matchMedia: query => query.includes('reduced-motion') ? preference : pointer, addEventListener: (event, handler) => { handlers[event] = handler; }, requestAnimationFrame: handler => { handlers.frame = handler; return 1; } };
runInNewContext(script, { window, document: { documentElement: { style: { setProperty: (key, value) => style.set(key, value) } }, body: { classList: { toggle: (key, enabled) => enabled ? classes.add(key) : classes.delete(key) } }, querySelector: selector => selector === '.hero-stage' ? stage : button } });
assert.equal(pressed['aria-pressed'], 'true');
handlers.pointermove({ clientX: 1000, clientY: 0 });
assert.equal(style.get('--px'), 1);
assert.equal(style.get('--py'), -1);
handlers.pointerleave();
assert.equal(style.get('--px'), '0');
window.scrollY = 1000;
handlers.scroll();
handlers.frame();
assert.equal(style.get('--scroll'), 1, 'Scroll progress must be clamped');
handlers.click();
assert(classes.has('motion-off'));
assert.equal(label.textContent, 'Motion off');
handlers.pointermove({ clientX: 0, clientY: 0 });
assert.equal(style.get('--px'), '0', 'Paused motion must ignore the pointer');
handlers.click();
pointer.matches = false;
handlers.pointermove({ clientX: 0, clientY: 0 });
assert.equal(style.get('--px'), '0', 'Touch devices must not tilt');
preference.matches = true;
handlers.preference();
assert(classes.has('motion-off'), 'System reduced motion must stop animation');
assert.equal(button.disabled, true, 'System-controlled motion must explain why the control is disabled');
handlers.click();
assert.equal(pressed['aria-pressed'], 'false', 'System reduced motion takes precedence');
preference.matches = false;
handlers.preference();
assert.equal(pressed['aria-pressed'], 'true');
console.log('Passed: assets, navigation, heading, pointer tilt, scroll bounds, motion toggle, touch, and reduced motion.');
