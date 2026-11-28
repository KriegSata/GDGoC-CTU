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

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 50);
  const logo = createLogo();
  scene.add(logo);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa0a4b0, .8));

  const key = new THREE.DirectionalLight(0xfff8ed, 2);
  key.position.set(-3, 5, 10);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xc9deff, .5);
  fill.position.set(5, 0, 4);
  scene.add(fill);

  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x20242b);
  const softboxGeometry = new THREE.PlaneGeometry(6, 4);
  const softboxMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  for (const [x, y, z] of [[-4, 5, 3], [5, 1, 4], [0, -4, -5]]) {
    const panel = new THREE.Mesh(softboxGeometry, softboxMaterial);
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const stripGeometry = new THREE.PlaneGeometry(.55, 7);
  for (const x of [-3.5, 3.5]) {
    const strip = new THREE.Mesh(stripGeometry, softboxMaterial);
    strip.position.set(x, 1, -2);
    strip.lookAt(0, 0, 0);
    studio.add(strip);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio, .025);
  scene.environment = environment.texture;
  scene.environmentIntensity = .75;
  pmrem.dispose();
  softboxGeometry.dispose();
  stripGeometry.dispose();
  softboxMaterial.dispose();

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
  let pointerActive = false;
  const hoverBounds = new THREE.Box3().setFromObject(logo).expandByScalar(.95);
  const localRay = new THREE.Ray();
  const inverseLogo = new THREE.Matrix4();
  const fragments = [];
  const parts = logo.children.map(part => {
    const fractured = part.getObjectByName('fractures');
    const inverseRotation = part.quaternion.clone().invert();
    for (const shard of fractured.children) {
      const index = fragments.length + 1;
      const worldHome = part.localToWorld(shard.position.clone());
      const scatter = new THREE.Vector3(
        Math.sign(worldHome.x) * .25 + Math.sin(index * 2.399) * .95,
        Math.sign(worldHome.y) * .15 + Math.cos(index * 1.7) * .7,
        Math.sin(index * 1.3) * 1.05,
      ).applyQuaternion(inverseRotation);
      fragments.push({
        shard, home: shard.position.clone(), scatter, hoverOffset: new THREE.Vector3(),
        delay: ((index * 11) % 7) * .018,
        spin: new THREE.Vector3(Math.sin(index * 1.8) * 1.6, Math.cos(index * 2.2) * 1.65, Math.sin(index * .7) * 1.2),
      });
    }
    return { fractured, intact: part.children.filter(child => child.isMesh) };
  });
  const shardTarget = new THREE.Vector3();
  const worldShard = new THREE.Vector3();
  const cursorOnDepth = new THREE.Vector3();
  const hoverTarget = new THREE.Vector3();
  let fractureProgress = 0;
  let fractureVelocity = 0;
  let hovered = null;
  let hoverBroken = false;
  let expanded = false;
  let cameraDistance = 0;

  function pick(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
    scene.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(logo.children, true).find(hit => {
      for (let object = hit.object; object && object !== logo; object = object.parent) {
        if (!object.visible) return false;
      }
      return true;
    })?.object || null;
  }
  function setExpanded(value) {
    expanded = value;
    container.classList.toggle('is-expanded', value);
  }
  function clearHover() {
    pointerActive = false;
    hovered = null;
    hoverBroken = false;
    container.classList.remove('is-hovering', 'is-broken');
  }
  function resetView() {
    rotationOffset.x = rotationOffset.y = 0;
    velocity.set(0, 0);
    clearHover();
    setExpanded(false);
  }

  canvas.addEventListener('pointerdown', event => {
    if (drag || disposed || contextLost || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0, time: performance.now(), picked: pick(event), type: event.pointerType };
    if (drag.picked) {
      hoverBroken = true;
      container.classList.add('is-broken');
    }
    velocity.set(0, 0);
    canvas.setPointerCapture(event.pointerId);
    container.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      pointerActive = event.pointerType !== 'touch';
      hovered = event.pointerType !== 'touch' ? pick(event) : null;
      // Keep a stable hover area as pieces move away from the cursor.
      localRay.copy(raycaster.ray).applyMatrix4(inverseLogo.copy(logo.matrixWorld).invert());
      hoverBroken = event.pointerType !== 'touch' && (!!hovered || (hoverBroken && localRay.intersectsBox(hoverBounds)));
      container.classList.toggle('is-hovering', !!hovered);
      container.classList.toggle('is-broken', hoverBroken);
      return;
    }
    if (drag.id !== event.pointerId) return;
    pointerActive = false;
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
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const ended = drag;
    drag = null;
    if (ended && canvas.hasPointerCapture(ended.id)) canvas.releasePointerCapture(ended.id);
    if (ended && event?.type === 'pointerup') {
      if (ended.distance < 7 && ended.picked) setExpanded(!expanded);
      if (performance.now() - ended.time > 100) velocity.set(0, 0);
    } else velocity.set(0, 0);
    if (ended.type === 'touch' || event?.type === 'pointercancel') clearHover();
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
    const breakTarget = expanded || hoverBroken ? 1 : 0;
    // Exact critically damped spring: preserve momentum when hover reverses,
    // then ease into the assembled pose without a final snap.
    if (running) {
      const speed = breakTarget ? 10 : 9;
      const offset = fractureProgress - breakTarget;
      const impulse = fractureVelocity + speed * offset;
      const decay = Math.exp(-speed * dt);
      fractureProgress = breakTarget + (offset + impulse * dt) * decay;
      fractureVelocity = (fractureVelocity - speed * impulse * dt) * decay;
    } else {
      fractureProgress = breakTarget;
      fractureVelocity = 0;
    }
    // Frame the scattered shards without changing the size of the assembled logo.
    const cameraTarget = cameraDistance * (1 + fractureProgress * (camera.aspect < 1.2 ? .22 : .12));
    camera.position.z = running ? THREE.MathUtils.lerp(camera.position.z, cameraTarget, ease) : cameraTarget;
    const targetX = -.3 + y * .28 + scroll * .45 + rotationOffset.x;
    const targetY = -.2 + x * .55 + scroll * .9 + rotationOffset.y;
    logo.rotation.x = running ? THREE.MathUtils.lerp(logo.rotation.x, targetX, drag ? .32 : ease) : targetX;
    logo.rotation.y = running ? THREE.MathUtils.lerp(logo.rotation.y, targetY, drag ? .32 : ease) : targetY;
    logo.rotation.z = -.08 + Math.sin(elapsed * .55) * .025;
    logo.position.x = x * .18;
    logo.position.y = Math.sin(elapsed * 1.1) * .1 - y * .12 - scroll * .25;
    const followPointer = pointerActive && !drag && (hoverBroken || expanded);
    if (followPointer) {
      logo.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointer, camera);
    }
    const fracturedVisible = breakTarget === 1 || fractureProgress > .0005 || Math.abs(fractureVelocity) > .005;
    for (const part of parts) {
      part.fractured.visible = fracturedVisible;
      part.intact.forEach(mesh => { mesh.visible = !fracturedVisible; });
    }
    for (const [index, item] of fragments.entries()) {
      const { shard, home, scatter, spin, delay } = item;
      const progress = THREE.MathUtils.smoothstep(fractureProgress, delay, 1);
      // A shallow arc and a small stagger make the pieces gather in sequence.
      // Position and rotation share the same eased progress, keeping seams aligned.
      shardTarget.copy(home).addScaledVector(scatter, progress);
      shardTarget.z += Math.sin(Math.PI * progress) * .18 * Math.sin(index * 1.7);
      shardTarget.z += Math.sin(elapsed * .8 + index) * .045 * progress;
      hoverTarget.set(0, 0, 0);
      if (followPointer) {
        // Measure proximity at each shard's depth, so the raised area follows
        // the cursor even as the logo rotates. Nearby pieces lift and lean in.
        worldShard.copy(shardTarget).applyMatrix4(shard.parent.matrixWorld);
        raycaster.ray.closestPointToPoint(worldShard, cursorOnDepth);
        // A taller central peak rolls off into a broad, soft shoulder.
        const influence = Math.pow(1 - THREE.MathUtils.smootherstep(worldShard.distanceTo(cursorOnDepth), 0, 2.2), 1.65);
        hoverTarget.copy(cursorOnDepth).sub(worldShard).multiplyScalar(.24 * influence);
        hoverTarget.addScaledVector(raycaster.ray.direction, -1.35 * influence);
        hoverTarget.add(worldShard);
        shard.parent.worldToLocal(hoverTarget).sub(shardTarget);
      }
      item.hoverOffset.lerp(hoverTarget, running ? 1 - Math.exp(-12 * dt) : 1);
      shardTarget.addScaledVector(item.hoverOffset, progress);
      shard.position.copy(shardTarget);
      shard.rotation.set(spin.x * progress, spin.y * progress, spin.z * progress);
      if (!fracturedVisible) { shard.position.copy(home); shard.rotation.set(0, 0, 0); }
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
    camera.position.z = cameraDistance * (1 + fractureProgress * (camera.aspect < 1.2 ? .22 : .12));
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
      if (object.material) [object.material].flat().forEach(material => materials.add(material));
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
