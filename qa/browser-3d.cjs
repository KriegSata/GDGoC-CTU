const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

(async () => {
  const dist = path.resolve('dist');
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const file = path.resolve(dist, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(dist + path.sep)) { response.writeHead(403).end(); return; }
    try {
      const data = await readFile(file);
      response.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream');
      response.end(data);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  async function assertManualRotation(page) {
    const canvas = page.locator('canvas');
    await canvas.evaluate(el => { el.style.outline = 'none'; });
    assert.equal(await canvas.getAttribute('tabindex'), '0', 'Manual controls must remain keyboard-accessible');
    assert.equal(await canvas.evaluate(el => getComputedStyle(el).cursor), 'grab');
    const before = await canvas.screenshot();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    assert.equal(await page.locator('.is-dragging').count(), 1, 'Dragging must capture the pointer');
    await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2 + 15, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(50);
    const rotated = await canvas.screenshot();
    assert(!before.equals(rotated), 'Dragging must change the rendered logo');
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    assert(!rotated.equals(await canvas.screenshot()), 'Keyboard rotation must work');
    await page.keyboard.press('Home');
  }
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.log('Page error:', error.message); });
    page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') console.log(message.type(), message.text()); });
    await page.goto(url);
    await page.locator('.webgl-ready').waitFor({ timeout: 15000 });
    assert.equal(await page.locator('h1').innerText(), 'Connect\nBuild\nImpact');
    assert(await page.locator('canvas').evaluate(canvas => !!canvas.getContext('webgl2')));
    const backgroundTransform = () => page.evaluate(() => getComputedStyle(document.body, '::before').transform);
    await page.mouse.move(20, 20);
    await page.waitForTimeout(750);
    const backgroundLeft = await backgroundTransform();
    await page.mouse.move(1420, 980);
    await page.waitForTimeout(750);
    assert.notEqual(await backgroundTransform(), backgroundLeft, 'Background must follow the cursor outside the hero stage');
    const box = await page.locator('canvas').boundingBox();
    assert.deepEqual(box, { x: 0, y: 0, width: 1440, height: 1000 }, 'Logo canvas must fill the hero screen without an inset display box');
    assert.equal(await page.locator('canvas').evaluate(el => getComputedStyle(el).borderRadius), '0px');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    assert.equal(await page.locator('.is-dragging').count(), 1);
    await page.mouse.move(box.x + box.width / 2 + 150, box.y + box.height / 2 + 25, { steps: 12 });
    await page.mouse.up();
    assert.equal(await page.locator('.is-dragging').count(), 0);
    await page.locator('canvas').focus();
    const keyboardScroll = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Home');
    assert.equal(await page.evaluate(() => window.scrollY), keyboardScroll, 'Logo keys must not scroll the page');
    assert.equal(await page.locator('.motion-toggle').count(), 0, 'Motion must have no off switch');
    assert.equal(await page.locator('.scene-status, .assembly-toggle, .scene-reset').count(), 0, 'Scene indicators and control buttons must be removed');
    await assertManualRotation(page);
    await page.keyboard.press('Home');
    const assembled = await page.locator('canvas').screenshot();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 1);
    await page.waitForTimeout(500);
    assert(!assembled.equals(await page.locator('canvas').screenshot()), 'Exploring pieces must move the actual meshes');
    await page.keyboard.press('Home');
    await page.locator('canvas').focus();
    await page.mouse.move(10, 10);
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 0);
    await page.locator('canvas').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 1, 'Keyboard must operate piece assembly');
    await page.keyboard.press('Home');
    await page.screenshot({ path: 'qa/desktop-3d.png', fullPage: true });
    await page.locator('canvas').screenshot({ path: 'qa/logo-3d.png' });
    await page.mouse.move(400, 350);
    await page.waitForTimeout(700);
    const left = await page.locator('canvas').screenshot();
    await page.mouse.move(1050, 500);
    await page.waitForTimeout(700);
    assert(!left.equals(await page.locator('canvas').screenshot()), 'The 3D scene must respond to the pointer');
    await page.locator('canvas').focus();
    await page.keyboard.press('Home');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(1000);
    const sceneBox = await page.locator('canvas').boundingBox();
    // Observe actual mesh transforms without adding a production debugging API.
    await page.evaluate(async () => {
      const THREE = await import('/vendor/three.module.min.js');
      const update = THREE.Object3D.prototype.updateMatrixWorld;
      THREE.Object3D.prototype.updateMatrixWorld = function(...args) {
        const result = update.apply(this, args);
        if (this.children.length === 4 && this.children.every(part => ['red', 'yellow', 'blue', 'green'].includes(part.name))) {
          window.logoPartsForTest = this.children.flatMap(part => part.getObjectByName('fractures').children.map(shard => ({ name: `${part.name}-${shard.name}`, x: shard.position.x, y: shard.position.y, z: shard.position.z, rx: shard.rotation.x, ry: shard.rotation.y, rz: shard.rotation.z, visible: part.getObjectByName('fractures').visible, intactVisible: part.children.some(child => child.isMesh && child.visible) })));
        }
        return result;
      };
    });
    await page.mouse.move(sceneBox.x + 2, sceneBox.y + 2);
    await page.mouse.move(10, 10);
    await page.waitForFunction(() => window.logoPartsForTest);
    await page.waitForFunction(() => window.logoPartsForTest.every(part => !part.visible), null, { timeout: 3000 });
    const restParts = await page.evaluate(() => window.logoPartsForTest);
    assert(restParts.length >= 24 && restParts.every(part => !part.visible), 'The assembled logo must hide its fracture geometry');
    async function findLogoPoint() {
      for (const x of [.3, .4, .6, .7]) {
        const point = [sceneBox.x + sceneBox.width * x, sceneBox.y + sceneBox.height * .5];
        await page.mouse.move(...point);
        if (await page.locator('.logo-position.is-hovering').count()) return point;
      }
      return null;
    }
    let hit = await findLogoPoint();
    assert(hit, 'Raycasting must detect the individual logo meshes under the pointer');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.logo-position.is-broken').count(), 1, 'Hover alone must keep the logo broken apart');
    const brokenParts = await page.evaluate(() => window.logoPartsForTest);
    assert(brokenParts.every((part, index) => part.visible && Math.hypot(part.x - restParts[index].x, part.y - restParts[index].y, part.z - restParts[index].z) > .2), 'Hover must scatter every fracture shard in 3D');
    assert(brokenParts.filter(part => Math.hypot(part.rx, part.ry, part.rz) > .8).length > 20, 'Shards must tumble independently instead of moving as four intact capsules');
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 0, 'Hover must not pin the assembly open');
    await page.screenshot({ path: 'qa/hover-broken.png' });
    await page.mouse.move(sceneBox.x + sceneBox.width * .7, sceneBox.y + sceneBox.height * .5, { steps: 12 });
    await page.waitForTimeout(450);
    const followedParts = await page.evaluate(() => window.logoPartsForTest);
    assert(followedParts.filter((part, index) => Math.hypot(part.x - brokenParts[index].x, part.y - brokenParts[index].y) > .08).length >= 2, 'Nearby shards must lift and follow the cursor independently of the whole logo');
    await page.mouse.move(sceneBox.x + sceneBox.width / 2, sceneBox.y + sceneBox.height / 2);
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.logo-position.is-broken').count(), 1, 'Moving into the gap must not cause hover flicker');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(120);
    const gatheringParts = await page.evaluate(() => window.logoPartsForTest);
    const distanceFromHome = parts => parts.reduce((sum, part, index) => sum + Math.hypot(part.x - restParts[index].x, part.y - restParts[index].y, part.z - restParts[index].z), 0);
    assert(gatheringParts.every(part => part.visible), 'Reassembly must keep the real shards visible during the transition');
    assert(distanceFromHome(gatheringParts) > .5, 'Reassembly must ease back rather than attach instantly');
    await page.waitForTimeout(280);
    const settlingParts = await page.evaluate(() => window.logoPartsForTest);
    assert(distanceFromHome(settlingParts) < distanceFromHome(gatheringParts) * .5, 'The shards must smoothly converge toward their assembled positions');
    await page.waitForFunction(() => window.logoPartsForTest.some(part => part.visible && part.intactVisible), null, { timeout: 1000 });
    await page.screenshot({ path: 'qa/reattachment-blend.png' });
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('.logo-position.is-broken').count(), 0);
    const returnedParts = await page.evaluate(() => window.logoPartsForTest);
    assert(returnedParts.every((part, index) => !part.visible && Math.hypot(part.x - restParts[index].x, part.y - restParts[index].y, part.z - restParts[index].z) < .05), 'Moving away must return every shard and restore the seamless intact logo');
    await page.screenshot({ path: 'qa/hover-reassembled.png' });
    hit = await findLogoPoint();
    assert(hit);
    await page.mouse.click(...hit);
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 1, 'Clicking a real mesh must separate the pieces');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.logo-position.is-expanded').count(), 1, 'Clicking must still pin the pieces apart after hover ends');
    await page.screenshot({ path: 'qa/expanded-scene.png' });
    await page.locator('canvas').focus();
    await page.keyboard.press('Home');
    const taglinePosition = await page.locator('.brand-tagline').boundingBox();
    assert.equal(await page.locator('a.brand').count(), 0, 'The header brand link must be removed');
    await page.mouse.wheel(0, 800);
    await page.waitForFunction(() => window.scrollY > 500);
    assert(Number(await page.evaluate(() => document.documentElement.style.getPropertyValue('--page-scroll'))) > 0, 'Background must follow page scroll');
    assert.equal((await page.locator('.brand-tagline').boundingBox()).y, taglinePosition.y, 'The tagline must remain affixed to the screen while scrolling');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(() => window.scrollY < 1);
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Horizontal overflow at ${width}px`);
      assert(await page.locator('.logo-fallback').evaluate(el => el.complete && el.naturalWidth > 0));
      await page.waitForTimeout(100);
      for (const word of await page.locator('.hero-title > span').all()) {
        const bounds = await word.boundingBox();
        const transform = await word.evaluate(el => ({ a: new DOMMatrix(getComputedStyle(el).transform).a, d: new DOMMatrix(getComputedStyle(el).transform).d }));
        assert.equal(transform.a, transform.d, 'Headline letters must retain their natural proportions');
        assert(bounds.width > width * .4 && bounds.x >= 0 && bounds.x + bounds.width <= width, `Naturally proportioned headline must fit without clipping at ${width}px`);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.mouse.move(10, 10);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(750);
    const reduced = await page.locator('canvas').screenshot();
    await page.waitForTimeout(250);
    assert(!reduced.equals(await page.locator('canvas').screenshot()), 'WebGL must keep animating when the system requests reduced motion');
    assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior), 'smooth');
    const reducedBackground = await backgroundTransform();
    await page.mouse.move(380, 800);
    await page.waitForTimeout(750);
    assert.notEqual(await backgroundTransform(), reducedBackground, 'Background parallax must remain active with system reduced motion');
    await assertManualRotation(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const preferenceChanged = await page.locator('canvas').screenshot();
    await page.waitForTimeout(250);
    assert(!preferenceChanged.equals(await page.locator('canvas').screenshot()), 'Changing system preferences must not stop motion');
    await page.screenshot({ path: 'qa/mobile-3d.png', fullPage: true });
    await page.locator('.skip-link').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.location.hash === '#connect');
    await page.goto(url);
    await page.locator('.webgl-ready').waitFor();
    await page.locator('canvas').evaluate(canvas => { const extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.restoreLogoContext = () => extension.restoreContext(); extension.loseContext(); });
    await page.waitForFunction(() => !document.querySelector('.logo-position').classList.contains('webgl-ready'));
    assert.equal(await page.locator('.logo-fallback').evaluate(el => getComputedStyle(el).visibility), 'visible');
    await page.waitForTimeout(100);
    await page.evaluate(() => window.restoreLogoContext());
    await page.locator('.webgl-ready').waitFor();
    const fallback = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await fallback.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); };
    });
    await fallback.goto(url);
    await fallback.waitForLoadState('networkidle');
    assert.equal(await fallback.locator('.logo-position.webgl-ready').count(), 0);
    assert.equal(await fallback.locator('.logo-fallback').evaluate(el => getComputedStyle(el).visibility), 'visible');
    assert(await fallback.locator('.logo-fallback').evaluate(el => el.complete && el.naturalWidth > 0));
    await fallback.screenshot({ path: 'qa/fallback.png' });
    const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    await touch.goto(url);
    await touch.locator('.webgl-ready').waitFor();
    const touchBox = await touch.locator('canvas').boundingBox();
    const touchX = Math.round(touchBox.x + touchBox.width / 2);
    const touchY = Math.round(touchBox.y + touchBox.height / 2);
    const cdp = await touch.context().newCDPSession(touch);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchX, y: touchY }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchX + i * 10, y: touchY }] });
    assert.equal(await touch.locator('.is-dragging').count(), 1, 'Horizontal touch drag must rotate the logo');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await touch.locator('.is-dragging').count(), 0);
    assert.equal(await touch.evaluate(() => window.scrollY), 0, 'Horizontal logo drag must not scroll');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchX, y: touchY }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchX, y: touchY - i * 20 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.waitForFunction(() => window.scrollY > 20);
    assert.equal(await touch.locator('.is-dragging').count(), 0, 'Vertical swipe must release logo drag and scroll the page');
    assert.deepEqual(errors, []);
    console.log('Browser checks passed: 28 layered shards scatter and tumble on hover, remain stable across the gap, and reassemble seamlessly; pinned assembly, continuous motion, drag, keyboard, touch scrolling, responsive layouts, context recovery, and fallback.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
