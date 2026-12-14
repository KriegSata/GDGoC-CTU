const startup = document.querySelector('.startup-screen');
if (startup) {
  const main = document.querySelector('main');
  const skip = document.querySelector('.skip-link');
  main.inert = true;
  skip.inert = true;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  // --- Asset progress -------------------------------------------------------
  // The colored "Cebu Technological University" fills in step with real loading.
  // Images are streamed so the fill follows actual bytes; the HTTP cache then
  // serves them to the CSS background and the fallback <img> without a re-download.
  const tasks = [];
  const render = () => {
    const total = tasks.reduce((sum, task) => sum + task.weight, 0);
    const done = tasks.reduce((sum, task) => sum + task.weight * task.progress, 0);
    startup.style.setProperty('--load', total ? (done / total).toFixed(3) : 0);
  };
  const track = (weight, run) => {
    const task = { weight, progress: 0 };
    tasks.push(task);
    const finish = () => { task.progress = 1; render(); };
    task.promise = Promise.resolve()
      .then(() => run(fraction => { task.progress = Math.min(fraction, .99); render(); }))
      .then(finish, finish);
    return task.promise;
  };
  const streamAsset = (url, fallbackBytes) => track(fallbackBytes, async report => {
    const response = await fetch(url);
    if (!response.ok || !response.body) return;
    const length = Number(response.headers.get('Content-Length')) || fallbackBytes;
    const reader = response.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      report(received / length);
    }
  });

  const logoImage = document.querySelector('.logo-fallback[data-src]');
  const assetsReady = Promise.all([
    streamAsset('assets/brand-background.png', 1_150_000),
    logoImage ? streamAsset(logoImage.dataset.src, 865_000).then(() => { logoImage.src = logoImage.dataset.src; }) : null,
    track(380_000, () => window.__logoModulesLoaded || new Promise(resolve => {
      window.addEventListener('logo:modules', resolve, { once: true });
      // If the 3D module fails to load, don't hold the bar forever.
      document.querySelector('script[src="logo-3d.js"]')?.addEventListener('error', resolve, { once: true });
    })),
    track(130_000, () => document.fonts?.ready),
  ]);
  render();
  // Never trap visitors behind a stalled request.
  const loaded = Promise.race([assetsReady, delay(12000)]).then(() => {
    tasks.forEach(task => { task.progress = 1; });
    render();
  });

  // --- Reveal sequence ------------------------------------------------------
  const wordsReady = Promise.all(Array.from(startup.querySelectorAll('.startup-line span'))
    .flatMap(word => word.getAnimations())
    .map(animation => animation.finished.catch(() => {})));
  // Show the colored layer once the words are in; it keeps filling with progress.
  wordsReady.then(() => startup.classList.add('is-colored'));
  const colorReady = Promise.all([wordsReady, loaded]).then(() => delay(1000)).then(() => {
    startup.classList.add('is-reveal-complete');
    window.dispatchEvent(new Event('startup:revealed'));
  });
  const sceneReady = colorReady.then(() => new Promise(resolve => {
    const ready = () => {
      clearTimeout(deadline);
      window.removeEventListener('logo:ready', ready);
      resolve();
    };
    const deadline = setTimeout(ready, 6000);
    window.addEventListener('logo:ready', ready);
    if (document.querySelector('.webgl-ready, .webgl-unavailable')) ready();
  }));
  sceneReady.then(() => {
    startup.classList.add('is-leaving');
    startup.setAttribute('aria-hidden', 'true');
    // Keep the page locked until the curtain is fully transparent.
    setTimeout(() => {
      startup.remove();
      document.body.classList.remove('is-starting');
      main.inert = false;
      skip.inert = false;
    }, 900);
  });
}
