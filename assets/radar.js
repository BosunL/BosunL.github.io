// The radar game on the SAURS page. It runs in two places: the "Try it yourself" section and the 3D model (saurs-3d.js).
export const FONT = {                                       // 5 rows per letter, each row's 5 pixels stored as bits
  0: [31, 17, 17, 17, 31], 1: [4, 4, 4, 4, 4], 2: [31, 1, 31, 16, 31], 3: [31, 1, 31, 1, 31], 4: [17, 17, 31, 1, 1], 5: [31, 16, 31, 1, 31], 6: [31, 16, 31, 17, 31], 7: [31, 1, 1, 1, 1], 8: [31, 17, 31, 17, 31], 9: [31, 17, 31, 1, 31], c: [0, 31, 16, 16, 31], m: [0, 31, 21, 21, 21], D: [30, 17, 17, 17, 30], E: [31, 16, 30, 16, 31], G: [31, 16, 19, 17, 31], ':': [0, 4, 0, 4, 0], '+': [4, 4, 31, 4, 4], ' ': [0, 0, 0, 0, 0] };

// Playable radar: one reading every 2 degrees, same angles, distance formula, and dot rules as SAURS.ino
let parts = '';
export function radar(box) {
  if (box.firstElementChild) parts = box.innerHTML; else box.innerHTML = parts;   // the page holds the markup once; the copy in the 3D model borrows it
  const screen = box.querySelector('.screen'), canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
  const lcd = box.querySelector('.lcd'), math = box.querySelector('.math'), btn = a => box.querySelector(`[data-act="${a}"]`);
  const W = 224, H = 118, BASE = 110, MAX = 100, SIZE = 7, STEP_MS = 45;   // the screen in cm; the sensor sits at (0, 0), bottom center
  const START = [[-52, 46], [14, 66], [48, 24]], LIMIT = 6;
  let objs = [], dots = [], angle = 180, dir = -2, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = false, held = false, frame = 0, last = 0;

  // Distance to the closest object straight ahead, or null if nothing is within 100 cm
  const ping = deg => {
    const a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a); let best = null;
    objs.forEach(o => {
      const along = o.x * ux + o.y * uy, off2 = o.x * o.x + o.y * o.y - along * along;
      if (along <= 0 || off2 > SIZE * SIZE) return;
      const d = along - Math.sqrt(SIZE * SIZE - off2);
      if (d < MAX && (best === null || d < best)) best = d;
    });
    return best;
  };
  const read = () => {
    const gap = ping(angle), us = gap === null ? 0 : Math.floor(2 * gap / 0.034);   // the echo time pulseIn() would report
    const d = gap === null ? null : Math.trunc(us * 0.034 / 2);                      // calculateDistance() drops the decimals too
    dots.push({ a: angle, d });
    lcd.innerHTML = [`Angle: ${angle} deg`, d === null ? 'Dist:  100+ cm' : `Dist:  ${d} cm`].map(t => [...t.padEnd(16)].map(c => `<i>${c}</i>`).join('')).join('');   // 16 boxes per line, like the real LCD
    if (d !== null) {
      math.innerHTML = `Last echo: <b>${us.toLocaleString('en-US')} µs</b> there and back<br><b>${us.toLocaleString('en-US')}</b> × 0.034 ÷ 2 = <b>${d} cm</b>`;
    }
  };
  // Sweeps 180 down to 6, then 1 up to 175, clearing the screen each time
  const step = () => {
    angle += dir;
    if (dir < 0 && angle <= 4) { angle = 1; dir = 2; dots = []; }
    else if (dir > 0 && angle >= 176) { angle = 180; dir = -2; dots = []; }
    read();
  };
  // Drawn pixel by pixel in the same colors and letters as the radar screen on the model
  let G = 1.15, K = 1, edge = 0;                                                  // pixels per cm (1.15 in SAURS.ino), how big each pixel is, and how many cm are hidden at each side while the game opens
  const draw = () => {
    const cx = Math.round(W / 2 * G), by = Math.round(BASE * G), dot = (x, y, s = 1) => ctx.fillRect(Math.round(x) * K, Math.round(y) * K, s * K, s * K);
    const at = (deg, d) => [cx + d * G * Math.cos(deg * Math.PI / 180), by - d * G * Math.sin(deg * Math.PI / 180)];
    const line = (x0, y0, x1, y1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); };
    const words = (text, x, y, color) => { ctx.fillStyle = '#02081c'; ctx.fillRect((x - 1) * K, (y - 1) * K, (text.length * 6 + 1) * K, 7 * K); ctx.fillStyle = color; [...text].forEach((ch, i) => FONT[ch].forEach((row, v) => { for (let h = 0; h < 5; h++) if (row >> (4 - h) & 1) dot(x + i * 6 + h, y + v); })); };
    ctx.fillStyle = '#02081c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f7048'; [25, 50, 75, 100].forEach(r => { for (let a = 0; a <= 180; a += 45 / (r * G)) dot(...at(a, r)); }); line(cx - 105 * G, by, cx + 105 * G, by);
    ctx.fillStyle = '#008c28'; if (angle - dir >= 0 && angle - dir <= 180) line(cx, by, ...at(angle - dir, MAX));   // the last position, dimmer
    ctx.fillStyle = '#14ff50'; line(cx, by, ...at(angle, MAX));
    [25, 50, 75, 100].forEach(r => { const t = r + 'cm'; words(t, cx - 10, by - Math.round({ 25: 35, 50: 64, 75: 92, 100: 109 }[r] * G / 1.15), '#00c83c'); });   // where SAURS.ino puts them
    objs.forEach(o => {                                                 // blocky circles
      const x = Math.round(cx + o.x * G), y = Math.round(by - o.y * G), R = SIZE * G, on = o.el.matches('.held, :hover'), ring = o.el.matches(':focus-visible') ? R + 3 : 0, far = Math.ceil(ring || R);
      for (let v = -far; v <= far; v++) for (let h = -far; h <= far; h++) { const q = Math.hypot(h, v);
        if (ring && q <= ring + .2 && q > ring - 1) { ctx.fillStyle = '#ff8a1f'; dot(x + h, y + v); }   // picked with the keyboard
        if (q > R + .2) continue; ctx.fillStyle = q > R - 1 ? (on ? '#ff8a1f' : '#f3ebdd') : on ? '#5a3410' : '#1c2740'; dot(x + h, y + v); }
    });
    dots.forEach(p => { ctx.fillStyle = p.d === null ? '#ffe23c' : '#ff3b30'; const [x, y] = at(p.a, p.d === null ? MAX : p.d); dot(x - 1, y - 1, 2); });
    const now = dots[dots.length - 1], cm = (now && now.d !== null ? now.d : '100+') + 'cm', low = G < 1 ? 3 : Math.round(H * G) - 7;   // in the top corners on phones, where there's no room below
    const side = Math.round(edge * G); words('DEG: ' + angle, 3 + side, low, '#6474ff'); words(cm, Math.round(W * G) - cm.length * 6 - 2 - side, low, '#6474ff');
  };
  const loop = t => {
    frame = 0; if (!playing || !seen || held) return;
    if (t - last > 300) last = t - STEP_MS;                             // don't rush to catch up after a break
    let moved = false;
    while (t - last >= STEP_MS) { last += STEP_MS; step(); moved = true; }
    if (moved) draw();
    frame = requestAnimationFrame(loop);
  };
  const run = () => { btn('play').textContent = playing ? 'pause' : 'play'; if (playing && seen && !held && !frame) frame = requestAnimationFrame(loop); };

  // Each object is a real button, so it works with a mouse, a finger, or the arrow keys
  const place = (o, x, y) => {
    y = Math.max(0, y);
    const r = Math.hypot(x, y) || 1, keep = Math.min(Math.max(r, 16), 104) / r;   // stay off the sensor and on the screen
    o.x = x * keep; o.y = r === 1 && !x ? 16 : y * keep;
    o.el.style.left = (W / 2 + o.x) / W * 100 + '%'; o.el.style.top = (BASE - o.y) / H * 100 + '%';
    o.el.setAttribute('aria-label', `Object ${objs.indexOf(o) + 1}: ${Math.round(Math.hypot(o.x, o.y))} cm away at ${Math.round(Math.atan2(o.y, o.x) * 180 / Math.PI)} degrees. Move with the arrow keys.`);
  };
  const limits = () => { btn('add').disabled = objs.length >= LIMIT; btn('remove').disabled = !objs.length; };
  const add = (x, y) => {
    const o = { el: document.createElement('button') }; let grab = null;
    o.el.type = 'button'; o.el.className = 'obj'; objs.push(o); screen.appendChild(o.el); place(o, x, y); limits();
    const at = e => { const b = screen.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W - W / 2, BASE - (e.clientY - b.top) / b.height * H]; };
    o.el.addEventListener('pointerdown', e => { if (e.button) return; const [px, py] = at(e); grab = [o.x - px, o.y - py]; o.el.setPointerCapture(e.pointerId); o.el.classList.add('held'); });
    o.el.addEventListener('pointermove', e => { if (grab) { const [px, py] = at(e); place(o, px + grab[0], py + grab[1]); draw(); } });
    ['pointerenter', 'pointerleave', 'focus', 'blur'].forEach(n => o.el.addEventListener(n, draw));
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => o.el.addEventListener(n, () => { grab = null; o.el.classList.remove('held'); draw(); }));
    o.el.addEventListener('keydown', e => {
      const m = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
      if (m) { e.preventDefault(); place(o, o.x + m[0], o.y + m[1]); draw(); }
    });
  };
  const reset = () => { objs.forEach(o => o.el.remove()); objs = []; START.forEach(p => add(...p)); angle = 180; dir = -2; dots = []; math.textContent = 'Waiting for the first echo…'; read(); draw(); };
  const spots = [[-20, 30], [70, 55], [-78, 18], [0, 88], [-40, 80], [32, 46]];
  btn('add').addEventListener('click', () => { const free = spots.find(([x, y]) => objs.every(o => Math.hypot(o.x - x, o.y - y) > 2 * SIZE)) || spots[0]; add(...free); draw(); });
  btn('remove').addEventListener('click', () => { const o = objs.pop(); if (o) o.el.remove(); limits(); draw(); });
  btn('reset').addEventListener('click', reset);
  btn('play').addEventListener('click', () => { playing = !playing; run(); });
  new ResizeObserver(() => { const w = screen.clientWidth; G = w < 520 ? .75 : 1.15; K = Math.max(1, Math.round(w * devicePixelRatio / (W * G))); canvas.width = Math.round(W * G) * K; canvas.height = Math.round(H * G) * K; draw(); }).observe(screen);   // bigger pixels on phones, so the letters stay readable
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; run(); }).observe(screen);   // rests while off screen
  reset();
  // The 3D model hands its sweep to the game when it opens, and takes the sweep and objects back afterward
  return {
    get: () => ({ objs: objs.map(o => [o.x, o.y]), angle, dir, dots }),
    follow: s => { angle = s.angle; dir = s.dir; dots = s.dots.slice(0, -1); read(); draw(); },
    trim: cm => { edge = cm; draw(); },
    hold: on => { held = on; run(); },
  };
}
