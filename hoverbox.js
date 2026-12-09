/* ================= Hover box (onboarding only) =================
   While the onboarding tour runs (body has the class "onb") or mouse > crazy lines is on (class "f-mlines"), whatever the mouse hovers over gets a box that opens up around it, fits
   the size of the content and is HB.pad px larger on every side. The line is scratchy and keeps changing.
   The line has the colour and transparency of the text; during a click it is black at 80 %. */
(() => {
  const HB = {
    pad: 20,        // distance between content and line (px, on every side)
    width: 1.2,     // line width (px)
    jitter: 2.2,    // how far the line strays (px)
    step: 4,        // length of one segment (px): smaller = more crinkly
    every: 70,      // a new line every ... ms
    click: 'rgba(0,0,0,.8)',   // colour during a click
    hold: 250,      // a short click stays black at least ... ms
    ease: .28       // how fast the box opens / glides to the next thing (0 - 1)
  };
  /* what counts as a "thing" */
  const THINGS = ['.btn', '.xvb', '.ctl', '#opts .title', '#big .btrack', '#big .blab', 'header .c', '.item.txt p', '#letters span',
    '.ask-q span', '#info', '.mark span'].join(',');
  const TEXT = '.item.txt p, header .c, .ask-q span';   // measured around the letters, not the element

  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.id = 'hoverbox'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:97';
  document.body.appendChild(cv);

  let mx = 0, my = 0, inside = false, box = null, seed = 1, last = 0, drawn = false;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; inside = true; }, { capture: true, passive: true });
  addEventListener('pointerdown', e => { mx = e.clientX; my = e.clientY; inside = true; }, { capture: true, passive: true });
  let down = false, downT = -1e9;
  addEventListener('pointerdown', () => { down = true; downT = performance.now(); }, { capture: true, passive: true });
  ['pointerup', 'pointercancel', 'blur'].forEach(t => addEventListener(t, () => down = false, { capture: true, passive: true }));
  document.documentElement.addEventListener('mouseleave', () => inside = false);
  addEventListener('blur', () => inside = false);

  const rectOf = el => {
    let r;
    if (el.matches(TEXT)) { const rg = document.createRange(); rg.selectNodeContents(el); r = rg.getBoundingClientRect(); }
    else r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  };
  const visible = el => !el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true });
  const under = r => r && mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom;

  function target() {
    const hit = document.elementFromPoint(mx, my);
    const direct = hit && hit.closest(THINGS);
    if (direct && visible(direct)) { const r = rectOf(direct); if (r && (!direct.matches(TEXT) || under(r))) return r; }
    if (hit && hit.closest('#opts, #wait, #blackout, #xv')) return null;       // nothing behind an open menu or an overlay
    /* things the browser does not report (locked during the onboarding, or click-through): the smallest one under the mouse */
    let best = null, size = Infinity;
    document.querySelectorAll(THINGS).forEach(el => {
      const r = rectOf(el);
      if (under(r) && r.width * r.height < size && visible(el)) { best = r; size = r.width * r.height; }
    });
    return best;
  }

  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;   // same line until the next "every"
  function side(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / HB.step)), nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
    const wave = random() * 6.3;
    for (let i = 1; i <= n; i++) {
      const f = i / n, off = (random() - .5) * 2 * HB.jitter + Math.sin(wave + f * len / 23) * HB.jitter * .6;
      const along = (random() - .5) * HB.step * .8;
      g.lineTo(x0 + (x1 - x0) * f + nx * off + ny * along, y0 + (y1 - y0) * f + ny * off - nx * along);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const r = inside && ['onb', 'f-mlines'].some(c => document.body.classList.contains(c)) ? target() : null;
    if (!r) { box = null; if (drawn) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); drawn = false; } return; }
    const edge = HB.jitter, to = [Math.max(edge, r.left - HB.pad), Math.max(edge, r.top - HB.pad),      // stays visible at the window edge
      Math.min(W - edge, r.right + HB.pad), Math.min(H - edge, r.bottom + HB.pad)];
    if (!box) box = [mx, my, mx, my];                                     // opens up from the mouse
    box = box.map((v, i) => v + (to[i] - v) * HB.ease);
    if (now - last >= HB.every) { last = now; seed = 1 + Math.random() * 2147483000 | 0; }
    const keep = seed, [x0, y0, x1, y1] = box;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const pressed = down || now - downT < HB.hold;
    g.strokeStyle = pressed ? HB.click : s.fc; g.globalAlpha = pressed ? 1 : s.fa; g.lineWidth = HB.width; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x0, y0);
    side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0);
    g.closePath(); g.stroke(); drawn = true;
    seed = keep;
  }
  requestAnimationFrame(frame);
})();
