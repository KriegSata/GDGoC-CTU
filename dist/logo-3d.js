import * as THREE from './vendor/three.module.min.js';
import { createLogo } from './logo-model.js';

const container = document.querySelector('.logo-position');
const canvas = container.querySelector('canvas');
const root = document.documentElement;
const assemblyButton = document.querySelector('.assembly-toggle');
const resetButton = document.querySelector('.scene-reset');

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
  let elapsed = 0;
  let lastTime = 0;
  let drag = null;
  const rotationOffset = { x: 0, y: 0 };
  const velocity = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(10, 10);
  const hoverBounds = new THREE.Box3().setFromObject(logo).expandByScalar(.65);
  const localRay = new THREE.Ray();
  const inverseLogo = new THREE.Matrix4();
  const parts = logo.children.map(part => ({ part, home: part.position.clone(), angle: part.rotation.z, velocity: new THREE.Vector3() }));
  let hovered = null;
  let hoverBroken = false;
  let expanded = false;
  let cameraDistance = 0;

  function pick(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
    scene.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(logo.children, true)[0]?.object.parent || null;
  }
  function setExpanded(value) {
    expanded = value;
    assemblyButton.setAttribute('aria-pressed', String(value));
    assemblyButton.firstChild.textContent = value ? 'Bring it together ' : 'Explore the pieces ';
  }
  function clearHover() {
    hovered = null;
    hoverBroken = false;
    container.classList.remove('is-hovering', 'is-broken');
  }
  assemblyButton.addEventListener('click', () => setExpanded(!expanded));
  resetButton.addEventListener('click', resetView);
  function resetView() {
    rotationOffset.x = rotationOffset.y = 0;
    velocity.set(0, 0);
    clearHover();
    setExpanded(false);
  }

  canvas.addEventListener('pointerdown', event => {
    if (drag || disposed || contextLost || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0, time: performance.now(), picked: pick(event) };
    velocity.set(0, 0);
    canvas.setPointerCapture(event.pointerId);
    container.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      hovered = event.pointerType !== 'touch' ? pick(event) : null;
      // Keep a stable hover area as pieces move away from the cursor.
      localRay.copy(raycaster.ray).applyMatrix4(inverseLogo.copy(logo.matrixWorld).invert());
      hoverBroken = event.pointerType !== 'touch' && (!!hovered || (hoverBroken && localRay.intersectsBox(hoverBounds)));
      container.classList.toggle('is-hovering', !!hovered);
      container.classList.toggle('is-broken', hoverBroken);
      return;
    }
    if (drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const now = performance.now();
    const dt = Math.max((now - drag.time) / 1000, .008);
    rotationOffset.y += dx * .009;
    rotationOffset.x = THREE.MathUtils.clamp(rotationOffset.x + dy * .008, -1.1, 1.1);
    velocity.set(THREE.MathUtils.clamp(dy * .008 / dt, -3, 3), THREE.MathUtils.clamp(dx * .009 / dt, -5, 5));
    drag.distance += Math.hypot(dx, dy);
    drag.time = now;
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function endDrag(event) {
    if (drag && event && event.pointerId !== drag.id) return;
    const ended = drag;
    drag = null;
    if (ended && canvas.hasPointerCapture(ended.id)) canvas.releasePointerCapture(ended.id);
    if (ended && event?.type === 'pointerup') {
      if (ended.distance < 7 && ended.picked) setExpanded(!expanded);
      if (performance.now() - ended.time > 100) velocity.set(0, 0);
    } else velocity.set(0, 0);
    container.classList.remove('is-dragging');
  }
  canvas.addEventListener('pointerleave', clearHover);
  window.addEventListener('blur', clearHover);
  window.addEventListener('scroll', clearHover, { passive: true });
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('keydown', event => {
    if (disposed || contextLost) return;
    switch (event.key) {
      case 'ArrowLeft': rotationOffset.y -= .2; break;
      case 'ArrowRight': rotationOffset.y += .2; break;
      case 'ArrowUp': rotationOffset.x = Math.max(-.9, rotationOffset.x - .15); break;
      case 'ArrowDown': rotationOffset.x = Math.min(.9, rotationOffset.x + .15); break;
      case 'Home': resetView(); break;
      case 'Enter': setExpanded(!expanded); break;
      default: return;
    }
    velocity.set(0, 0);
    event.preventDefault();
  });

  function draw(time = 0) {
    frame = 0;
    if (disposed || contextLost) return;
    const running = visible && !document.hidden;
    const dt = running && lastTime ? Math.min((time - lastTime) / 1000, .033) : 1 / 60;
    if (running) elapsed += dt;
    lastTime = running ? time : 0;
    const x = !drag ? Number(root.style.getPropertyValue('--px')) || 0 : 0;
    const y = !drag ? Number(root.style.getPropertyValue('--py')) || 0 : 0;
    const scroll = Number(root.style.getPropertyValue('--scroll')) || 0;
    if (running && !drag) {
      rotationOffset.x = THREE.MathUtils.clamp(rotationOffset.x + velocity.x * dt, -1.1, 1.1);
      rotationOffset.y += velocity.y * dt;
      velocity.multiplyScalar(Math.exp(-5 * dt));
    }
    const ease = 1 - Math.exp(-10 * dt);
    // Leave room for the separated pieces on narrow screens.
    const cameraTarget = cameraDistance * ((expanded || hoverBroken) && camera.aspect < 1.2 ? 1.12 : 1);
    camera.position.z = running ? THREE.MathUtils.lerp(camera.position.z, cameraTarget, ease) : cameraTarget;
    const targetX = -.3 + y * .28 + scroll * .45 + rotationOffset.x;
    const targetY = -.2 + x * .55 + scroll * .9 + rotationOffset.y;
    logo.rotation.x = running ? THREE.MathUtils.lerp(logo.rotation.x, targetX, drag ? .32 : ease) : targetX;
    logo.rotation.y = running ? THREE.MathUtils.lerp(logo.rotation.y, targetY, drag ? .32 : ease) : targetY;
    logo.rotation.z = -.08 + Math.sin(elapsed * .55) * .025;
    logo.position.x = x * .18;
    logo.position.y = Math.sin(elapsed * 1.1) * .1 - y * .12 - scroll * .25;
    const spread = Math.max(expanded ? 1 : 0, hoverBroken ? 1.1 : 0) + scroll * .3;
    for (const [index, item] of parts.entries()) {
      const { part, home } = item;
      const active = hovered === part && !drag;
      const target = home.clone().add(new THREE.Vector3(Math.sign(home.x) * spread * .65, Math.sign(home.y) * spread * .7, (active ? .4 : 0) + spread * (index % 2 ? .15 : -.1)));
      if (running) {
        item.velocity.addScaledVector(target.sub(part.position), 90 * dt);
        item.velocity.multiplyScalar(Math.exp(-13 * dt));
        part.position.addScaledVector(item.velocity, dt);
      } else { part.position.copy(target); item.velocity.set(0, 0, 0); }
      part.rotation.z = THREE.MathUtils.lerp(part.rotation.z, item.angle + Math.sign(home.x) * spread * .1, running ? ease : 1);
      part.rotation.x = THREE.MathUtils.lerp(part.rotation.x, (active ? -.1 : 0) + (hoverBroken ? Math.sign(home.y) * .12 : 0), running ? ease : 1);
      part.rotation.y = THREE.MathUtils.lerp(part.rotation.y, hoverBroken ? Math.sign(home.x) * .18 : 0, running ? ease : 1);
    }
    renderer.render(scene, camera);
    container.classList.add('webgl-ready');
    canvas.setAttribute('aria-hidden', 'false');
    if (running) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    velocity.set(0, 0);
    clearHover();
    canvas.tabIndex = contextLost ? -1 : 0;
    if (!visible || document.hidden || contextLost) endDrag();
    if (!disposed && !contextLost && visible && !document.hidden) draw();
  }

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height || disposed) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const viewWidth = Math.max(8, width / Math.min(width * .9, 900) * 7.4);
    cameraDistance = Math.max(6, viewWidth / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.z = cameraDistance * ((expanded || hoverBroken) && camera.aspect < 1.2 ? 1.12 : 1);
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
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    clearHover();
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
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('blur', clearHover);
    window.removeEventListener('scroll', clearHover);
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
