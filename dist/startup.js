const startup = document.querySelector('.startup-screen');
if (startup) {
  const main = document.querySelector('main');
  const skip = document.querySelector('.skip-link');
  main.inert = true;
  skip.inert = true;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  // Reveal the color only after every word has completed its entrance.
  const wordsReady = Promise.all(Array.from(startup.querySelectorAll('.startup-line span'))
    .flatMap(word => word.getAnimations())
    .map(animation => animation.finished.catch(() => {})));
  const colorReady = wordsReady.then(() => {
    startup.classList.add('is-colored');
    return delay(1450);
  }).then(() => {
    startup.classList.add('is-reveal-complete');
    window.dispatchEvent(new Event('startup:revealed'));
  });
  const sceneReady = new Promise(resolve => {
    const ready = () => {
      clearTimeout(deadline);
      window.removeEventListener('logo:ready', ready);
      resolve();
    };
    const deadline = setTimeout(ready, 6000);
    window.addEventListener('logo:ready', ready);
    if (document.querySelector('.webgl-ready, .webgl-unavailable')) ready();
  });
  Promise.all([colorReady, sceneReady, Promise.race([document.fonts.ready, delay(2000)])]).then(() => {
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
