const startup = document.querySelector('.startup-screen');
if (startup) {
  const main = document.querySelector('main');
  const skip = document.querySelector('.skip-link');
  main.inert = true;
  skip.inert = true;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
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
  Promise.all([delay(2900), sceneReady, Promise.race([document.fonts.ready, delay(2000)])]).then(() => {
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
