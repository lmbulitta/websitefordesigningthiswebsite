/* ================= Editor (canvas) : preview + export ================= */
const EDF = { h: [1600, 1132, 54, .162], sq: [1200, 1200, 54, .17], v: [850, 1200, 40, .2] };   // W, H, font px, image width share
const EDTEXT = ['Werkschau', '10.01.27–12.03.27', 'Vernissage 10.01. 19–24 Uhr', 'Lothstraße 17', 'Fakultät für Design',
  'Hochschule München', 'Fotografiekurse', 'WiSe 26/27', 'I “sea” you!', 'Anecdotal Narratives', 'Photo—Texts',
  'Porträtfotografie', 'KI+Film'];
const edc = $('ed'), ec = edc.getContext('2d');
const edImg = new Image(); edImg.src = EDITOR_IMG;
let E = [], sigL = '', sigM = '', edT0 = performance.now(), eshapes = [], esq = { x: 100, y: 100 }, fitKey = '', recLeft = 0;

const edPar = () => s.edfx ? s : DEF;                 // "on": website settings, "off": defaults
const edAnimated = () => { const p = edPar();
  return !!(p.bganim || p.bshapes || p.bsquare || parseFloat(p.mv) > 0 || p.mfly || p.align === 'moving' || p.fblink || p.fvanish || p.freload); };
const saveLabel = () => recLeft ? `recording… ${recLeft} s` : (edAnimated() ? 'save as mp4 (8 s)' : 'save as jpeg');
const hex = (c, a = 1) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const mixc = (c, t, to) => { const n = parseInt(c.slice(1), 16), m = parseInt(to.slice(1), 16);
  const f = sh => Math.round((n >> sh & 255) * (1 - t) + (m >> sh & 255) * t); return `rgb(${f(16)},${f(8)},${f(0)})`; };

function edBuild(P, relayout) {
  const [W, H, fb, imf] = EDF[s.edfmt];
  const fs = fb * P.fs, lh = fs * 1.28 * P.sp, ls = parseFloat(P.ls) * fs, m = W * .075;
  const letters = P.align === 'letters' || P.align === 'moving';
  const rnd = P.layout === 'random' || P.align === 'spread' || letters;
  const fly = P.mfly || P.align === 'moving';
  if (relayout) {
    E = [];
    EDTEXT.forEach(t0 => { const t = P.caps ? t0.toUpperCase() : t0; if (letters) [...t].forEach(ch => { if (ch.trim()) E.push({ k: 't', t: ch }); }); else E.push({ k: 't', t }); });
    E.push({ k: 'i' });
    const v = () => (Math.random() < .5 ? -1 : 1) * (.6 + Math.random() * 1.4) * W / 800;
    E.forEach(e => { e.rx = Math.random(); e.ry = Math.random(); e.vx = v(); e.vy = v(); });
  }
  ec.font = `${P.tech ? '700 ' : ''}${fs}px ${P.font}`;
  const ar = (edImg.naturalWidth || 2) / (edImg.naturalHeight || 3);
  E.forEach(e => {
    if (e.k === 't') { e.w = ec.measureText(e.t).width + ls * [...e.t].length; e.h = fs * 1.1; }
    else { e.w = imf * W * parseFloat(P.imgw) / 240; e.h = e.w / ar; }
  });
  if (fly && !relayout) return;
  if (rnd) { E.forEach(e => { e.x = e.rx * Math.max(0, W - e.w); e.y = e.ry * Math.max(0, H - e.h); }); return; }
  const top = H * .085, cols = P.cols, colW = (W - 2 * m) / cols;
  const texts = E.filter(e => e.k === 't'), img = E.find(e => e.k === 'i');
  const ax = (e, x0, w) => P.align === 'center' ? x0 + (w - e.w) / 2 : P.align === 'right' ? x0 + w - e.w : x0;
  if (cols === 1) {
    texts.forEach((e, i) => { e.x = ax(e, m, W - 2 * m); e.y = top + i * lh; });
    img.x = W - W * .08 - img.w; img.y = H * .11;
  } else {
    const cap = (texts.length * lh + img.h) / cols; let c = 0, y = 0;
    [...texts, img].forEach(e => {
      const hh = e.k === 't' ? lh : e.h;
      if (y > 0 && y + hh > cap * 1.0001 && c < cols - 1) { c++; y = 0; }
      e.x = ax(e, m + c * colW, colW); e.y = top + y; y += hh;
    });
  }
}

function edText(P, e, fs, ls, k, yoff) {
  const x = e.x, top = e.y + yoff, y = top + fs * .95, fill = hex(P.fc, P.fa);
  ec.save();
  if (P.align === 'cut') { ec.beginPath(); ec.rect(x - fs, top, e.w + 2 * fs, e.h * 2 / 3); ec.clip(); }
  if (P.fglass) {
    ec.save(); ec.shadowColor = 'rgba(0,0,0,.2)'; ec.shadowBlur = 24 * k; ec.fillStyle = 'rgba(150,180,255,.25)';
    ec.strokeStyle = 'rgba(255,255,255,.9)'; ec.lineWidth = 2 * k; ec.beginPath();
    ec.roundRect(x - fs * .4, top - fs * .05, e.w + fs * .8, e.h + fs * .2, fs * .35); ec.fill(); ec.stroke(); ec.restore();
  }
  if (P.fmark) { ec.fillStyle = hex(P.hov, .85); ec.fillRect(x - fs * .1, top + fs * .2, e.w + fs * .2, fs * .85); }
  ec.font = `${P.tech ? '700 ' : ''}${fs}px ${P.font}`; ec.textBaseline = 'alphabetic'; ec.lineJoin = 'round';
  const draw = (fn, dx = 0, dy = 0) => {
    if (ls) { let cx = x + dx; for (const ch of e.t) { fn(ch, cx, y + dy); cx += ec.measureText(ch).width + ls; } } else fn(e.t, x + dx, y + dy);
  };
  const fillT = (t, a, b) => ec.fillText(t, a, b), strokeT = (t, a, b) => ec.strokeText(t, a, b);
  if (P.f3d) for (let i = 6; i >= 1; i--) { const g = 150 - i * 14; ec.fillStyle = `rgb(${g},${g},${g})`; draw(fillT, i * k, i * k); }
  if (P.fillus) { ec.fillStyle = 'rgba(60,120,255,.6)'; draw(fillT, -2 * k, -k); ec.fillStyle = 'rgba(255,70,70,.6)'; draw(fillT, 3 * k, 2 * k); }
  ec.fillStyle = ec.strokeStyle = fill;
  if (P.glow !== 'none') { ec.shadowColor = P.fc; ec.shadowBlur = 16 * k; }
  if (parseFloat(P.stroke) > 0) { ec.lineWidth = parseFloat(P.stroke) * k; draw(strokeT); }
  else {
    draw(fillT);
    if (P.bold > 0) { ec.lineWidth = P.bold * 2 * k; draw(strokeT); }
    if (P.thin > 0) { ec.shadowColor = 'transparent'; ec.strokeStyle = P.bgc; ec.lineWidth = P.thin * 2 * k; draw(strokeT); }
  }
  ec.restore();
}

function drawEd() {
  if ($('edwrap').hidden && !recLeft) return;
  const P = edPar(), [W, H, fb] = EDF[s.edfmt], k = W / 811;
  if (edc.width !== W || edc.height !== H) { edc.width = W; edc.height = H; sigL = ''; }
  const fk = Math.min((innerWidth - 460) / W, (innerHeight - 170) / H), key = fk + ',' + W;
  if (key !== fitKey) { fitKey = key; edc.style.width = W * fk + 'px'; edc.style.height = H * fk + 'px'; }

  const sl = [s.edfx, s.edfmt, P.layout, P.cols, P.align, P.mfly, P.caps].join();
  const sm = [P.fs, P.sp, P.ls, P.font, P.imgw, edImg.naturalWidth].join();
  if (sl !== sigL) { sigL = sl; sigM = sm; edBuild(P, true); } else if (sm !== sigM) { sigM = sm; edBuild(P, false); }

  const t = (performance.now() - edT0) / 1000 / P.spd, fs = fb * P.fs, ls = parseFloat(P.ls) * fs;
  /* background */
  ec.globalAlpha = 1; ec.fillStyle = '#fff'; ec.fillRect(0, 0, W, H);
  ec.globalAlpha = P.bga;
  if (P.bganim) {
    const x0 = -(.5 - .5 * Math.cos(2 * Math.PI * t / 8)) * 2 * W, g = ec.createLinearGradient(x0, 0, x0 + 3 * W, 0);
    g.addColorStop(0, P.bgc); g.addColorStop(.33, mixc(P.bgc, .5, '#ff7ac8')); g.addColorStop(.66, mixc(P.bgc, .5, '#6fd0ff')); g.addColorStop(1, P.bgc);
    ec.fillStyle = g;
  } else ec.fillStyle = P.bgc;
  ec.fillRect(0, 0, W, H); ec.globalAlpha = 1;
  if (P.bshapes) {
    if (eshapes.length < 40 && Math.random() < .05)
      eshapes.push({ x: Math.random() * W, y: Math.random() * H, r: (20 + Math.random() * 90) * k, t: Math.floor(Math.random() * 4),
        c: `hsl(${Math.random() * 360} 75% 60%)`, a: Math.random() * 6.3 });
    eshapes.forEach(p => {
      ec.save(); ec.translate(p.x, p.y); ec.rotate(p.a); ec.fillStyle = ec.strokeStyle = p.c; ec.lineWidth = 8 * k; ec.beginPath();
      if (p.t === 1) ec.rect(-p.r, -p.r, 2 * p.r, 2 * p.r);
      else if (p.t === 2) { ec.moveTo(0, -p.r); ec.lineTo(p.r, p.r); ec.lineTo(-p.r, p.r); ec.closePath(); }
      else ec.arc(0, 0, p.r, 0, 6.3);
      p.t === 3 ? ec.stroke() : ec.fill(); ec.restore();
    });
  } else eshapes.length = 0;
  if (P.bsquare) {
    const z = 120 * k, sp = 4 * k / P.spd;
    esq.vx = esq.vx || sp; esq.vy = esq.vy || sp * .75;
    esq.x += esq.vx; esq.y += esq.vy;
    if (esq.x < 0 || esq.x + z > W) { esq.vx *= -1; esq.x = Math.min(Math.max(esq.x, 0), W - z); }
    if (esq.y < 0 || esq.y + z > H) { esq.vy *= -1; esq.y = Math.min(Math.max(esq.y, 0), H - z); }
    ec.fillStyle = P.fc; ec.fillRect(esq.x, esq.y, z, z);
  }
  /* content effects */
  let a = 1;
  if (P.fblink && (t % 1) >= .5) a = 0;
  if (P.fvanish && (t % 6) >= 4) a = 0;
  if (P.freload && (t % 3) < .25) a = 0;
  if (!a) return;
  if (P.mfly || P.align === 'moving') E.forEach(e => {
    e.x += e.vx / P.spd; e.y += e.vy / P.spd;
    if (e.x < 0 || e.x > W - e.w) { e.vx *= -1; e.x = Math.min(Math.max(e.x, 0), Math.max(0, W - e.w)); }
    if (e.y < 0 || e.y > H - e.h) { e.vy *= -1; e.y = Math.min(Math.max(e.y, 0), Math.max(0, H - e.h)); }
  });
  const yoff = parseFloat(P.mv) * k * (.5 - .5 * Math.cos(Math.PI * t / 3));
  const rot = (P.layout === 'horizontal' ? 90 : 0) + (P.align === 'top' ? 90 : P.align === 'bottom' ? 270 : 0);
  ec.save();
  ec.translate(W / 2, H / 2); ec.rotate(rot * Math.PI / 180); ec.translate(-W / 2, -H / 2);
  E.forEach(e => {
    if (e.k === 't') edText(P, e, fs, ls, k, yoff);
    else {
      ec.save(); ec.globalAlpha = P.fa;
      if (P.align === 'cut') { ec.beginPath(); ec.rect(e.x, e.y + yoff, e.w, e.h * 2 / 3); ec.clip(); }
      ec.drawImage(edImg, e.x, e.y + yoff, e.w, e.h); ec.restore();
    }
  });
  ec.restore();
}

/* ================= Export ================= */
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function setSaveLabel() { const b = document.querySelector('.savebtn'); if (b) b.textContent = saveLabel(); }
function saveEditor() {
  if (recLeft) return;
  if (!edAnimated()) { edc.toBlob(b => download(b, 'editor.jpg'), 'image/jpeg', .95); return; }
  if (!window.MediaRecorder || !edc.captureStream) { alert('Video export is not supported in this browser. Please use Chrome, Edge or Safari.'); return; }
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(edc.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : {});
  const chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    const type = rec.mimeType || mime;
    download(new Blob(chunks, { type }), 'editor.' + (type.includes('mp4') ? 'mp4' : 'webm'));
    recLeft = 0; setSaveLabel();
  };
  edT0 = performance.now(); eshapes.length = 0;     // animation starts at 0 s
  rec.start(); recLeft = 8; setSaveLabel();
  const iv = setInterval(() => { recLeft--; setSaveLabel(); if (recLeft <= 0) { clearInterval(iv); rec.stop(); } }, 1000);
}
