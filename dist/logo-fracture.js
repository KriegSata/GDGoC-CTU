import * as THREE from './vendor/three.module.min.js';

// Irregular Voronoi cells create matching fracture edges across all surface layers.
const seeds = [[-1.3, .12], [-.78, -.36], [-.5, .38], [.08, -.24], [.48, .34], [1.08, -.3], [1.4, .28]];

function clipPolygon(polygon, nx, ny, limit) {
  const result = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const da = a.x * nx + a.y * ny - limit;
    const db = b.x * nx + b.y * ny - limit;
    if (da <= 1e-8) result.push(a.clone());
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      result.push(a.clone().lerp(b, da / (da - db)));
    }
  }
  return result.filter((point, index) => point.distanceTo(result[(index + result.length - 1) % result.length]) > 1e-7);
}

export function partitionShape(shape) {
  const outline = shape.getPoints(24);
  if (outline[0].distanceTo(outline.at(-1)) < 1e-7) outline.pop();
  return seeds.map(([x, y], index) => {
    let polygon = outline.map(point => point.clone());
    for (const [otherIndex, [ox, oy]] of seeds.entries()) {
      if (otherIndex === index) continue;
      polygon = clipPolygon(polygon, ox - x, oy - y, (ox * ox + oy * oy - x * x - y * y) / 2);
      if (polygon.length < 3) break;
    }
    return polygon;
  });
}

function retainOuterShell(geometry, outline, center) {
  const positions = geometry.attributes.position;
  const groups = geometry.groups.slice();
  geometry.clearGroups();
  function addGroup(start, count, materialIndex) {
    const last = geometry.groups.at(-1);
    if (last && last.materialIndex === materialIndex && last.start + last.count === start) last.count += count;
    else geometry.addGroup(start, count, materialIndex);
  }
  for (const group of groups) {
    if (group.materialIndex === 0) { addGroup(group.start, group.count, 0); continue; }
    for (let start = group.start; start < group.start + group.count; start += 6) {
      let x = 0;
      let y = 0;
      for (let i = start; i < start + 6; i++) { x += positions.getX(i); y += positions.getY(i); }
      x = x / 6 + center.x;
      y = y / 6 + center.y;
      const outer = outline.some((a, index) => {
        const b = outline[(index + 1) % outline.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lengthSquared = dx * dx + dy * dy;
        const t = lengthSquared ? THREE.MathUtils.clamp(((x - a.x) * dx + (y - a.y) * dy) / lengthSquared, 0, 1) : 0;
        return (x - a.x - t * dx) ** 2 + (y - a.y - t * dy) ** 2 < 1e-8;
      });
      addGroup(start, 6, outer ? 0 : 1);
    }
  }
}

export function createFractures(layers) {
  const fragments = new THREE.Group();
  fragments.name = 'fractures';
  fragments.visible = false;
  const cells = layers.map(layer => partitionShape(layer.shape));
  for (let index = 0; index < seeds.length; index++) {
    const polygon = cells[0][index];
    if (polygon.length < 3) continue;
    const center = polygon.reduce((sum, point) => sum.add(point), new THREE.Vector2()).divideScalar(polygon.length);
    const shard = new THREE.Group();
    shard.name = `shard-${index}`;
    shard.userData.isShard = true;
    shard.position.set(center.x, center.y, -.3);
    for (const [layerIndex, layer] of layers.entries()) {
      const contour = cells[layerIndex][index];
      if (contour.length < 3) continue;
      const shape = new THREE.Shape(contour.map(point => point.clone().sub(center)));
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: layer.depth, bevelEnabled: false, steps: 1, curveSegments: 1,
      });
      if (layer.fractureMaterial) retainOuterShell(geometry, layer.shape.getPoints(24), center);
      const mesh = new THREE.Mesh(geometry, layer.fractureMaterial ? [layer.material, layer.fractureMaterial] : layer.material);
      mesh.name = layer.name;
      mesh.position.z = layer.z + .3;
      shard.add(mesh);
    }
    fragments.add(shard);
  }
  return fragments;
}
