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
for (const [, asset] of html.matchAll(/(?:src|href)="([^#][^"]*\.(?:svg|png|css|js))"/g)) {
  assert(existsSync(new URL(`./dist/${asset}`, import.meta.url)), `Missing asset: ${asset}`);
}
assert.match(html, /<h1[^>]*>\s*<span>Connect<\/span><span>Build<\/span><span>Impact<\/span>/);

const handlers = {};
const style = new Map();
const pointer = { matches: true };
const stage = { offsetHeight: 500, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }), addEventListener: (event, handler) => { handlers[event] = handler; } };
const window = { scrollY: 0, innerWidth: 1000, innerHeight: 500, matchMedia: () => pointer, addEventListener: (event, handler) => { handlers[event] = handler; }, requestAnimationFrame: handler => { handlers.frame = handler; return 1; } };
runInNewContext(script, { window, document: { documentElement: { scrollHeight: 2500, style: { setProperty: (key, value) => style.set(key, value) } }, querySelector: () => stage } });
handlers.pointermove({ clientX: 1000, clientY: 0 });
assert.equal(style.get('--px'), 1);
assert.equal(style.get('--py'), -1);
handlers.blur();
assert.equal(style.get('--px'), '0');
window.scrollY = 1000;
handlers.scroll();
handlers.frame();
assert.equal(style.get('--scroll'), 1, 'Scroll progress must be clamped');
assert.equal(style.get('--page-scroll'), .5, 'Background parallax must follow the entire page');
pointer.matches = false;
handlers.pointermove({ clientX: 0, clientY: 0 });
assert.equal(style.get('--px'), '0', 'Touch devices must not tilt');
const THREE = await import('./dist/vendor/three.module.min.js');
const { createLogo } = await import('./dist/logo-model.js');
const logo = createLogo();
assert.equal(logo.children.length, 4);
assert.deepEqual(logo.children.map(piece => piece.name), ['red', 'yellow', 'blue', 'green']);
const geometries = new Set();
logo.traverse(mesh => {
  if (!mesh.isMesh) return;
  assert(mesh.castShadow && mesh.receiveShadow, 'Every logo surface must interact with light');
  geometries.add(mesh.geometry);
  if (mesh.name.endsWith('-body')) assert.equal(mesh.geometry.parameters.options.depth, .85);
  if (mesh.name.endsWith('-face')) assert(mesh.material.isMeshPhysicalMaterial);
});
assert.equal(geometries.size, 4, 'Reuse geometry across the four pieces');
for (const geometry of geometries) {
  assert.equal(geometry.type, 'ExtrudeGeometry');
  geometry.computeBoundingBox();
  assert(geometry.boundingBox.max.z > geometry.boundingBox.min.z, 'Logo surfaces need real depth');
  assert(geometry.attributes.position.array.every(Number.isFinite));
  assert(geometry.attributes.normal.array.every(Number.isFinite));
}
logo.updateMatrixWorld(true);
const bounds = new THREE.Box3().setFromObject(logo);
assert(bounds.max.x - bounds.min.x > 6, 'Preserve the full developer mark');
assert(bounds.max.z - bounds.min.z > 1.2, 'Preserve the increased sidewall thickness and inset face layers');
console.log('Passed: assets, navigation, pointer and scroll behavior, and four extruded 3D pieces with valid geometry, physical materials, and shadows.');
