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
const { partitionShape } = await import('./dist/logo-fracture.js');
const logo = createLogo();
assert.equal(logo.children.length, 4);
assert.deepEqual(logo.children.map(piece => piece.name), ['red', 'yellow', 'blue', 'green']);
const geometries = new Set();
const intactGeometries = new Set(logo.children.flatMap(part => part.children.filter(child => child.isMesh).map(mesh => mesh.geometry)));
assert.equal(intactGeometries.size, 4, 'Reuse the four intact surface geometries');
const shards = logo.children.flatMap(part => part.getObjectByName('fractures').children);
assert(shards.length >= 24, 'The mark must fracture into many shards, not just separate its four colors');
assert(shards.every(shard => shard.userData.isShard && shard.children.length === 4), 'Every shard must preserve the body and three colored face layers');
logo.traverse(mesh => {
  if (!mesh.isMesh) return;
  geometries.add(mesh.geometry);
  if (Array.isArray(mesh.material)) {
    let covered = 0;
    for (const group of mesh.geometry.groups) {
      assert.equal(group.start, covered, 'Shell and cut surface groups must not overlap or leave gaps');
      assert(group.materialIndex < mesh.material.length && group.count > 0);
      covered += group.count;
    }
    assert.equal(covered, mesh.geometry.attributes.position.count, 'Every fractured body triangle needs a shell or cut material');
    assert(mesh.geometry.groups.some(group => group.materialIndex === 1), 'New fracture cuts need their own glass material');
  }
  if (mesh.name.endsWith('-body')) assert.equal(mesh.geometry.parameters.options.depth, .85);
  if (mesh.name.endsWith('-face')) assert(mesh.material.isMeshPhysicalMaterial);
});
for (const geometry of intactGeometries) {
  const shape = geometry.parameters.shapes;
  const outlineArea = Math.abs(THREE.ShapeUtils.area(shape.getPoints(24)));
  const cells = partitionShape(shape);
  assert(cells.every(cell => cell.length >= 3), 'Every fracture cell must be a polygon');
  const fracturedArea = cells.reduce((area, cell) => area + Math.abs(THREE.ShapeUtils.area(cell)), 0);
  assert(Math.abs(fracturedArea - outlineArea) < 1e-6, 'Fracture cells must partition the full logo surface without missing area or overlap');
}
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
console.log(`Passed: assets, navigation, pointer and scroll behavior, ${shards.length} layered 3D shards, complete surface partitions, and finite geometry and normals.`);
