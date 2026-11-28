import * as THREE from './vendor/three.module.min.js';
import { createFractures } from './logo-fracture.js';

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
  const black = new THREE.MeshPhysicalMaterial({ color: 0x050609, roughness: .075, metalness: 0, transmission: .15, thickness: .85, ior: 1.52, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1 });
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
    const material = new THREE.MeshPhysicalMaterial({ color: piece.color, roughness: .09, metalness: 0, transmission: .32, thickness: .12, ior: 1.48, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .8 });
    const rim = material.clone();
    rim.color.lerp(new THREE.Color('white'), .14);
    rim.roughness = .055;
    rim.transmission = .2;
    const groove = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(piece.color).multiplyScalar(.18), roughness: .11, clearcoat: 1, clearcoatRoughness: .05 });
    const cutMaterial = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(piece.color).multiplyScalar(.8), roughness: .075, metalness: 0, transmission: .38, thickness: .45, ior: 1.52, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: .9 });
    const layers = [
      { name: 'body', shape: bodyGeometry.parameters.shapes, material: black, fractureMaterial: cutMaterial, depth: .85, z: -.85 },
      { name: 'rim', shape: rimGeometry.parameters.shapes, material: rim, depth: .035, z: .065 },
      { name: 'groove', shape: grooveGeometry.parameters.shapes, material: groove, depth: .012, z: .105 },
      { name: 'face', shape: faceGeometry.parameters.shapes, material, depth: .018, z: .12 },
    ];
    for (const [name, geometry, surface, z] of [
      ['body', bodyGeometry, black, -.85],
      ['rim', rimGeometry, rim, .065],
      ['groove', grooveGeometry, groove, .105],
      ['face', faceGeometry, material, .12],
    ]) {
      const mesh = new THREE.Mesh(geometry, surface);
      mesh.name = `${piece.name}-${name}`;
      mesh.position.z = z;
      group.add(mesh);
    }
    group.add(createFractures(layers));
    logo.add(group);
  }
  return logo;
}
