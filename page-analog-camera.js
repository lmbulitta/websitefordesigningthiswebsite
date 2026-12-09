/* page-analog-camera.js
   Press and hold anywhere: the background gets darker until it is black (6 seconds of holding in total).
   From 70 % of that way on the text darkens as well and is black together with the background.
   Releasing keeps the current color, pressing again continues from there. */
(() => {
  const DURATION = 6;                    // seconds of holding from white to black
  const TEXT_FROM = .7;                  // the text starts to darken at 70 %
  const root = document.documentElement;
  let p = 0, down = false, last = 0;

  const paint = () => {
    const bg = Math.round(255 * (1 - p));
    const ink = p <= TEXT_FROM ? 255 : Math.round(255 * (1 - (p - TEXT_FROM) / (1 - TEXT_FROM)));
    root.style.setProperty('--bgv', bg);
    root.style.setProperty('--inkv', ink);
  };
  const tick = now => {
    if (!down) return;
    p = Math.min(1, p + (now - last) / 1000 / DURATION);
    last = now;
    paint();
    if (p < 1) requestAnimationFrame(tick);
  };
  const press = () => { if (down) return; down = true; last = performance.now(); requestAnimationFrame(tick); };
  const release = () => { down = false; };

  document.addEventListener('pointerdown', e => { if (e.button === 0 || e.pointerType !== 'mouse') press(); });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, release));
  addEventListener('blur', release);
  document.addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); press(); } });
  document.addEventListener('keyup', e => { if (e.code === 'Space') release(); });
  paint();
})();
