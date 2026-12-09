/* ================= Onboarding as an exploded view =================
   Every function of the function bar is one layer: a screenshot of the editor with that function opened (onboarding/<function>.png, the white
   made transparent). The layers lie flat above each other, XV.gap px apart, like the floors of a tower seen from the front.
   It is drawn as an exploded drawing = parallel (axonometric) projection in SVG: every layer is a flat picture with a 2D matrix, so the
   1 px lines stay sharp at every angle and zoom.

   flow:  yes  ->  the website zooms away, the camera flies out of the top layer and the layers blow apart (tower)
          tower: drag = turn, wheel / pinch = zoom, click a layer = the other layers make room above and below it,
                 click the open layer again = zoom into the real website with this function opened (try it out, {back} is top left)
          {back} -> the layers are painted again from the live website (so your changes are visible in the tower) and the camera flies out again
          {continue} -> leave the tour                                                                                                         */
const XV = {
  gap: 40,              // distance between two layers (px, at zoom 1)
  ext: 150,             // how far the pointer lines reach out of the picture (px)
  pad: 6,               // distance between the bracket and the changeable area (px)
  rx: 16, ry: -30,      // start view: elevation (0 = tower seen straight from the front, 90 = from above) and turn (degrees)
  selRx: 30,            // highest elevation while a layer is open (so the neighbours really make room)
  spread: .62,          // how far the neighbours move away from the open layer (x picture height)
  glass: .55,           // how much the layers cover the layers below them (0 = not at all, 1 = fully)
  ease: 3               // speed of all movements (higher = faster)
};
/* what can change in each layer: area in the screenshot [x0, y0, x1, y1] as fractions of the picture (measured from the screenshots) + text */
const XV_LAYERS = {
  'fontstyle':   { reg: [.0139, .1218, .0757, .5332], text: 'typeface, weight, size, colour' },
  'spacing':     { reg: [.1240, .1212, .1958, .3631], text: 'line height, letter spacing' },
  'text length': { reg: [.2331, .1218, .3935, .8893], text: 'number of words' },
  'layout':      { reg: [.3433, .1218, .3942, .2051], text: 'vertical, horizontal, columns' },
  'background':  { reg: [.4524, .1218, .5301, .2057], text: 'colour, animation, bouncing square' },
  'buttons':     { reg: [.5618, .1218, .6240, .2920], text: 'colour, size, shape, animation' },
  'hover':       { reg: [.6716, .1218, .7179, .3234], text: 'ornaments, flip, blur, magnifier' },
  'mouse':       { reg: [.7811, .1253, .8433, .3380], text: 'cursor, trail, coordinates, size' },
  'information': { reg: [.8909, .1212, .9788, .2721], text: 'time, clicks, changes, tracking' }
};
const XV_RATIO = 1144 / 2016;      // height / width of the layer pictures
const XV_NS = 'http://www.w3.org/2000/svg';

/* ---- the website painted as a see-through layer (same look as the screenshots: the background becomes transparent) ---- */
async function xvBitmap(k, opaque) {
  const c = await renderPage(k, true), W = c.width, H = c.height, g = c.getContext('2d');
  if (opaque) return new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b)), 'image/png'));       // the background layer keeps its background
  const im = g.getImageData(0, 0, W, H), d = im.data, i0 = ((H - 4) * W + (W - 4)) * 4;
  const r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], dark = (r0 + g0 + b0) / 3 < 128;      // background colour = a pixel in the corner
  for (let i = 0; i < d.length; i += 4) {
    const diff = Math.max(Math.abs(d[i] - r0), Math.abs(d[i + 1] - g0), Math.abs(d[i + 2] - b0));
    if (!dark) { d[i] *= .3; d[i + 1] *= .3; d[i + 2] *= .3; }
    d[i + 3] = Math.min(255, diff * 2.4);
  }
  g.putImageData(im, 0, 0);
  return new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b)), 'image/png'));
}
function xvRegion(name) {          // the part of the real website that belongs to a function: its name, its options (and the slider), as fractions of the window
  const bt = [...$('cats').children].find(x => x.textContent === name).getBoundingClientRect();
  let r = [bt.left, bt.top, bt.right, bt.bottom];
  [$('opts'), $('big')].forEach(e => {
    if (!e || e.hidden) return;
    const q = e.getBoundingClientRect();
    if (q.width && q.height) r = [Math.min(r[0], q.left), Math.min(r[1], q.top), Math.max(r[2], q.right), Math.max(r[3], q.bottom)];
  });
  return [r[0] / innerWidth, r[1] / innerHeight, r[2] / innerWidth, r[3] / innerHeight];
}
/* every layer shows only its own function: the state keys a function of the menu can change */
const xvKeys = {};
function xvKeysOf(name) {
  if (xvKeys[name]) return xvKeys[name];
  const set = new Set(), pairs = p => Array.isArray(p) && p.forEach(([k]) => set.add(k));
  MENU[name].forEach(o => {
    if (Array.isArray(o)) pairs(o[1]);
    else if (o.key) { set.add(o.key); if (o.kind || o.also === 'kind') set.add('curkind'); pairs(o.also); }
  });
  return xvKeys[name] = set;
}
async function xvLayer(name, k) {            // paints the website with ONLY the settings of this function (everything else at its default)
  const keep = xvKeysOf(name), saved = { ...s };
  Object.keys(s).forEach(key => { if (key in DEF && !keep.has(key)) s[key] = DEF[key]; });
  apply(); renderOptions(name); await xvFrame();
  const url = await xvBitmap(k, name === 'background'), reg = xvRegion(name);
  Object.assign(s, saved); apply();
  return [url, reg];
}
const xvFrame = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));

function startExplosion() {
  didOnb = true; dirty = true;
  body.classList.remove('asking'); lockables().forEach(el => { el.inert = false; });
  body.classList.add('onb', 'xv-away');                        // onb: the sketchy hover box also runs; xv-away: the website zooms away

  const xv = document.createElement('div'); xv.id = 'xv';
  xv.innerHTML = '<div id="xv-hint"></div><svg id="xv-svg"></svg><div id="xv-labs"><div id="xv-list"></div></div>' +
    '<div id="xv-note">redo takes back your last change · save puts your design into the gallery</div><button class="xvb" id="xv-end">{continue}</button>';
  body.appendChild(xv);
  const backBtn = document.createElement('button'); backBtn.className = 'xvb'; backBtn.id = 'xv-back'; backBtn.textContent = '{back}'; backBtn.hidden = true;
  body.appendChild(backBtn);
  const svg = $('xv-svg'), labs = $('xv-labs'), names = CATS.filter(n => XV_LAYERS[n]), n = names.length;
  const el = (tag, attrs, parent) => { const e = document.createElementNS(XV_NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };

  /* build the tower: layer 1 on top, one floor per function. Everything of a layer lives in its own coordinates (origin = centre of the picture,
     x to the right, v down = towards the viewer when the picture lies flat) */
  const pw = Math.round(Math.min(900, Math.max(340, innerWidth * .4))), ph = Math.round(pw * XV_RATIO), small = innerWidth < 700;
  const L = names.map((name, i) => {
    const D = XV_LAYERS[name], g = el('g', { class: 'xv-plate' });
    el('rect', { x: -pw / 2, y: -ph / 2, width: pw, height: ph, fill: '#fff', 'fill-opacity': XV.glass }, g);
    const img = el('image', { href: `onboarding/${name.replace(/ /g, '-')}.png`, x: -pw / 2, y: -ph / 2, width: pw, height: ph, preserveAspectRatio: 'none' }, g);
    el('rect', { x: -pw / 2, y: -ph / 2, width: pw, height: ph, class: 'xv-edge' }, g);
    const pt = el('path', { class: 'xv-pt' }, g);
    const lab = document.createElement('div'); lab.className = 'xv-lab';
    lab.textContent = `${String(i + 1).padStart(2, '0')} ${name}`;                // only the name, regular, 20 % (80 % when the layer is open)
    labs.appendChild(lab);
    const l = { g, img, pt, lab, xe: 0, ve: 0, y: 0, blob: null };
    xvGeom(l, D.reg);
    return l;
  });
  function xvGeom(l, reg) {        // the pointer line (1 px, horizontal) and the bracket around the part that can change
    const [x0, y0, x1, y1] = [reg[0] * pw - pw / 2, reg[1] * ph - ph / 2, reg[2] * pw - pw / 2, reg[3] * ph - ph / 2];
    const left = (x0 + x1) / 2 < 0, cy = y0 + Math.min((y1 - y0) / 2, ph * .03), side = left ? -1 : 1, bx = left ? x0 - XV.pad : x1 + XV.pad;
    l.xe = side * (pw / 2 + XV.ext); l.ve = cy;
    l.pt.setAttribute('d', `M${l.xe} ${cy}H${bx}M${bx - side * 6} ${y0 - XV.pad}H${bx}V${y1 + XV.pad}H${bx - side * 6}`);
  }

  /* camera V (elevation, turn, zoom) eases towards T when ez is on; the layers ease towards their height (target) */
  const labW = small ? 110 : 200;
  const fit = () => {                                                       // the whole tower must fit, also when a layer is open (neighbours moved away)
    const hh = ((n - 1) * XV.gap + 2 * XV.spread * ph + XV.gap) * Math.cos(XV.selRx * Math.PI / 180) + ph * Math.sin(XV.selRx * Math.PI / 180);
    return Math.min(1.6, Math.max(.3, Math.min((innerWidth * .96 - 2 * labW) / (pw + 2 * XV.ext), innerHeight * .84 / hh)));
  };
  const full = () => innerWidth / pw;                                       // zoom at which a layer fills the window = the real website
  const V = { rx: 90, ry: 0, z: full() }, T = { rx: XV.rx, ry: XV.ry, z: fit() };
  let ez = true, kT = 0, sel = -1, mode = 'tower', last = 0, raf = 0, order = null, pd = 0;
  const target = i => {
    const base = L.length ? (i - (n - 1) / 2) * XV.gap * kT : 0;
    if (sel < 0) return base;
    return base - (sel - (n - 1) / 2) * XV.gap * kT + Math.sign(i - sel) * XV.spread * ph;       // the open layer stays in the middle, the others move away
  };
  const draw = () => {
    const a = V.ry * Math.PI / 180, b = V.rx * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), z = V.z;
    const cx = innerWidth / 2, cy = innerHeight / 2 + (V.rx > 85 ? 0 : 26);
    const up = V.rx >= 0;                                                   // seen from above: the top layer is the nearest one, painted last
    if (order !== up) { order = up; (up ? [...L].reverse() : L).forEach(l => svg.appendChild(l.g)); }
    L.forEach(l => {
      const y = l.y;                                                        // scene (u, y, v) -> screen: x = u ca + v sa;  y = y cb + (v ca - u sa) sb
      l.g.setAttribute('transform', `matrix(${z * ca} ${-z * sa * sb} ${z * sa} ${z * ca * sb} ${cx} ${cy + z * y * cb})`);
      const sx = z * (l.xe * ca + l.ve * sa), sy = z * (y * cb + (l.ve * ca - l.xe * sa) * sb), out = l.xe * ca >= 0;    // does the line leave to the right?
      l.lab.style.transform = `translate(${cx + sx}px,${cy + sy}px) translate(${out ? '6px' : 'calc(-100% - 6px)'},-50%)`;
      if (l === L[sel]) {                                                   // the list sits at the other end of the same height
        const lx = z * (-l.xe * ca + l.ve * sa), ly = z * (y * cb + (l.ve * ca + l.xe * sa) * sb);
        list.style.transform = `translate(${cx + lx}px,${cy + ly}px) translate(${out ? 'calc(-100% - 6px)' : '6px'},-50%)`;
        list.style.textAlign = out ? 'right' : 'left';
      }
    });
  };
  const list = $('xv-list');
  const optNames = name => MENU[name].map(o => Array.isArray(o) ? o[0] : (o.h || o.sl || o.c)).filter(Boolean).join('\n');
  const mark = () => {                                                       // the open layer: label 80 %, its functions listed on the other side of the picture (20 %)
    L.forEach((l, j) => l.lab.classList.toggle('on', j === sel));
    list.classList.toggle('on', sel >= 0);
    if (sel >= 0) list.textContent = optNames(names[sel]);
  };
  const loop = now => {
    raf = 0; const dt = Math.min(.05, (now - (last || now)) / 1000), a = 1 - Math.exp(-dt * XV.ease); last = now;
    let moving = false;
    if (ez) for (const k of ['rx', 'ry', 'z']) { const d = T[k] - V[k]; if (Math.abs(d) > (k === 'z' ? .002 : .05)) { V[k] += d * a; moving = true; } else V[k] = T[k]; }
    L.forEach((l, i) => { const t = target(i), d = t - l.y; if (Math.abs(d) > .05) { l.y += d * a; moving = true; } else l.y = t; });
    draw();
    if (moving) raf = requestAnimationFrame(loop); else last = 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const hint = t => { $('xv-hint').textContent = t; };
  const H_TOWER = 'click a layer to open it · drag to turn the tower · scroll or pinch to zoom · double click to reset';
  const H_OPEN = 'click the open layer again to try it out · click the empty space to close it';
  hint(H_TOWER);

  /* the layers fly apart */
  draw();
  requestAnimationFrame(() => xv.classList.add('on'));
  setTimeout(() => { kT = 1; wake(); }, 700);
  wake();
  const goTimer = setTimeout(() => xv.classList.add('go'), 2800);

  /* open / close a layer: the layers above move up, the layers below move down */
  const select = i => {
    sel = i;
    if (i >= 0) { T.rx = Math.min(Math.max(V.rx, 10), XV.selRx); T.ry = V.ry; T.z = V.z; ez = true; }
    hint(i >= 0 ? H_OPEN : H_TOWER); mark(); wake();
  };

  /* second click: zoom into the real website with this function opened */
  const enter = i => {
    mode = 'busy';
    renderOptions(names[i]);                                                // the function is open in the real website
    V.ry -= 360 * Math.round(V.ry / 360);
    Object.assign(T, { rx: 90, ry: 0, z: full() }); ez = true;
    L.forEach((l, j) => l.g.classList.toggle('dim', j !== i));
    xv.classList.add('enter'); body.classList.remove('xv-away');            // the website zooms in while the layer fills the window
    wake();
    setTimeout(() => xv.classList.add('fade'), 1300);
    setTimeout(() => {
      xv.classList.add('gone'); mode = 'live'; body.classList.remove('onb'); backBtn.hidden = false;
    }, 2700);
  };

  /* {back}: paint the layers again from the live website, then fly out of the layer again */
  backBtn.onclick = async () => {
    if (mode !== 'live') return;
    mode = 'busy'; backBtn.hidden = true;
    const name = names[sel];
    Object.assign(V, { rx: 90, ry: 0, z: full() }); Object.assign(T, V); ez = false;
    L.forEach((l, j) => l.g.classList.toggle('dim', j !== sel));
    xv.classList.add('now'); xv.classList.remove('gone', 'enter', 'fade'); draw();
    void xv.offsetWidth; xv.classList.remove('now');
    body.classList.add('onb');
    const keepBig = bigO;                                                  // the other layers are painted behind the covering window
    for (let i = 0; i < n; i++) {                                          // every layer shows only the changes of its own function
      const [url, reg] = await xvLayer(names[i], i === sel ? 1.4 : 1);
      xvSet(i, url, reg);
    }
    bigO = keepBig; renderOptions(name);
    body.classList.add('xv-away');
    L.forEach(l => l.g.classList.remove('dim'));
    Object.assign(T, { rx: Math.min(Math.max(XV.rx, 10), XV.selRx), ry: XV.ry, z: fit() }); ez = true;
    mode = 'tower'; hint(H_OPEN); wake();
  };
  function xvSet(i, url, reg) {
    const l = L[i]; if (l.blob) URL.revokeObjectURL(l.blob);
    l.blob = url; l.img.setAttribute('href', url); xvGeom(l, reg);
  }

  /* turn (drag, arrow keys), zoom (wheel, pinch, + -), click */
  const pts = new Map(), clampZ = v => Math.min(6, Math.max(.2, v)), clampX = v => Math.min(90, Math.max(-90, v));
  let down = null;
  const dist = () => { const [p, q] = [...pts.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  const manual = () => { ez = false; };
  xv.addEventListener('pointerdown', e => {
    if (mode !== 'tower' || e.target.closest('button')) return;
    xv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    down = pts.size === 1 ? { moved: 0 } : null; pd = pts.size === 2 ? dist() : 0;
  });
  xv.addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o || mode !== 'tower') return;
    if (pts.size === 1) {
      const dx = e.clientX - o[0], dy = e.clientY - o[1];
      if (down) down.moved += Math.abs(dx) + Math.abs(dy);
      if (!down || down.moved > 6) { manual(); V.ry += dx * .4; V.rx = clampX(V.rx + dy * .4); }
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { manual(); const d = dist(); if (pd) V.z = clampZ(V.z * d / pd); pd = d; }
    wake();
  });
  const up = e => {
    if (mode === 'tower' && down && down.moved <= 6 && pts.size === 1 && e.type === 'pointerup') click(e.clientX, e.clientY);
    pts.delete(e.pointerId); pd = 0; down = null;
  };
  ['pointerup', 'pointercancel'].forEach(t => xv.addEventListener(t, up));
  const click = (x, y) => {
    const t = document.elementFromPoint(x, y), i = L.findIndex(l => t && l.g.contains(t));
    if (i < 0) { if (sel >= 0) select(-1); }
    else if (i === sel) enter(i);
    else select(i);
  };
  xv.addEventListener('wheel', e => { e.preventDefault(); if (mode !== 'tower') return; manual(); V.z = clampZ(V.z * Math.exp(-e.deltaY * .0015)); wake(); }, { passive: false });
  xv.addEventListener('dblclick', e => {
    if (mode !== 'tower' || e.target.closest('button')) return;
    Object.assign(T, { rx: XV.rx, ry: XV.ry, z: fit() }); ez = true; if (sel >= 0) select(-1); else wake();
  });
  const resize = () => { if (mode === 'tower') { T.z = fit(); } wake(); };
  addEventListener('resize', resize);
  const close = () => {
    if (mode !== 'tower') return; mode = 'done';
    clearTimeout(goTimer); document.removeEventListener('keydown', key, true); removeEventListener('resize', resize);
    body.classList.remove('onb', 'xv-away'); backBtn.remove();
    renderCategories();
    xv.classList.add('out');
    setTimeout(() => { xv.remove(); L.forEach(l => l.blob && URL.revokeObjectURL(l.blob)); }, 700);
  };
  function key(e) {
    if (mode !== 'tower') return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Escape') { e.stopPropagation(); if (sel >= 0) select(-1); else close(); return; }
    if (d) { e.preventDefault(); manual(); V.ry += d[0] * 5; V.rx = clampX(V.rx + d[1] * 5); }
    else if (e.key === '+' || e.key === '=') { manual(); V.z = clampZ(V.z * 1.1); }
    else if (e.key === '-') { manual(); V.z = clampZ(V.z / 1.1); }
    else return;
    wake();
  }
  document.addEventListener('keydown', key, true);
  $('xv-end').onclick = close;
}
