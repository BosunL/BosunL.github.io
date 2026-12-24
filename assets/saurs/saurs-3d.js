// The 3D model of SAURS. Built with three.js (the three folder here), and loaded only when a visitor scrolls near it.
import * as THREE from 'three';
import { OrbitControls } from './three/OrbitControls.js';
import { RoundedBoxGeometry } from './three/RoundedBoxGeometry.js';
import { FONT, radar } from './radar.js';

const $ = id => document.getElementById('s3-' + id), root = document.querySelector('.s3'), V = (x, y, z) => new THREE.Vector3(x, y, z), rad = d => d * Math.PI / 180;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- What each part is ----------
   move: how far it travels (cm) when taken apart. when: its turn, 0 = first off. from: the side the camera looks from. */
const PARTS = [
  { id: 'sensor', name: 'Ultrasonic sensor', move: [0, 10.7, -3.4], when: .42, from: [.2, .32, -1],
    text: 'The eyes. One metal can sends out a burst of sound too high to hear, and the other listens for the echo. The longer the echo takes, the farther away the object is.',
    facts: [['Model', 'HC-SR04']] },
  { id: 'mount', name: 'Sensor mount', move: [0, 7.4, 0], when: .46, from: [.7, .4, 1],
    text: 'A black acrylic bracket that holds the sensor upright. The servo’s white horn is screwed to its foot, so the sensor turns wherever the servo points.',
    facts: [['Turns', '180°'], ['Material', 'acrylic']] },
  { id: 'servo', name: 'Servo', move: [0, 4.2, 0], when: .5, from: [1, .35, .8],
    text: 'The muscle. It turns the sensor 2° at a time, waits for a reading, then moves on. It sweeps one way, clears the screen, and sweeps back.',
    facts: [['Step', '2° per reading']] },
  { id: 'tower', name: 'Tower', move: [0, .9, -1.5], when: .55, from: [1, .45, .9],
    text: 'An acrylic platform on four brass standoffs. It lifts the sensor up behind the screens and leaves room underneath for the servo to hang.',
    facts: [['Holds', 'servo and sensor']] },
  { id: 'tft', name: 'Radar screen', move: [0, 6.6, 8.6], when: .1, from: [.15, .45, 1],
    text: 'Draws the radar map: range rings, a green sweep line, and a red dot for every object within 100 cm. Nothing in range leaves a yellow dot at the edge. The circles show where our pretend objects are; the real screen draws only the dots.',
    facts: [['Model', 'ST7735, 1.8", 128×160'], ['Talks over', 'SPI']] },
  { id: 'frame', name: 'Display frame', move: [0, 4.6, 4.4], when: .2, from: [.75, .4, 1],
    text: 'Two side panels and a tilted front panel that lock together with tabs. The tilt points the radar screen up at you. Most of the wires are tucked behind it.',
    facts: [['Material', 'black acrylic']] },
  { id: 'lcd', name: 'LCD readout', move: [0, -.4, 10.6], when: 0, from: [.2, .3, 1],
    text: 'Shows the exact angle and distance as numbers, so you don’t have to guess them from the dots. We added it late, and the frame had no spot for it.',
    facts: [['Size', '16 characters × 2 lines'], ['Talks over', 'I2C, address 0x27']] },
  { id: 'pack', name: 'I2C backpack', move: [0, -.4, 7.6], when: .05, from: [-.5, .5, -1],
    text: 'A small board on the back of the LCD that cuts its wiring down to four wires. The blue knob sets the contrast. Ours came turned all the way down, so the LCD lit up but looked blank until we found it.',
    facts: [['Talks over', 'I2C']] },
  { id: 'card', name: 'Cardboard bracket', move: [0, -.4, 4.4], when: .08, from: [.8, .5, 1],
    text: 'The frame had no spot for a second screen. We cut cardboard to shape and hot-glued it to the frame, which put the LCD at the right height and left room for the wires.',
    facts: [['Material', 'cardboard and hot glue']] },
  { id: 'shield', name: 'Sensor shield', move: [0, 4.1, 0], when: .34, from: [.35, 1, .8],
    text: 'Plugs into the top of the Arduino and gives every pin its own power and ground beside it, so each module connects straight to the board without a breadboard.',
    facts: [['Model', 'Sensor Shield V5'], ['Each pin', 'ground, power, signal']] },
  { id: 'uno', name: 'Arduino Uno', move: [0, 1.3, 0], when: .4, from: [-.6, .75, .8],
    text: 'The brain. It turns the servo, times each echo, works out the distance, and updates both screens. It runs our program, SAURS.ino.',
    facts: [['Distance', 'echo µs × 0.034 ÷ 2'], ['Power', 'USB cable']] },
  { id: 'base', name: 'Base plate', move: [0, -.8, 0], when: .55, from: [.7, .8, 1],
    text: 'One long sheet of black acrylic that everything stands on: the Arduino and screens in front, and the sensor tower behind.',
    facts: [['Material', 'black acrylic']] },
  { id: 'wires', name: 'Wires', move: [0, 0, 0], when: 0, from: [1, .6, .9],
    text: 'More than 20 wires meet within a few inches, and nearly all of them end at the sensor shield. Zip ties kept them from pulling loose. Pick one below to follow it. The colors are close, not exact.',
    facts: [] },
];
const P = {}; PARTS.forEach((p, i) => { p.n = i + 1; p.group = new THREE.Group(); p.dim = 1; P[p.id] = p; });

/* ---------- Scene ---------- */
const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch (e) { $('fail').textContent = 'This browser can’t show 3D. The diagram above shows how the parts connect.'; root.classList.add('off'); throw e; }
$('fail').remove(); const pad = radar(root.querySelector('[data-radar]'));
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 300);
/* A small photo studio for the shiny parts to reflect: dark walls, a big soft light overhead, and strips at the sides */
{ const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128), f = v => { v = Math.min(v, 127 - v) / 44; v = Math.min(1, v); return v * v * (3 - 2 * v); }; for (let i = 0; i < 16384; i++) d.data.set([255, 255, 255, 255 * f(i % 128) * f(i >> 7)], i * 4); x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();   // lights with feathered edges
  const studio = new THREE.Scene(), panel = (w, h, k, x, y, z, tint = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide, map: soft, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 256); [[0, '#a2a3a5'], [.3, '#77787b'], [.44, '#3b3c3f'], [.505, '#1b1b1c'], [.53, '#5e5b57'], [.7, '#8f8a83'], [1, '#a8a39b']].forEach(p => l.addColorStop(...p)); x.fillStyle = l; x.fillRect(0, 0, 4, 256); const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace;
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
  panel(14, 8, 5, 0, 9, 2); panel(5, 12, 5, -9, 3, 5, 0xeaf2ff); panel(5, 11, 3.4, 9.5, 2.5, -1, 0xffe6c8); panel(3.4, 11, 2.4, 5.2, 4.4, 9.6); panel(5, 1.6, 2.4, -5, 7, 8); panel(10, 4, 1.3, 0, 4, -10, 0xdfe9ff);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio, .012).texture; scene.environmentIntensity = 1; }
const sun = new THREE.DirectionalLight(0xfff9f0, 2.0); sun.position.set(-13, 30, 17); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -16, near: 5, far: 80 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02; sun.shadow.radius = 5;
const rim = new THREE.DirectionalLight(0xffc48f, .7); rim.position.set(24, 9, -8);
scene.add(sun, rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShadowMaterial({ opacity: .5 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -.45; floor.receiveShadow = true; scene.add(floor);

/* Every part is made of hundreds of small pieces. Joining the ones that share a material keeps it quick to draw. */
function bake(root) {
  const sets = new Map(), kids = [], from = new THREE.Matrix4(), m = new THREE.Matrix4(); root.updateWorldMatrix(true, true); from.copy(root.matrixWorld).invert();
  const visit = o => { if (o !== root && o.userData.keep) return kids.push(o); [...o.children].forEach(visit); if (o !== root && o.isMesh) { const key = o.material.uuid + o.castShadow; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(o); } };
  visit(root);
  for (const list of sets.values()) { const geo = fuse(list.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m.multiplyMatrices(from, o.matrixWorld)))), one = new THREE.Mesh(geo, list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = true; list.forEach(o => o.removeFromParent()); root.add(one); }
  kids.forEach(bake);
}

/* The glossy base plate mirrors what stands on it: the scene is drawn once more from below, then laid over the plate */
const below = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), low = new THREE.PerspectiveCamera(), shine = { map: { value: below.texture }, to: { value: new THREE.Matrix4() }, k: { value: 0 } };
function polish(mat) {
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { mirrorMap: shine.map, mirrorTo: shine.to, mirrorK: shine.k });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirrorTo; varying vec4 vMirror; varying float vTop;').replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = mirrorTo * modelMatrix * vec4(transformed, 1.); vTop = step(.9, normal.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mirrorMap; uniform float mirrorK; varying vec4 vMirror; varying float vTop;')
      .replace('#include <opaque_fragment>', 'if (vTop > .5) { vec4 seen = texture2D(mirrorMap, vMirror.xy / vMirror.w); float f = .17 + .83 * pow(1. - saturate(dot(geometryViewDir, geometryNormal)), 4.); outgoingLight = mix(outgoingLight, outgoingLight * .45, seen.a * mirrorK) + min(seen.rgb, vec3(1.4)) * f * mirrorK; }\n#include <opaque_fragment>'); };
  mat.needsUpdate = true;
}
const eye = new THREE.Vector3(), aimAt = new THREE.Vector3();
function reflect() {
  const y = P.base.group.position.y, base = P.base.group; shine.k.value = camera.position.y > y + .5 ? P.base.dim * P.tower.dim : 0; if (shine.k.value < .1) return;
  const w = Math.min(1100, canvas.width * .8 | 0), h = Math.max(1, w / camera.aspect | 0); if (below.width !== w || below.height !== h) below.setSize(w, h);
  eye.copy(camera.position); aimAt.set(0, 0, -1).applyQuaternion(camera.quaternion).add(eye); eye.y = 2 * y - eye.y; aimAt.y = 2 * y - aimAt.y;
  low.up.set(0, 1, 0).applyQuaternion(camera.quaternion); low.up.y *= -1; low.position.copy(eye); low.lookAt(aimAt); low.fov = camera.fov * 1.2; low.aspect = camera.aspect; low.near = 1; low.far = 200; low.updateProjectionMatrix(); low.updateMatrixWorld();
  shine.to.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(low.projectionMatrix).multiply(low.matrixWorldInverse);
  const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; base.visible = floor.visible = false; renderer.setRenderTarget(below); renderer.clear(); renderer.render(scene, low); renderer.setRenderTarget(null); base.visible = floor.visible = true; renderer.shadowMap.autoUpdate = auto;
}

/* ---------- Materials and small builders (all sizes in cm) ----------
   Boards are built lying flat: x to the right, z toward the viewer, and the top of the board at y = 0. stand() stands them up. */
const M = (color, rough = .55, metal = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
const gloss = more => new THREE.MeshPhysicalMaterial({ roughness: .25, clearcoat: 1, clearcoatRoughness: .06, ...more });
const acrylic = gloss({ color: 0x060607, roughness: .09, ior: 1.8, clearcoatRoughness: .02 }), sheet = acrylic.clone(); sheet.name = 'sheet';   // sheet: the base plate, which also mirrors what stands on it
const brass = M(0xd9bd84, .24, 1), steel = M(0xc9cbce, .17, 1), tin = M(0xc8c8c6, .27, 1), leg = M(0xb4b7ba, .32, 1), gold = M(0xe6c26a, .3, 1), dark = M(0x050505, .85);
const black = M(0x121213, .52), epoxy = M(0x19191b, .62), white = M(0xf1efe9, .42), edgeBlue = M(0x9fb3bd, .7), edgeGreen = M(0xb9c8a8, .7), edgeRed = M(0xc9a49a, .7), edgeBlack = M(0x3a3a34, .7);
const servoBlue = gloss({ color: 0x0f3bd6, roughness: .2, transparent: true, opacity: .84 }), clearBlue = gloss({ color: 0x2f86e6, roughness: .12, transparent: true, opacity: .55 });
const lamp = (color, k = 2.2) => M(color, .4, 0, { emissive: color, emissiveIntensity: k });

const vec = p => new THREE.Vector2(...p), poly = pts => new THREE.Shape(pts.map(vec)), cut = pts => new THREE.Path(pts.map(vec));
const rrect = (w, h, r, x = 0, y = 0, T = THREE.Shape) => { const s = new T(), a = w / 2, b = h / 2, H = Math.PI / 2; s.absarc(x + a - r, y + b - r, r, 0, H); s.absarc(x - a + r, y + b - r, r, H, 2 * H); s.absarc(x - a + r, y - b + r, r, 2 * H, 3 * H); s.absarc(x + a - r, y - b + r, r, 3 * H, 4 * H); s.closePath(); return s; };
const disc = (r, x = 0, y = 0, T = THREE.Shape) => { const s = new T(); s.absarc(x, y, r, 0, Math.PI * 2); return s; };
const drill = (s, ...paths) => { s.holes.push(...paths); return s; };
const slab = (shape, t, b = .015, seg = 1, curve = 10) => new THREE.ExtrudeGeometry(shape, { depth: t - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve }).translate(0, 0, b - t / 2);   // a flat piece with softened edges, centered on z
const lie = g => g.rotateX(-Math.PI / 2);          // from facing the viewer to lying flat
const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
const fuse = list => {                               // several shapes into one
  const parts = list.map(g => g.index ? g.toNonIndexed() : g), out = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(parts.reduce((s, g) => s + g.attributes.position.count * n, 0)); let o = 0; parts.forEach(g => { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(a, n)); }
  return out;
};
const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
const box = (to, w, h, d, mat, x, y, z, r = 0) => add(to, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cyl = (to, r, h, mat, x, y, z, axis = 'y', seg = 28) => { const m = add(to, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z); if (axis === 'z') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.z = Math.PI / 2; return m; };
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(vec), seg);
const many = (to, geo, mat, spots) => spots.forEach(([x, y, z, turn = 0]) => { add(to, geo, mat, x, y, z).rotation.y = turn; });
const put = (to, x, y, z, turn = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; to.add(g); return g; };
const stand = (to, x, y, z, up, front) => { const g = put(to, x, y, z), Y = V(...up), Z = V(...front); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)); return g; };
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const luck = seed => () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };   // the same "random" every time

/* ---------- Printed boards: color, and which spots are shiny metal ---------- */
const DPI = matchMedia('(pointer: coarse)').matches ? 120 : 190, FACE = 'Arial, Helvetica, sans-serif';
class Art {
  constructor(w, h, base, rough = .36) {
    this.w = w; this.h = h; [this.x, this.m] = [1, .5].map(k => { const c = document.createElement('canvas'); c.width = w * DPI * k; c.height = h * DPI * k; const x = c.getContext('2d'); x.scale(DPI * k, DPI * k); x.translate(w / 2, h / 2); x.lineJoin = x.lineCap = 'round'; return x; });
    this.x.fillStyle = base; this.m.fillStyle = `rgb(0,${rough * 255 | 0},0)`; [this.x, this.m].forEach(x => x.fillRect(-w / 2, -h / 2, w, h));
  }
  metal(draw, color = '#d6d3c8', rough = .28) { [[this.x, color], [this.m, `rgb(0,${rough * 255 | 0},255)`]].forEach(([x, c]) => { x.fillStyle = x.strokeStyle = c; draw(x); }); return this; }
  ink(draw, color = '#eef2f4') { [[this.x, color], [this.m, 'rgb(0,150,0)']].forEach(([x, c]) => { x.fillStyle = x.strokeStyle = c; draw(x); }); return this; }
  pad(x, z, w = .16, h = w) { return this.metal(c => c.fillRect(x - w / 2, z - h / 2, w, h)); }
  ring(x, z, r = .09, hole = .045, color) { this.metal(c => { c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); }, color); this.x.fillStyle = '#0a0b0c'; this.x.beginPath(); this.x.arc(x, z, hole, 0, 7); this.x.fill(); return this; }
  line(pts, w = .022, color) { return this.ink(c => { c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }, color); }
  frame(x, z, w, h, t = .022) { return this.line([[x - w / 2, z - h / 2], [x + w / 2, z - h / 2], [x + w / 2, z + h / 2], [x - w / 2, z + h / 2], [x - w / 2, z - h / 2]], t); }
  text(t, x, z, s = .17, turn = 0, align = 'center', weight = 600) { return this.ink(c => { c.save(); c.translate(x, z); c.rotate(turn * Math.PI / 180); c.font = `${weight} ${s}px ${FACE}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); }); }
  traces(n, seed, color, via = color) {              // copper under the paint: bundles that run straight, turn 45°, and end in a via
    const R = luck(seed), { w, h } = this, x = this.x;
    for (let i = 0; i < n; i++) {
      const k = 1 + Math.floor(R() * 5), up = R() < .4, s = R() < .5 ? 1 : -1, t = R() < .5 ? 1 : -1, a = .3 + R() * w * .28, b = .15 + R() * .7, c = .3 + R() * w * .22, ox = (R() - .5) * w, oz = (R() - .5) * h;
      for (let j = 0; j < k; j++) { const d = j * .085, P = (u, v) => up ? [ox + v, oz + u] : [ox + u, oz + v], pts = [P(0, d), P(s * (a + d * .41 * -s * t), d), P(s * (a + b), d + t * b), P(s * (a + b + c), d + t * b)];
        x.strokeStyle = color; x.lineWidth = .036; x.beginPath(); pts.forEach((p, q) => q ? x.lineTo(...p) : x.moveTo(...p)); x.stroke();
        for (const p of [pts[0], pts[3]]) { x.fillStyle = via; x.beginPath(); x.arc(...p, .045, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(...p, .018, 0, 7); x.fill(); } }
    } return this;
  }
  done() {
    const [map, orm] = [this.x, this.m].map(x => { const t = new THREE.CanvasTexture(x.canvas); t.anisotropy = 8; return t; }); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, clearcoat: .35, clearcoatRoughness: .3 });
  }
}
const board = (to, w, h, shape, top, under, rim, t = .16) => {   // shape: seen from above, with y pointing away from the viewer
  add(to, lie(slab(shape, t, 0)).translate(0, -t / 2, 0), rim);
  const skin = (flip, mat, y) => { const g = new THREE.ShapeGeometry(shape, 12), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (flip ? -p.getX(i) : p.getX(i)) / w + .5, p.getY(i) / h + .5); if (flip) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; g.computeVertexNormals(); } add(to, lie(g), mat, 0, y, 0).castShadow = false; };
  if (top) skin(false, top.done(), .003); if (under) skin(true, under.done(), -t - .003);
};
/* All the small printing on parts shares one sheet */
const inkC = document.createElement('canvas'); inkC.width = 2048; inkC.height = 1024; const ix = inkC.getContext('2d'), INK = 170, spot = { x: 2, y: 2, h: 0 };
const inkT = new THREE.CanvasTexture(inkC); inkT.colorSpace = THREE.SRGBColorSpace; inkT.anisotropy = 8;
const inkMat = new THREE.MeshStandardMaterial({ map: inkT, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
const print = (to, w, h, draw, x, y, z, turn = 0) => {
  const a = Math.ceil(w * INK), b = Math.ceil(h * INK); if (spot.x + a > 2046) { spot.x = 2; spot.y += spot.h + 3; spot.h = 0; } const px = spot.x, py = spot.y; spot.x += a + 3; spot.h = Math.max(spot.h, b);
  ix.save(); ix.translate(px, py); ix.beginPath(); ix.rect(0, 0, a, b); ix.clip(); ix.scale(INK, INK); ix.translate(w / 2, h / 2); ix.textAlign = 'center'; ix.textBaseline = 'middle'; draw(ix); ix.restore();
  const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (px + u.getX(i) * a) / 2048, 1 - (py + (1 - u.getY(i)) * b) / 1024);
  const m = add(to, lie(g), inkMat, x, y, z); m.rotation.y = turn; m.castShadow = false; return m;
};
const type = (lines, s = .13, color = '#a9abad', gap = 1.25) => c => { c.fillStyle = color; c.font = `600 ${s}px ${FACE}`; lines.forEach((t, i) => c.fillText(t, 0, (i - (lines.length - 1) / 2) * s * gap)); };

/* ---------- Hardware ---------- */
const plus = (a, l) => cut([[a, a], [a, l], [-a, l], [-a, a], [-l, a], [-l, -a], [-a, -a], [-a, -l], [a, -l], [a, -a], [l, -a], [l, a]]);
const headGeo = fuse([lathe([[.275, 0], [.28, .035], [.268, .08], [.235, .118], [.19, .14]], 28), lie(slab(drill(disc(.192), plus(.034, .14)), .085, 0)).translate(0, .0975, 0)]), headDark = new THREE.CircleGeometry(.17, 20).rotateX(-Math.PI / 2).translate(0, .06, 0);
const thread = L => lathe([[0, -L], ...row(Math.round(L / .025) + 1, i => [i % 2 ? .15 : .128, i * .025 - L])], 14);
const screw = (to, x, y, z, up = [0, 1, 0], L = .5, s = 1) => {   // a Phillips pan-head screw
  const g = stand(to, x, y, z, up, up[1] ? [0, 0, 1] : [0, 1, 0]); add(g, headGeo, steel).rotation.y = x * 7 + z * 3; add(g, headDark, dark); if (L) add(g, thread(L), steel); g.scale.setScalar(s); return g; };
const hex = r => poly(row(6, i => [r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3)]));
const nut = (to, x, y, z, up = [0, 1, 0]) => { const g = stand(to, x, y, z, up, up[1] ? [0, 0, 1] : [0, 1, 0]); add(g, lie(slab(drill(hex(.3), disc(.14, 0, 0, THREE.Path)), .24, .025)), steel); return g; };
const standoff = (to, x, z, y, h) => { add(to, lie(slab(drill(hex(.29), disc(.15, 0, 0, THREE.Path)), h, .03)), brass, x, y + h / 2, z).rotation.y = .26; };

/* ---------- Parts that sit on a board ---------- */
const pinGeo = (L, r = .046) => flat(fuse([new THREE.CylinderGeometry(r, r, L - .1, 4).translate(0, (L - .1) / 2, 0), new THREE.CylinderGeometry(r * .45, r, .1, 4).translate(0, L - .05, 0)]).rotateY(Math.PI / 4)), pin85 = pinGeo(.85), pinDown = pinGeo(.75).rotateX(Math.PI);
const collar = lie(slab(poly([[-.127, -.07], [-.07, -.125], [.07, -.125], [.127, -.07], [.127, .07], [.07, .125], [-.07, .125], [-.127, .07]]), .25, .012)).translate(0, .125, 0);
const male = (to, spots, y = 0) => { many(to, collar, black, spots.map(([x, z]) => [x, y, z])); many(to, pin85, tin, spots.map(([x, z]) => [x, y, z])); };
const grid = (x, z, nx, nz = 1, p = .254) => row(nx * nz, i => [x + (i % nx) * p, z + Math.floor(i / nx) * p]);
const slotGeo = new THREE.PlaneGeometry(.105, .105).rotateX(-Math.PI / 2), clip = new THREE.BoxGeometry(.03, .02, .07);
const female = (to, x, z, nx, nz = 1, h = .85) => {  // a black socket strip, starting at its first hole
  box(to, nx * .254, h, nz * .254, black, x + (nx - 1) * .127, h / 2, z + (nz - 1) * .127, .02);
  grid(x, z, nx, nz).forEach(([a, b]) => { add(to, slotGeo, dark, a, h + .004, b).castShadow = false; add(to, clip, gold, a - .03, h - .004, b).castShadow = false; });
};
const lead = (() => { const t = .022, p = [[0, .13], [.07, .13], [.1, .1], [.12, .03], [.2, .03], [.2, .03 - t], [.1, .03 - t], [.082, .09], [.06, .13 - t], [0, .13 - t]]; return slab(poly(p), .05, 0).rotateY(-Math.PI / 2); })();   // a bent chip leg, pointing at the viewer
const chip = (to, x, z, w, d, n, text, turn = 0, h = .17, quad = false) => {
  const g = put(to, x, 0, z, turn), p = quad ? .08 : .127, o = quad ? .8 : 1; add(g, lie(slab(rrect(w, d, .02), h, .035)), epoxy, 0, .02 + h / 2, 0);
  const side = (len, a) => row(n, i => { const u = (i - (n - 1) / 2) * p, c = Math.cos(a), s = Math.sin(a); const m = add(g, lead, leg, u * c + len * s, 0, len * c - u * s); m.rotation.y = a; m.scale.x = quad ? .55 : 1; m.scale.y = o; });
  side(d / 2, 0); side(d / 2, Math.PI); if (quad) { side(w / 2, Math.PI / 2); side(w / 2, -Math.PI / 2); }
  print(g, w * .92, d * .92, c => { type(text, Math.min(.12, w / 7))(c); c.strokeStyle = '#77797b'; c.lineWidth = .012; c.beginPath(); c.arc(-w * .38, d * .3, .035, 0, 7); c.stroke(); }, 0, .022 + h, 0);
};
const crystal = (to, x, z, turn = 0, text = '16.000') => { const g = put(to, x, 0, z, turn), s = (w, d) => rrect(w, d, d / 2 - .001); add(g, lie(slab(s(1.1, .46), .05, .01)), steel, 0, .03, 0); add(g, lie(slab(s(1.0, .38), .34, .06, 3)), steel, 0, .22, 0); print(g, .7, .18, type([text], .13, '#6c6f72'), 0, .393, 0); };
const canCap = (to, x, z) => { add(to, lie(slab(poly([[-.33, -.33], [.33, -.33], [.33, .2], [.2, .33], [-.2, .33], [-.33, .2]]), .1, .012)), black, x, .05, z); add(to, lathe([[.3, .1], [.31, .14], [.285, .18], [.285, .2], [.31, .24], [.31, .58], [.29, .62], [0, .62]], 32), steel, x, 0, z); print(to, .58, .58, c => { c.beginPath(); c.arc(0, 0, .28, Math.PI * .62, Math.PI * 1.38); c.fillStyle = '#17181a'; c.fill(); type(['47', '35V', 'VT'], .13, '#33363a', 1.1)(c); }, x, .623, z); };
const small = { r: M(0x1a1b1d, .5), c: M(0xb89468, .6), l: M(0xf4f1df, .4) }, bodyS = new THREE.BoxGeometry(.11, .07, .1), endS = new THREE.BoxGeometry(.045, .075, .105);
const bits = (to, list) => list.forEach(([k, x, z, up]) => { const g = put(to, x, .038, z, up ? Math.PI / 2 : 0); add(g, bodyS, small[k]); add(g, endS, tin, -.075, 0, 0); add(g, endS, tin, .075, 0, 0); });   // the tiny resistors, capacitors, and lights
const button = (to, x, z, cap = black) => { box(to, .6, .3, .6, black, x, .16, z, .02); box(to, .6, .03, .6, steel, x, .325, z); many(to, new THREE.CylinderGeometry(.045, .045, .03, 10), black, [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([a, b]) => [x + a, .35, z + b])); cyl(to, .17, .2, cap, x, .42, z); };
const blob = lathe([[.1, 0], [.094, .02], [.058, .055], [.037, .1], [.033, .19], [.02, .21], [0, .212]], 12);   // solder around a pin
const pluck = (art, spots, color) => spots.forEach(([x, z]) => art.ring(x, z, .095, .05, color));

/* ---------- Base plate ---------- */
const AXIS = -11.33, TILT = rad(22.4), SIDE = 4.25, BEND = 5.67;   // where the servo turns, how far the front panel leans back, and where the side panels stand and bend
{ const g = P.base.group, s = drill(rrect(9.25, 14.6, .06, 0, 7.05), ...[-1, 1].map(k => cut([[k * SIDE - .15, .02], [k * SIDE + .15, .02], [k * SIDE + .15, 1.4], [k * SIDE - .15, 1.4]])));
  add(g, lie(slab(s, .3, .02)), sheet, 0, -.15, 0);
  [-1, 1].forEach(k => { const f = put(g, k * SIDE, 0, -1.85); add(f, thread(.95), steel, 0, .85, 0); screw(f, 0, -.3, 0, [0, -1, 0], 0); });
  [[-2.25, -13.02], [2.25, -13.02], [-2.25, -8.55], [2.25, -8.55], [-1.9, -.27], [3.14, -.83], [3.14, -3.55], [-1.9, -5.01]].forEach(([x, z]) => screw(g, x, -.3, z, [0, -1, 0], 0)); }

/* ---------- Arduino Uno ---------- */
const uD = n => n < 8 ? 2.92 - n * .254 : .73 - (n - 8) * .254, uP = i => -.64 + i * .254, uA = i => 1.65 + i * .254, EDGE = 2.41;   // where its sockets are
{ const g = P.uno.group; g.position.set(0, 1.16, -2.69);
  const s = drill(poly([[-3.43, -2.67], [2.95, -2.67], [3.2, -2.42], [3.2, -1.16], [3.43, -.91], [3.43, 2.1], [3.2, 2.35], [3.2, 2.67], [-3.43, 2.67]]), ...[[-1.9, -2.42], [3.14, -1.86], [3.14, .86], [-1.9, 2.32]].map(([x, y]) => disc(.16, x, y, THREE.Path)));
  const a = new Art(6.86, 5.34, '#08225c').traces(46, 11, '#11347c', '#23509c'), b = new Art(6.86, 5.34, '#08225c').traces(60, 5, '#11347c', '#23509c');
  const socket = [...row(14, i => [uD(i), -EDGE]), ...row(4, i => [-.79 - i * .254, -EDGE]), ...row(8, i => [uP(i), EDGE]), ...row(6, i => [uA(i), EDGE])];
  socket.forEach(([x, z]) => b.ring(-x, z, .1, .04, '#dcdcd6'));
  row(14, i => a.text(String(i), uD(i), -2.12, .15, -90)); ['GND', 'AREF', 'SDA', 'SCL'].forEach((t, i) => a.text(t, -.79 - i * .254, -2.0, .13, -90)); a.text('DIGITAL PWM(~)', 1.05, -1.72, .2).text('TX→', 2.66, -1.78, .12, -90).text('RX←', 2.92, -1.78, .12, -90);
  ['IOREF', 'RES', '3.3V', '5V', 'GND', 'GND', 'VIN'].forEach((t, i) => a.text(t, uP(i + 1), 2.1, .13, -90)); row(6, i => a.text('A' + i, uA(i), 2.13, .14, -90)); a.text('POWER', .5, 1.78, .18).text('ANALOG IN', 2.25, 1.8, .18).line([[-.75, 1.9], [1.2, 1.9]], .02).line([[1.5, 1.92], [3.1, 1.92]], .02);
  a.text('UNO', .95, 1.18, .46, 0, 'center', 700); a.frame(-1.88, -.3, 1.2, .8).frame(1.96, -.17, .56, 1.24).frame(-1.88, -1.17, 1.24, .56);
  [['RX', 'TX', '5V', 'GND'], ['SCL', 'SDA', '5V', 'GND']].forEach((r, i) => r.forEach((t, j) => { a.text(t, 1.86 + j * .3, .62 + i * .24, .1); }));
  a.frame(3.04, -.2, .6, .86).text('ICSP', 3.0, -.72, .13); ['ON', 'R17', 'RX', 'R9', 'L', 'R8', 'TX', 'R16'].forEach((t, i) => a.text(t, -.33, -1.55 + i * .25, .12, 0, 'left'));
  a.text('RESET', -2.72, -1.86, .12).text('X1', -.95, .42, .12).text('C1', -2.6, .35, .1).text('R13', 2.55, -1.1, .1).text('16U2', -1.88, .2, .09);
  a.line([[-3.35, -.45], [-2.65, -.45]], .02).line([[-3.35, 1.3], [-2.4, 1.3]], .02);
  board(g, 6.86, 5.34, s, a, b, edgeBlue);
  { const u = stand(g, -3.4, .56, -1.15, [-1, 0, 0], [0, 0, 1]);                       // USB port: an open metal box with a white tongue. Here y points out of it
    add(u, lie(slab(drill(rrect(1.08, 1.2, .06), rrect(.94, 1.06, .04, 0, 0, THREE.Path)), 1.6, .012)), steel); box(u, .92, .05, 1.04, dark, 0, -.6, 0); box(u, .5, 1.2, .56, white, -.02, -.1, 0, .02); [-.27, .27].forEach(k => [-.13, .13].forEach(q => box(u, .02, .9, .1, gold, k - .02, 0, q))); }
  { box(g, 1.0, 1.08, .9, black, -2.75, .55, 1.92, .03); const j = stand(g, -3.42, .62, 1.92, [-1, 0, 0], [0, 0, 1]); add(j, lie(slab(drill(disc(.45), disc(.31, 0, 0, THREE.Path)), .64, .03, 2, 16)), black); cyl(j, .32, .02, dark, 0, -.3, 0); cyl(j, .1, .5, steel, 0, -.02, 0, 'y', 14); box(g, .2, .5, .04, tin, -2.9, .2, 2.39); }
  female(g, uD(7), -EDGE, 8); female(g, -1.552, -EDGE, 10); female(g, uP(0), EDGE, 8); female(g, uA(0), EDGE, 6); many(g, pinDown.clone().scale(1, .45, 1), tin, socket.map(([x, z]) => [x, -.1, z]));
  chip(g, .81, -.05, .74, .74, 8, ['ATMEGA', '328P', 'U-TH'], 0, .13, true); chip(g, -1.88, -.3, 1.0, .4, 8, ['CH340G'], 0); chip(g, -.95, .95, .5, .4, 4, ['LM358'], 0);
  chip(g, -2.95, .85, .66, .38, 3, ['AMS1117'], Math.PI / 2, .2); box(g, .1, .06, .34, tin, -2.62, .06, .85);
  crystal(g, -1.88, -1.17); crystal(g, 1.96, -.17, Math.PI / 2, '16.00MHz'); canCap(g, -1.88, 1.6); canCap(g, -1.14, 1.6); box(g, .46, .22, .28, epoxy, -1.22, .12, 2.3, .02); box(g, .7, .06, .16, tin, -1.22, .04, 2.3);
  button(g, -2.75, -2.24, M(0xc4242a, .4)); male(g, grid(2.92, -.45, 2, 3));
  bits(g, [...row(8, i => [i % 2 ? 'r' : 'l', -.62, -1.55 + i * .25]), ...row(6, i => [i % 2 ? 'c' : 'r', -2.6 + i * .27, -.72 + (i % 2) * .04, 1]), ['c', 1.5, -.75], ['c', 2.45, -.55, 1], ['c', 2.45, .25, 1], ['c', .1, -.3, 1], ['c', .1, .1, 1], ['r', 1.5, .62], ['r', -2.55, .1, 1], ['c', -2.35, .5], ['c', -1.65, .55], ['r', -.35, .7, 1], ['c', -2.3, 1.15]]);
  box(g, .14, .09, .1, lamp(0x35ff6a), -.62, .06, -1.55);
  [[-1.9, 2.42], [3.14, 1.86], [3.14, -.86], [-1.9, -2.32]].forEach(([x, z]) => { standoff(g, x, z, -1.16, 1.0); if (x < 0) screw(g, x, 0, z, [0, 1, 0], 0, .8); }); }

/* ---------- Sensor Shield V5 ----------
   Every pin number has three pins: G for ground, V for power, S for signal. */
const dPin = n => 2.88 - n * .254 - Math.floor(n / 4) * .16, aPin = n => -.52 + n * .254, ROW = { G: -1.09, V: -.836, S: -.582 }, AROW = { G: .4, V: .654, S: .908 };
{ const g = P.shield.group; g.position.set(0, 2.42, -2.69); const b0 = put(g, .82, 0, 0), W = 5.5;
  const s = drill(poly([[-2.75, -2.67], [2.45, -2.67], [2.6, -2.5], [2.6, -1.3], [2.75, -1.1], [2.75, 1.3], [2.55, 1.5], [2.55, 2.67], [-2.75, 2.67]]), disc(.16, -2.45, 2.36, THREE.Path), disc(.15, 2.3, .98, THREE.Path));
  const a = new Art(W, 5.34, '#071b49').traces(44, 23, '#102f6c', '#1f4588'), b = new Art(W, 5.34, '#071b49').traces(56, 31, '#102f6c', '#1f4588'), X = x => x - .82, T = (t, x, z, ...o) => a.text(t, X(x), z, ...o);
  const ends = [...row(14, i => [uD(i), -EDGE]), ...row(8, i => [uP(i), EDGE]), ...row(6, i => [uA(i), EDGE])]; pluck(a, ends.map(([x, z]) => [X(x), z]), '#e4e2d8'); pluck(b, ends.map(([x, z]) => [-X(x), z]), '#e4e2d8');
  T('LCD-Parallel', .13, -2.22, .15); T('LCD-Serial', 2.2, -2.22, .15); T('Sensor Shield V5.0', 1.2, .02, .27, 0, 'center', 700);
  row(14, i => T(String(i), dPin(i), -.33, .15)); T('GND', dPin(14), -.33, .1); T('AREF', dPin(15), -.33, .1);
  [dPin(15) - .27, dPin(11) - .24, dPin(7) - .22, dPin(3) - .22].forEach(x => ['G', 'V', 'S'].forEach((k, i) => T(k, x, ROW.G + i * .254, .13))); ['G', 'V', 'S'].forEach((k, i) => T(k, -.8, AROW.G + i * .254, .13)); row(6, i => T('A' + i, aPin(i), 1.17, .13));
  a.frame(X(-1.33), .69, .74, .74); T('RESET', -1.33, .22, .15); T('SEL', -1.62, 1.38, .12); T('PWR', -.56, 1.33, .13); T('SD+', -.92, 2.38, .16); T('URF 01+', 1.6, 2.38, .16); T('POWER', .35, 1.72, .14); T('ANALOG IN', 2.2, 1.72, .14); T('COM', 1.12, .37, .14); T('IIC', 1.2, .9, .14); T('TXRX- +', 1.86, .16, .11); T('SCLSDA- +', 1.86, .66, .11); T('Bluetooth', 3.05, 1.3, .12, -90); T('APC220', 2.52, .6, .12, -90); T('VCC', -1.0, 1.85, .11, -90); T('GND', -1.0, 2.35, .11, -90);
  [...row(6, i => [aPin(i), 2.05]), ...row(6, i => [1.6 + i * .254, 2.05])].forEach(([x, z]) => a.ring(X(x), z, .09, .045, '#e4e2d8')); a.frame(X(.115), 2.05, 1.6, .26).frame(X(2.235), 2.05, 1.6, .26);
  board(b0, W, 5.34, s, a, b, edgeBlue);
  many(g, pinDown, tin, ends.map(([x, z]) => [x, -.3, z])); [[uD(7), 8, -EDGE], [uD(13), 6, -EDGE], [uP(0), 8, EDGE], [uA(0), 6, EDGE]].forEach(([x, n, z]) => box(g, n * .254, .25, .25, black, x + (n - 1) * .127, -.285, z, .02));
  many(g, blob, tin, ends.map(([x, z]) => [x, 0, z]));
  const all = row(16, dPin), an = row(6, aPin); male(g, Object.values(ROW).flatMap(z => all.map(x => [x, z]))); male(g, Object.values(AROW).flatMap(z => an.map(x => [x, z])));
  const shroud = (x, z, w, n) => { const f = put(g, x, 0, z); box(f, w, .22, .8, black, 0, .11, 0); [[w, .09, 0, -.36], [.09, .8, -w / 2 + .045, 0], [.09, .8, w / 2 - .045, 0], [w / 2 - .24, .09, -w / 4 - .12, .36], [w / 2 - .24, .09, w / 4 + .12, .36]].forEach(([a, b, c, d]) => box(f, a, .88, b, black, c, .44, d, .015)); many(f, pinGeo(.72), gold, grid(-(n - 1) * .127, -.127, n, 2).map(([a, b]) => [a, .1, b])); };
  shroud(.13, -1.75, 2.6, 8); shroud(2.25, -1.75, 1.36, 4);
  { const f = put(g, -1.46, 0, 2.02), blue = M(0x1b86dc, .38), side = poly([[-.47, 0], [.4, 0], [.4, .52], [.28, .58], [.28, .98], [-.3, .98], [-.3, .62], [-.47, .54]]);      // screw terminal: two poles, wires go in on the left
    add(f, slab(side, 1.02, .015), blue); [-.254, .254].forEach(z => { box(f, .06, .3, .34, dark, -.45, .24, z); box(f, .04, .1, .26, steel, -.43, .2, z); cyl(f, .2, .03, dark, 0, .972, z); cyl(f, .175, .06, steel, 0, .965, z); box(f, .32, .02, .05, dark, 0, .996, z).rotation.y = .7 + z; }); box(f, .72, .02, .03, M(0x125fa3, .5), 0, .985, 0); }
  button(g, -1.33, .69); male(g, grid(-1.58, 1.42, 3)); box(g, .5, .6, .24, black, -1.45, .56, 1.42, .03);
  female(g, 1.4, .4, 4); male(g, grid(1.5, .92, 4)); female(g, 2.78, -.18, 1, 6); male(g, grid(3.2, .2, 1, 4)); male(g, grid(-.62, 2.38, 6)); male(g, grid(2.12, 2.38, 4));
  bits(g, [['l', -1.55, -1.75], ['r', -1.55, -1.55], ['r', -.56, 1.72], ['c', .95, 1.35], ['r', 1.3, 1.35], ['c', 2.55, 1.32]]); box(g, .16, .1, .11, lamp(0xff2a1c, 3), -.56, .07, 1.52); }

/* ---------- Display frame: two side panels that lock into the base, and the tilted front ---------- */
{ const g = P.frame.group, c = Math.cos(TILT), n = Math.sin(TILT), up = (t, d) => [-t * n - d * c, BEND + t * c - d * n];   // t: up the slope. d: in from the front edge
  const s = poly([[0, 0], [0, BEND], up(5.9, 0), up(5.9, 1.9), [-2.57, 6.93], [-2.57, 0], [-2.0, 0], [-2.0, .34], [-2.12, .34], [-2.12, .6], [-2.0, .6], [-2.0, .93], [-1.7, .93], [-1.7, .6], [-1.58, .6], [-1.58, .34], [-1.7, .34], [-1.7, 0], [-1.38, 0], [-1.38, -.28], [-.02, -.28], [-.02, 0]]);
  drill(s, rrect(1.11, 1.38, .16, -.825, 1.77, THREE.Path), ...[1.58, 4.33].map(t => cut([up(t - .5, .26), up(t + .5, .26), up(t + .5, .55), up(t - .5, .55)])));
  P.frame.sides = [-1, 1].map(side => { const m = new THREE.Group(); m.position.x = side * SIDE; m.rotation.y = -Math.PI / 2; m.userData = { side, keep: true }; g.add(m); add(m, slab(s, .3, .02), acrylic);
    const bolt = put(m, -1.85, .47, 0); add(bolt, lie(slab(hex(.27), .23, .02)), steel); return m; });
  const f = P.frame.face = put(g, 0, ...up(2.95, .4).reverse()); f.rotation.x = -TILT;
  const q = poly([[-4.1, -2.95], [4.1, -2.95], [4.1, -1.86], [4.38, -1.86], [4.38, -.88], [4.1, -.88], [4.1, .88], [4.38, .88], [4.38, 1.86], [4.1, 1.86], [4.1, 2.95], [-4.1, 2.95], [-4.1, 1.86], [-4.38, 1.86], [-4.38, .88], [-4.1, .88], [-4.1, -.88], [-4.38, -.88], [-4.38, -1.86], [-4.1, -1.86]]);
  drill(q, cut([[-2.33, -1.74], [2.33, -1.74], [2.33, 1.74], [-2.33, 1.74]]), ...row(8, i => disc(.082, -2.62, .889 - i * .254, THREE.Path)));
  add(f, slab(q, .3, .02), acrylic); }

/* ---------- Screens: the same pixels SAURS.ino draws ---------- */
const PX = 5, tftC = document.createElement('canvas'); tftC.width = 160 * PX; tftC.height = 128 * PX; const tx = tftC.getContext('2d');
const tftT = new THREE.CanvasTexture(tftC); tftT.colorSpace = THREE.SRGBColorSpace; tftT.anisotropy = 8;
const lcdC = document.createElement('canvas'); lcdC.width = 1024; lcdC.height = 256; const lx = lcdC.getContext('2d');
const lcdT = new THREE.CanvasTexture(lcdC); lcdT.colorSpace = THREE.SRGBColorSpace; lcdT.anisotropy = 8;
const glow = map => new THREE.MeshBasicMaterial({ map, toneMapped: false });
const DOTS = { A: 'ehhhvhh', D: 'sihhhis', n: '00mphhh', g: '0fhhf1e', l: 'c44444e', e: '00ehvge', i: '40c444e', s: '00ege1u', t: '88s8896', d: '11djhhf', c: '00egghe', m: '00qllhh', ':': '0cc0cc0',   // the 5 × 7 letters built into the LCD: one base-32 digit per row of dots
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c' };

/* ---------- Radar screen ---------- */
{ const g = P.tft.group; g.position.copy(P.frame.face.position); g.rotation.x = -TILT;
  const pins = row(8, i => [-2.62, -.889 + i * .254]), corner = [[-2.55, 1.41], [2.55, 1.41], [-2.55, -1.41], [2.55, -1.41]], s = drill(rrect(5.75, 3.5, .06), ...corner.map(([x, y]) => disc(.16, x, y, THREE.Path)));
  const a = new Art(5.75, 3.5, '#9a1015').traces(14, 3, '#b01c20', '#c43a3a'), b = new Art(5.75, 3.5, '#9a1015').traces(40, 9, '#b01c20', '#c43a3a');
  corner.forEach(([x, y]) => { a.line(row(25, i => [x + .29 * Math.cos(i * .262), y + .29 * Math.sin(i * .262)]), .025); b.line(row(25, i => [x + .29 * Math.cos(i * .262), y + .29 * Math.sin(i * .262)]), .025); });
  a.frame(-2.62, 0, .27, 2.1).text('J2', -2.62, -1.1, .12); [a.frame(2.62, 0, .27, 1.1), b.frame(-2.62, 0, .27, 1.1)].forEach((p, i) => row(4, k => p.ring(i ? -2.62 : 2.62, -.381 + k * .254, .1, .04, '#e4e2d8'))); pins.forEach(([x, z]) => b.ring(-x, z, .1, .04, '#e4e2d8'));
  ['LED', 'SCK', 'SDA', 'A0', 'RESET', 'CS', 'GND', 'VCC'].forEach((t, i) => b.text(t, 2.4, -.889 + i * .254, .14, 0, 'right')); b.text('1.8 TFT SPI', -.2, 1.52, .19).text('128 × 160', 1.2, -1.52, .15).text('SD_CS', -2.42, -.38, .11, 0, 'left').text('SD_SCK', -2.42, .38, .11, 0, 'left');
  const p = stand(g, 0, 0, -.17, [0, 0, 1], [0, -1, 0]); board(p, 5.75, 3.5, s, a, b, edgeRed); many(p, blob.clone().scale(.8, .8, .8), tin, pins.map(([x, z]) => [x, 0, z]));
  const k = stand(g, 0, 0, -.33, [0, 0, -1], [0, -1, 0]);                                                         // the back: a memory card slot, a chip, and the pins
  add(k, lie(slab(rrect(2.6, 2.7, .08), .26, .03)), steel, -.45, .13, .1); [[-1.2, -.7], [.3, -.7]].forEach(([x, z]) => box(k, .5, .015, .16, dark, x, .262, z)); box(k, 1.5, .015, .04, dark, -.45, .262, .75); print(k, 1.6, .5, type(['micro SD'], .26, '#8b8f93'), -.45, .264, .2);
  chip(k, 1.55, .85, .4, .5, 3, ['662K'], 0, .12); bits(k, [['r', 1.4, -.9], ['r', 1.4, -.6], ['r', 1.4, -.3], ['c', 1.4, 0], ['c', 1.4, .3], ['r', -2.1, -.9, 1], ['c', -2.1, .9, 1]]);
  male(k, pins.map(([x, z]) => [-x, z]));
  corner.forEach(([x, y]) => { screw(g, x, y, .15, [0, 0, 1], 1.05); nut(g, x, y, -.47, [0, 0, 1]); });
  const f = poly([[-2.3, -1.7], [2.3, -1.7], [2.3, 1.7], [-2.3, 1.7], [-2.3, 1.36], [-2.06, 1.36], [-2.06, 1.2], [-1.86, 1.2], [-1.86, 1.52], [2.1, 1.52], [2.1, -1.52], [-1.86, -1.52], [-1.86, -1.2], [-2.06, -1.2], [-2.06, -1.36], [-2.3, -1.36]]); add(g, slab(f, .4, .02), white, 0, 0, .08);
  box(g, 4.5, 3.3, .2, M(0x09090b, .6), 0, 0, -.02); box(g, 4.0, 3.04, .1, gloss({ color: 0x03050b, roughness: .1 }), .1, 0, .235, .02); box(g, .27, 3.0, .02, gloss({ color: 0x123a86, roughness: .12 }), -1.72, 0, .284); box(g, .03, 1.3, .006, M(0x6f8fc4, .3), -1.68, .1, .297);
  add(g, new THREE.PlaneGeometry(3.5, 2.8), glow(tftT), .18, 0, .3).castShadow = false;
  const c = new Art(.62, 1.85, '#c98716', .3); c.x.fillStyle = '#e2a636'; row(13, i => c.x.fillRect(-.3, -.86 + i * .14, .6, .06)); c.x.fillStyle = 'rgba(120,64,0,.35)'; c.x.fillRect(.02, -.92, .03, 1.84); c.x.save(); c.x.rotate(-Math.PI / 2); c.x.fillStyle = '#1b1206'; c.x.font = `600 .24px ${FACE}`; c.x.textAlign = 'center'; c.x.textBaseline = 'middle'; c.x.fillText('DY25-8-8 A', 0, -.08); c.x.restore();
  const bend = new THREE.PlaneGeometry(.62, 1.75, 12, 1), v = bend.attributes.position; for (let i = 0; i < v.count; i++) { const u = v.getX(i) / .62 + .5; v.setZ(i, .3 - .2 * Math.max(0, 1 - u) ** 2.2); } bend.computeVertexNormals(); add(g, bend, c.done(), -2.02, 0, .008); }

/* ---------- LCD, its backpack, and the cardboard ---------- */
{ const g = P.lcd.group; g.position.set(0, 3.12, .98); g.rotation.x = -.1; const p = stand(g, 0, 0, .08, [0, 0, 1], [0, -1, 0]), pins = row(16, i => [-3.3 + i * .254, -1.57]), corner = [[-3.75, -1.55], [3.75, -1.55], [-3.75, 1.55], [3.75, 1.55]];
  const s = drill(rrect(8, 3.6, .04), ...corner.map(([x, z]) => disc(.15, x, -z, THREE.Path))), a = new Art(8, 3.6, '#085a31').traces(26, 17, '#128049', '#1b9158'), b = new Art(8, 3.6, '#085a31').traces(70, 41, '#128049', '#1b9158');
  [a, b].forEach(q => corner.forEach(([x, z]) => q.ring(x, z, .24, .15, '#c9b48c'))); a.x.strokeStyle = '#17935a'; [0, .09, .18].forEach(d => { a.x.lineWidth = .035; a.x.beginPath(); a.x.moveTo(.75, -1.62 + d); a.x.lineTo(3.0 - d * .4, -1.62 + d); a.x.lineTo(3.45 - d, -1.17); a.x.stroke(); });
  ['GND', 'VDD', 'VO', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'BLA', 'BLK'].forEach((t, i) => { a.ring(...pins[i], .11, .04, '#e4e2d8'); a.text(t, pins[i][0], -1.29, t.length > 2 ? .098 : .13); b.ring(-pins[i][0], -1.57, .11, .04, '#e4e2d8'); });
  [[-2.65, -.42], [.34, 1.42], [1.55, 2.54], [-3.66, -3.36], [3.2, 3.5]].forEach(([l, r]) => a.ink(c => c.fillRect(l, -1.16, r - l, .11), '#e9b3a4')); a.line([[-3.7, .3], [-3.7, -1.12], [-3.3, -1.12]], .02).line([[3.55, -.9], [3.55, -1.12], [3.3, -1.12]], .02);
  { const x = a.x, l = x.createRadialGradient(3.85, .22, .05, 3.85, .22, .75); l.addColorStop(0, 'rgba(190,240,255,.95)'); l.addColorStop(.35, 'rgba(90,200,255,.45)'); l.addColorStop(1, 'rgba(60,170,255,0)'); x.fillStyle = l; x.fillRect(3, -.7, 1, 1.9); }
  b.text('1602A', -2.9, -.2, .3).text('QC PASS', -2.7, 1.3, .16); board(p, 8, 3.6, s, a, b, edgeGreen);
  many(p, blob, tin, pins.map(([x, z]) => [x, 0, z])); many(p, pinGeo(.34), tin, pins.map(([x, z]) => [x, 0, z]));
  const ring = drill(rrect(7.12, 2.42, .05), rrect(6.45, 1.64, .06, 0, 0, THREE.Path)), metal = gloss({ color: 0x0b0b0e, roughness: .32, metalness: .3, clearcoat: .6 });
  add(p, lie(slab(ring, .72, .1, 3)), metal, 0, .36, .22); [-1, 1].forEach(k => { box(p, 6.7, .05, .07, metal, 0, .722, .22 + k * 1.0, .02); box(p, 6.7, .03, .04, metal, 0, .722, .22 + k * .92, .012); });
  [[-3, 1], [-1.2, 1], [1.2, 1], [3, 1], [-3, -1], [-.1, -1], [1.48, -1], [3, -1]].forEach(([x, k]) => box(p, .24, .12, .05, metal, x, .06, .22 + k * 1.24));
  add(p, new THREE.PlaneGeometry(6.44, 1.62).rotateX(-Math.PI / 2), glow(lcdT), 0, .6, .22).castShadow = false;
  const w = add(p, lie(slab(poly([[3.5, .62], [3.72, .62], [3.96, .3], [3.96, -.74], [3.72, -1.06], [3.5, -1.06]]), .3, .02)), gloss({ color: 0xdff4ff, transparent: true, opacity: .5, emissive: 0x6fcfff, emissiveIntensity: .45 }), 0, .17, 0); w.castShadow = false; box(p, .05, .24, .74, lamp(0xeafaff, 3), 3.93, .17, .22); box(p, .1, .05, .12, tin, 3.9, .02, -.86); box(p, .1, .05, .12, tin, 3.9, .02, 1.3);
  const k = stand(g, 0, 0, -.08, [0, 0, -1], [0, -1, 0]), blot = lathe([[.62, 0], [.6, .08], [.45, .17], [.2, .21], [0, .215]], 28); add(k, blot, black, -1.9, 0, .35).scale.z = .85; add(k, blot, black, .6, 0, .6).scale.z = .85; bits(k, [['r', 2.2, .2], ['r', 2.2, .45], ['r', 2.2, .7], ['c', 2.7, .2, 1], ['r', -.6, 1.2]]); }
const HEAD = i => V(-1.88, .5 - i * .254, -.5);     // the backpack's four pins, ground at the top. They're bent to point straight back
{ const g = P.pack.group; g.position.set(-1.395, 3.96, .47); g.rotation.x = -.1; const p = stand(g, 0, 0, -.08, [0, 0, -1], [0, -1, 0]), pins = row(16, i => [-1.905 + i * .254, -.77]), a = new Art(4.2, 1.9, '#0c0d10', .3).traces(18, 7, '#1d2026', '#2a2e36'), b = new Art(4.2, 1.9, '#0c0d10', .3).traces(18, 8, '#1d2026', '#2a2e36');
  pluck(a, pins, '#e4e2d8'); pluck(b, pins, '#e4e2d8'); a.frame(0, -.77, 4.12, .27); [-1.03, -.01, 1.01].forEach(x => a.line([[x, -.9], [x, -.64]])); ['GND', 'VCC', 'SDA', 'SCL'].forEach((t, i) => a.text(t, 1.55, -.42 + i * .254, .15)); a.text('LED', -1.3, -.5, .14); ['A0', 'A1', 'A2'].forEach((t, i) => { a.text(t, .72 + i * .24, .8, .12); [.5, .63].forEach(z => a.pad(.72 + i * .24, z, .11, .1)); }); a.frame(.78, .02, .74, .74);
  board(p, 4.2, 1.9, rrect(4.2, 1.9, .03), a, b, edgeBlack, .16); many(p, blob, tin, pins.map(([x, z]) => [x, 0, z]));
  chip(p, -.38, .1, 1.03, .7, 8, ['PCF8574T', '6000A 03'], Math.PI / 2, .22);
  { const f = put(p, .78, 0, .02), blue = M(0x1f8fe6, .42); box(f, .67, .46, .67, blue, 0, .24, 0, .02); cyl(f, .2, .02, M(0x0f62a8, .5), 0, .47, 0); cyl(f, .16, .03, white, 0, .475, 0); [0, Math.PI / 2].forEach(r => box(f, .25, .01, .055, dark, 0, .492, 0).rotation.y = r + .5); print(f, .6, .6, c => { c.strokeStyle = '#0d4f8a'; c.lineWidth = .018; row(12, i => { const t = i * Math.PI / 6; c.beginPath(); c.moveTo(.215 * Math.cos(t), .215 * Math.sin(t)); c.lineTo(.255 * Math.cos(t), .255 * Math.sin(t)); c.stroke(); }); c.translate(0, .26); type(['3362'], .08, '#0d4f8a')(c); }, 0, .473, 0); }
  male(p, [[-1.85, -.32], [-1.85, -.066]]); box(p, .24, .55, .5, black, -1.85, .55, -.19, .03); bits(p, [['r', -1.4, .3, 1], ['r', -1.2, .3, 1], ['r', -1.4, .62, 1], ['c', -1.2, .62, 1], ['r', -1.02, .62, 1], ['l', -1.65, .72]]); box(p, .14, .09, .1, lamp(0xff2a1c, 2.4), -1.65, .06, .72);
  const L = row(4, i => [1.88, -.5 + i * .254]); many(p, collar, black, L.map(([x, z]) => [x, 0, z])); many(p, pin85, tin, L.map(([x, z]) => [x, 0, z])); many(g, new THREE.BoxGeometry(.05, .05, .5), tin, pins.map(([x]) => [-x, .77, .2])); box(g, 4.06, .24, .22, black, 0, .77, .19, .02); }
{ const g = P.card.group, tan = M(0xd8bd97, .95), inside = M(0xbd9c72, 1), glue = gloss({ color: 0xf4ecd6, roughness: .18, transparent: true, opacity: .82 }); g.position.set(0, 2.55, .1);
  const wall = (L, H) => { const f = new THREE.Group(), n = Math.round(L / .035), y = i => .1 * Math.sin(i / n * L / .62 * Math.PI * 2), top = row(n + 1, i => [-L / 2 + i / n * L, y(i) + .014]), low = row(n + 1, i => [-L / 2 + i / n * L, y(i) - .014]).reverse();   // two paper faces with a wavy sheet between them
    [-.128, .128].forEach(z => box(f, L, H, .03, tan, 0, 0, z)); add(f, lie(slab(poly([...top, ...low]), H - .02, 0)), inside); return f; };
  [-1, 1].forEach(k => { const a = wall(1.5, 2.7), b = wall(.95, 2.7), c = wall(1.0, 2.7); a.rotation.y = Math.PI / 2; a.position.set(k * 3.94, 0, -.02); b.position.set(k * 3.5, 0, .6); c.rotation.y = Math.PI / 2 - k * .5; c.position.set(k * 3.2, 0, .12); g.add(a, b, c);
    const R = luck(k + 9), geo = new THREE.SphereGeometry(1, 14, 10); [[3.98, 1.0, -.75, .2], [4.0, .72, -.8, .15], [3.95, -1.1, -.72, .2], [3.75, 1.28, .72, .17], [3.5, 1.33, .7, .14], [3.8, -1.3, .68, .17], [3.98, .2, -.78, .13]].forEach(([x, y, z, r]) => add(g, geo, glue, k * x, y, z).scale.set(r * (.8 + R() * .5), r * (.7 + R() * .6), r * .7));
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(k * 3.8, -1.3, .7), V(k * 3.6, -1.42, .8), V(k * 3.3, -1.38, .72), V(k * 3.15, -1.5, .5)]), 20, .018, 5), glue); }); }

/* ---------- Tower, servo, mount, sensor ---------- */
const DECK = 4.3;                                    // the top of the tower
{ const g = P.tower.group; g.position.set(0, 0, AXIS + .55);
  const s = drill(rrect(5.2, 5.2, .06), rrect(1.24, 2.32, .02, 0, 0, THREE.Path)); add(g, lie(slab(s, .3, .02)), acrylic, 0, DECK - .15, 0);
  [[-2.25, -2.23], [2.25, -2.23], [-2.25, 2.23], [2.25, 2.23]].forEach(([x, z]) => { standoff(g, x, z, 0, DECK - .3); screw(g, x, DECK, z, [0, 1, 0], 0); }); }
{ const g = P.servo.group; g.position.set(0, DECK, AXIS); const c = .55;
  box(g, 1.2, 1.56, 2.26, servoBlue, 0, -.8, c, .06); box(g, 1.2, .62, 2.26, servoBlue, 0, .35, c, .06);
  add(g, lie(slab(drill(rrect(1.2, 3.24, .05), disc(.12, 0, 1.4, THREE.Path), disc(.12, 0, -1.4, THREE.Path)), .25, .025)), servoBlue, 0, .13, c);
  add(g, lathe([[.58, .6], [.58, .84], [.56, .88], [.5, .92], [0, .92]], 36), servoBlue); add(g, lathe([[.28, .6], [.28, .87], [.23, .92], [0, .92]], 24), servoBlue, 0, 0, .68);
  box(g, .8, .9, 1.0, M(0x55585c, .4, .7), 0, -.95, 1.0, .05); box(g, .9, .1, 1.8, M(0x1b5a35, .6), 0, -1.45, c);    // the motor inside
  cyl(g, .22, .3, white, 0, 1.0, 0, 'y', 18); screw(g, 0, .255, c + 1.4, [0, 1, 0], .7, .62); screw(g, 0, .255, c - 1.4, [0, 1, 0], .7, .62);
  [1, -1].forEach(k => print(stand(g, k * .603, -.82, c, [k, 0, 0], [0, -1, 0]), 1.9, 1.05, x => { x.fillStyle = '#e8c51e'; x.fillRect(-.95, -.525, 1.9, 1.05); x.strokeStyle = '#15130a'; x.lineWidth = .025; x.strokeRect(-.89, -.465, 1.78, .93); x.fillStyle = '#15130a'; x.fillRect(-.89, .2, 1.78, .265); x.font = `700 .25px ${FACE}`; x.fillText('Micro Servo', 0, -.25); x.font = `600 .2px ${FACE}`; x.fillText('9g', 0, .03); x.fillStyle = '#e8c51e'; x.font = `700 .2px ${FACE}`; x.fillText('SG90', 0, .34); }, 0, 0, 0));
  box(g, .5, .22, .14, black, 0, -1.36, c - 1.17, .03); }
const spin = {};                                    // the two parts that turn with the servo
for (const id of ['mount', 'sensor']) { P[id].group.position.set(0, DECK + 1.02, AXIS); spin[id] = new THREE.Group(); spin[id].userData.keep = true; P[id].group.add(spin[id]); }
const BACK = -.83, TOP = 4.3, PINS = [0, -.5, .866];   // the back of the bracket's upright, its height, and which way the sensor's plugs point
{ const g = spin.mount, arc = (r, a, b) => row(9, i => { const t = a + (b - a) * i / 8; return [BACK + .5 + r * Math.cos(t), .5 + r * Math.sin(t)]; });
  add(g, slab(poly([[.78, 0], [.78, .3], ...arc(.2, -Math.PI / 2, -Math.PI), [BACK + .3, .72], [BACK, .72], ...arc(.5, -Math.PI, -Math.PI / 2)]), 3.2, .02).rotateY(-Math.PI / 2), acrylic);
  const s = poly([[-1.6, .7], [1.6, .7], [1.6, TOP - 2.4], [2.48, TOP - 2.4], [2.48, TOP], [-2.48, TOP], [-2.48, TOP - 2.4], [-1.6, TOP - 2.4]]); drill(s, rrect(1.92, 1.74, .1, 0, TOP - 2.63, THREE.Path)); add(g, slab(s, .3, .02), acrylic, 0, 0, BACK + .15);
  add(g, lie(slab(fuseArm(), .16, .03)), white, 0, .38, 0); cyl(g, .36, .34, white, 0, .42, 0); screw(g, 0, .59, 0, [0, 1, 0], 0, .55); [-1.05, 1.05].forEach(x => { screw(g, x, -.0, .0, [0, -1, 0], .75, .42); });
  [[-2.1, TOP - .32], [2.1, TOP - .32], [-2.1, TOP - 2.04], [2.1, TOP - 2.04]].forEach(([x, y]) => { screw(g, x, y, BACK - .37, [0, 0, -1], 1.15, .74); nut(g, x, y, BACK - .1, [0, 0, 1]).scale.set(.66, .7, .66); }); }
function fuseArm() { const s = new THREE.Shape(); s.moveTo(-1.45, -.2); s.lineTo(0, -.34); s.lineTo(1.45, -.2); s.absarc(1.45, 0, .2, -Math.PI / 2, Math.PI / 2); s.lineTo(0, .34); s.lineTo(-1.45, .2); s.absarc(-1.45, 0, .2, Math.PI / 2, Math.PI * 1.5); [-1.4, -1.15, -.9, -.65, .65, .9, 1.15, 1.4].forEach(x => s.holes.push(disc(.05, x, 0, THREE.Path))); return s; }
const mesh = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.strokeStyle = '#c9ccce'; x.lineWidth = 5; for (let i = 0; i <= 32; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 512); x.moveTo(0, i * 16); x.lineTo(512, i * 16); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return M(0xffffff, .4, .8, { map: t, transparent: true }); })();
{ const g = spin.sensor, W = 4.55, H = 2.05, p = stand(g, 0, TOP - 1.18, BACK - .37, [0, 0, -1], [0, -1, 0]), corner = [[-2.1, -.86], [2.1, -.86], [-2.1, .86], [2.1, .86]], pins = row(4, i => [-.381 + i * .254, .88]);
  const a = new Art(W, H, '#083274').traces(16, 13, '#104690', '#215aa8'), b = new Art(W, H, '#083274').traces(34, 19, '#104690', '#215aa8'); [a, b].forEach(q => corner.forEach(([x, z]) => q.ring(x, z, .17, .1, '#dfe2e4')));
  a.text('HC-SR04', 0, -.36, .23, 0, 'center', 700).text('T', -2.05, .56, .22).text('R', 2.05, .56, .22); ['Vcc', 'Trig', 'Echo', 'Gnd'].forEach((t, i) => { a.ring(...pins[i], .095, .04, '#e4e2d8'); a.text(t, pins[i][0], .58, .15, -90); b.ring(-pins[i][0], .88, .095, .04, '#e4e2d8'); });
  board(p, W, H, drill(rrect(W, H, .05), ...corner.map(([x, z]) => disc(.1, x, -z, THREE.Path))), a, b, edgeBlue);
  const can = lathe([[.8, 0], [.8, 1.1], [.79, 1.16], [.75, 1.2], [.69, 1.2], [.65, 1.17], [.63, 1.1], [.63, .8]], 56), cone = lathe([[.63, .86], [.42, .84], [.2, .74], [0, .72]], 32);
  [-1.32, 1.32].forEach(x => { add(p, can, steel, x, 0, 0); add(p, cone, M(0x8d9092, .5, .8), x, 0, 0); cyl(p, .16, .05, M(0x2a2b2d, .6), x, .76, 0); const m = add(p, new THREE.CircleGeometry(.65, 40).rotateX(-Math.PI / 2), mesh, x, 1.1, 0); m.castShadow = false; });
  crystal(p, 0, -.76, 0, '27.000'); const k = stand(g, 0, TOP - 1.18, BACK - .21, [0, 0, 1], [0, -1, 0]); chip(k, -.9, -.2, .86, .38, 7, ['TL074C'], 0, .1); chip(k, .9, -.2, .86, .38, 7, ['EM78P153'], 0, .1); chip(k, 0, -.3, .5, .38, 4, ['MAX232'], Math.PI / 2, .1); bits(k, [['r', -1.7, .3], ['r', -1.4, .3], ['c', -1.1, .3], ['r', 1.1, .3], ['c', 1.4, .3], ['r', 1.7, .3], ['c', 0, .35]]);
  const q = stand(g, 0, TOP - 2.06, BACK - .2, PINS, [0, -PINS[2], PINS[1]]); many(q, collar, black, row(4, i => [.381 - i * .254, 0, 0])); many(q, pin85, tin, row(4, i => [.381 - i * .254, 0, 0])); }

/* ---------- Wires ----------
   Each one: color, its pin on the part, its pin on the shield, what it does, shield x and z, and 'in' if the signal runs toward the Arduino. */
const C = { red: 0xd93025, brown: 0x7a4a2a, orange: 0xff8a1f, yellow: 0xf5c518, green: 0x2fa35a, blue: 0x2f6fe0, purple: 0x8d5bd0, gray: 0x9a9a9a, white: 0xeeeeee };
const GND = 'Completes the circuit back to the Arduino.';
const LINKS = {
  sensor: { why: 'Two wires power it and two time the echo.', at: i => V(.381 - i * .254, TOP - 2.06 + PINS[1] * .27, BACK - .2 + PINS[2] * .27), out: V(...PINS), side: V(-1, 0, 0), turn: V(0, 1, 0), land: V(1, 0, 0), spin: true, tieAt: .68, wires: [
    ['white', 'VCC', 'power', 'Powers the sensor.', dPin(7), ROW.V],
    ['purple', 'Trig', 'D6', 'The Arduino sends a 10 µs pulse here to start each burst of sound.', dPin(6), ROW.S],
    ['gray', 'Echo', 'D5', 'Stays high until the sound comes back. The Arduino times it to work out the distance.', dPin(5), ROW.S, 'in'],
    ['blue', 'GND', 'ground', GND, dPin(4), ROW.G, 'in']] },
  servo: { why: 'Two wires power it and one sets the angle.', at: i => V(-.14 + i * .14, -1.36, -.69), out: V(0, 0, -1), side: V(1, 0, 0), turn: V(0, 1, 0), land: V(0, 0, 1), bare: true, wires: [
    ['brown', 'GND', 'ground', GND, dPin(3), ROW.G, 'in'],
    ['red', 'VCC', 'power', 'Powers the motor.', dPin(3), ROW.V],
    ['orange', 'Signal', 'D3', 'Carries a repeating PWM pulse. Its length tells the servo which angle to turn to.', dPin(3), ROW.S]] },
  tft: { why: 'Three wires power it. The other five send the picture over SPI.', at: i => V(-2.62, .889 - i * .254, -.6), out: V(0, 0, -1), side: V(0, -1, 0), land: V(1, 0, 0), wires: [
    ['red', 'LED', 'power', 'Lights the screen from behind.', dPin(13), ROW.V],
    ['brown', 'SCK', 'D13', 'The clock. Each tick tells the screen to read the next bit.', dPin(13), ROW.S],
    ['orange', 'SDA', 'D11', 'Carries the picture and commands, one bit at a time.', dPin(11), ROW.S],
    ['yellow', 'A0', 'D9', 'Says whether the next byte is a command or part of the picture.', dPin(9), ROW.S],
    ['green', 'RESET', 'D8', 'Restarts the screen cleanly when the program begins.', dPin(8), ROW.S],
    ['blue', 'CS', 'D10', 'Tells the screen that the data is meant for it.', dPin(10), ROW.S],
    ['purple', 'GND', 'ground', GND, dPin(8), ROW.G, 'in'],
    ['gray', 'VCC', 'power', 'Powers the screen.', dPin(8), ROW.V]] },
  pack: { why: 'Two wires power it. The other two carry all the text over I2C.', at: i => HEAD(i).setZ(-.35), out: V(0, 0, -1), side: V(0, -1, 0), land: V(0, 0, 1), wires: [
    ['brown', 'GND', 'ground', GND, aPin(4), AROW.G, 'in'],
    ['red', 'VCC', 'power', 'Powers the LCD and its backlight.', aPin(4), AROW.V],
    ['yellow', 'SDA', 'A4', 'Carries the angle and distance text to the LCD.', aPin(4), AROW.S],
    ['green', 'SCL', 'A5', 'The clock that keeps the Arduino and the LCD in step.', aPin(5), AROW.S]] },
};
const WIRES = [];
for (const [part, l] of Object.entries(LINKS)) l.wires.forEach(([c, pin, to, job, x, z, way], i) => WIRES.push({ c, pin, to, job, x, z, back: way === 'in', part, at: l.at(i), link: l, n: i, spin: l.spin, i: WIRES.length }));
const R = .064, GAP = .15, PLUG = 1.3;              // wire radius, closest two wires may get, and how long a plug is
const plugGeo = new RoundedBoxGeometry(.235, PLUG, .235, 2, .02).translate(0, PLUG / 2, 0), slitGeo = new THREE.BoxGeometry(.1, .5, .238).translate(0, PLUG * .5, 0), clipGeo = new THREE.BoxGeometry(.07, .14, .24).translate(0, PLUG * .36, 0);   // the slot in each plug, and the metal clip that shows through it
for (const w of WIRES) {
  const g = P.wires.group, skin = new THREE.MeshPhysicalMaterial({ color: C[w.c], roughness: .42, clearcoat: .35, clearcoatRoughness: .5 }), shell = M(0x161616, .55), slot = M(0x050505, .9);
  w.mesh = new THREE.Mesh(new THREE.BufferGeometry(), skin); w.mesh.castShadow = w.mesh.receiveShadow = true; w.mesh.frustumCulled = false; g.add(w.mesh);
  w.plugs = [0, 1].map(end => { const p = new THREE.Group(); if (end || !w.link.bare) { const m = new THREE.Mesh(plugGeo, shell); m.castShadow = true; p.add(m, new THREE.Mesh(slitGeo, slot), new THREE.Mesh(clipGeo, tin)); } g.add(p); return p; });
  w.mesh.userData.wire = w; w.plugs.forEach(p => p.children.forEach(m => m.userData.wire = w));
}
for (const l of Object.values(LINKS)) if (!l.bare) { l.tie = new THREE.Group(); const m = M(0x0b0b0b, .45); l.ring = new THREE.Mesh(new THREE.BufferGeometry(), m); l.knot = new THREE.Mesh(new THREE.BoxGeometry(.24, .2, .22), m); l.tail = new THREE.Mesh(new THREE.BoxGeometry(.05, .42, .17).translate(0, .2, 0), m); l.tie.add(l.ring, l.knot, l.tail); l.tie.traverse(o => o.castShadow = true); P.wires.group.add(l.tie); }
// the blue USB cable: a clear plug with its metal shell showing through, and a braided shield under clear blue skin
const usb = new THREE.Group(); usb.userData.keep = true; P.uno.group.add(usb);
{ const u = stand(usb, -4.2, .56, -1.15, [-1, 0, 0], [0, 0, 1]), ring = (r, y, h = .12) => cyl(u, r, h, clearBlue, 0, y, 0, 'y', 24);   // y runs out along the cable
  add(u, lie(slab(rrect(.78, .86, .1), 1.3, .02)), steel, 0, .1, 0); add(u, lie(slab(rrect(.7, .8, .06), 1.0, .05)), M(0xaeb6be, .35, .9), 0, 1.35, 0); [-.2, 0, .2].forEach(z => box(u, .06, .5, .1, gold, .1, 2.05, z));
  const shape = rrect(1.02, 1.12, .22); add(u, lie(slab(shape, 1.75, .12, 4)), clearBlue, 0, 1.55, 0); add(u, lathe([[.5, 2.3], [.48, 2.5], [.36, 2.75], [.32, 2.95]], 24), clearBlue); box(u, .02, .9, .5, M(0x7fb6f5, .3), .52, 1.5, 0);
  [3.0, 3.18, 3.36, 3.54].forEach((y, i) => ring(.34 - i * .015, y, .1)); cyl(u, .25, .8, clearBlue, 0, 3.25, 0);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1c66c9'; x.fillRect(0, 0, 64, 64); x.lineWidth = 6; [['#9fc6f2', 1], ['#5c9be2', -1]].forEach(([k, d]) => { x.strokeStyle = k; for (let i = -64; i < 128; i += 16) { x.beginPath(); x.moveTo(i, d > 0 ? 0 : 64); x.lineTo(i + 64, d > 0 ? 64 : 0); x.stroke(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(38, 3); t.anisotropy = 8;
  add(usb, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-7.6, .56, -1.15), V(-8.8, .45, -1.1), V(-10.4, -.5, -.5), V(-12.6, -1.38, .9), V(-15.5, -1.4, 1.6), V(-19, -1.4, .4), V(-24, -1.4, .8)]), 110, .23, 14), gloss({ map: t, roughness: .3 })); }


PARTS.forEach(p => {
  p.start = p.group.position.clone(); scene.add(p.group); p.mats = []; if (p.id !== 'wires') bake(p.group);
  const copies = new Map();                          // own copies, so one part can fade alone
  p.group.traverse(o => { if (!o.material) return; if (!copies.has(o.material)) { const m = o.material.clone(); m.userData = { base: o.material.opacity, see: o.material.transparent }; copies.set(o.material, m); p.mats.push(m); } o.material = copies.get(o.material); o.userData.part = p; });
});
inkT.needsUpdate = true; polish(P.base.mats.find(m => m.name === 'sheet'));
const own = o => { const set = new Set(); o.forEach(x => x.traverse(c => c.material && set.add(c.material))); return [...set]; };
PARTS.at(-1).group.traverse(o => { if (o.material) o.material = o.material.clone(); });   // each wire fades alone
WIRES.forEach(w => { w.mats = own([w.mesh, ...w.plugs]); w.dim = 1; });
const TIES = Object.entries(LINKS).filter(([, l]) => l.tie).map(([part, l]) => ({ part, l, mats: own([l.tie]), dim: 1 }));
[...WIRES, ...TIES].forEach(w => w.mats.forEach(m => m.userData = { base: 1, see: false }));

const pulses = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3d6, toneMapped: false })); m.visible = false; scene.add(m); return m; });   // shows which way the signal runs

/* ---------- Moving parts ---------- */
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
let picked = null, wire = null, apart = 0, want = 0, angle = 180, showWires = true;
/* Each bundle follows a path through a few points, then every wire is nudged until none of them touch. */
const q = new THREE.Quaternion(), UP = V(0, 1, 0), N = 54;
const near = (p, x, y, z) => V(x, y, z).applyMatrix4(P[p].group.matrixWorld);
const PATH = {                                       // [put together, taken apart], in cm
  sensor: s => { const a = s.mid.clone().addScaledVector(s.dir, .9), t = [[2.6, 7.3, -4.0], [3.1, 8.6, -3.0], [2.4, 5.2, -1.6]].map(p => near('shield', ...p)); a.y += .1; a.z += 1.7 * Math.max(0, -s.dir.x) ** 6;   // swing wide of the mount when the sensor faces that way
    const d = s.mid.clone().addScaledVector(s.dir, 1.1), e = near('shield', 2.0, 9.4, -5.0), f = near('shield', 2.0, 7.0, -3.4); d.y += .75; const c = V(2.4, d.y + .5, AXIS + 4.6); e.y = Math.min(e.y, d.y + .6); return [[a, ...t], [d, c, e, f]]; },
  servo: () => { const c = V(0, 0, 0), t = [V(0, 1.75, AXIS - 1.75), V(.1, .75, AXIS - .2), V(.6, 1.1, AXIS + 2.4), V(1.6, 3.4, -5.6), V(2.1, 5.2, -4.6)], up = [V(0, 6.5, AXIS - 1.7), V(.2, 6.05, AXIS - .4), V(.6, 6.5, AXIS + 2.6), near('shield', 1.6, 3.4, -3.0), near('shield', 2.0, 3.6, -1.7)]; return [t, up]; },
  tft: () => [[V(-3.3, 7.4, -4.6), V(-3.9, 9.4, -5.6), V(-2.3, 12.1, -5.6), V(.6, 12.3, -5.3), V(2.2, 9.6, -5.0), V(1.0, 6.4, -4.6)],
    [near('tft', -2.0, -.1, -3.0), P.frame.face.localToWorld(V(-1.0, -.1, 0)), near('shield', -1.4, 6.2, 1.2), near('shield', -1.2, 5.6, .2), near('shield', -.8, 4.8, -.4), near('shield', -.4, 4.0, -.7)]],
  pack: () => [[[-3.0, 1.9, -.1], [-2.3, 2.6, -.5], [-1.2, 3.0, -.2], [-.1, 2.9, .3]].map(p => near('shield', ...p)),
    [near('pack', -1.2, 1.1, -2.3), near('pack', -.4, 2.2, -4.4), near('shield', -1.0, 2.6, 3.0), near('shield', -.1, 3.2, 1.5)]],
};

function strands(part, k) {                          // the rough path of every wire in one bundle
  const l = LINKS[part], g = spin[part] || P[part].group, all = WIRES.filter(w => w.part === part), c = all.length; g.updateWorldMatrix(true, false); g.getWorldQuaternion(q);
  const dir = l.out.clone().applyQuaternion(q), side = l.side.clone().applyQuaternion(q), mid = V(0, 0, 0);
  all.forEach(w => { w.a = w.at.clone().applyMatrix4(g.matrixWorld); w.b = near('shield', w.x, .27, w.z); w.plugs[0].position.copy(w.a); w.plugs[0].quaternion.setFromUnitVectors(UP, dir); w.plugs[1].position.copy(w.b);
    if (!l.bare) w.a.addScaledVector(dir, PLUG); w.b.y += PLUG; mid.addScaledVector(w.a, 1 / c); });
  const [t, o] = PATH[part]({ mid, dir }), way = t.map((p, i) => p.lerp(o[i], k)), end = near('shield', all.reduce((x, w) => x + w.x, 0) / c, 2.0, all.reduce((z, w) => z + w.z, 0) / c);
  const two = c > 4, stops = way.map((p, i) => {
    const along = (way[i + 1] || end).clone().sub(way[i - 1] || mid).normalize(), u = (i + 1) / (way.length + 1);
    const across = l.turn ? (u < .5 ? side.clone().lerp(l.turn, 2 * u) : l.turn.clone().lerp(l.land, 2 * u - 1)) : side.clone().lerp(l.land, u); across.addScaledVector(along, -across.dot(along)).normalize(); return { p, across, lift: along.clone().cross(across) };
  });
  all.forEach((w, j) => {
    const s = two ? (Math.floor(j / 2) - 1.5) * .168 + (j % 2 ? .04 : -.04) : (j - (c - 1) / 2) * .165, h = two ? (j % 2 ? .082 : -.082) : 0; w.slot = [s, h];
    const pts = [w.a, w.a.clone().addScaledVector(dir, .45), ...stops.map((e, i) => e.p.clone().addScaledVector(e.across, s * (1 + .12 * Math.sin(j * 2.1 + i))).addScaledVector(e.lift, h + .035 * Math.sin(j * 4.3 + i * 1.7))), w.b.clone().add(V(0, .5, 0)), w.b];
    w.p = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(N - 1);
  });
}
const d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), d0 = new THREE.Vector3();
function gap(p1, q1, p2, q2) {                       // closest points of two short pieces of wire
  d1.subVectors(q1, p1); d2.subVectors(q2, p2); d0.subVectors(p1, p2); const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(d0), c = d1.dot(d0), b = d1.dot(d2), m = a * e - b * b, cl = x => Math.min(1, Math.max(0, x));
  let s = m > 1e-9 ? cl((b * f - c * e) / m) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); }
  d0.addScaledVector(d1, s).addScaledVector(d2, -t); return [s, t, d0.length()];
}
const tieTurn = new THREE.Matrix4();
function gather(part, amt) {                         // pull a bundle together where its zip tie goes, each wire into its own slot
  const all = WIRES.filter(w => w.part === part), m = Math.round(N * (LINKS[part].tieAt || .52)), c = V(0, 0, 0), t = V(0, 0, 0), x = V(0, 0, 0);
  all.forEach(w => { c.addScaledVector(w.p[m], 1 / all.length); t.add(w.p[m + 5]).sub(w.p[m - 5]); x.addScaledVector(w.p[m], w.slot[0]); }); t.normalize(); x.addScaledVector(c, -all.reduce((n, w) => n + w.slot[0], 0));
  x.addScaledVector(t, -x.dot(t)).normalize(); const y = t.clone().cross(x);
  for (const w of all) { d0.copy(c).addScaledVector(x, w.slot[0]).addScaledVector(y, w.slot[1]).sub(w.p[m]); const move = d0.clone(); for (let i = -6; i <= 6; i++) w.p[m + i].addScaledVector(move, amt * (.5 + .5 * Math.cos(i / 7 * Math.PI))); }
  return { c, turn: tieTurn.makeBasis(x, y, t) };
}
function settle(movers) {
  const pairs = [], rest = movers.length < WIRES.length ? WIRES.filter(w => !movers.includes(w)) : [];
  const collect = (u, v, fixed) => { for (let i = 0; i < N - 1; i++) { const p = u.p[i], len = p.distanceTo(u.p[i + 1]); for (let j = 0; j < N - 1; j++) { const r = len + .75, z = v.p[j]; if (Math.abs(p.x - z.x) < r && Math.abs(p.y - z.y) < r && Math.abs(p.z - z.z) < r) pairs.push([u, i, v, j, fixed]); } } };
  movers.forEach((u, a) => { for (let b = a + 1; b < movers.length; b++) collect(u, movers[b], false); rest.forEach(v => collect(u, v, true)); });
  const hold = i => i < 1 || i > N - 2 ? 0 : 1, push = (p, i, amt) => { if (hold(i)) p[i].addScaledVector(d0, amt); };
  const tied = [...new Set(movers.map(w => w.part))].filter(p => LINKS[p].tie);
  for (let it = 0; it < 22; it++) {
    tied.forEach(p => gather(p, .5));
    for (const [u, i, v, j, fixed] of pairs) {
      const [s, t, d] = gap(u.p[i], u.p[i + 1], v.p[j], v.p[j + 1]); if (d >= GAP) continue;
      if (d < 1e-4) d0.set(0, 1, 0); else d0.multiplyScalar(1 / d); const m = (GAP - d) * (fixed ? 1 : .5);
      push(u.p, i, m * (1 - s)); push(u.p, i + 1, m * s); if (!fixed) { push(v.p, j, -m * (1 - t)); push(v.p, j + 1, -m * t); }
    }
    if (it < 17) for (const w of movers) for (let i = 2; i < N - 2; i++) { d0.addVectors(w.p[i - 1], w.p[i + 1]).multiplyScalar(.5).sub(w.p[i]); w.p[i].addScaledVector(d0, .22); }   // keep the bends smooth
  }
}
function layWires(only) {
  P.shield.group.updateWorldMatrix(true, false); P.frame.face.updateWorldMatrix(true, false);
  const k = ease((apart - .1) / .75), parts = only ? ['sensor'] : Object.keys(LINKS), movers = WIRES.filter(w => parts.includes(w.part));
  parts.forEach(p => strands(p, k)); settle(movers);
  for (const part of parts) {                        // then hold each zip tie there
    const l = LINKS[part]; if (!l.tie) continue; const { c, turn } = gather(part, 1); l.tie.position.copy(c); l.tie.quaternion.setFromRotationMatrix(turn);
    if (l.sized) continue; l.sized = true; const all = WIRES.filter(w => w.part === part), [a, b] = [0, 1].map(n => Math.max(...all.map(w => Math.abs(w.slot[n]))) + R + .05);   // one size, like a real one
    const loop = Array.from({ length: 20 }, (_, i) => { const r = i / 20 * Math.PI * 2, f = v => Math.sign(v) * Math.abs(v) ** .55; return V(f(Math.cos(r)) * a, f(Math.sin(r)) * b, 0); });
    l.ring.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 40, .035, 6, true); l.ring.scale.z = 2.6; l.knot.position.set(0, b + .1, 0); l.tail.position.set(.02, b + .08, 0); l.tail.rotation.z = -.5;
  }
  for (const w of movers) { w.curve = new THREE.CatmullRomCurve3(w.p, false, 'centripetal'); w.curve.arcLengthDivisions = 60; w.mesh.geometry.dispose(); w.mesh.geometry = new THREE.TubeGeometry(w.curve, 110, R, 9); }
}
const tags = () => $('tags').classList.toggle('on', apart > .6 && !picked);   // hidden up close, where they would cover the part
function arrange() {
  PARTS.forEach(p => { const k = ease((apart - p.when * .8) / .56); p.group.position.set(p.start.x + p.move[0] * k, p.start.y + p.move[1] * k, p.start.z + p.move[2] * k); if (p.id === 'frame') p.sides.forEach(s => s.position.x = s.userData.side * (SIDE + 3.4 * k)); });
  floor.position.y = P.base.group.position.y - .45; layWires(); tags();
}
const aim = () => { spin.mount.rotation.y = spin.sensor.rotation.y = rad(angle - 90); layWires(true); };   // 90° looks straight away from the screens

/* ---------- The radar, step by step like SAURS.ino ---------- */
const NIGHT = '#02081c', dot = (x, y, s = 1) => tx.fillRect(Math.round(x) * PX, Math.round(y) * PX, s * PX, s * PX);
const line = (x0, y0, x1, y1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); };
const words = (text, x, y, color) => { tx.fillStyle = NIGHT; tx.fillRect(x * PX, (y - 5) * PX, text.length * 6 * PX, 6 * PX); tx.fillStyle = color; [...text].forEach((ch, i) => FONT[ch].forEach((row, r) => { for (let b = 0; b < 5; b++) if (row >> (4 - b) & 1) dot(x + i * 6 + b, y - 5 + r); })); };
const needle = (deg, color) => { tx.fillStyle = color; line(80, 118, 80 + 105 * Math.cos(rad(deg)), 118 - 105 * Math.sin(rad(deg))); };
const fixFont = () => [['100cm', 15], ['75cm', 32], ['50cm', 60], ['25cm', 89]].forEach(([t, y]) => words(t, 70, y, '#00c83c'));
const clear = () => { tx.fillStyle = NIGHT; tx.fillRect(0, 0, 800, 640); tx.fillStyle = '#0c5a3a'; [115, 86, 58, 29].forEach(r => { for (let a = 0; a <= 180; a += 40 / r) dot(80 + r * Math.cos(rad(a)), 119 - r * Math.sin(rad(a))); }); line(0, 119, 160, 119); fixFont(); trail = []; things(); };
let THINGS = [[-52, 46], [14, 66], [48, 24]]; const SIZE = 7;      // pretend objects (cm), the same as in the game, with a wall 140 cm away
let trail = [];                                      // this sweep's readings: { a: angle, d: distance, or null past 100 cm }
const mark = ({ a, d }) => { const r = d === null ? 116 : 1.15 * d; tx.fillStyle = d === null ? '#ffe23c' : '#ff3b30'; dot(80 + r * Math.cos(rad(a)) - 1, 118 - r * Math.sin(rad(a)) - 1, 2); };
const things = () => {                               // drawn again after every step, because the sweep line wipes what it crosses
  const R = SIZE * 1.15;
  THINGS.forEach(([x, y]) => { for (let v = -9; v <= 9; v++) for (let h = -9; h <= 9; h++) { const q = Math.hypot(h, v); if (q > R + .2) continue; tx.fillStyle = q > R - 1 ? '#f3ebdd' : '#1c2740'; dot(Math.round(80 + x * 1.15) + h, Math.round(118 - y * 1.15) + v); } });
  trail.forEach(p => p.d !== null && mark(p));
};
const ping = deg => { const ux = Math.cos(rad(deg)), uy = Math.sin(rad(deg)); let best = 140; THINGS.forEach(([x, y]) => { const along = x * ux + y * uy, off = x * x + y * y - along * along; if (along > 0 && off < SIZE * SIZE) best = Math.min(best, along - Math.sqrt(SIZE * SIZE - off)); }); return Math.trunc(Math.floor(2 * best / .034) * .034 / 2); };
let dir = -2;
const dots = (c, glyph, i, line) => { for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) if (!glyph ? glyph === null : parseInt(glyph[r], 32) >> (4 - b) & 1) c.fillRect(61 + i * 56.6 + b * 9.6, 38 + line * 96 + r * 11.4, 8.4, 10.2); };
const lcdBack = document.createElement('canvas'); lcdBack.width = 1024; lcdBack.height = 256;   // lit from the right, with every unlit dot faintly showing
{ const c = lcdBack.getContext('2d'), l = c.createLinearGradient(0, 0, 1024, 0); [[0, '#1238e8'], [.6, '#1444ff'], [.93, '#1f63ff'], [1, '#48a0ff']].forEach(p => l.addColorStop(...p)); c.fillStyle = l; c.fillRect(0, 0, 1024, 256);
  const v = c.createLinearGradient(0, 0, 0, 256); [[0, 'rgba(0,0,40,.35)'], [.12, 'rgba(0,0,40,0)'], [.9, 'rgba(0,0,40,0)'], [1, 'rgba(0,0,40,.25)']].forEach(p => v.addColorStop(...p)); c.fillStyle = v; c.fillRect(0, 0, 1024, 256);
  c.fillStyle = 'rgba(0,0,70,.13)'; for (let i = 0; i < 32; i++) dots(c, null, i % 16, i >> 4); }
function reading() {
  const d = ping(angle), now = { a: angle, d: d >= 100 ? null : d };
  needle(angle - 2 * dir, NIGHT); needle(angle - dir, '#008c28'); needle(angle, '#14ff50');
  trail.push(now); mark(now);
  if (angle > 70 && angle < 110) fixFont();
  things();
  words(`DEG: ${angle}  `, 0, 126, '#6474ff'); words(`${d}cm `, 125, 126, '#6474ff'); tftT.needsUpdate = true;
  lx.drawImage(lcdBack, 0, 0); lx.fillStyle = '#e9f1ff'; [`Angle: ${angle} deg`, `Dist:  ${d} cm`].forEach((t, line) => [...t].forEach((ch, i) => dots(lx, DOTS[ch], i, line))); lcdT.needsUpdate = true;
}
function step() {                                    // 180 down to 6, then 1 up to 175, clearing each time
  angle += dir;
  if (dir < 0 && angle <= 4) { angle = 1; dir = 2; clear(); } else if (dir > 0 && angle >= 176) { angle = 180; dir = -2; clear(); }
  reading(); aim();
}

function take(s) {                                   // carry on from where the game left off
  THINGS = s.objs; angle = s.angle; dir = s.dir; clear(); trail = s.dots.slice(0, -1); trail.forEach(mark); reading(); aim();
}

/* ---------- Camera ---------- */
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.enablePan = false; orbit.minDistance = 9; orbit.maxDistance = 95; orbit.maxPolarAngle = rad(100); orbit.rotateSpeed = .8;
canvas.addEventListener('wheel', e => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true, passive: true });   // plain scrolling belongs to the page; pinch zooms
let goal = null, flight = null, tight = 1, lift = 0; // goal: drift there. flight: one timed move that starts and stops gently
const HOME = V(-.74, .5, 1).normalize(), room = () => Math.max(1, 1.25 / camera.aspect);
const wide = k => ({ target: V(-.6, 4.3 + 2.5 * k, -5 + 3.4 * k), dist: (37 + 25 * k) * room() });
const go = g => { goal = g; flight = null; };
const flyTo = (to, ms) => { if (still) return go(to); goal = null; flight = { to, ms, p: 0, s: new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target)), target: orbit.target.clone() }; };
function fly(dt) {
  const f = flight; f.p = Math.min(1, f.p + dt * 1000 / f.ms); const p = f.p, k = p * p * p * (p * (p * 6 - 15) + 10);
  const e = new THREE.Spherical().setFromVector3(f.to.dir), turn = Math.atan2(Math.sin(e.theta - f.s.theta), Math.cos(e.theta - f.s.theta));
  orbit.target.lerpVectors(f.target, f.to.target, k);
  camera.position.setFromSphericalCoords(f.s.radius * (f.to.dist / f.s.radius) ** k, f.s.phi + (e.phi - f.s.phi) * k, f.s.theta + turn * k).add(orbit.target);
  if (p === 1) flight = null;
}
orbit.addEventListener('start', () => { goal = flight = null; });
function glide(k) {
  if (!goal) return;
  const off = camera.position.clone().sub(orbit.target), s = new THREE.Spherical().setFromVector3(off);
  if (goal.dir) { const e = new THREE.Spherical().setFromVector3(goal.dir); let t = e.theta - s.theta; t = Math.atan2(Math.sin(t), Math.cos(t)); s.theta += t * k; s.phi += (e.phi - s.phi) * k; if (Math.abs(t) + Math.abs(e.phi - s.phi) < .002) goal.dir = null; }
  s.radius += (goal.dist - s.radius) * k; orbit.target.lerp(goal.target, k); camera.position.setFromSpherical(s).add(orbit.target);
  if (!goal.dir && Math.abs(goal.dist - s.radius) < .02 && orbit.target.distanceTo(goal.target) < .01) goal = null;
}
const bounds = new THREE.Box3(), ball = new THREE.Sphere();
function look(p) {                                   // where the part will be once everything is apart
  const now = apart; apart = want; arrange(); p.group.updateWorldMatrix(true, true); usb.removeFromParent();   // the cable is too long to frame
  const b = bounds.setFromObject(p.group).getBoundingSphere(ball); P.uno.group.add(usb);
  go({ target: b.center.clone(), dist: Math.min(70, Math.max(15, b.radius * 5.2)) * room() ** .7, dir: V(...p.from).normalize() }); apart = now; arrange();
}

function follow(w) {                                 // frame both ends of one wire
  const now = apart; apart = want; arrange(); const a = w.curve.getPoint(0), b = w.curve.getPoint(1), m = w.curve.getPoint(.5);
  bounds.setFromPoints([a, b, m]).getBoundingSphere(ball); go({ target: ball.center.clone(), dist: Math.max(17, ball.radius * 5) * Math.max(room() ** .8, tight), dir: V(...(w.part === 'pack' ? [1, .45, .55] : w.part === 'tft' ? [-.9, .5, .25] : [1, .3, .75])).normalize() }); apart = now; arrange();
}

/* ---------- Page controls ---------- */
const rows = id => WIRES.filter(w => w.part === id).map(w => `<li><button type="button" data-wire="${w.i}" aria-pressed="false"><i style="background:#${C[w.c].toString(16).padStart(6, '0')}"></i><b>${w.pin} → ${w.to}</b><span>${w.job}</span></button></li>`).join('');
const group = (id, title) => `<h5>${title}</h5><p class="why">${LINKS[id].why}</p><ul class="links">${rows(id)}</ul>`;
function showCard() {
  const p = picked;
  $('card').innerHTML = p
    ? `<div class="text"><h4>${p.name}</h4><p>${p.text}</p>${p.facts.length ? `<dl>${p.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${p.id === 'tft' ? '<button class="btn try" type="button" data-play>play the radar</button>' : ''}${p.id === 'wires' ? Object.keys(LINKS).map(id => group(id, P[id].name)).join('') : LINKS[p.id] ? group(p.id, 'Wires') : ''}</div><div class="nav"><button class="btn" type="button" data-go="-1" aria-label="Previous part">←</button><button class="btn" type="button" data-go="1" aria-label="Next part">→</button><button class="btn" type="button" data-go="0">show everything</button></div>`
    : `<div class="text"><h4>What’s inside</h4><p>SAURS is a desk-sized radar. A servo turns an ultrasonic sensor through 180°, and an Arduino draws what it finds on two screens.</p><p>Take it apart, or pick any part to see what it does and what each of its wires is for. The radar keeps running the whole time, with pretend objects around it.</p></div><div class="nav"><button class="btn" type="button" data-go="1">start with part 1 →</button></div>`;
}
function trace(w) {                                  // light up one wire, or none
  wire = w; $('card').querySelectorAll('[data-wire]').forEach(b => { const on = !!w && +b.dataset.wire === w.i; b.setAttribute('aria-pressed', on); if (on) { const box = b.closest('.text'), r = b.getBoundingClientRect(), o = box.getBoundingClientRect(); box.scrollTop += Math.min(0, r.top - o.top - 8) + Math.max(0, r.bottom - o.bottom + 8); } });
  [$('endA'), $('endB')].forEach((e, i) => { e.hidden = !w; if (w) e.textContent = i ? w.to : w.pin; });
  if (w) { if (!showWires) toggleWires(); follow(w); } else if (picked) look(picked);
}
function pick(p, stay) {
  if (game) leaveGame(true);
  if (cover && cover.then) { cover.then = null; release(); }
  picked = p; wire = null; $('endA').hidden = $('endB').hidden = true; showCard(); tags();
  root.querySelectorAll('[data-part]').forEach(b => { const on = !!p && b.dataset.part === p.id; if (b.closest('#s3-list')) b.setAttribute('aria-pressed', on); });
  if (p) { if (p.id === 'wires' && !showWires) toggleWires(); if (want < .99) setWant(1, true); look(p); }
  else if (!stay) go({ ...wide(want), dir: HOME.clone() });
}
function setWant(v, quiet) {                        // 0 = together, 1 = apart
  want = v; $('go').textContent = v > .5 ? 'put it together' : 'take it apart'; if (!quiet) go(wide(v)); }
function toggleWires() { showWires = !showWires; $('wires').setAttribute('aria-pressed', !showWires); if (!showWires && picked === P.wires) pick(null); else if (!showWires && wire) trace(null); }
PARTS.forEach(p => {
  const li = document.createElement('li'); li.innerHTML = `<button type="button" data-part="${p.id}" aria-pressed="false"><span>${p.n}</span>${p.name}</button>`; $('list').append(li);
  p.tag = document.createElement('button'); p.tag.type = 'button'; p.tag.tabIndex = -1; p.tag.className = 'tag'; p.tag.dataset.part = p.id; p.tag.innerHTML = `${p.n}<b>${p.name}</b>`; $('tags').append(p.tag);
});
root.addEventListener('click', e => { const b = e.target.closest('[data-part]'); if (b) { const p = P[b.dataset.part]; pick(p === picked ? null : p); } });
$('card').addEventListener('click', e => { if (e.target.closest('[data-play]')) return playGame(); const l = e.target.closest('[data-wire]'); if (l) { const w = WIRES[l.dataset.wire]; return trace(w === wire ? null : w); }
  const b = e.target.closest('[data-go]'); if (!b) return; const d = +b.dataset.go; if (!d) return pick(null); const n = PARTS.length, i = picked ? (picked.n - 1 + d + n) % n : 0; pick(PARTS[i]); ($('card').querySelector(`[data-go="${d}"]`) || $('card')).focus(); });
$('go').addEventListener('click', () => { const v = want > .5 ? 0 : 1; if (picked) pick(null, true); setWant(v); go({ ...wide(v), dir: HOME.clone() }); });
$('wires').addEventListener('click', toggleWires);
$('home').addEventListener('click', () => { pick(null); });
let running = !still; const playText = () => $('play').textContent = running ? 'pause sweep' : 'run sweep'; playText();
$('play').addEventListener('click', () => { running = !running; playText(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && game) return leaveGame(); if (e.key === 'Escape' && picked) wire ? trace(null) : pick(null); });

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, hover = null;
const under = e => { const b = canvas.getBoundingClientRect(); mouse.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(PARTS.filter(p => p.group.visible).map(p => p.group), true).find(h => h.object.isMesh); return h ? { part: h.object.userData.part, wire: h.object.userData.wire } : null; };
function hit(u) {                                    // clicked the model
  if (!u) return wire ? trace(null) : picked && pick(null);
  if (u.wire) { if (picked !== P.wires && picked !== P[u.wire.part]) pick(P[u.wire.part]); return trace(u.wire === wire ? null : u.wire); }
  pick(u.part === picked && !wire ? null : u.part);
}
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
let tap = null;                                      // a click on the radar screen waits a moment, in case it's a double
canvas.addEventListener('pointerup', e => {
  const click = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6; down = null; if (!click) return;
  if (tap) { const near = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30, first = tap; clearTimeout(tap.timer); tap = null; if (near) return playGame(); hit(first.u); }
  const u = under(e); if (u && u.part === P.tft) tap = { u, x: e.clientX, y: e.clientY, timer: setTimeout(() => { tap = null; hit(u); }, 300) }; else hit(u);
});
canvas.addEventListener('pointermove', e => { if (!e.buttons) hover = e; });

/* ---------- The game: fly to the radar screen, then open the real game out of it ----------
   The camera stops where both pictures are the same size and in the same place, so they read as one screen. */
let game = null, cover = null;                       // game: { from: the view to go back to }. cover: the game's page, u = 0 (the model's screen) to 1 (open)
const page = $('game'), glass = page.querySelector('.screen'), face = glass.querySelector('canvas'), frameEl = document.createElement('div'); frameEl.className = 'rim'; frameEl.hidden = true; page.append(frameEl);
const view = () => { const to = flight ? flight.to : goal, off = camera.position.clone().sub(orbit.target); return { target: (to ? to.target : orbit.target).clone(), dist: to ? to.dist : off.length(), dir: (to && to.dir || off).clone().normalize(), part: picked, wire }; };
const spotOn = (x, y) => V(-1.57 + x * 3.5 / 160, 1.4 - y * 2.8 / 128, .3);   // a pixel of the model's screen, in the screen's own space
const seat = () => {                                 // where the sensor point sits in the open game, and how many pixels make a cm
  glass.style.transform = 'none'; const a = glass.getBoundingClientRect(), c = face.getBoundingClientRect();
  return { a, cm: c.width / 224, x: c.left + c.width / 2, y: c.top + c.height * 110 / 118 };
};
const facing = () => {                               // straight in front of the screen, lined up with the game
  const shut = page.hidden; page.hidden = false; const { cm, x, y } = seat(), c = canvas.getBoundingClientRect(); page.hidden = shut;
  const now = apart; apart = want; arrange(); const g = P.tft.group; g.updateWorldMatrix(true, false);
  const px = cm / 1.15, unit = px * 160 / 3.5, half = 64 * px + 8, mid = Math.min(c.height - half, Math.max(half, y - c.top - 54.5 * px));   // keep all of it in view
  const at = spotOn(80, 64); at.x -= (x - c.left - c.width / 2) / unit; at.y += (mid - c.height / 2 + lift) / unit;
  const o = { target: at.applyMatrix4(g.matrixWorld), dir: V(0, 0, 1).transformDirection(g.matrixWorld), dist: c.height / (2 * Math.tan(rad(camera.fov / 2)) * unit) }; apart = now; arrange(); return o;
};
const block = on => { for (const e of [canvas, $('tags'), root.querySelector('.bar')]) e.inert = on; canvas.parentElement.classList.toggle('playing', on); };
const release = () => { block(false); orbit.enabled = true; };
function playGame() {
  if (game || cover) return;
  const from = view(); if (picked) pick(null, true);
  game = { from }; block(true); orbit.enabled = false; orbit.minDistance = 2; flyTo(facing(), 1200);
}
function openGame() {
  page.hidden = false; page.scrollTop = 0; pad.follow({ angle, dir, dots: trail }); pad.hold(false);
  cover = { u: still ? .999 : 0, way: 1 }; $('back').focus({ preventScroll: true });
}
function paintCover() {                              // slide between the model's screen and the game's own place on the page
  const { a, cm, x, y } = seat(), c = canvas.getBoundingClientRect(), m = P.tft.group.matrixWorld, e = ease(cover.u); camera.updateMatrixWorld();
  const px = v => { v.applyMatrix4(m).project(camera); return [c.left + (v.x + 1) / 2 * c.width, c.top + (1 - v.y) / 2 * c.height]; };
  const [sx, sy] = px(spotOn(80, 118.5)), k = (Math.abs(px(spotOn(137.5, 118.5))[0] - sx) / 50 / cm) ** (1 - e), ox = x - a.left, oy = y - a.top, p = cm / 1.15, rim = glass.clientLeft;
  const cut = [oy - 118.5 * p, a.width - ox - 80 * p, a.height - oy - 9.5 * p, ox - 80 * p].map(v => rim + (v - rim) * (1 - e)), tx = (sx - x) * (1 - e) + ox * (1 - k), ty = (sy - y) * (1 - e) + oy * (1 - k);   // how much to hide: top, right, bottom, left
  glass.style.transformOrigin = '0 0'; glass.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
  glass.style.clipPath = `inset(${cut.map(v => v + 'px').join(' ')})`; glass.style.opacity = frameEl.style.opacity = Math.min(1, cover.u / .12); pad.trim(Math.max(0, cut[3] - rim) / cm);
  const b = page.getBoundingClientRect(); frameEl.hidden = false;   // the white frame opens along with the picture
  Object.assign(frameEl.style, { left: a.left - b.left + tx + cut[3] * k - rim + 'px', top: a.top - b.top + ty + cut[0] * k - rim + 'px', width: (a.width - cut[1] - cut[3]) * k + 2 * rim + 'px', height: (a.height - cut[0] - cut[2]) * k + 2 * rim + 'px' });
  page.style.setProperty('--in', e); page.style.setProperty('--late', ease((cover.u - .45) / .55)); page.style.overflow = 'hidden';
}
const unpaint = () => { frameEl.hidden = true; pad.trim(0); glass.removeAttribute('style'); page.removeAttribute('style'); };
function moveCover(dt) {
  cover.u = Math.min(1, Math.max(0, cover.u + cover.way * dt / (cover.way > 0 ? .7 : .55)));
  if (cover.then && cover.u < .35) { const then = cover.then; cover.then = null; then(); }
  if (cover.way > 0 && cover.u === 1) { cover.way = 0; unpaint(); } else if (cover.way < 0 && cover.u === 0) { cover = null; page.hidden = true; unpaint(); } else paintCover();
}
function leaveGame(stay) {                           // stay: something else already chose where to look
  if (!game) return; const { from } = game; game = null;
  const home = () => { release(); if (from.part) { pick(from.part); if (from.wire) trace(from.wire); } flyTo(from, 1200); $('start').focus({ preventScroll: true }); };
  if (cover) { take(pad.get()); pad.hold(true); }
  if (cover && !stay && !still) { cover.way = -1; cover.then = home; return; }
  if (cover) { const shut = () => { if (!cover) { page.hidden = true; unpaint(); } }; cover = null; if (still) shut(); else page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240 }).finished.then(shut, shut); }
  if (stay) release(); else home();
}
$('start').addEventListener('click', playGame); $('back').addEventListener('click', () => leaveGame());

/* ---------- Every frame ---------- */
const fade = (o, mats, to, k) => {
  if (o.dim === to) return; o.dim = Math.abs(to - o.dim) < .01 ? to : o.dim + (to - o.dim) * k;
  mats.forEach(m => { const see = m.userData.see || o.dim < 1; if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.opacity = m.userData.base * o.dim; m.depthWrite = o.dim > .5; });
};
const size = () => { const w = canvas.parentElement.clientWidth, h = canvas.parentElement.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const bar = root.querySelector('.bar').offsetHeight, small = innerWidth <= 960 || bar > 70, top = small ? 60 : 0, bottom = small ? bar + 10 : 0;   // on small screens, center the model between the title and the buttons
  tight = h / (h - top - bottom); lift = (bottom - top) / 2; camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h); camera.updateProjectionMatrix(); };
let W0 = 0;
new ResizeObserver(() => { const w = canvas.parentElement.clientWidth; size(); if (w !== W0) { W0 = w; if (game) { if (flight) flight.to = facing(); else go(facing()); } else if (picked) look(picked); else go(wide(want)); } }).observe(canvas.parentElement);
let last = 0, tick = 0; const at = new THREE.Vector3(), STEP = 70;
function frame(t) {
  if (cover && !cover.way) { last = t; if (!goal && !flight) return; }   // the game covers the model, so let it rest
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const k = still ? 1 : 1 - Math.exp(-dt * 5);
  if (apart !== want) { const m = still ? 1 : dt / 1.9; apart = Math.abs(want - apart) <= m ? want : apart + Math.sign(want - apart) * m; arrange(); }
  if (running && !cover) { tick += dt * 1000; while (tick >= STEP) { tick -= STEP; step(); } }
  if (flight) fly(dt); else glide(k); orbit.update(); if (!game && !cover && !goal && !flight && orbit.minDistance < 9) orbit.minDistance = 9;
  if (game && !cover && apart === want && (flight ? flight.p > .88 : !goal)) openGame();   // start opening while the camera is still settling
  if (cover && cover.way) moveCover(dt);
  if (hover) { canvas.classList.toggle('over', !!under(hover)); hover = null; }
  PARTS.forEach(p => { if (p.id !== 'wires') fade(p, p.mats, !picked || picked === p || wire && (p.id === 'shield' || p.id === wire.part) ? 1 : .07, k); });
  [...WIRES, ...TIES].forEach(w => fade(w, w.mats, wire ? (w === wire ? 1 : .07) : !picked || picked === P.wires || picked === P.shield || picked.id === w.part ? 1 : .05, k));
  P.wires.group.visible = showWires; floor.material.opacity += ((picked ? .16 : .5) - floor.material.opacity) * k;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (apart > .6) PARTS.forEach(p => { if (p.id === 'wires') at.copy(P.shield.group.position).lerp(P.sensor.group.position, .5); else { at.copy(p.mid).applyMatrix4(p.group.matrixWorld); } at.project(camera); p.tag.style.transform = `translate(${(at.x + 1) / 2 * cw}px, ${(1 - at.y) / 2 * ch}px) translate(-12px, -12px)`; p.tag.style.display = p.id === 'wires' && !showWires ? 'none' : ''; });
  pulses.forEach((m, i) => { m.visible = !!wire && !still && apart > .9; if (m.visible) { const u = (t / 1600 + i / 3) % 1; m.position.copy(wire.curve.getPoint(wire.back ? u : 1 - u)); } });
  if (wire) [[$('endA'), 0], [$('endB'), 1]].forEach(([e, u]) => { at.copy(wire.curve.getPoint(u)).project(camera); e.style.transform = `translate(${(at.x + 1) / 2 * cw}px, ${(1 - at.y) / 2 * ch}px) translate(-50%, ${u ? '14px' : '-38px'})`; });
  reflect(); renderer.render(scene, camera);
}

scene.updateMatrixWorld(true);
const MID = { sensor: [0, 3.1, -1.5], mount: [2.2, 3, -.7], servo: [.6, -.6, .6], tower: [2.4, 2.2, 2.4], tft: [2.6, 0, .3], frame: [4.25, 7.5, -2.2], lcd: [3.4, -1.3, .6], pack: [1.2, 0, 0], card: [3.75, 0, 0], shield: [3.3, 0, 1.8], uno: [3, 0, 2], base: [4.2, 0, -1] };
PARTS.forEach(p => p.mid = V(...(MID[p.id] || [0, 0, 0])));
size(); { const h = wide(0); orbit.target.copy(h.target); camera.position.copy(HOME).multiplyScalar(h.dist).add(h.target); W0 = canvas.parentElement.clientWidth; }
clear(); reading(); arrange(); aim(); showCard();
document.fonts.ready.then(reading);
root.classList.add('ready');
new IntersectionObserver(es => renderer.setAnimationLoop(es[es.length - 1].isIntersecting ? frame : null)).observe(canvas.parentElement);   // rests while off screen
