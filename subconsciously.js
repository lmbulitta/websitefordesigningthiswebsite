// Scales the text so it always spans exactly from the left to the right edge of the window.
(function () {
  var el = document.getElementById('fit');

  function fit() {
    el.style.fontSize = '100px';
    var w = el.getBoundingClientRect().width;
    if (w > 0) el.style.fontSize = (100 * document.documentElement.clientWidth / w) + 'px';
  }

  fit();
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('load', fit);

  // Every new scroll gesture toggles the colour inversion (and it stays until the next gesture).
  // Input events that follow each other within 250 ms count as one gesture.
  var root = document.documentElement;
  var last = 0;

  function invert() {
    var now = Date.now();
    if (now - last > 250) root.classList.toggle('inv');
    last = now;
  }

  window.addEventListener('wheel', invert, { passive: true });
  window.addEventListener('touchmove', invert, { passive: true });
  window.addEventListener('scroll', invert, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) !== -1) invert();
  });
})();
