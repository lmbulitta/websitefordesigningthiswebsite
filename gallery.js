(async () => {
  const $ = id => document.getElementById(id);
  const list = $('list'), full = $('full'), peek = $('peek');

  let all = [], view = [], numberOf = new Map(), cur = -1, lastWheel = 0;
  const flt = { onb: 'all', font: 'all', color: null };
  try { all = await shotAll(); } catch (e) { list.innerHTML = '<p class="msg">storage is not available in this browser</p>'; return; }
  all.sort((a, b) => b.id - a.id);                       // newest saved website on top

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const near = (a, b) => { if (!a || !b) return false; const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 110; };
  const passes = r => (flt.onb === 'all' || (flt.onb === 'yes') === !!r.onb)
    && (flt.font === 'all' || r.fontKind === flt.font)
    && (!flt.color || near(flt.color, r.fc) || near(flt.color, r.bgc));

  /* tl = text length = number of words shown in the text. The word count has to be saved with the website;
     the first field found below is used. If none exists the cell shows a dash. */
  const wordsOf = r => {
    const v = r.words ?? r.nwords ?? r.wordCount ?? r.textWords ?? r.textLen ?? r.tl;
    if (v != null && v !== '') return v;
    if (typeof r.text === 'string' && isNaN(r.text)) return r.text.trim().split(/\s+/).filter(Boolean).length;
    return '–';
  };

  const rowCells = (r, n) => [n, new Date(r.t).toLocaleDateString(), r.user, r.clicks, r.nchanges, r.fc || '–', wordsOf(r), r.seconds + ' s'];

  const infoText = r => {
    const ch = Object.entries(r.changes || {});
    return [`created: ${new Date(r.t).toLocaleString()}`, `onboarding: ${r.onb ? 'yes' : 'no'}`, `font: ${r.fontKind || 'unknown'}`,
      `text color: ${r.fc || 'unknown'}`, `text length: ${wordsOf(r)} words`, `background: ${r.bgc || 'unknown'}`, `text no. ${r.text}`, `time on website: ${r.seconds} s`,
      `clicks: ${r.clicks}`, `you were user no. ${r.user}`, `mouse: x ${r.mouse[0]}, y ${r.mouse[1]}`,
      `changes made: ${r.nchanges}`, 'changes:', ...(ch.length ? ch.map(([k, v]) => `  ${k} ${v}`) : ['  none'])].join('\n');
  };

  /* ---------- most used: the editor is rebuilt from the tools used most often (read from the saved websites) ---------- */
  /* websites saved before the options were renamed: old name -> new name */
  const RENAMED = {
    'martian mono@font': '001 fs@font', 'non serif@font': '002 fs@font', 'serif@font': '003 fs@font', 'stencil@font': '004 fs@font',
    'all caps@caps': '006 ac@caps', 'font size@fs': '010 fsi@fs', 'contour@stroke': '011 fc@stroke', 'transparancy@fa': '012 ft@fa',
    'vertical@layout': '005 vertical@layout', 'horizontal@layout': '004 horizontal@layout', 'random@layout': '006 random@layout',
    'colorwheel@fc': '#b4b4b4@fc', 'colorwheel@bgc': '#b4b4b4@bgc', 'colorwheel@btn': '#b4b4b4@btn', 'colorwheel@hov': '#b4b4b4@hov',
    'color@hov': '#b4b4b4@hov', 'colorwheel@cc': '#b4b4b4@cc', 'color@cc': '#b4b4b4@cc', 'transperency@bga': 'transparency@bga',
    'transperency@btna': 'transparency@btna', 'time on website@itime': 'time spend@itime', 'what you changed@ichanges': 'changes@ichanges',
    'number of changes@ichcount': 'n changes@ichcount', 'which user you are@iuser': 'n user@iuser', 'mouse live tracking@imouse': 'mouse tracking@imouse'
  };
  const renamed = t => Object.fromEntries(Object.entries(t).map(([tool, u]) =>
    [tool, Object.fromEntries(Object.entries(u).map(([k, v]) => [RENAMED[k] || k, v]))]));
  const toolsOf = r => {                                 // older websites only have the change list
    if (r.tools) return renamed(r.tools);
    const t = {};
    Object.entries(r.changes || {}).forEach(([k, v]) => {
      const [tool, label] = k.split(' → ');
      if (!label) return;
      (t[tool] = t[tool] || {})[label] = v === '' ? true : (/^\(#/.test(v) ? v.slice(1, -1) : parseFloat(v.slice(1)));
    });
    return t;
  };
  const rebuildEditor = () => {
    if (!view.length) return;
    try { sessionStorage.setItem('ut_apply', JSON.stringify(view.map(toolsOf))); } catch (e) { return; }
    location.href = 'index.html';
  };

  /* ---------- filters: onboarding yes/no, font sans serif/serif, color ---------- */
  const pills = (label, key, opts) => {
    const g = document.createElement('div'); g.className = 'grp';
    g.innerHTML = `<span class="lab">${label}</span>`;
    opts.forEach(o => {
      const b = document.createElement('button'); b.className = 'btn' + (flt[key] === o ? ' active' : ''); b.textContent = o;
      b.onclick = () => { flt[key] = o; buildFilters(); draw(); };
      g.append(b);
    });
    return g;
  };
  const buildFilters = () => {
    const f = $('filters'); f.innerHTML = '';
    f.append(pills('onboarding', 'onb', ['all', 'yes', 'no']), pills('font', 'font', ['all', 'sans serif', 'serif']));
    const g = document.createElement('div'); g.className = 'grp';
    const inp = document.createElement('input'); inp.type = 'color'; inp.value = flt.color || '#000000';
    const any = document.createElement('button'); any.className = 'btn' + (flt.color ? '' : ' active'); any.textContent = 'any';
    g.innerHTML = '<span class="lab">color (text or background)</span>'; g.append(inp, any);
    inp.oninput = () => { flt.color = inp.value; any.classList.remove('active'); draw(); };
    any.onclick = () => { flt.color = null; any.classList.add('active'); draw(); };
    f.append(g);
    const mu = document.createElement('div'); mu.className = 'grp';
    const mb = document.createElement('button'); mb.className = 'btn'; mb.id = 'mostused'; mb.textContent = 'most used'; mb.onclick = rebuildEditor;
    mu.append(mb); f.append(mu);
  };

  /* ---------- list: one line per website ----------
     n | d | u | c | cm | co | tl | t | screenshot (only on hover) */
  const LABELS = ['n', 'd', 'u', 'c', 'cm', 'co', 'tl', 't', 'screenshot'];
  const draw = () => {
    numberOf = new Map(all.slice().reverse().map((r, i) => [r.id, i + 1]));        // website number = order of saving
    view = all.filter(passes);
    list.innerHTML = ''; peek.classList.remove('on');
    if (!view.length) { list.innerHTML = `<p class="msg">${all.length ? 'no website matches these filters' : 'nothing saved yet'}</p>`; if (book) buildBook(); return; }
    const head = document.createElement('div'); head.className = 'row head';
    LABELS.forEach(l => { const s = document.createElement('span'); s.textContent = l; head.append(s); });
    list.append(head);
    view.forEach((r, i) => {
      const n = numberOf.get(r.id);
      const row = document.createElement('div'); row.className = 'row';
      const img = new Image(); img.src = r.img; img.alt = 'Website ' + n;
      const cells = rowCells(r, n);
      cells.forEach(c => { const s = document.createElement('span'); s.textContent = c; row.append(s); });
      row.append(img);
      row.onmouseenter = () => { peek.src = r.img; peek.classList.add('on'); };      // big preview behind the list
      row.onmouseleave = () => peek.classList.remove('on');
      row.onclick = () => openFull(i);
      list.append(row);
    });
    if (book) buildBook();
  };

  /* ---------- flip-through: endless 3D ring ----------
     every website is one sheet on a horizontal axis. scrolling / click / arrow keys turn the ring sheet by sheet, endlessly.
     the animation only runs when you turn; at rest the current sheet hangs down, the turned ones run round the axis (cylinder). */
  let book = false, bi = -1, leaves = [], pagesNow = [], wheelAcc = 0, wheelReset = null;
  let slots = 0, pos = 0, target = 0, raf = 0, lastT = 0;
  const RX = 14, RY = -35;                                        // start angles (same as --tiltx / --roty in gallery.css)
  let px = 0, py = 0, rx = RX, ry = RY, drag = null;              // position of the cylinder in the view + its rotation in space
  const applyPan = () => {
    const s = document.querySelector('#book .cyl3d'), o = document.querySelector('#book .obj');
    if (s) s.style.transform = 'translate(' + px + 'px,' + py + 'px)';
    if (o) { o.style.setProperty('--tiltx', rx + 'deg'); o.style.setProperty('--roty', ry + 'deg'); }
  };
  const inCenter = e => {                                         // inside a 90 px radius round the middle of the cylinder?
    const r = document.querySelector('#book .ring'); if (!r) return false;
    const b = r.getBoundingClientRect();
    return Math.hypot(e.clientX - (b.left + b.right) / 2, e.clientY - (b.top + b.bottom) / 2) < 90;
  };
  const mod = (x, m) => ((x % m) + m) % m;
  const setTicker = () => {                                       // info of the current website: same as the single view (function bar + label row + data row)
    const r = pagesNow[Math.max(bi, 0)];
    if (r) buildFull(r); else { $('fbar').innerHTML = ''; $('fbottom').innerHTML = ''; }
  };
  const render = () => {
    const step = 360 / slots, hideFrom = 270 / step;               // the quarter in front below the axis is faded out
    leaves.forEach((lf, s) => {
      const jf = mod(pos - s + 1, slots) - 1;                      // 0 = current, 1 = last turned, -1 = next one (arrives from the front)
      const a = 180 - jf * step;
      const o = jf < 0 ? 1 + jf : jf <= hideFrom ? 1 : Math.max(0, 1 - (jf - hideFrom));
      lf.style.transform = 'rotateX(' + a.toFixed(2) + 'deg)';
      lf.style.setProperty('--o', o.toFixed(3));
      lf.style.setProperty('--s', (.6 * Math.abs(Math.sin(a * Math.PI / 180))).toFixed(3));
      lf.style.visibility = o > .01 ? 'visible' : 'hidden';
    });
  };
  const tick = t => {
    const dt = Math.min(.05, (t - lastT) / 1000 || .016); lastT = t;
    pos += (target - pos) * (1 - Math.exp(-dt / .13));
    if (Math.abs(target - pos) < .002) pos = target;
    render();
    raf = pos === target ? 0 : requestAnimationFrame(tick);
  };
  const turn = d => {                                             // d = +1 next sheet, -1 previous; animation starts only now
    if (!slots) return;
    target = Math.max(pos - 12, Math.min(pos + 12, target + d));
    const n = pagesNow.length, nb = mod(Math.round(target), n);
    if (nb !== bi) { bi = nb; setTicker(); }
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
  };
  const buildBook = () => {
    const wrap = $('book'); wrap.innerHTML = ''; bi = -1; leaves = []; cancelAnimationFrame(raf); raf = 0;
    const pages = pagesNow = view.slice().sort((a, b) => a.id - b.id);
    if (!pages.length) { wrap.innerHTML = '<p class="msg">no website matches these filters</p>'; slots = 0; setTicker(); return; }
    slots = pages.length < 18 ? pages.length * Math.ceil(18 / pages.length) : pages.length;   // few websites: the ring repeats them so it stays a full cylinder
    const stage = document.createElement('div'); stage.className = 'cyl3d';
    const obj = document.createElement('div'); obj.className = 'obj';
    const ring = document.createElement('div'); ring.className = 'ring';
    for (let s = 0; s < slots; s++) {
      const r = pages[s % pages.length];
      const lf = document.createElement('div'); lf.className = 'leaf';
      const face = cls => {                                        // front = screenshot, back = the same print upside down
        const f = document.createElement('div'); f.className = 'face ' + cls;
        const img = new Image(); img.src = r.img; img.alt = 'Website ' + numberOf.get(r.id); img.draggable = false;
        if (s === 0 && cls === 'front') img.onload = () => ring.style.setProperty('--ar', img.naturalWidth / img.naturalHeight);
        f.append(img); return f;
      };
      lf.append(face('front'), face('back')); ring.append(lf); leaves.push(lf);
    }
    obj.append(ring); stage.append(obj); wrap.append(stage);
    pos = target = 0; bi = 0; applyPan(); render(); setTicker();
  };
  const setBook = on => {
    book = on; document.body.classList.toggle('bookmode', on); if (on) { px = py = 0; rx = RX; ry = RY; }
    $('mode').textContent = on ? 'list' : 'flip through';
    if (on) buildBook(); else { cancelAnimationFrame(raf); raf = 0; $('fbar').innerHTML = ''; $('fbottom').innerHTML = ''; }
  };
  const bk = $('book');                                           // drag = move the cylinder, a click without moving = turn one sheet
  bk.addEventListener('pointerdown', e => {
    if (!book || !full.hidden || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, px, py, rx, ry, spin: inCenter(e), moved: false, onRing: !!e.target.closest('.ring') };
    bk.setPointerCapture(e.pointerId);
  });
  bk.addEventListener('pointermove', e => {
    if (!drag) { bk.classList.toggle('center', book && inCenter(e)); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; bk.classList.add('dragging'); }
    if (drag.moved) {
      if (drag.spin) { ry = drag.ry + dx * .4; rx = Math.max(-85, Math.min(85, drag.rx - dy * .4)); }   // middle: turn the cylinder in space
      else { px = drag.px + dx; py = drag.py + dy; }                                                      // outside: move it over the page
      applyPan();
    }
  });
  const endDrag = e => {
    if (!drag) return;
    if (e.type === 'pointerup' && !drag.moved && drag.onRing) turn(1);
    drag = null; bk.classList.remove('dragging');
  };
  bk.addEventListener('pointerup', endDrag); bk.addEventListener('pointercancel', endDrag);
  $('mode').onclick = () => setBook(!book);

  /* ---------- fullscreen: image bottom right, info left, number top right ---------- */
  /* the function list of the editor: [label, key] per function, '#' = small heading. Only used to show which tools a website used. */
  const num = n => String(n).padStart(3, '0'), COL = '#b4b4b4';
  const FMENU = {
    'fontstyle': [['001 fs', 'font'], ['002 fs', 'font'], ['003 fs', 'font'], ['004 fs', 'font'], ['006 ac', 'caps'],
      ['007 fw', 'fwt'], ['008 fw', 'fwt'], ['009 fw', 'fwt'], ['010 fsi', 'fs'], ['011 fc', 'stroke'], ['012 ft', 'fa'], [COL, 'fc']],
    'spacing': ['0.5', '1.0', '2.0', '8.0', '20.0'].map(v => [v + 'xlh', 'sp']),
    'text length': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 50, 100, 200, 281].map(n => [num(n), 'tlen']),
    'layout': [['001 center', 'align'], ['002 left', 'align'], ['003 right', 'align'], ['004 horizontal', 'layout'], ['005 vertical', 'layout'],
      ['006 random', 'layout'], ['007 top', 'align'], ['008 bottom', 'align'], ['009 spread', 'align'], ['010 moving', 'align']],
    'background': [[COL, 'bgc'], ['transparency', 'bga'], ['animated', 'bganim'], ['bouncing square', 'bsquare']],
    'buttons': [[COL, 'btn'], ['transparency', 'btna'], ['animated', 'btnanim'], ['sharp', 'btnr'], ['pill', 'btnr']],
    'hover': [[COL, 'hov'], ['ornaments', 'orn'], ['effects', 'hfx'], ['flip', 'hflip'], ['invert', 'hinv'], ['escape', 'hesc'],
      ['huge', 'hbig'], ['tiny', 'hsmall'], ['blur', 'hblur'], ['magnifier', 'hmag'], ['sound', 'hsnd']],
    'mouse': [[COL, 'cc'], ['size', 'cs'], ['trail', 'mtrail'], ['slow', 'mslow'], ['coordinates', 'mletters'],
      ...['default', 'dot', 'ring', 'square', 'cross'].map(l => [l, 'curkind']), ['crazy lines', 'mlines']],
    'information': [['time spend', 'itime'], ['clicks', 'iclicks'], ['changes', 'ichanges'], ['n changes', 'ichcount'],
      ['n user', 'iuser'], ['mouse tracking', 'imouse']]
  };
  const buildFull = r => {
    const tools = toolsOf(r), bar = $('fbar'); bar.innerHTML = '';
    Object.entries(FMENU).forEach(([name, entries]) => {
      const used = Object.keys(tools[name] || {});
      const hit = ([l, k]) => used.includes(l + '@' + k) || (l !== COL && used.includes(l));
      const col = document.createElement('div'); col.className = 'fcol';
      const head = document.createElement('div'); head.textContent = name; if (entries.some(e => typeof e !== 'string' && hit(e))) head.className = 'on';
      col.append(head);
      entries.forEach(e => {
        const d = document.createElement('div');
        if (typeof e === 'string') { d.textContent = e.slice(1); d.className = 'hd'; }
        else { d.textContent = e[0]; if (hit(e)) d.className = 'on'; }
        col.append(d);
      });
      bar.append(col);
    });
    const b = $('fbottom'); b.innerHTML = '';
    const head = document.createElement('div'); head.className = 'row head';
    LABELS.forEach(l => { const s = document.createElement('span'); s.textContent = l; head.append(s); });
    const row = document.createElement('div'); row.className = 'row';
    rowCells(r, numberOf.get(r.id)).forEach(c => { const s = document.createElement('span'); s.textContent = c; row.append(s); });
    b.append(head, row);
  };
  const show = i => {
    cur = i;
    peek.src = view[i].img; peek.classList.add('full');
    buildFull(view[i]);
  };
  const openFull = i => { full.hidden = false; document.body.classList.add('infull'); document.body.style.overflow = 'hidden'; show(i); };
  const closeFull = () => {
    full.hidden = true; document.body.classList.remove('infull'); peek.classList.remove('full', 'on');
    document.body.style.overflow = book ? 'hidden' : '';
  };
  /* ---------- analysis ---------- */
  let analyse = false, sel = null, chron = [], pollT = null;
  const usedC = (r, c) => Object.keys(toolsOf(r)[c] || {}).length > 0;      // was a function of this category used in the screenshot?
  const buildNames = () => {                                       // function bar as filter: only the names
    const bar = $('fbar'); bar.innerHTML = ''; $('fbottom').innerHTML = '';
    Object.keys(FMENU).forEach(name => {
      const col = document.createElement('div'), h = document.createElement('div');
      col.className = 'fcol'; h.className = 'fhead' + (sel === name ? ' on' : ''); h.textContent = name;
      h.onclick = () => { sel = sel === name ? null : name; buildNames(); applyFilter(); drawTimeline(); };
      col.append(h); bar.append(col);
    });
  };
  const applyFilter = () => [...$('an').children].forEach((img, i) => img.classList.toggle('hit', !!sel && usedC(chron[i], sel)));
  const drawTimeline = () => {                                     // one tick per screenshot with the selected function, oldest left, newest right
    const tl = $('tl'); tl.innerHTML = ''; $('tpeek').classList.remove('on');
    if (!sel) { tl.hidden = true; return; }
    tl.hidden = false;
    const line = document.createElement('i'); line.className = 'line'; tl.append(line);
    const hits = chron.filter(r => usedC(r, sel));
    if (!hits.length) return;
    const t0 = hits[0].t, t1 = hits[hits.length - 1].t;
    hits.forEach(r => {
      const k = t1 > t0 ? (r.t - t0) / (t1 - t0) : 0, tk = document.createElement('i');
      tk.className = 'tick'; tk.style.left = `calc(${k} * (100% - 1px))`; tl.append(tk);
      tk.onmouseenter = () => { const tp = $('tpeek'); tp.src = r.img; tp.classList.add('on'); };
      tk.onmouseleave = () => $('tpeek').classList.remove('on');
    });
  };
  const buildAnalyse = () => {
    chron = all.slice().sort((a, b) => a.t - b.t);
    const an = $('an'); an.innerHTML = '';
    chron.forEach(r => {
      const img = new Image(); img.src = r.img; img.alt = 'Website ' + numberOf.get(r.id); img.draggable = false;
      img.onmouseenter = () => buildFull(r);                       // the changes of this screenshot, like in the single view
      img.onmouseleave = buildNames;
      an.append(img);
    });
    buildNames(); applyFilter(); drawTimeline();
  };
  const enterAnalyse = () => {
    closeFull(); analyse = true; sel = null; document.body.classList.add('analyse'); window.scrollTo(0, 0);
    buildAnalyse();
    pollT = setInterval(async () => {                              // a newly saved screenshot shows up and the timeline adapts
      try {
        const fresh = await shotAll();
        if (fresh.length !== all.length) { all = fresh.sort((a, b) => b.id - a.id); draw(); buildAnalyse(); }
      } catch (e) { /* ignore */ }
    }, 1500);
  };
  const exitAnalyse = () => {
    analyse = false; clearInterval(pollT); $('tpeek').classList.remove('on'); document.body.classList.remove('analyse');
    $('fbar').innerHTML = ''; $('fbottom').innerHTML = ''; $('tl').hidden = true; $('an').innerHTML = '';
    draw();
  };
  $('fan').onclick = enterAnalyse;
  $('anclose').onclick = exitAnalyse;

  const go = d => { const n = Math.min(view.length - 1, Math.max(0, cur + d)); if (n !== cur) show(n); };
  document.addEventListener('keydown', e => {
    if (analyse) { if (e.key === 'Escape') exitAnalyse(); return; }
    if (book && full.hidden) {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); turn(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); }
      return;
    }
    if (full.hidden) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); go(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    else if (e.key === 'Escape') closeFull();
  });
  addEventListener('wheel', e => {
    if (book && full.hidden) {                           // scrolling riffles through many sheets at once
      e.preventDefault();
      wheelAcc += e.deltaY;
      const n = Math.trunc(Math.abs(wheelAcc) / 30);
      if (n) { turn(wheelAcc > 0 ? n : -n); wheelAcc -= Math.sign(wheelAcc) * n * 30; }
      clearTimeout(wheelReset); wheelReset = setTimeout(() => wheelAcc = 0, 250);
      return;
    }
    if (full.hidden) return;
    e.preventDefault();
    const now = Date.now();
    if (now - lastWheel < 450 || Math.abs(e.deltaY) < 4) return;
    lastWheel = now; go(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  $('fclose').onclick = closeFull;
  buildFilters();
  draw();
})();
