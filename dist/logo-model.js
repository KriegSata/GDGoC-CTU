import * as THREE from './vendor/three.module.min.js';

function capsule(length, radius) {
  const shape = new THREE.Shape();
  const half = length / 2;
  shape.moveTo(-half, -radius);
  shape.lineTo(half, -radius);
  shape.absarc(half, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-half, radius);
  shape.absarc(-half, 0, radius, Math.PI / 2, Math.PI * 1.5, false);
  shape.closePath();
  return shape;
}

export function createLogo() {
  const logo = new THREE.Group();
  const length = Math.hypot(1.6, 1.2);
  const angle = Math.atan2(1.2, 1.6);
  const bodyGeometry = new THREE.ExtrudeGeometry(capsule(length, .7), {
    depth: .85, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 4, curveSegments: 24,
  });
  const rimGeometry = new THREE.ExtrudeGeometry(capsule(length, .585), {
    depth: .035, bevelEnabled: true, bevelThickness: .022, bevelSize: .025, bevelSegments: 3, curveSegments: 24,
  });
  const grooveGeometry = new THREE.ExtrudeGeometry(capsule(length, .558), {
    depth: .012, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2, curveSegments: 24,
  });
  const faceGeometry = new THREE.ExtrudeGeometry(capsule(length, .53), {
    depth: .018, bevelEnabled: true, bevelThickness: .022, bevelSize: .02, bevelSegments: 4, curveSegments: 24,
  });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x070808, roughness: .48, metalness: 0, clearcoat: .1, clearcoatRoughness: .4, envMapIntensity: .25 });
  const pieces = [
    { name: 'red', color: 0xea4335, x: -1.9, y: .6, angle, z: 0 },
    { name: 'yellow', color: 0xfbbc04, x: 1.9, y: -.6, angle, z: 0 },
    { name: 'blue', color: 0x4285f4, x: -1.9, y: -.6, angle: -angle, z: .18 },
    { name: 'green', color: 0x2fb34a, x: 1.9, y: .6, angle: -angle, z: .18 },
  ];
  for (const piece of pieces) {
    const group = new THREE.Group();
    group.name = piece.name;
    group.position.set(piece.x, piece.y, piece.z);
    group.rotation.z = piece.angle;
    const material = new THREE.MeshPhysicalMaterial({ color: piece.color, roughness: .46, metalness: 0, clearcoat: .25, clearcoatRoughness: .4, envMapIntensity: .35 });
    const rim = material.clone();
    rim.color.lerp(new THREE.Color('white'), .14);
    rim.roughness = .23;
    const groove = new THREE.MeshStandardMaterial({ color: new THREE.Color(piece.color).multiplyScalar(.3), roughness: .4 });
    for (const [name, geometry, surface, z] of [
      ['body', bodyGeometry, black, -.85],
      ['rim', rimGeometry, rim, .065],
      ['groove', grooveGeometry, groove, .105],
      ['face', faceGeometry, material, .12],
    ]) {
      const mesh = new THREE.Mesh(geometry, surface);
      mesh.name = `${piece.name}-${name}`;
      mesh.position.z = z;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    logo.add(group);
  }
  return logo;
}
