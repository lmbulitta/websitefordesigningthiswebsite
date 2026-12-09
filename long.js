// Endless vertical scroll: a line is drawn from a small square. It wanders randomly (curves, long sideways runs,
// now and then a full circle) and never ends. Small squares appear ahead on the path at random distances;
// when the line reaches one, the screen shakes briefly. The line is slower than the scroll input.
(function () {
  var canvas = document.getElementById('line');
  var ctx = canvas.getContext('2d');
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, headScreenY = 0, color = '#000';
  var SQ = 14;                 // square size in px
  var SPEED = 0.5;             // the line travels this much of the scroll input (slower than the scroll)
  var EASE = 0.09;             // smoothing of the movement
  var DS = 4;                  // distance between two path points in px
  var APPEAR = 950;            // a square pops up when the line is this close (px along the path)

  function resize() {
    var dpr = window.devicePixelRatio || 1;
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    headScreenY = H * 0.4;
    color = getComputedStyle(document.body).color;
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  // ---------------- the path: generated step by step, random, never ends ----------------
  // points are stored as x / W (so a resized window keeps the shape) and y in px
  var PX = [], PY = [];
  var gx, gy, th = Math.PI / 2, kCur = 0, seg = null, lastType = '';

  function nextSegment() {
    var r = Math.random(), type;
    if (r < 0.18 && lastType !== 'loop') type = 'loop';
    else if (r < 0.45 && lastType !== 'side') type = 'side';
    else type = 'wander';

    if (type === 'loop') {
      var R = rnd(60, 115), s = 0;
      var cxL = gx + R * Math.sin(th) * -1, cxR = gx + R * Math.sin(th);       // centre x for turning one way / the other
      var okA = cxL - R > W * 0.06 && cxL + R < W * 0.94;                       // s = +1 : centre at p + R * (-sin, cos)
      var okB = cxR - R > W * 0.06 && cxR + R < W * 0.94;                       // s = -1
      if (okA && okB) s = (cxL < W / 2) === (cxR < W / 2) ? (Math.abs(cxL - W / 2) < Math.abs(cxR - W / 2) ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1);
      else if (okA) s = 1; else if (okB) s = -1;
      if (s) { seg = { type: 'loop', left: 2 * Math.PI * R * 1.04 + 50, kT: s / R }; }
      else type = 'wander';
    }
    if (type === 'side') {
      var dir = gx < W / 2 ? 1 : -1;
      if (Math.abs(gx - W / 2) < W * 0.2 && Math.random() < 0.5) dir = -dir;   // near the middle: either way
      seg = { type: 'side', left: rnd(250, 700), dir: dir };
    }
    if (type === 'wander') seg = { type: 'wander', left: rnd(250, 800), bias: rnd(-0.95, 0.95) };
    lastType = seg.type;
  }

  function stepPath() {
    if (!seg || seg.left <= 0) nextSegment();
    seg.left -= DS;
    var m = W * 0.1;

    if (seg.type === 'loop') {
      kCur += (seg.kT - kCur) * 0.3;
    } else {
      var tt;
      if (seg.type === 'side') {
        tt = seg.dir > 0 ? 0.28 : Math.PI - 0.28;                               // almost horizontal, slightly downwards
        if ((seg.dir > 0 && gx > W - m) || (seg.dir < 0 && gx < m)) seg.left = 0;
      } else {
        tt = Math.PI / 2 + seg.bias - clamp((W / 2 - gx) / (W * 0.3), -1, 1) * 0.9;   // mostly down, random lean, pushed back from the edges
      }
      var k = clamp(0.012 * angDiff(tt, th), -0.007, 0.007);
      kCur += (k - kCur) * 0.08;
    }
    th += kCur * DS;
    gx = clamp(gx + Math.cos(th) * DS, W * 0.04, W * 0.96);
    gy += Math.sin(th) * DS;
    PX.push(gx / W); PY.push(gy);
  }

  function ensurePath(idx) { while (PX.length <= idx) stepPath(); }

  // ---------------- squares: random distances along the path; index 0 = start ----------------
  var SQS = [{ i: 0, t: 0 }];            // i = path index, t = time the pop-up started (0 = start square, already there)
  function ensureSquares(idx) {
    while (SQS[SQS.length - 1].i < idx) SQS.push({ i: SQS[SQS.length - 1].i + Math.round(rnd(90, 290)), t: null });
  }
  function firstAfter(idx) {             // first square with i > idx
    var lo = 0, hi = SQS.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (SQS[mid].i > idx) hi = mid; else lo = mid + 1; }
    return lo;
  }

  // ---------------- shake ----------------
  var shakeT = -1;
  function shake() { if (!reduce) shakeT = performance.now(); }
  function applyShake(now) {
    var sx = 0, sy = 0;
    if (shakeT >= 0) {
      var t = (now - shakeT) / 1000, dur = 0.45;
      if (t >= dur) shakeT = -1;
      else { var d = Math.pow(1 - t / dur, 2) * 9; sx = Math.sin(t * 95) * d; sy = Math.cos(t * 71) * d * 0.8; }
    }
    root.style.setProperty('--sx', sx.toFixed(2) + 'px');
    root.style.setProperty('--sy', sy.toFixed(2) + 'px');
  }

  // ---------------- state ----------------
  var pos = 0, target = 0;               // distance travelled along the path (px): smoothed / wanted
  var camY = 0;

  function headWorld(f) {                // x (px) and y of the line's tip at fractional index f
    var i = Math.floor(f), a = f - i;
    ensurePath(i + 1);
    return [(PX[i] + (PX[i + 1] - PX[i]) * a) * W, PY[i] + (PY[i + 1] - PY[i]) * a];
  }

  function draw(now) {
    var f = pos / DS, hi = Math.floor(f);
    var h = headWorld(f);
    ctx.clearRect(0, 0, W, H);

    // line: from the tip back along the path until it is far above the screen
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h[0], h[1] - camY);
    for (var i = hi; i >= 0; i--) {
      var sy = PY[i] - camY;
      ctx.lineTo(PX[i] * W, sy);
      if (sy < -400) break;
    }
    ctx.stroke();

    // squares: pop up when the line is close, stay once reached
    ensureSquares(hi + APPEAR / DS + 5);
    ctx.fillStyle = color;
    var from = Math.max(0, firstAfter(hi - 3000));
    for (var q = from; q < SQS.length && SQS[q].i <= hi + APPEAR / DS; q++) {
      var s = SQS[q];
      ensurePath(s.i + 1);
      if (s.t === null) s.t = now;
      var sc = s.t === 0 ? 1 : clamp((now - s.t) / 350, 0, 1);
      sc = 1 - Math.pow(1 - sc, 3);                                    // ease out
      var qx = PX[s.i] * W, qy = PY[s.i] - camY, size = SQ * sc;
      if (qy < -SQ || qy > H + SQ) continue;
      ctx.fillRect(Math.round(qx - size / 2), Math.round(qy - size / 2), size, size);
    }
  }

  // ---------------- loop ----------------
  var started = false;
  function frame(now) {
    var prevF = pos / DS;
    pos += (target - pos) * EASE;
    if (Math.abs(target - pos) < 0.05) pos = target;
    var f = pos / DS;

    if (f > prevF) {                     // squares passed on the way along the path -> one shake
      ensurePath(Math.floor(f) + 2); ensureSquares(Math.floor(f) + 2);
      var q = firstAfter(Math.floor(prevF));
      if (SQS[q] && SQS[q].i <= f && SQS[q].i > prevF) shake();
    }

    var hw = headWorld(f);
    var camTarget = hw[1] - headScreenY;
    camY = started ? camY + (camTarget - camY) * 0.08 : camTarget;
    started = true;

    applyShake(now);
    draw(now);
    requestAnimationFrame(frame);
  }

  // ---------------- scroll input (the page itself never scrolls, so there is no end) ----------------
  function move(d) { target = Math.max(0, target + d * SPEED); }

  window.addEventListener('wheel', function (e) {
    e.preventDefault();
    move(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1));
  }, { passive: false });

  var ty = null;
  window.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (ty === null) return;
    var y = e.touches[0].clientY; move((ty - y) * 1.4); ty = y;
  }, { passive: true });
  window.addEventListener('touchend', function () { ty = null; });

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowDown') move(90);
    else if (k === 'ArrowUp') move(-90);
    else if (k === 'PageDown' || k === ' ') move(H * 0.8);
    else if (k === 'PageUp') move(-H * 0.8);
    else return;
    e.preventDefault();
  });

  window.addEventListener('resize', resize);
  resize();
  gx = W / 2; gy = 0; PX.push(gx / W); PY.push(gy);     // start of the line
  requestAnimationFrame(frame);
})();
