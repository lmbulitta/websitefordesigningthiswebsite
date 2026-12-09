(function () {
  var gallery = document.querySelector('.gallery');
  var originals = Array.prototype.slice.call(gallery.querySelectorAll('.item'));

  // ---- endless scroll: [copy][original][copy]; while scrolling, jump by one set so it never ends ----
  function copy(node) {
    var c = node.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.tabIndex = -1;
    return c;
  }
  originals.forEach(function (n) { gallery.insertBefore(copy(n), originals[0]); });
  originals.forEach(function (n) { gallery.appendChild(copy(n)); });

  var setW = 0;                                    // width of one full set of slides
  function measure() { setW = gallery.scrollWidth / 3; }

  function start() {
    var frac = setW ? (gallery.scrollLeft - setW) / setW : 0;
    measure();
    gallery.scrollLeft = setW + (frac || 0) * setW;   // start on the original set (the middle one)
  }
  measure();
  gallery.scrollLeft = setW;
  window.addEventListener('resize', start);
  window.addEventListener('load', start);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);

  gallery.addEventListener('scroll', function () {
    var s = gallery.scrollLeft;
    if (s < setW * 0.5) gallery.scrollLeft = s + setW;
    else if (s >= setW * 1.5) gallery.scrollLeft = s - setW;
  }, { passive: true });

  // ---- vertical mouse wheel over the gallery scrolls it sideways ----
  // Only once the gallery fills the window. Scrolling up while it rests on its very first position leaves it again (back to the text).
  gallery.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;           // trackpad / shift-wheel already scrolls sideways
    if (Math.abs(gallery.getBoundingClientRect().top) > 2) return;  // gallery not fully in view yet: page scrolls
    if (e.deltaY < 0 && Math.abs(gallery.scrollLeft - setW) < 2) return;
    e.preventDefault();
    gallery.scrollLeft += e.deltaY;
  }, { passive: false });

  // ---- arrow keys left / right jump by one window width ----
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var r = gallery.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;         // gallery not in view
    gallery.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * gallery.clientWidth, behavior: 'smooth' });
  });
})();
