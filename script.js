/* ================= State ================= */
const SERIF = '"Minion Pro","Hoefler Text",Garamond,"Times New Roman",serif';
const MONO = '"Martian Mono",ui-monospace,"SF Mono",Menlo,monospace';
const SANS = '-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",Helvetica,Arial,sans-serif';
const FLAGS = ['bganim','bsquare','btnanim','bflip','orn','hfx','hflip','hesc','hbig','hsmall','hblur','hmag','hsnd',
  'mtrail','mslow','mletters','kripple','kjump','kinv','kblack','kdead','ksnd','swait','mfly',
  'itime','iclicks','ichanges','iuser','imouse','fblink','fvanish','freload','fglass','f3d','fillus','fmark','ichcount','sbtn','shover','sscroll','sidle','ffish','caps','hinv','tech','hcolor','mlines'];
const DEF = {
  font: MONO, fwt: 400, wt: 0, bold: 0, thin: 0, stroke: '0px', fs: 1, sp: 1, ls: '0em', fc: '#000000', fa: .2,
  bgc: '#ffffff', bga: 1, btn: '#dddddd', btna: 0, btnr: '0px', bdc: 'transparent', bsz: 1,
  hov: '#ffe44d', mv: '0px', spd: 1, cs: '18px', cc: '#000000', imgw: '240px', glow: 'none',
  layout: 'vertical', cols: 1, align: 'center', curkind: 'default', scroll: 0, axis: 'v', ssp: 2,
  snd: 'off', vol: 0.35, sdelay: 0, severy: 1, tlen: 70
};
FLAGS.forEach(k => DEF[k] = 0);
DEF.severy = 1;
const VARS = ['font','fwt','stroke','fs','sp','ls','fc','fa','bgc','bga','btn','btna','btnr','bdc','bsz','hov','mv','spd','cs','cc','imgw','glow'];
/* The editor state survives navigation inside the tab (keyword pages, gallery); a reload starts from scratch. */
const SAVED = (() => {
  try {
    if (sessionStorage.getItem('ut_apply')) return null;                // gallery > most used: start from the defaults
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'reload') { sessionStorage.removeItem('ut_state'); return null; }
    return JSON.parse(sessionStorage.getItem('ut_state'));
  } catch (e) { return null; }
})();
if (SAVED) Object.assign(DEF, SAVED.DEF);
const s = { ...DEF };
if (SAVED) Object.assign(s, SAVED.s);
const changed = SAVED ? SAVED.changed : {};
let cat = null, shown = null, started = !!(SAVED && SAVED.started), dirty = true;
let didOnb = SAVED ? SAVED.didOnb : false, clicks = SAVED ? SAVED.clicks : 0, nchanges = SAVED ? SAVED.nchanges : 0;
let inv = SAVED ? SAVED.inv : false, mx = 0, my = 0, mouseSeen = false;
const $ = id => document.getElementById(id);
const root = document.documentElement, body = document.body;
const stage = $('stage'), items = stage.querySelector('.items'), panel = $('panel');

/* [[shown text|page]] = keyword: looks like normal text, behaves like a button and opens page-<page>.html */
const TEXTS = [
  `[[A website|a-website]]. Endless design possibilities that so often look the same these days. That so often convey the same message. Where [[fun|fun]] often plays such a small role. But isn’t the [[joy|joy]] we feel when using things exactly what we’re [[subconsciously|subconsciously]] looking for? A beautiful picture, an excitingly designed book, a designer lamp, a lovely wooden stool, or an old [[iPod Classic|ipod-classic]] you recently rediscovered in a drawer at your parents’ house. Sure, your iPhone can do everything the old iPod can do—and even better. But it’s just something [[different|different]]. It doesn’t give you the same feeling. And that’s what we’re really looking for. That feeling. Something that’s fun, that brings joy. When you apply that to a website, how do you do it? When it’s not about the prettiest, most functional, or best idea. When it’s about conveying joy. Think more like a magazine or a [[zine|zine]], not “[[insert|insert]] high-end book.” Think more like the bike you built yourself than the latest carbon-fiber bike. Think more like the [[Bialetti coffee|bialetti-coffee]] at the campground than the specialty coffee for €5. Think more like the old [[analog camera|analog-camera]] from the flea market than the new Sony. More like that random YouTube video about RC car range than the new Christopher Nolan blockbuster. Just something simple again. Something that’s fun without having to be perfect. Just like taking a quick breather. [[Discovering|discovering]] something. Try something out. And walk away when you’re done. It’s not designed to work endlessly, to keep you engaged for as [[long|long]] as possible. Just as long as you’re still having fun. And then you stop. And maybe you’ll come [[back|back]] to it someday. Simply for the fun of it.`
];
const textNo = Math.floor(Math.random() * TEXTS.length);
function parseText(str) {                                // -> words: [{ parts: [{ t, k }], sp }]  (k = page of a keyword)
  const segs = str.split(/\[\[(.+?)\|(.+?)\]\]/), words = [];
  let cur = [];
  const flush = sp => { if (cur.length) { words.push({ parts: cur, sp }); cur = []; } };
  const feed = (txt, k) => txt.split(/(\s+)/).forEach(tok => { if (!tok) return; if (/^\s+$/.test(tok)) flush(' '); else cur.push({ t: tok, k }); });
  for (let i = 0; i < segs.length; i += 3) { feed(segs[i], null); if (i + 1 < segs.length) feed(segs[i + 1], segs[i + 2]); }
  flush('');
  return words;
}
const WORDS = parseText(TEXTS[textNo]);
let builtKey = '', fishBuilt = false, fishEls = [], fishBase = [], fishCur = [];
function fishText(host, str) {                           // every letter in its own span, words stay together
  str.split(/(\s+)/).forEach(w => {
    if (!w) return;
    if (/^\s+$/.test(w)) { host.appendChild(document.createTextNode(w)); return; }
    const fw = document.createElement('span'); fw.className = 'fw';
    [...w].forEach(ch => { const f = document.createElement('span'); f.className = 'fl'; f.textContent = ch; fw.appendChild(f); });
    host.appendChild(fw);
  });
}
function buildTexts() {                                  // shows the first s.tlen words of the text
  items.querySelectorAll('.item.txt').forEach(e => e.remove());
  $('letters').innerHTML = '';
  const fish = !!s.ffish, n = Math.max(1, Math.min(WORDS.length, Math.round(s.tlen)));
  const d = document.createElement('div'); d.className = 'item txt';
  const p = document.createElement('p');
  let open = null, anchor = null;
  const put = (host, str) => fish ? fishText(host, str) : host.appendChild(document.createTextNode(str));
  WORDS.slice(0, n).forEach((w, wi, arr) => {
    const wrap = null;
    w.parts.forEach(pt => {
      let host = wrap || p;
      if (pt.k) {
        if (!(anchor && open === pt.k && !wrap)) {
          anchor = document.createElement('a'); anchor.className = 'btn kw';
          anchor.href = `page-${pt.k}.html`;
          host.appendChild(anchor); open = pt.k;
        }
        host = anchor;
      } else if (!wrap) { anchor = null; open = null; }
      put(host, pt.t);
    });
    const next = arr[wi + 1], last = w.parts[w.parts.length - 1], first = next && next.parts[0];
    if (wi < n - 1 && w.sp) {
      if (!wrap && last.k && first && first.k === last.k && anchor) anchor.appendChild(document.createTextNode(w.sp));
      else { p.appendChild(document.createTextNode(w.sp)); anchor = null; open = null; }
    }
  });
  d.appendChild(p); items.insertBefore(d, items.firstChild);
  builtKey = s.tlen + '|' + fish; fishBuilt = fish;
  fishEls = [...items.querySelectorAll('.fl')]; fishCur = fishEls.map(() => [0, 0]);
  if (fish) fishMeasure();
}
function fishMeasure() {                                 // resting centre of every letter
  fishEls.forEach(e => e.style.transform = 'none');
  fishBase = fishEls.map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  fishEls.forEach(e => e.style.transform = '');
}
function fishTick() {                                    // letters swim away from the mouse like a shoal of fish
  const t = performance.now() / 1000, R = 150;
  fishEls.forEach((e, i) => {
    const [bx, by] = fishBase[i], c = fishCur[i], dx = bx - mx, dy = by - my, d = Math.hypot(dx, dy) || 1;
    let tx = Math.sin(t * 1.6 + i * .7) * 1.5, ty = Math.cos(t * 1.3 + i * .5) * 2.5;      // idle swimming
    if (d < R) { const push = Math.pow(1 - d / R, 1.4) * 90; tx += dx / d * push; ty += dy / d * push; }
    c[0] += (tx - c[0]) * .14; c[1] += (ty - c[1]) * .14;
    e.style.transform = `translate(${c[0].toFixed(1)}px,${c[1].toFixed(1)}px) scaleY(1.8)`;
  });
}
buildTexts();
stage.addEventListener('scroll', () => { if (s.ffish) fishMeasure(); }, { passive: true });


/* ================= Menu ================= */
const scale = (key, vals) => ['to small','small','regular','big','bigger','to big'].map((l, i) => [l, [[key, vals[i]]]]);
const tg = (label, key) => [label, [[key, 1]], 1];
const onOff = (key, on, off) => [['on', [[key, on]]], ['off', [[key, off]]]];
const sl = (label, key, min, max, curve = 1, unit = '', step = 0, also) => ({ sl: label, key, min, max, curve, unit, step, also });
const funky = [['mono','"Courier New",monospace'],['script','"Brush Script MT","Snell Roundhand",cursive'],
  ['impact','Impact,"Arial Black",sans-serif'],['comic','"Comic Sans MS","Chalkboard SE",cursive'],
  ['papyrus','Papyrus,Luminari,fantasy'],['stencil','Stencil,"Stencil Std",fantasy']].map(([l, f]) => [l, [['font', f]]]);

const num = n => String(n).padStart(3, '0');
const colOpt = key => ({ c: '#b4b4b4', key, log: 'color' });       // plain text, a click opens the colour field
const fontOf = l => funky.find(f => f[0] === l)[1];
/* layout: a 4th entry takes back the settings of another option that would be in the way */
const noRandom = () => { if (s.layout === 'random') s.layout = 'vertical'; };
const noFree = () => { if (s.align === 'spread' || s.align === 'moving') s.align = 'center'; };
const al = (label, v, also = []) => [label, [['align', v]], 0, () => { noRandom(); also.forEach(([k, x]) => s[k] = x); }];

const MENU = {
  'fontstyle': [
    ['001 fs', [['font', MONO]]], ['002 fs', [['font', SANS]]], ['003 fs', [['font', SERIF]]], ['004 fs', fontOf('stencil')],
    tg('006 ac', 'caps'),
    ['007 fw', [['fwt', 100]]], ['008 fw', [['fwt', 400]]], ['009 fw', [['fwt', 800]]],
    sl('010 fsi', 'fs', 0.15, 10, 2.5, '', 0.01), sl('011 fc', 'stroke', 0, 10, 1.4, 'px'), sl('012 ft', 'fa', 0, 1, 1, '', 0.01),
    colOpt('fc')
  ],
  'spacing': [0.5, 1, 2, 8, 20].map(v => [v.toFixed(1) + 'xlh', [['sp', v]]]),           // CSS line-height: 0.5 ... 20
  'text length': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 50, 100, 200, 281].map(n => [num(n), [['tlen', n]]]),   // shows exactly n words
  'layout': [al('001 center', 'center'), al('002 left', 'left'), al('003 right', 'right'),
    ['004 horizontal', [['layout', 'horizontal']], 0, noFree], ['005 vertical', [['layout', 'vertical']], 0, noFree],
    ['006 random', [['layout', 'random']], 0, () => s.align = 'center'],
    al('007 top', 'top'), al('008 bottom', 'bottom'), al('009 spread', 'spread', [['layout', 'vertical']]),
    al('010 moving', 'moving', [['layout', 'vertical']])],
  'background': [colOpt('bgc'), sl('transparency', 'bga', 0, 1, 1, '', 0.01), tg('animated', 'bganim'), tg('bouncing square', 'bsquare')],
  'buttons': [{ ...colOpt('btn'), also: [['btna', 1]] }, sl('transparency', 'btna', 0, 1, 1, '', 0.01), tg('animated', 'btnanim'),
    ['sharp', [['btnr', '0px'], ['bdc', 'currentColor']]], ['pill', [['btnr', '999px'], ['bdc', 'currentColor']]]],
  'hover': [{ ...colOpt('hov'), also: [['hcolor', 1]] }, tg('ornaments', 'orn'), tg('effects', 'hfx'), tg('flip', 'hflip'), tg('invert', 'hinv'),
    tg('escape', 'hesc'), tg('huge', 'hbig'), tg('tiny', 'hsmall'), tg('blur', 'hblur'), tg('magnifier', 'hmag'), tg('sound', 'hsnd')],
  'mouse': [{ ...colOpt('cc'), kind: 1 }, sl('size', 'cs', 8, 120, 1.3, 'px', 1, 'kind'),
    tg('trail', 'mtrail'), tg('slow', 'mslow'), tg('coordinates', 'mletters'),
    ...['default', 'dot', 'ring', 'square', 'cross'].map(k => [k, [['curkind', k]]]), tg('crazy lines', 'mlines')],
  'clicking': [tg('sound', 'ksnd'), tg('something happens?', 'kripple'), tg('jumping', 'kjump'),
    tg('inverting', 'kinv'), tg('black', 'kblack'), tg('turn off function', 'kdead')],
  'speed': [['really slow', [['spd', 3]]], ['slow', [['spd', 1.8]]], ['normal', [['spd', 1]]], ['fast', [['spd', 0.4]]],
    tg('please wait', 'swait')],
  'information': [tg('time spend', 'itime'), tg('clicks', 'iclicks'), tg('changes', 'ichanges'),
    tg('n changes', 'ichcount'), tg('n user', 'iuser'), tg('mouse tracking', 'imouse')],
  'text alignment': [['left', [['align','left']]], ['center', [['align','center']]], ['right', [['align','right']]],
    ['top', [['align','top']]], ['bottom', [['align','bottom']]], ['spread', [['align','spread']]],
    ['letters', [['align','letters']]], ['moving letters', [['align','moving']]], ['cut off', [['align','cut']]]],
  'effects': [...onOff('glow', '0 0 8px currentColor, 3px 3px 0 rgba(0,0,0,.25)', 'none'),
    tg('blinking', 'fblink'), tg('disappearing', 'fvanish'), tg('reloading', 'freload'),
    tg('glass', 'fglass'), tg('3D', 'f3d'), tg('illustration', 'fillus'), tg('marker', 'fmark'), tg('fish', 'ffish')],
  'scrolling': [...onOff('scroll', 1, 0), ['vertical', [['axis','v']]], ['horizontal', [['axis','h']]],
    ['slow', [['ssp', 1]]], ['fast', [['ssp', 5]]]],
  'sound': [...onOff('snd', 'on', 'off'), ['quiet', [['vol', 0.12]]], ['loud', [['vol', 0.7]]], ['really loud', [['vol', 1]]],
    ['on time', [['sdelay', 0]]], ['delayed', [['sdelay', 1]]], { h: 'plays' },
    tg('every action', 'severy'), tg('buttons only', 'sbtn'), tg('hover only', 'shover'),
    tg('scrolling', 'sscroll'), tg('when idle', 'sidle')]
};

/* the function bar shows only these 9 functions (one per grid column, in this order); the other entries of MENU stay in the code */
const CATS = ['fontstyle', 'spacing', 'text length', 'layout', 'background', 'buttons', 'hover', 'mouse', 'information'];

/* ================= Free placement (random / flying / letters) ================= */
const fv = new WeakMap();
const lettersOn = () => s.align === 'letters' || s.align === 'moving';
const freeMode = () => (s.mfly || s.align === 'moving') ? 'fly'
  : (s.layout === 'random' || s.align === 'spread' || s.align === 'letters') ? 'static' : null;

function freeEls() {
  const els = [...stage.querySelectorAll('.item:not([hidden])')].filter(e => !(lettersOn() && e.classList.contains('txt')));
  if (s.mfly || s.layout === 'random') els.push(...panel.querySelectorAll('.btn,.title,.ctl'), $('redo'), $('gallery'));
  if (lettersOn()) els.push(...$('letters').children);
  return els;
}
function release(e) { e.classList.remove('free'); e.style.position = e.style.left = e.style.top = ''; fv.delete(e); }
function place(e) {
  e.classList.add('free');
  e.style.position = e.closest('#letters') ? 'absolute' : 'fixed';
  e.style.left = e.style.top = '0px';                    // measure in the final (free) size, then keep it inside the window
  const w = e.offsetWidth, h = e.offsetHeight;
  e.style.left = Math.random() * Math.max(0, innerWidth - w) + 'px';
  e.style.top = Math.random() * Math.max(0, innerHeight - h) + 'px';
  fv.set(e, { vx: (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * 1.2), vy: (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * 1.2) });
}
function buildLetters() {
  const L = $('letters'), on = lettersOn();
  if (on && !L.children.length) {
    stage.querySelectorAll('.item.txt p').forEach(p => [...p.textContent].forEach(ch => {
      if (ch.trim()) { const sp = document.createElement('span'); sp.textContent = ch; L.appendChild(sp); }
    }));
  }
  if (!on) L.innerHTML = '';
}
function layoutFree() {
  buildLetters();
  const mode = freeMode(), set = mode ? freeEls() : [];
  document.querySelectorAll('.free').forEach(e => { if (!set.includes(e) && !e.dataset.j) release(e); });
  set.forEach(e => { if (!e.classList.contains('free')) place(e); });
}

/* ================= Apply state ================= */
function apply() {
  dirty = true;
  if (builtKey !== s.tlen + '|' + !!s.ffish) buildTexts();
  VARS.forEach(k => root.style.setProperty('--' + k, s[k]));
  root.style.setProperty('--tfill', parseFloat(s.stroke) > 0 ? 'transparent' : 'currentColor');
  s.bold = Math.max(0, s.wt); s.thin = Math.max(0, -s.wt);      // font weight slider: + = bold, - = thin
  $('mdil').setAttribute('radius', s.bold); $('mero').setAttribute('radius', s.thin);
  root.style.setProperty('--morph', [(s.bold > 0 || s.thin > 0) && 'url(#morph)', s.fillus && 'url(#sketch)'].filter(Boolean).join(' ') || 'none');
  items.className = 'items ' + s.layout + (s.cols > 1 ? ' cols' : '');
  items.style.columns = s.cols > 1 ? s.cols : '';
  stage.className = 'stage align-' + s.align + (s.scroll ? ' scroll ' + s.axis : '') +
    (s.layout === 'horizontal' ? ' rot' : '') + (lettersOn() ? ' lt' : '');
  FLAGS.forEach(k => body.classList.toggle('f-' + k, !!s[k]));
  root.classList.toggle('inv', !!(s.kinv && inv));
  body.classList.toggle('hascursor', s.curkind !== 'default' || !!s.mslow);
  $('cursor').className = s.curkind === 'default' ? 'dot' : s.curkind;
  document.querySelectorAll('.extra').forEach(e => e.hidden = !(cat && e.dataset.for.split(',').includes(cat)));
  if (s.ffish) fishMeasure();
  layoutFree();
}

/* ================= Full-width continuous slider ================= */
let bigO = null;
function showBig(o, name) {
  const B = $('big'), tr = B.querySelector('.btrack'), th = B.querySelector('.th'), lab = B.querySelector('.blab');
  B.hidden = false;
  const val = () => parseFloat(s[o.key]);
  let f = Math.pow(Math.min(1, Math.max(0, (val() - o.min) / (o.max - o.min))), 1 / o.curve);
  const show = () => { th.style.top = (1 - f) * 100 + '%'; lab.textContent = o.sl + ': ' + (+val().toFixed(2)) + o.unit; };
  const set = nf => {
    f = Math.min(1, Math.max(0, nf));
    if (f < .012) f = 0; else if (f > .988) f = 1;          // the ends are easy to hit
    let v = o.min + (o.max - o.min) * Math.pow(f, o.curve);
    if (o.step) { v = Math.round((v - o.min) / o.step) * o.step + o.min; f = Math.pow((v - o.min) / (o.max - o.min), 1 / o.curve); }
    s[o.key] = o.unit ? v + o.unit : v;
    if (o.also === 'kind' && s.curkind === 'default') s.curkind = 'dot';
    changed[name + ' → ' + o.sl] = '(' + (+v.toFixed(2)) + o.unit + ')';
    apply(); show();
  };
  const move = e => { const r = tr.getBoundingClientRect(); set(1 - (e.clientY - r.top) / r.height); };
  tr.onpointerdown = e => { nchanges++; pushHist(); tr.setPointerCapture(e.pointerId); move(e); tr.onpointermove = move; };
  tr.onpointerup = () => tr.onpointermove = null;
  B.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) { nchanges++; pushHist(); e.preventDefault(); set(f + d * (o.step && (o.max - o.min) / o.step <= 400 ? o.step / (o.max - o.min) : .02)); }
  };
  show(); positionBig();
}
function positionBig() {                                 // the slider sits directly left of the options
  const B = $('big');
  if (B.hidden) return;
  const r = optsEl.getBoundingClientRect(), w = 56;
  let left = r.right + 28;                                // right of the options, or left of them when there is no room
  if (left + w > innerWidth - 10) left = r.left - 28 - w;
  B.style.left = Math.max(10, left) + 'px'; B.style.right = 'auto';
}

/* ================= Panel ================= */
const isActive = pairs => pairs.every(([k, v]) => s[k] === v);
const catsEl = $('cats'), optsEl = $('opts');

/* undo ("redo the last change", works like Ctrl+Z) */
const hist = [];
if (SAVED && SAVED.hist) hist.push(...SAVED.hist);
const pushHist = () => { hist.push({ s: { ...s }, ch: { ...changed } }); if (hist.length > 100) hist.shift(); };
function undo() {
  const h = hist.pop(); if (!h) return;
  const dead = s.kdead;                       // "turn off function" can only be reset by a reload
  Object.assign(s, h.s); if (dead) s.kdead = 1;
  Object.keys(changed).forEach(k => delete changed[k]); Object.assign(changed, h.ch);
  cat ? renderOptions(cat) : apply();
}
$('redo').onclick = undo;
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && cat && !body.classList.contains('asking')) { renderCategories(); return; }
  if (body.classList.contains('asking')) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
});

function buildCats() {                         // categories stay where they are; the hovered / clicked one stays black
  catsEl.innerHTML = '';
  CATS.forEach(name => {
    const b = document.createElement('button');
    b.className = 'btn' + (shown ? (name === shown ? ' sel' : ' dim') : '');
    b.textContent = name;
    b.onclick = () => { if (name !== cat) renderOptions(name); };   // a clicked function stays open (Esc closes it)
    b.onmouseenter = () => { if (body.classList.contains('asking')) return; if (!cat && shown !== name) renderOptions(name, true); };   // hover = peek (only while no tool is open), click = keep open
    catsEl.appendChild(b);
  });
}
$('gallery').onclick = () => { dirty = true; saveState(); location.href = 'gallery.html'; };
$('gallery').onmouseenter = () => { if (!cat && shown) renderCategories(); };
function renderCategories() { cat = null; shown = null; bigO = null; $('big').hidden = true; optsEl.innerHTML = ''; optsEl.style.left = optsEl.style.width = ''; buildCats(); apply(); }
panel.addEventListener('mouseleave', () => { if (cat) { if (shown !== cat) renderOptions(cat); } else if (shown) renderCategories(); });

function renderOptions(name, preview = false) {
  if (!preview) { if (bigO && bigO.name !== name) bigO = null; cat = name; }
  shown = name; buildCats();
  optsEl.innerHTML = '';
  const group = document.createElement('div'); group.className = 'group';
  optsEl.appendChild(group);
  MENU[name].forEach(o => {
    if (Array.isArray(o)) {
      const [label, pairs, toggle] = o;
      const b = document.createElement('button');
      b.className = 'btn' + (isActive(pairs) ? ' active' : '');
      b.textContent = label;
      b.onclick = () => {
        pushHist(); nchanges++;
        const on = isActive(pairs), key = name + ' → ' + label;
        pairs.forEach(([k, v]) => s[k] = (toggle && on) ? 0 : v);
        if (o[3]) o[3]();
        if (toggle && on) delete changed[key]; else changed[key] = '';
        renderOptions(name);
      };
      group.appendChild(b);
    } else if (o.h) {
      const h = document.createElement('div'); h.className = 'title'; h.textContent = o.h; group.appendChild(h);
    } else if (o.sl) {                           // opens the full-width slider
      const b = document.createElement('button');
      b.className = 'btn' + (bigO && bigO.o === o ? ' active' : ''); b.textContent = o.sl;
      b.onclick = () => { bigO = { o, name }; renderOptions(name); };
      group.appendChild(b);
    } else {
      const l = document.createElement('label'), i = document.createElement('input');
      l.className = 'ctl' + (changed[name + ' → ' + o.log] ? ' active' : ''); i.type = 'color'; i.value = s[o.key]; l.append(o.c, i);
      let fresh = true;
      i.oninput = () => {
        if (fresh) { pushHist(); fresh = false; }
        s[o.key] = i.value; (o.also || []).forEach(([k, v]) => s[k] = v);
        if (o.kind && s.curkind === 'default') s.curkind = 'dot';
        changed[name + ' → ' + o.log] = '(' + i.value + ')';
        apply();
      };
      i.onchange = () => { fresh = true; nchanges++; };
      group.appendChild(l);
    }
  });
  const bt = [...catsEl.children].find(b => b.textContent === name);         // the options open below their own function / column
  if (bt) {
    const pr = panel.getBoundingClientRect(), sc = pr.width / (panel.offsetWidth || 1);          // the tour zooms the website: measure without the zoom
    let left = (bt.getBoundingClientRect().left - pr.left) / sc - parseFloat(getComputedStyle(bt).marginLeft);
    const cg = parseFloat(getComputedStyle(catsEl).columnGap) || 0;
    optsEl.style.width = (catsEl.clientWidth - 8 * cg) / 9 + 'px';            // options are exactly one column wide, long text wraps
    optsEl.style.left = left + 'px';
  }
  if (!preview) { if (bigO && bigO.name === name) showBig(bigO.o, name); else $('big').hidden = true; apply(); }
}

/* ================= Navigation ================= */
/* when the website opens the editor fades in; the onboarding question is typed in the row of the function bar, yes / no below it.
   yes: the exploded view (explode.js) opens, no: the question fades out and the function bar fades in */
function typeText(el, text, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; done(); return; }
  let i = 0;
  const iv = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(iv); done(); } }, 45);
}
const lockables = () => [document.querySelector('#editor header'), $('stage'), $('panel'), $('savewrap')];
function askOnboarding() {
  body.classList.add('asking'); lockables().forEach(el => { el.inert = true; });   // nothing but yes / no can be clicked or focused
  $('editor').classList.add('intro'); setTimeout(() => $('editor').classList.remove('intro'), 1100);
  $('ask').hidden = false;
  setTimeout(() => typeText($('ask-t'), 'do you want to do a quick onboarding tour?', () => {
    $('ask-yes').hidden = false;
    setTimeout(() => { $('ask-no').hidden = false; }, 250);
  }), 1000);
}
function leaveAsk(fn) {
  started = true; dirty = true;
  $('ask').classList.add('out'); body.classList.remove('asking'); lockables().forEach(el => { el.inert = false; });
  setTimeout(() => { $('ask').hidden = true; fn(); }, 650);
}
$('ask-yes').onclick = () => {                      // yes: the question fades out, the exploded view follows
  started = true; dirty = true;
  $('ask').classList.add('out');
  setTimeout(() => { $('ask').hidden = true; startExplosion(); }, 650);     // the onboarding is the exploded view, see explode.js
};
$('ask-no').onclick = () => leaveAsk(() => {});


/* ================= Sound ================= */
const audio = new Audio('Neue_Aufnahme.m4a');
const play = () => { const a = audio.cloneNode(); a.volume = s.vol; a.play().catch(() => {}); };
const SF = { action: 'severy', btn: 'sbtn', hover: 'shover', scroll: 'sscroll', idle: 'sidle' };
const snd = kind => { if (s.snd === 'on' && s[SF[kind]]) setTimeout(play, s.sdelay ? 5000 : 0); };
let lastAct = Date.now(), lastScroll = 0;
setInterval(() => { if (Date.now() - lastAct > 3000) snd('idle'); }, 3000);
addEventListener('scroll', () => { lastAct = Date.now(); if (Date.now() - lastScroll > 400) { lastScroll = Date.now(); snd('scroll'); } }, true);
document.addEventListener('keydown', () => { lastAct = Date.now(); snd('action'); });

/* ================= Hover ================= */
function flee(b, e) {
  const r = b.getBoundingClientRect(), t = b._t || [0, 0];
  let dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
  const L = Math.hypot(dx, dy) || 1;
  dx = dx / L * 260 + (Math.random() - .5) * 120; dy = dy / L * 260 + (Math.random() - .5) * 120;
  const cl = (v, a, c) => Math.min(c, Math.max(a, v));
  let ddx = cl(dx, -r.left, innerWidth - r.right), ddy = cl(dy, -r.top, innerHeight - r.bottom);
  if (Math.hypot(ddx, ddy) < 60) { ddx = Math.random() * (innerWidth - r.width) - r.left; ddy = Math.random() * (innerHeight - r.height) - r.top; }
  b._t = [t[0] + ddx, t[1] + ddy];
  b.style.translate = `${b._t[0]}px ${b._t[1]}px`;
}
document.addEventListener('pointerover', e => {
  const b = e.target.closest && e.target.closest('.btn');
  if (!b || b.contains(e.relatedTarget)) return;
  if (s.hesc && !b.closest('#modal')) flee(b, e);
  if (s.hsnd) play();
  snd('hover');
});

/* ================= Mouse: cursor, trail, letters ================= */
const cur = $('cursor'), tc = $('trail'), tx = tc.getContext('2d'), bg = $('bgfx'), bx = bg.getContext('2d');
let cx = 0, cy = 0, lx = null, ly = null, dx0 = 0, dy0 = 0;
const resize = () => { bg.width = tc.width = innerWidth; bg.height = tc.height = innerHeight; };
addEventListener('resize', () => { resize(); redrawTrail(); if (s.ffish) fishMeasure(); positionBig(); }); resize();

/* trail: the points are remembered, so switching it off hides it and switching it on shows it again */
const trailPts = SAVED && SAVED.trail ? SAVED.trail : [];          // [x, y, startsNewStroke]
let trailShown = false, trailRec = false;
function redrawTrail() {
  tx.clearRect(0, 0, tc.width, tc.height);
  if (!s.mtrail) return;
  tx.strokeStyle = s.cc; tx.lineWidth = Math.max(2, parseFloat(s.cs) / 3); tx.lineCap = tx.lineJoin = 'round';
  tx.beginPath();
  let open = false;
  trailPts.forEach(([x, y, brk]) => { if (brk || !open) { tx.moveTo(x, y); open = true; } else tx.lineTo(x, y); });
  tx.stroke();
}
document.addEventListener('mousemove', e => {
  mx = e.clientX; my = e.clientY; lastAct = Date.now(); mouseSeen = true;
  if (s.mtrail) {
    tx.strokeStyle = s.cc; tx.lineWidth = Math.max(2, parseFloat(s.cs) / 3); tx.lineCap = 'round';
    if (trailRec) { tx.beginPath(); tx.moveTo(lx, ly); tx.lineTo(mx, my); tx.stroke(); }
    trailPts.push([mx, my, !trailRec]); trailRec = true; dirty = true;
    if (trailPts.length > 6000) trailPts.splice(0, 1000);
  } else trailRec = false;
  lx = mx; ly = my;
});

/* coordinates: every 3 seconds a dot with a cross and its coordinates is left behind */
const markData = SAVED && SAVED.marks ? SAVED.marks : [];
function addMark(x, y) {
  const m = document.createElement('div'); m.className = 'mark';
  m.style.left = x + 'px'; m.style.top = y + 'px';
  m.innerHTML = '<i class="h"></i><i class="v"></i><i class="d"></i><span></span>';
  m.querySelector('span').textContent = `x ${x}, y ${y}`;
  body.appendChild(m);
}
markData.forEach(([x, y]) => addMark(x, y));
let lastMark = null;
setInterval(() => {
  if (!s.mletters || !mouseSeen || (lastMark && lastMark[0] === mx && lastMark[1] === my)) return;
  lastMark = [mx, my]; markData.push([mx, my]); addMark(mx, my); dirty = true;
}, 3000);

/* remember the editor state while the tab lives */
function saveState() {
  if (!dirty) return;
  dirty = false;
  try {
    sessionStorage.setItem('ut_state', JSON.stringify({ started, DEF, s, changed, clicks, nchanges, didOnb, inv, hist, t0, user,
      trail: trailPts.slice(-4000), marks: markData }));
  } catch (e) { /* storage full or blocked */ }
}
setInterval(saveState, 1200);
addEventListener('pagehide', () => { dirty = true; saveState(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { dirty = true; saveState(); } });

/* ================= Clicks ================= */
document.addEventListener('click', e => {      // capture: while the question is shown only yes / no can be clicked
  if (body.classList.contains('asking') && !e.target.closest('#ask')) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('click', e => {      // capture: "turn off function"
  if (s.kdead && e.target.closest('.btn') && !e.target.closest('#modal')) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#wait') || t.id === 'blackout') return;
  clicks++; lastAct = Date.now(); dirty = true;
  snd('action'); if (t.closest('.btn')) snd('btn');
  if (s.ksnd) play();
  if (s.kripple) {
    const r = document.createElement('span');
    r.className = 'ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    body.appendChild(r); setTimeout(() => r.remove(), 700);
  }
  if (s.kinv) { inv = !inv; apply(); }
  if (s.kjump) { const el = t.closest('.btn,.item'); if (el && el.id !== 'redo') { place(el); el.dataset.j = 1; } }
  if (s.kblack) $('blackout').hidden = false;
  if (s.swait && $('wait').hidden) {
    let n = 7; $('wait-n').textContent = n; $('wait').hidden = false;
    const iv = setInterval(() => { n--; $('wait-n').textContent = n; if (n <= 0) { clearInterval(iv); $('wait').hidden = true; } }, 1000);
  }
});
$('blackout').onclick = () => { $('blackout').hidden = true; };

/* ================= Information ================= */
const t0 = SAVED ? SAVED.t0 : Date.now();
let user = SAVED ? SAVED.user : 1;
if (!SAVED) try { user = (+localStorage.getItem('ut_users') || 0) + 1; localStorage.setItem('ut_users', user); } catch (e) {}
setInterval(() => {
  const L = [];
  if (s.itime) L.push(`time spend: ${Math.floor((Date.now() - t0) / 1000)} s`);
  if (s.iclicks) L.push(`clicks: ${clicks}`);
  if (s.ichcount) L.push(`n changes: ${nchanges}`);
  if (s.iuser) L.push(`n user: ${user}`);
  if (s.imouse) L.push(`mouse tracking: x ${mx}, y ${my}`);
  if (s.ichanges) { L.push('changes:'); const k = Object.keys(changed); L.push(...(k.length ? k.map(x => `  ${x} ${changed[x]}`) : ['  none yet'])); }
  $('info').hidden = !L.length; $('info').textContent = L.join('\n');
}, 100);

/* ================= Effects: simulated reload ================= */
setInterval(() => {
  if (!s.freload) return;
  const p = document.querySelector('.page.active');
  p.classList.add('reloading'); setTimeout(() => p.classList.remove('reloading'), 250);
}, 3000);

/* ================= Background canvas + main loop ================= */
const sq = { x: 60, y: 60, vx: 4, vy: 3, z: 120 };
function drawBg() {
  bx.clearRect(0, 0, bg.width, bg.height);
  if (s.bsquare) {
    sq.x += sq.vx; sq.y += sq.vy;
    if (sq.x < 0 || sq.x + sq.z > bg.width) { sq.vx *= -1; sq.x = Math.min(Math.max(sq.x, 0), bg.width - sq.z); }
    if (sq.y < 0 || sq.y + sq.z > bg.height) { sq.vy *= -1; sq.y = Math.min(Math.max(sq.y, 0), bg.height - sq.z); }
    bx.fillStyle = s.fc; bx.fillRect(sq.x, sq.y, sq.z, sq.z);
  }
}

/* ================= Magnifier (hover > magnifier): the mouse is a 90 px lens with fisheye optics ================= */
const lensEl = $('lens'), lensC = lensEl.firstElementChild, lensG = lensC.getContext('2d');
const LD = 90, SK = 2, LN = LD * SK, LA = 1 / 3, LR = 45 * SK + 2, LS = 2 * LR;   // lens size, snapshot scale, centre magnification 1/LA
lensC.width = lensC.height = LN;
let lensMap = null, lensSnap = null, lensSnapG = null, lensT = 0, lensBusy = false, lensOut = null;
function buildLensMap() {                                 // for every lens pixel: offset (in snapshot px) of the point it shows
  lensMap = new Float32Array(LN * LN * 2);
  for (let y = 0; y < LN; y++) for (let x = 0; x < LN; x++) {
    const u = (x + .5) / LN * 2 - 1, v = (y + .5) / LN * 2 - 1, r = Math.hypot(u, v), i = (y * LN + x) * 2;
    const f = LA + (1 - LA) * r * r;                       // barrel: centre x3, the rim shows the unmagnified page
    lensMap[i] = u * f * 45 * SK; lensMap[i + 1] = v * f * 45 * SK;
  }
  lensOut = lensG.createImageData(LN, LN);
}
function lensRefresh() {                                  // the page is repainted into a cache every ~300 ms
  lensBusy = true; lensT = performance.now();
  renderPage(SK, true).then(c => { lensSnap = c; lensSnapG = c.getContext('2d', { willReadFrequently: true }); })
    .catch(() => {}).finally(() => { lensBusy = false; lensT = performance.now(); });
}
function drawLens() {
  const on = !!s.hmag && mouseSeen;
  lensEl.hidden = !on;
  if (!on) return;
  lensEl.style.transform = `translate(${mx - LD / 2}px,${my - LD / 2}px)`;
  if (!lensBusy && performance.now() - lensT > 300 && typeof renderPage === 'function') lensRefresh();
  if (!lensSnapG) return;
  if (!lensMap) buildLensMap();
  const sx = mx * SK, sy = my * SK, ox = Math.round(sx) - LR, oy = Math.round(sy) - LR, ccx = sx - ox, ccy = sy - oy;
  const src = lensSnapG.getImageData(ox, oy, LS, LS).data, out = lensOut.data;
  for (let y = 0; y < LN; y++) for (let x = 0; x < LN; x++) {
    const u = (x + .5) / LN * 2 - 1, v = (y + .5) / LN * 2 - 1, o = (y * LN + x) * 4;
    if (u * u + v * v > 1) { out[o + 3] = 0; continue; }
    const m = (y * LN + x) * 2;
    let px = ccx + lensMap[m] - .5, py = ccy + lensMap[m + 1] - .5;
    px = Math.min(LS - 1.001, Math.max(0, px)); py = Math.min(LS - 1.001, Math.max(0, py));
    const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, i00 = (y0 * LS + x0) * 4, i10 = i00 + 4, i01 = i00 + LS * 4, i11 = i01 + 4;
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    for (let c = 0; c < 4; c++) out[o + c] = src[i00 + c] * w00 + src[i10 + c] * w10 + src[i01 + c] * w01 + src[i11 + c] * w11;
  }
  lensG.putImageData(lensOut, 0, 0);
}
let dir = 1, hovering = false;
stage.addEventListener('mouseenter', () => hovering = true);
stage.addEventListener('mouseleave', () => hovering = false);
(function tick() {
  if (s.scroll && !hovering) {
    const v = s.axis === 'v', prop = v ? 'scrollTop' : 'scrollLeft';
    const max = v ? stage.scrollHeight - stage.clientHeight : stage.scrollWidth - stage.clientWidth;
    if (stage[prop] >= max - 1) dir = -1;
    if (stage[prop] <= 0) dir = 1;
    stage[prop] += dir * s.ssp;
  }
  if (freeMode() === 'fly') document.querySelectorAll('.free').forEach(e => {
    const v = fv.get(e); if (!v) return;
    const w = e.offsetWidth, h = e.offsetHeight;
    let x = parseFloat(e.style.left) + v.vx, y = parseFloat(e.style.top) + v.vy;
    if (x < 0 || x > innerWidth - w) { v.vx *= -1; x = Math.min(Math.max(x, 0), innerWidth - w); }
    if (y < 0 || y > innerHeight - h) { v.vy *= -1; y = Math.min(Math.max(y, 0), innerHeight - h); }
    e.style.left = x + 'px'; e.style.top = y + 'px';
  });
  const k = s.mslow ? .06 : 1;
  cx += (mx - cx) * k; cy += (my - cy) * k;
  cur.style.left = cx + 'px'; cur.style.top = cy + 'px';
  if (!!s.mtrail !== trailShown) { trailShown = !!s.mtrail; redrawTrail(); }
  if (s.ffish && fishEls.length) fishTick();
  drawBg();
  drawLens();
  requestAnimationFrame(tick);
})();


/* ---------- gallery > "most used": rebuild the editor from the tools that were used most often ---------- */
function toolUsage() {                                   // saved with every website: which options differ from the default
  const out = {};
  Object.entries(MENU).forEach(([tool, entries]) => {
    const u = {};
    entries.forEach(o => {
      if (o.h || o.act) return;
      if (Array.isArray(o)) { if (isActive(o[1]) && !o[1].every(([k, v]) => DEF[k] === v)) u[`${o[0]}@${o[1][0][0]}`] = true; }
      else if (o.sl) { if (parseFloat(s[o.key]) !== parseFloat(DEF[o.key])) u[`${o.sl}@${o.key}`] = +parseFloat(s[o.key]).toFixed(3); }
      else if (o.c) { if (s[o.key] !== DEF[o.key]) u[`${o.c}@${o.key}`] = s[o.key]; }
    });
    if (Object.keys(u).length) out[tool] = u;
  });
  return out;
}
function applyMostUsed(records) {
  const N = records.length;
  if (!N) return;
  Object.entries(MENU).forEach(([tool, entries]) => {
    const groups = new Map();                            // options writing the same setting exclude each other = one group
    entries.forEach(o => {
      if (o.h || o.act) return;
      const key = Array.isArray(o) ? o[1][0][0] : o.key, label = Array.isArray(o) ? o[0] : (o.sl || o.c);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ o, label, id: `${label}@${key}`, n: 0, vals: [] });
    });
    groups.forEach(opts => {
      if (opts.some(x => Array.isArray(x.o) && x.o[1].some(([k]) => k === 'kdead'))) return;   // a dead page would be no fun
      let unused = 0;                                    // "not used" counts as an option, too
      records.forEach(r => {
        const u = r[tool] || {};
        let any = false;
        opts.forEach(x => { const v = (x.id in u) ? u[x.id] : u[x.label]; if (v !== undefined) { x.n++; x.vals.push(v); any = true; } });
        if (!any) unused++;
      });
      const best = opts.reduce((a, b) => b.n > a.n ? b : a);
      if (best.n === 0 || best.n < unused) return;       // "not used" won
      const o = best.o;
      if (Array.isArray(o)) { o[1].forEach(([k, v]) => s[k] = v); changed[`${tool} → ${best.label}`] = ''; }
      else if (o.sl) {                                   // sliders: mean value
        const nums = best.vals.map(Number).filter(isFinite);
        let v = Math.min(o.max, Math.max(o.min, nums.reduce((a, b) => a + b, 0) / nums.length));
        if (o.step) v = Math.round((v - o.min) / o.step) * o.step + o.min;
        s[o.key] = o.unit ? v + o.unit : v; changed[`${tool} → ${o.sl}`] = `(${+v.toFixed(2)}${o.unit})`;
      } else {                                           // colors: the most frequent one
        const cnt = {}; best.vals.forEach(c => cnt[c] = (cnt[c] || 0) + 1);
        const c = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
        s[o.key] = c; (o.also || []).forEach(([k, v]) => s[k] = v); changed[`${tool} → ${o.log}`] = `(${c})`;
      }
    });
  });
  started = true; dirty = true;
}
(() => {
  try {
    const raw = sessionStorage.getItem('ut_apply');
    if (!raw) return;
    sessionStorage.removeItem('ut_apply');
    applyMostUsed(JSON.parse(raw));
  } catch (e) { console.error(e); }
})();

/* coming back from a keyword page or the gallery: straight into the editor, no start page, no popup */
renderCategories();
if (!started) askOnboarding();
