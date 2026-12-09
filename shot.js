/* ================= Save a snapshot of the website to the gallery =================
   The page is painted onto a canvas: boxes and every single character are taken from the real layout
   (position, font, size, spacing, color, contour, bold/thin, effects). No foreignObject => works in Safari, too. */
const savebtn = $('savebtn');
function download(blob, name) {                           // saves a file to the computer
  const a = document.createElement('a'), u = URL.createObjectURL(blob);
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function hex(color, alpha = 1) {                          // '#rrggbb' + opacity -> 'rgba(...)'
  const h = String(color).replace('#', ''), f = h.length === 3 ? [...h].map(c => c + c).join('') : h;
  const n = parseInt(f, 16);
  return Number.isNaN(n) ? color : `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${alpha})`;
}
const col = (css, fallback) => (css && css.startsWith('color(')) ? fallback : css;     // color-mix() results -> state colors
const CLEAR = 'rgba(0, 0, 0, 0)';
const fontKind = f => f.includes('sans-serif') ? 'sans serif' : f.includes('serif') ? 'serif' : 'other';

function effOpacity(el) { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; }
function nodeAngle(el) {                                  // rotation of the text (rotate, transform, vertical writing)
  let a = getComputedStyle(el).writingMode.startsWith('vertical') ? Math.PI / 2 : 0;
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.transform !== 'none') { const m = new DOMMatrixReadOnly(cs.transform); if (m.is2D) a += Math.atan2(m.b, m.a); }
    if (cs.rotate && cs.rotate !== 'none') a += parseFloat(cs.rotate) * Math.PI / 180;
  }
  return a;
}

function paintShadows(g, cs, path, r) {                  // outer box-shadows (e.g. the hover lift of buttons); inset shadows are skipped
  if (!cs.boxShadow || cs.boxShadow === 'none') return;
  for (const sh of cs.boxShadow.split(/,(?![^(]*\))/)) {
    if (sh.includes('inset')) continue;
    const colr = sh.match(/rgba?\([^)]*\)|color\([^)]*\)/), n = (sh.replace(colr ? colr[0] : '', '').match(/-?[\d.]+px/g) || []).map(parseFloat);
    if (!colr || n.length < 3) continue;
    g.save();
    g.beginPath(); g.rect(-1e5, -1e5, 2e5, 2e5); path(0); g.clip('evenodd');   // draw only outside of the box
    g.shadowColor = colr[0]; g.shadowOffsetX = n[0]; g.shadowOffsetY = n[1]; g.shadowBlur = n[2];
    path(parseFloat(cs.borderTopLeftRadius) || 0, 0, true); g.fillStyle = '#000'; g.fill();
    g.restore();
  }
}

function paintBox(g, el, cs, r) {
  const bw = parseFloat(cs.borderTopWidth) || 0;
  const rad0 = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.height / 2);
  // inset = half of the border: CSS borders lie inside the box, canvas strokes are centered on the path
  const path = (rr, inset = 0, keep) => {
    const x = r.left + inset, y = r.top + inset, w = r.width - 2 * inset, h = r.height - 2 * inset;
    if (!keep) { /* new sub-path is appended for the evenodd clip, see paintShadows */ }
    const rad = Math.min(rr, r.height / 2);
    if (!keep && !g.__clipping) g.beginPath();
    (rad > 0 && g.roundRect) ? g.roundRect(x, y, w, h, Math.max(0, rad - inset)) : g.rect(x, y, w, h);
  };
  const shape = rr => { g.beginPath(); path(rr, 0, true); };
  paintShadows(g, cs, (rr, i, keep) => { if (keep) { g.beginPath(); } path(rr, i, true); }, r);
  const raw = cs.backgroundColor;
  if (raw !== CLEAR && !(raw.startsWith('color(') && !s.btna)) { shape(rad0); g.fillStyle = col(raw, hex(s.btn, s.btna)); g.fill(); }
  if (s.fglass && el.matches('.item.txt')) {
    shape(20); g.fillStyle = 'rgba(160,190,255,.25)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.stroke();
  }
  if (bw > 0 && cs.borderTopStyle !== 'none' && cs.borderTopColor !== CLEAR) {
    g.beginPath(); path(rad0, bw / 2, true);
    g.strokeStyle = col(cs.borderTopColor, hex(s.fc, s.fa));   // currentColor = text color (color-mix -> state color)
    g.lineWidth = bw; g.stroke();
  }
}

function paintText(g, node, el, cs, alpha) {
  const str = node.nodeValue, fsz = parseFloat(cs.fontSize), rg = document.createRange();
  const fx = !!el.closest('.item,#letters');              // the center text gets the fontstyle effects
  const ang = nodeAngle(el), fillRaw = cs.webkitTextFillColor || cs.color;
  const base = hex(s.fc, s.fa), fill = col(fillRaw, base), hasFill = fillRaw !== CLEAR;
  const sw = parseFloat(cs.webkitTextStrokeWidth) || 0, sc = col(cs.webkitTextStrokeColor, base);
  const under = cs.textDecorationLine.includes('underline'), dotted = cs.textDecorationStyle === 'dotted';
  g.save(); g.globalAlpha = alpha;
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${fsz}px ${cs.fontFamily}`;
  const asc = g.measureText('Mg').fontBoundingBoxAscent || fsz * .8;
  for (let i = 0; i < str.length; i++) {
    rg.setStart(node, i); rg.setEnd(node, i + 1);
    const rc = rg.getClientRects()[0];
    if (!rc || !rc.width) continue;
    if (fx && s.fmark) { g.fillStyle = hex(s.hov, .85); g.fillRect(rc.left, rc.top + rc.height * .2, rc.width, rc.height * .75); }
    if (under) { g.fillStyle = fill; for (let x = rc.left; x < rc.right; x += dotted ? 3 : 1) g.fillRect(x, rc.bottom - fsz * .12, 1, 1); }
    const ch = cs.textTransform === 'uppercase' ? str[i].toUpperCase() : str[i];
    if (!ch.trim()) continue;
    g.save();
    if (ang) { g.translate(rc.left + rc.width / 2, rc.top + rc.height / 2); g.rotate(ang); g.textAlign = 'center'; g.textBaseline = 'middle'; }
    else { g.translate(rc.left, rc.top + asc); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
    const put = (dx, dy, c) => { g.fillStyle = c; g.fillText(ch, dx, dy); };
    if (fx && s.f3d) for (let k = 6; k >= 1; k--) put(k, k, `rgb(${150 - k * 14},${150 - k * 14},${150 - k * 14})`);
    if (fx && s.fillus) { put(-2, -1, 'rgba(60,120,255,.6)'); put(3, 2, 'rgba(255,70,70,.6)'); }
    if (fx && s.glow !== 'none') { g.shadowColor = fill; g.shadowBlur = 16; }
    g.lineJoin = 'round';
    if (sw > 0 && !hasFill) { g.strokeStyle = sc; g.lineWidth = sw; g.strokeText(ch, 0, 0); }       // contour
    else {
      if (fx && s.bold > 0) { g.strokeStyle = fill; g.lineWidth = s.bold * 2; g.strokeText(ch, 0, 0); }   // bold
      if (hasFill) put(0, 0, fill);
      if (hasFill && sw > 0) { g.strokeStyle = sc; g.lineWidth = sw; g.strokeText(ch, 0, 0); }          // filled text with an outline (hover)
      if (fx && s.thin > 0) { g.shadowColor = 'transparent'; g.strokeStyle = s.bgc; g.lineWidth = s.thin * 2; g.strokeText(ch, 0, 0); }   // thin
    }
    g.restore();
  }
  g.restore();
}

async function paintDom(g, all, noSvg) {
  const els = [...document.querySelectorAll('#editor, #editor *, #letters, #letters *, #info, #info *, .mark, .mark *')]
    .filter(e => !e.closest('svg,canvas,#onb,#ask' + (all ? '' : ',#savewrap')));   // onboarding texts / question are not part of the picture
  for (const el of els) {
    if (!el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(), alpha = effOpacity(el);
    g.save(); g.globalAlpha = alpha; paintBox(g, el, cs, r); g.restore();
    for (const node of el.childNodes) if (node.nodeType === 3 && node.nodeValue.trim()) paintText(g, node, el, cs, alpha);
  }
  if (!noSvg) for (const sv of document.querySelectorAll('#editor .extra:not([hidden]) svg')) {      // example image (image size)
    const rc = sv.getBoundingClientRect(), img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(sv));
    try { await img.decode(); g.drawImage(img, rc.left, rc.top, rc.width, rc.height); } catch (e) { /* skip */ }
  }
}

async function renderPage(k = 1, all = false, noSvg = false) {          // the whole window painted onto a canvas (k = scale, all = incl. the save button)
  const W = innerWidth, H = innerHeight, c = document.createElement('canvas');
  c.width = W * k; c.height = H * k;
  const g = c.getContext('2d');
  g.scale(k, k);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.globalAlpha = s.bga; g.fillStyle = s.bgc; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  g.drawImage(bg, 0, 0);                                  // background shapes / bouncing square
  await paintDom(g, all, noSvg);
  g.drawImage(tc, 0, 0);                                  // mouse trail
  if (root.classList.contains('inv')) {                   // inverting: save exactly what is on screen
    g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  }
  return c;
}
/* the picture is painted onto a canvas: exactly the browser window (the viewport), no tab bar, no address bar, no permission dialog */
const SHOT_SCALE = Math.min(window.devicePixelRatio || 1, 2);
async function snapshot() {
  try { return (await renderPage(SHOT_SCALE, false)).toDataURL('image/jpeg', .92); }
  catch (e) { return (await renderPage(1, false, true)).toDataURL('image/jpeg', .92); }      // fallback: smaller, without the example image (a tainted canvas cannot be exported)
}
const dataToBlob = u => {                                  // data URL -> Blob without fetch()
  const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: h.slice(5, h.indexOf(';')) });
};

const SAVE_LABEL = '{save}';
savebtn.onclick = async () => {
  if (savebtn.dataset.busy) return;
  savebtn.dataset.busy = '1'; savebtn.textContent = '{…}';
  let ok = false;
  try {
    const img = await snapshot();                         // canvas picture of the browser window
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const file = `website_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.jpg`;
    await shotAdd({ t: Date.now(), img, seconds: Math.floor((Date.now() - t0) / 1000), clicks, user,       // 1. into the gallery
      mouse: [mx, my], file, tools: toolUsage(), onb: didOnb, fontKind: fontKind(s.font), fc: s.fc, bgc: s.bgc, nchanges, changes: { ...changed }, text: textNo + 1 });
    ok = true;
    try { download(dataToBlob(img), file); } catch (e) { console.error('download failed', e); }               // 2. the same jpeg as a file
  } catch (e) { console.error('saving failed', e); savebtn.textContent = '{not possible: ' + (e && e.name || 'error') + '}'; }
  if (ok) { savebtn.textContent = '{saved}'; document.dispatchEvent(new CustomEvent('shotsaved')); }     // the onboarding waits for this
  delete savebtn.dataset.busy;
  setTimeout(() => savebtn.textContent = SAVE_LABEL, ok ? 1500 : 4000);
};
