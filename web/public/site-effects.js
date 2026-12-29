(() => {
  "use strict";

  const root = document.documentElement;
  const isBabelPage = document.body?.classList.contains("babel-page") === true;

  root.dataset.atmosphere = "minimal";
  root.dataset.animation = "none";
  root.dataset.buttonAnimation = "none";
  root.dataset.particles = "none";
  root.dataset.oceanEvents = "false";
  root.dataset.rgb = "false";
  root.dataset.optimization = "false";
  if (!isBabelPage) {
    root.dataset.background = "solid";
    root.style.colorScheme = "dark";
  }

  // Keep the legacy interface available for page scripts, without audio.
  window.MollySounds = Object.freeze({
    play() {},
    setVolume() {},
    getVolume() { return 0; }
  });
})();
