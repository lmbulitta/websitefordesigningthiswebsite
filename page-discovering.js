/* page-discovering.js
   - the words "find your way back", the link and the light switch are placed at random (new arrangement on every load)
   - the mouse (or a finger) is a flashlight: the room is only visible inside its circle of light
   - the switch in the corner turns the light on (everything yellowish bright) and off again */
(() => {
  const root = document.documentElement, world = document.getElementById('world'), back = document.getElementById('back');
  const sw = document.getElementById('switch');
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- random arrangement ---------- */
  const things = ['find', 'your', 'way', 'back'].map(w => {
    const e = document.createElement('span');
    e.className = 'word'; e.textContent = w;
    e.style.fontSize = rnd(1.1, 2.1).toFixed(2) + 'rem';
    e.style.setProperty('--rot', rnd(-22, 22).toFixed(1) + 'deg');
    world.append(e);
    return e;
  });
  things.push(back, sw);
  const W = innerWidth, H = innerHeight, M = 60, GAP = 30;
  const placed = [];
  things.forEach(e => {
    const w = e.offsetWidth, h = e.offsetHeight;
    let best = null, bestOv = Infinity;
    for (let k = 0; k < 120 && bestOv > 0; k++) {                      // try spots until nothing overlaps (or take the best one)
      const x = rnd(M, Math.max(M, W - w - M)), y = rnd(M, Math.max(M, H - h - M));
      const ov = placed.reduce((sum, r) =>
        sum + Math.max(0, Math.min(x + w + GAP, r.x + r.w) - Math.max(x - GAP, r.x)) * Math.max(0, Math.min(y + h + GAP, r.y + r.h) - Math.max(y - GAP, r.y)), 0);
      if (ov < bestOv) { bestOv = ov; best = { x, y, w, h }; }
    }
    placed.push(best);
    e.style.left = (best.x / W * 100) + '%';                           // percentages keep the arrangement when the window is resized
    e.style.top = (best.y / H * 100) + '%';
  });

  /* ---------- flashlight ---------- */
  let px = W / 2, py = H / 2, raf = 0;
  const apply = () => { raf = 0; root.style.setProperty('--mx', px + 'px'); root.style.setProperty('--my', py + 'px'); };
  const move = (x, y) => { px = x; py = y; if (!raf) raf = requestAnimationFrame(apply); };
  addEventListener('pointermove', e => move(e.clientX, e.clientY));
  addEventListener('pointerdown', e => move(e.clientX, e.clientY));
  apply();

  /* ---------- light switch ---------- */
  const ONLY_WHILE_ON = false;           // false: the link works for good once the switch was pressed; true: only while the light is on
  const unlock = ok => { back.setAttribute('aria-disabled', ok ? 'false' : 'true'); back.tabIndex = ok ? 0 : -1; };
  let pressed = false;
  sw.addEventListener('click', () => {
    const on = root.classList.toggle('on');
    sw.setAttribute('aria-pressed', on);
    pressed = true;
    unlock(ONLY_WHILE_ON ? on : pressed);
  });
  back.addEventListener('click', e => { if (back.getAttribute('aria-disabled') === 'true') e.preventDefault(); });
})();
