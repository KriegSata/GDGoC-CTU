import * as THREE from './vendor/three.module.min.js';
import { createLogo } from './logo-model.js';

const container = document.querySelector('.logo-position');
const canvas = container.querySelector('canvas');
const root = document.documentElement;

try {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 50);
  const logo = createLogo();
  scene.add(logo);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa0a4b0, .8));

  const key = new THREE.DirectionalLight(0xfff8ed, 2);
  key.position.set(-3, 5, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.camera.near = .1;
  key.shadow.camera.far = 25;
  key.shadow.normalBias = .025;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xc9deff, .5);
  fill.position.set(5, 0, 4);
  scene.add(fill);

  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x969696);
  const softboxGeometry = new THREE.PlaneGeometry(6, 4);
  const softboxMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  for (const [x, y, z] of [[-4, 5, 3], [5, 1, 4], [0, -4, -5]]) {
    const panel = new THREE.Mesh(softboxGeometry, softboxMaterial);
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio, .025);
  scene.environment = environment.texture;
  scene.environmentIntensity = .45;
  pmrem.dispose();
  softboxGeometry.dispose();
  softboxMaterial.dispose();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .09 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.6;
  shadow.receiveShadow = true;
  scene.add(shadow);

  let frame = 0;
  let visible = true;
  let contextLost = false;
  let disposed = false;
  let motionEnabled = !document.body.classList.contains('motion-off');
  let elapsed = 0;
  let lastTime = 0;
  let drag = null;
  const rotationOffset = { x: 0, y: 0 };

  canvas.addEventListener('pointerdown', event => {
    if (drag || !motionEnabled || contextLost || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    container.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    rotationOffset.y += (event.clientX - drag.x) * .008;
    rotationOffset.x = THREE.MathUtils.clamp(rotationOffset.x + (event.clientY - drag.y) * .008, -.9, .9);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function endDrag(event) {
    if (drag && event && event.pointerId !== drag.id) return;
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    container.classList.remove('is-dragging');
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('keydown', event => {
    if (!motionEnabled) return;
    switch (event.key) {
      case 'ArrowLeft': rotationOffset.y -= .2; break;
      case 'ArrowRight': rotationOffset.y += .2; break;
      case 'ArrowUp': rotationOffset.x = Math.max(-.9, rotationOffset.x - .15); break;
      case 'ArrowDown': rotationOffset.x = Math.min(.9, rotationOffset.x + .15); break;
      case 'Home': rotationOffset.x = rotationOffset.y = 0; break;
      default: return;
    }
    event.preventDefault();
  });

  function draw(time = 0) {
    frame = 0;
    if (disposed || contextLost) return;
    const running = motionEnabled && visible && !document.hidden;
    if (running && lastTime) elapsed += Math.min((time - lastTime) / 1000, .05);
    lastTime = running ? time : 0;
    const x = motionEnabled && !drag ? Number(root.style.getPropertyValue('--px')) || 0 : 0;
    const y = motionEnabled && !drag ? Number(root.style.getPropertyValue('--py')) || 0 : 0;
    const scroll = motionEnabled ? Number(root.style.getPropertyValue('--scroll')) || 0 : 0;
    const targetX = THREE.MathUtils.clamp(-.35 + y * .2 + scroll * .2 + (motionEnabled ? rotationOffset.x : 0), -.7, .7);
    const targetY = -.22 + x * .38 + scroll * .32 + (motionEnabled ? rotationOffset.y : 0);
    logo.rotation.x = running ? THREE.MathUtils.lerp(logo.rotation.x, targetX, .075) : targetX;
    logo.rotation.y = running ? THREE.MathUtils.lerp(logo.rotation.y, targetY, .075) : targetY;
    logo.rotation.z = -.08 + (motionEnabled ? Math.sin(elapsed * .55) * .025 : 0);
    logo.position.y = motionEnabled ? Math.sin(elapsed * 1.1) * .1 : 0;
    renderer.render(scene, camera);
    container.classList.add('webgl-ready');
    canvas.setAttribute('aria-hidden', 'false');
    if (running) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    motionEnabled = !document.body.classList.contains('motion-off');
    canvas.tabIndex = motionEnabled && !contextLost ? 0 : -1;
    if (!motionEnabled || !visible || document.hidden || contextLost) endDrag();
    if (!disposed && !contextLost && visible && !document.hidden) draw();
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height || disposed) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = Math.max(5.8, 8.5 / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    sync();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const intersectionObserver = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    sync();
  });
  intersectionObserver.observe(container);
  window.addEventListener('motionchange', sync);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    endDrag();
    canvas.tabIndex = -1;
    canvas.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(frame);
    container.classList.remove('webgl-ready');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
  });
  window.addEventListener('pagehide', event => {
    cancelAnimationFrame(frame);
    if (event.persisted) return;
    disposed = true;
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    window.removeEventListener('motionchange', sync);
    document.removeEventListener('visibilitychange', sync);
    const geometries = new Set();
    const materials = new Set();
    scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) materials.add(object.material);
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    environment.dispose();
    renderer.dispose();
  });
  window.addEventListener('pageshow', sync);
  logo.rotation.set(-.35, -.22, -.08);
  resize();
} catch (error) {
  container.classList.remove('webgl-ready');
  console.warn('The 3D logo is unavailable; displaying the supplied brand image.', error);
}
