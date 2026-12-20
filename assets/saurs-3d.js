// The 3D model of SAURS. Built with three.js (assets/three), and loaded only when a visitor scrolls near it.
import * as THREE from 'three';
import { OrbitControls } from './three/OrbitControls.js';
import { RoomEnvironment } from './three/RoomEnvironment.js';
import { RoundedBoxGeometry } from './three/RoundedBoxGeometry.js';
import { FONT, radar } from './radar.js';

const $ = id => document.getElementById('s3-' + id), root = document.querySelector('.s3'), V = (x, y, z) => new THREE.Vector3(x, y, z), rad = d => d * Math.PI / 180;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- What each part is ----------
   move: how far it travels (cm) when taken apart. when: its turn, 0 = first off. from: the side the camera looks from. */
const KIT = 'from the radar kit', OURS = 'we added this';
const PARTS = [
  { id: 'sensor', name: 'Ultrasonic sensor', src: KIT, move: [0, 10.7, -3.4], when: .42, from: [.55, .35, -1],
    text: 'The eyes. One metal can sends out a burst of sound too high to hear, and the other listens for the echo. The longer the echo takes, the farther away the object is.',
    facts: [['Model', 'HC-SR04']] },
  { id: 'mount', name: 'Sensor mount', src: KIT, move: [0, 7.4, 0], when: .46, from: [.7, .4, 1],
    text: 'A black acrylic bracket that holds the sensor upright. It sits on the white horn of the servo, so the sensor turns wherever the servo points.',
    facts: [['Turns', '180°'], ['Material', 'acrylic']] },
  { id: 'servo', name: 'Servo', src: KIT, move: [0, 4.2, 0], when: .5, from: [1, .35, .8],
    text: 'The muscle. It turns the sensor 2° at a time, waits for a reading, then moves on. It sweeps one way, clears the screen, and sweeps back.',
    facts: [['Step', '2° per reading']] },
  { id: 'tower', name: 'Tower', src: KIT, move: [0, .9, -1.5], when: .55, from: [1, .45, .9],
    text: 'An acrylic platform on four brass standoffs. It lifts the sensor up behind the screens and leaves room underneath for the servo to hang.',
    facts: [['Holds', 'servo and sensor']] },
  { id: 'tft', name: 'Radar screen', src: KIT, move: [0, 6.6, 8.6], when: .1, from: [.15, .45, 1],
    text: 'Draws the radar map: range rings, a green sweep line, and a red dot for every object within 100 cm. Nothing in range leaves a yellow dot at the edge. The circles show where our pretend objects are; the real screen draws only the dots.',
    facts: [['Model', 'ST7735, 1.8", 128×160'], ['Talks over', 'SPI']] },
  { id: 'frame', name: 'Display frame', src: KIT, move: [0, 4.6, 4.4], when: .2, from: [.75, .4, 1],
    text: 'Two side panels and a tilted front panel that lock together with tabs. The tilt points the radar screen up at you. Most of the wires are tucked behind it.',
    facts: [['Material', 'black acrylic']] },
  { id: 'lcd', name: 'LCD readout', src: OURS, move: [0, -.4, 10.6], when: 0, from: [.2, .3, 1],
    text: 'Shows the exact angle and distance as numbers, so you don’t have to guess them from the dots. We added it late, and the frame had no spot for it.',
    facts: [['Size', '16 characters × 2 lines'], ['Talks over', 'I2C, address 0x27']] },
  { id: 'pack', name: 'I2C backpack', src: OURS, move: [0, -.4, 7.6], when: .05, from: [-.5, .5, -1],
    text: 'A small board on the back of the LCD that cuts its wiring down to four wires. The blue knob sets the contrast. Ours came turned all the way down, so the LCD lit up but looked blank until we found it.',
    facts: [['Talks over', 'I2C']] },
  { id: 'card', name: 'Cardboard bracket', src: OURS, move: [0, -.4, 4.4], when: .08, from: [.8, .5, 1],
    text: 'The frame had no spot for a second screen. We cut cardboard to shape and hot-glued it to the frame, which put the LCD at the right height and left room for the wires.',
    facts: [['Material', 'cardboard and hot glue']] },
  { id: 'shield', name: 'Sensor shield', src: KIT, move: [0, 4.1, 0], when: .34, from: [.35, 1, .8],
    text: 'Plugs into the top of the Arduino and gives every pin its own power and ground beside it, so each module connects straight to the board without a breadboard.',
    facts: [['Model', 'Sensor Shield V5'], ['Each pin', 'ground, power, signal']] },
  { id: 'uno', name: 'Arduino Uno', src: KIT, move: [0, 1.3, 0], when: .4, from: [-.6, .75, .8],
    text: 'The brain. It turns the servo, times each echo, works out the distance, and updates both screens. It runs our program, SAURS.ino.',
    facts: [['Distance', 'echo µs × 0.034 ÷ 2'], ['Power', 'USB cable']] },
  { id: 'base', name: 'Base plate', src: KIT, move: [0, -.8, 0], when: .55, from: [.7, .8, 1],
    text: 'One long sheet of black acrylic that everything stands on: the Arduino and screens in front, and the sensor tower behind.',
    facts: [['Material', 'black acrylic']] },
  { id: 'wires', name: 'Wires', src: null, move: [0, 0, 0], when: 0, from: [1, .6, .9],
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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 300);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .6;
const sun = new THREE.DirectionalLight(0xfff6ea, 1.9); sun.position.set(14, 30, 18); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -16, near: 5, far: 80 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
const rim = new THREE.DirectionalLight(0xffb070, .45); rim.position.set(-26, 7, 5);
scene.add(sun, rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShadowMaterial({ opacity: .42 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.15; floor.receiveShadow = true; scene.add(floor);

/* ---------- Materials and small builders (all sizes in cm) ---------- */
const M = (color, rough = .55, metal = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
const acrylic = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: .2, specularIntensity: .4, clearcoat: .25, clearcoatRoughness: .08 });
const edge = new THREE.LineBasicMaterial({ color: 0xF3EBDD, transparent: true, opacity: .3 });
const brass = M(0xc9973f, .3, 1), steel = M(0xd4d6d8, .28, 1), black = M(0x141414, .6), white = M(0xeeece6, .5), gold = M(0xe2bd63, .35, 1);
const blueBoard = M(0x12459b, .5), greenBoard = M(0x1c7a45, .5), blackBoard = M(0x17191c, .5), cardboard = M(0xb98a56, .95), servoBlue = new THREE.MeshPhysicalMaterial({ color: 0x1f5fe0, roughness: .3, clearcoat: .5 });

const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
const box = (to, w, h, d, mat, x, y, z, r = 0) => add(to, r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cyl = (to, r, h, mat, x, y, z, axis = 'y', seg = 28) => { const m = add(to, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z); if (axis === 'z') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.z = Math.PI / 2; return m; };
const outline = m => { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), edge)); return m; };
const many = (to, geo, mat, spots) => { const m = new THREE.InstancedMesh(geo, mat, spots.length), t = new THREE.Matrix4(); spots.forEach((s, i) => m.setMatrixAt(i, t.makeTranslation(...s))); m.castShadow = true; to.add(m); return m; };
const standoff = (to, x, z, y0, h, r = .26) => { cyl(to, r, h, brass, x, y0 + h / 2, z, 'y', 6); };
const screw = (to, x, y, z, axis = 'z', s = 1) => {
  const g = new THREE.Group(); g.position.set(x, y, z); to.add(g);
  cyl(g, .27, .12, steel, 0, 0, 0, 'z'); box(g, .3, .06, .03, black, 0, 0, .06); box(g, .06, .3, .03, black, 0, 0, .06);
  if (axis === 'y') g.rotation.x = -Math.PI / 2; g.scale.setScalar(s); return g;
};
const label = (w, h, scale, draw) => {            // printed text on a board
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const x = c.getContext('2d'); x.scale(scale, scale); draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
};
const print = (x, text, px, py, size, align = 'left') => { x.font = `700 ${size}px Archivo, Arial, sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(text, px, py); };

/* ---------- Base plate ---------- */
const AXIS = -11.6, TILT = rad(31);              // where the servo turns, and how far the front panel leans back
{ const g = P.base.group; outline(box(g, 9, .3, 16.4, acrylic, 0, -.15, -7.2)); [[-4.15, -1.1], [4.15, -1.1]].forEach(([x, z]) => screw(g, x, .07, z, 'y', .8)); }

/* ---------- Arduino Uno ---------- */
{ const g = P.uno.group; g.position.set(0, 1.35, -2.95);
  const s = new THREE.Shape([[-3.43, -2.67], [2.95, -2.67], [3.2, -2.42], [3.2, -.9], [3.43, -.65], [3.43, 1.95], [3.2, 2.2], [3.2, 2.67], [-3.43, 2.67]].map(p => new THREE.Vector2(...p)));
  const b = add(g, new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: false }), M(0x0f5f86, .5)); b.rotation.x = -Math.PI / 2; b.position.y = -.08;
  box(g, 1.6, 1.08, 1.2, steel, -3.25, .62, -1.35); box(g, .05, .74, .8, black, -4.06, .62, -1.35);
  box(g, 1.4, 1.1, .9, black, -2.95, .63, 1.85, .06); cyl(g, .3, .05, M(0x000000), -3.66, .68, 1.85, 'x');
  box(g, 3.5, .36, .85, black, .95, .26, 1.1, .04); many(g, new THREE.BoxGeometry(.05, .22, .12), steel, Array.from({ length: 28 }, (_, i) => [-.65 + (i % 14) * .246, .15, i < 14 ? .62 : 1.58]));
  [[-.15, 4.7, -2.4], [-.65 + .85, 2.0, 2.4], [2.15, 1.55, 2.4]].forEach(([x, w, z]) => box(g, w, .85, .25, black, x + .35, .5, z));
  cyl(g, .32, .7, steel, -1.75, .43, .35); cyl(g, .32, .7, steel, -1.75, .43, 1.15);
  box(g, .6, .2, .6, steel, -2.6, .16, -2.25); cyl(g, .16, .16, M(0xc0392b), -2.6, .32, -2.25);
  box(g, .18, .12, .1, M(0x30ff70, .4, 0, { emissive: 0x20e060, emissiveIntensity: 1.5 }), 2.5, .14, -.5);
  const t = label(2.6, 1, 80, x => { x.fillStyle = '#fff'; print(x, 'UNO', 1.3, .5, .8, 'center'); }); t.rotation.x = -Math.PI / 2; t.position.set(.9, .085, -.9); g.add(t);
  [[-2.1, 2.4], [2.9, 2.0], [2.9, -.7], [-2.0, -2.35]].forEach(([x, z]) => standoff(g, x, z, -1.35, 1.27, .22));
}

/* ---------- Sensor Shield V5 ---------- */
const dPin = n => -2.35 + (13 - n) * .36, aPin = n => -.5 + n * .36, ROW = { G: -1.95, V: -1.65, S: -1.35 };
{ const g = P.shield.group; g.position.set(0, 2.75, -2.95);
  box(g, 6.3, .16, 5.34, blueBoard, .3, 0, 0, .05);
  [[.2, 4.7, -2.4], [.55, 2.0, 2.4], [2.5, 1.55, 2.4]].forEach(([x, w, z]) => { box(g, w, .22, .25, black, x, -.19, z); many(g, new THREE.BoxGeometry(.055, .55, .055), gold, Array.from({ length: Math.round(w / .254) }, (_, i) => [x - w / 2 + .13 + i * .254, -.5, z])); });
  const R = M(0xb3261e), Y = M(0xe0b020), K = black;                           // red for power, yellow for signal, black for ground
  const pin = new THREE.BoxGeometry(.065, .62, .065), rows = (z, xs, mat) => { box(g, xs.at(-1) - xs[0] + .32, .24, .27, mat, (xs[0] + xs.at(-1)) / 2, .2, z); many(g, pin, gold, xs.map(x => [x, .5, z])); };
  const ds = Array.from({ length: 14 }, (_, i) => dPin(13 - i)), as = Array.from({ length: 6 }, (_, i) => aPin(i));
  rows(ROW.G, ds, K); rows(ROW.V, ds, R); rows(ROW.S, ds, Y);
  rows(.75, as, K); rows(1.05, as, R); rows(1.35, as, Y);
  box(g, 3.2, .62, .75, black, .2, .38, -.55, .04); box(g, .85, .9, .75, M(0x2a6fe8, .4), -1.9, .52, 1.75, .04); cyl(g, .13, .04, steel, -2.1, .98, 1.75); cyl(g, .13, .04, steel, -1.7, .98, 1.75);
  box(g, .6, .25, .6, steel, -2.3, .2, .4); cyl(g, .17, .2, black, -2.3, .4, .4);
  box(g, .18, .12, .1, M(0xff5040, .4, 0, { emissive: 0xff3020, emissiveIntensity: 1.6 }), -2.6, .13, -.6);
  const t = label(3.4, .5, 110, x => { x.fillStyle = '#fff'; print(x, 'Sensor Shield V5.0', 0, .25, .33); }); t.rotation.x = -Math.PI / 2; t.position.set(1.5, .085, .25); g.add(t);
}

/* ---------- Display frame: two side panels and the tilted front ---------- */
const slope = y => -(y - 4.4) * Math.tan(TILT);
{ const g = P.frame.group, top = 10.5, front = [[0, 0], [0, 4.4], [slope(top), top], [slope(top) - 2.0, top - 1.1], [-3.2, 4.2], [-3.2, 0]];
  P.frame.sides = [-1, 1].map(side => {
    const s = new THREE.Shape(front.map(p => new THREE.Vector2(...p)));
    const slot = (z, y, w, h, a) => { const c = Math.cos(a), n = Math.sin(a); s.holes.push(new THREE.Path([[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => new THREE.Vector2(z + u * c - v * n, y + u * n + v * c)))); };
    slot(-1.4, 5.3, .16, .55, TILT); slot(-3.5, 8.7, .16, .55, TILT); slot(-1.5, .85, .65, .35, 0);
    const m = outline(add(g, new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), acrylic, side * 3.95 + .15, 0, 0)); m.rotation.y = -Math.PI / 2; m.userData.side = side; return m;
  });
  const f = P.frame.face = new THREE.Group(); f.position.set(0, 7.4, slope(7.4) - .3); f.rotation.x = -TILT; g.add(f);
  const s = new THREE.Shape([[-3.8, -3.4], [3.8, -3.4], [3.8, 3.4], [-3.8, 3.4]].map(p => new THREE.Vector2(...p)));
  s.holes.push(new THREE.Path([[-2.2, -1.65], [2.2, -1.65], [2.2, 1.65], [-2.2, 1.65]].map(p => new THREE.Vector2(...p))));
  for (let i = 0; i < 8; i++) s.holes.push(new THREE.Path().absarc(-2.48, -.95 + i * .254, .08, 0, 7));
  outline(add(f, new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), acrylic, 0, 0, -.15));
}

/* ---------- Screens: the same pixels SAURS.ino draws ---------- */
const PX = 5, tftC = document.createElement('canvas'); tftC.width = 160 * PX; tftC.height = 128 * PX; const tx = tftC.getContext('2d');
const tftT = new THREE.CanvasTexture(tftC); tftT.colorSpace = THREE.SRGBColorSpace; tftT.anisotropy = 8;
const lcdC = document.createElement('canvas'); lcdC.width = 1024; lcdC.height = 256; const lx = lcdC.getContext('2d');
const lcdT = new THREE.CanvasTexture(lcdC); lcdT.colorSpace = THREE.SRGBColorSpace; lcdT.anisotropy = 8;
const glow = map => new THREE.MeshBasicMaterial({ map, toneMapped: false });

/* ---------- Radar screen ---------- */
{ const g = P.tft.group; g.position.set(0, 7.4, slope(7.4) - .3); g.rotation.x = -TILT;
  box(g, 5.6, 3.5, .16, M(0x9c1f22, .5), -.15, 0, -.26); box(g, 4.36, 3.26, .42, white, 0, 0, .06, .04);
  box(g, .42, 2.0, .02, M(0xd39a2a, .35), -1.94, -.05, .28); box(g, 3.72, 2.94, .03, M(0x0a1020, .15), .18, 0, .275);
  add(g, new THREE.PlaneGeometry(3.5, 2.8), glow(tftT), .18, 0, .3).castShadow = false;
  box(g, .26, 2.05, .25, black, -2.48, -.06, -.46); many(g, new THREE.BoxGeometry(.05, .05, .7), gold, Array.from({ length: 8 }, (_, i) => [-2.48, -.95 + i * .254, -.6]));
  [[-2.46, 1.5], [2.46, 1.5], [-2.46, -1.5], [2.46, -1.5]].forEach(([x, y]) => screw(g, x, y, .22));
}

/* ---------- LCD, its backpack, and the cardboard ---------- */
{ const g = P.lcd.group; g.position.set(0, 2.95, 1.35); g.rotation.x = -.1;
  box(g, 8, 3.6, .16, greenBoard, 0, 0, 0, .04); box(g, 7.1, 2.4, .7, black, 0, -.22, .4, .06);
  add(g, new THREE.PlaneGeometry(6.4, 1.6), glow(lcdT), 0, -.22, .755).castShadow = false;
  many(g, new THREE.BoxGeometry(.11, .22, .14), steel, Array.from({ length: 16 }, (_, i) => [-3.15 + i * .254, 1.56, .1]));
  box(g, .12, .9, .3, M(0xffffff, .4, 0, { emissive: 0xbfe0ff, emissiveIntensity: 1.2 }), 3.66, -.2, .2);
  [[-3.75, 1.55], [3.75, 1.55], [-3.75, -1.55], [3.75, -1.55]].forEach(([x, y]) => { cyl(g, .2, .18, gold, x, y, 0, 'z'); cyl(g, .12, .19, black, x, y, 0, 'z'); });
}
{ const g = P.pack.group; g.position.set(-1.25, 3.75, .78); g.rotation.x = -.1;     // mounted facing the back
  box(g, 4.2, 1.9, .14, blackBoard, 0, 0, 0, .03);
  box(g, 1.0, .75, .22, M(0x0b0b0c, .4), -.2, .05, -.17); many(g, new THREE.BoxGeometry(.06, .16, .06), steel, Array.from({ length: 16 }, (_, i) => [-.64 + (i % 8) * .125, i < 8 ? -.4 : .5, -.1]));
  box(g, .68, .68, .46, M(0x2470ff, .4), -1.35, .05, -.3, .03); cyl(g, .2, .05, white, -1.35, .05, -.54, 'z'); box(g, .28, .06, .03, black, -1.35, .05, -.575);
  many(g, new THREE.BoxGeometry(.06, .06, .42), gold, Array.from({ length: 16 }, (_, i) => [-1.9 + i * .254, .8, .2])); box(g, 4.1, .24, .2, black, 0, .8, .16);
  box(g, .26, 1.05, .25, black, 1.9, -.1, -.18); many(g, new THREE.BoxGeometry(.5, .05, .05), gold, [0, 1, 2, 3].map(i => [2.2, -.48 + i * .254, -.22]));
}
{ const g = P.card.group; g.position.set(0, 2.75, .62);
  [-3.75, 3.75].forEach(x => { box(g, .42, 3.1, 1.05, cardboard, x, 0, 0); many(g, new THREE.BoxGeometry(.43, .03, 1.06), M(0x8f6638, 1), Array.from({ length: 7 }, (_, i) => [x, -1.3 + i * .43, 0])); const glue = add(g, new THREE.SphereGeometry(.22, 16, 12), M(0xf3eee0, .25), x * .95, 1.1, -.45); glue.scale.set(1, .7, .8); });
}

/* ---------- Tower, servo, mount, sensor ---------- */
{ const g = P.tower.group; g.position.set(0, 0, AXIS);
  const s = new THREE.Shape([[-2.7, -2.6], [2.7, -2.6], [2.7, 2.6], [-2.7, 2.6]].map(p => new THREE.Vector2(...p)));
  s.holes.push(new THREE.Path([[-.63, -.62], [.63, -.62], [.63, 1.7], [-.63, 1.7]].map(p => new THREE.Vector2(...p))));
  const p = outline(add(g, new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), acrylic, 0, 6, 0)); p.rotation.x = -Math.PI / 2;
  [[-2.25, -2.15], [2.25, -2.15], [-2.25, 2.15], [2.25, 2.15]].forEach(([x, z]) => { standoff(g, x, z, 0, 2.95); cyl(g, .16, .12, steel, x, 3, z); standoff(g, x, z, 3.05, 2.95); screw(g, x, 6.36, z, 'y'); });
}
{ const g = P.servo.group; g.position.set(0, 6.3, AXIS);
  box(g, 1.2, 2.2, 2.28, servoBlue, 0, -.55, -.55, .05); box(g, 1.18, .24, 3.2, servoBlue, 0, .13, -.55, .03);
  cyl(g, .58, .42, servoBlue, 0, .7, 0); cyl(g, .3, .42, servoBlue, 0, .7, -.6); cyl(g, .24, .3, white, 0, 1.02, 0, 'y', 18);
  screw(g, 0, .27, .83, 'y', .55); screw(g, 0, .27, -1.93, 'y', .55);
  const t = label(1.5, .7, 110, x => { x.fillStyle = '#f5f5f5'; x.fillRect(0, 0, 1.5, .7); x.fillStyle = '#222'; print(x, 'SERVO', .75, .36, .34, 'center'); }); t.rotation.y = Math.PI / 2; t.position.set(.605, -.75, -.55); g.add(t);
}
const spin = {};                                    // the two parts that turn with the servo
for (const id of ['mount', 'sensor']) { P[id].group.position.set(0, 7.5, AXIS); spin[id] = new THREE.Group(); P[id].group.add(spin[id]); }
{ const g = spin.mount;
  cyl(g, .42, .34, white, 0, 0, 0); box(g, 3.4, .16, .62, white, 0, .1, 0, .06); box(g, 3.2, .7, .12, white, 0, .45, -.28, .04);
  const s = new THREE.Shape([[-2.7, 2.1], [-2.7, 4.5], [2.7, 4.5], [2.7, 2.1], [1.75, 2.1], [1.75, .2], [-1.75, .2], [-1.75, 2.1]].map(p => new THREE.Vector2(...p)));
  s.holes.push(new THREE.Path([[-.95, .95], [.95, .95], [.95, 2.9], [-.95, 2.9]].map(p => new THREE.Vector2(...p))));
  outline(add(g, new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), acrylic, 0, 0, -.68));
  [[-2.35, 2.45], [2.35, 2.45], [-2.35, 4.15], [2.35, 4.15]].forEach(([x, y]) => cyl(g, .1, 1.0, steel, x, y, -.35, 'z', 12));
}
{ const g = spin.sensor, z = -.95;
  box(g, 5.05, 2.05, .16, blueBoard, 0, 3.3, z, .04);
  [-1.32, 1.32].forEach(x => {
    cyl(g, .8, 1.2, steel, x, 3.32, z - .66, 'z', 40); add(g, new THREE.TorusGeometry(.74, .07, 10, 40), steel, x, 3.32, z - 1.27);
    cyl(g, .67, .02, M(0x2a2b2d, .8), x, 3.32, z - 1.265, 'z', 40);
    for (let i = -4; i <= 4; i++) { const w = 2 * Math.sqrt(.45 - (i * .15) ** 2); if (w > 0) { box(g, w, .022, .02, steel, x, 3.32 + i * .15, z - 1.28); box(g, .022, w, .02, steel, x + i * .15, 3.32, z - 1.28); } }
  });
  cyl(g, .2, .36, steel, 0, 4.05, z - .2, 'z').scale.x = 1.9;
  const t = label(1.4, .4, 130, x => { x.fillStyle = '#fff'; print(x, 'HC-SR04', .7, .2, .28, 'center'); }); t.rotation.y = Math.PI; t.position.set(0, 3.45, z - .085); g.add(t);
  box(g, 1.1, .3, .3, black, 0, 2.55, z + .2); many(g, new THREE.BoxGeometry(.06, .06, .8), gold, [0, 1, 2, 3].map(i => [-.38 + i * .254, 2.55, z + .5]));
}

/* ---------- Wires ----------
   Each one: color, its pin on the part, its pin on the shield, what it does, shield x and z, and 'in' if the signal runs toward the Arduino. */
const C = { red: 0xd93025, brown: 0x7a4a2a, orange: 0xff8a1f, yellow: 0xf5c518, green: 0x2fa35a, blue: 0x2f6fe0, purple: 0x8d5bd0, gray: 0x9a9a9a, white: 0xeeeeee };
const GND = 'Completes the circuit back to the Arduino.';
const LINKS = {
  sensor: { why: 'Two wires power it and two time the echo.', at: i => V(-.38 + i * .254, 2.55, -.6), out: V(0, 0, 1), side: V(1, 0, 0), land: V(1, 0, 0), spin: true, wires: [
    ['white', 'VCC', 'power', 'Powers the sensor.', dPin(7), ROW.V],
    ['purple', 'Trig', 'D6', 'The Arduino sends a 10 µs pulse here to start each burst of sound.', dPin(6), ROW.S],
    ['gray', 'Echo', 'D5', 'Stays high until the sound comes back. The Arduino times it to work out the distance.', dPin(5), ROW.S, 'in'],
    ['blue', 'GND', 'ground', GND, dPin(4), ROW.G, 'in']] },
  servo: { why: 'Two wires power it and one sets the angle.', at: i => V(-.14 + i * .14, -1.35, .52), out: V(0, 0, 1), side: V(1, 0, 0), turn: V(0, 1, 0), land: V(0, 0, 1), bare: true, wires: [
    ['brown', 'GND', 'ground', GND, dPin(3), ROW.G, 'in'],
    ['red', 'VCC', 'power', 'Powers the motor.', dPin(3), ROW.V],
    ['orange', 'Signal', 'D3', 'Carries a repeating PWM pulse. Its length tells the servo which angle to turn to.', dPin(3), ROW.S]] },
  tft: { why: 'Three wires power it. The other five send the picture over SPI.', at: i => V(-2.48, .83 - i * .254, -.6), out: V(0, 0, -1), side: V(0, -1, 0), land: V(1, 0, 0), wires: [
    ['red', 'LED', 'power', 'Lights the screen from behind.', dPin(13), ROW.V],
    ['brown', 'SCK', 'D13', 'The clock. Each tick tells the screen to read the next bit.', dPin(13), ROW.S],
    ['orange', 'SDA', 'D11', 'Carries the picture and commands, one bit at a time.', dPin(11), ROW.S],
    ['yellow', 'A0', 'D9', 'Says whether the next byte is a command or part of the picture.', dPin(9), ROW.S],
    ['green', 'RESET', 'D8', 'Restarts the screen cleanly when the program begins.', dPin(8), ROW.S],
    ['blue', 'CS', 'D10', 'Tells the screen that the data is meant for it.', dPin(10), ROW.S],
    ['purple', 'GND', 'ground', GND, dPin(8), ROW.G, 'in'],
    ['gray', 'VCC', 'power', 'Powers the screen.', dPin(8), ROW.V]] },
  pack: { why: 'Two wires power it. The other two carry all the text over I2C.', at: i => V(2.04, -.48 + i * .254, -.22), out: V(1, 0, 0), side: V(0, 1, 0), land: V(0, 0, 1), wires: [
    ['brown', 'GND', 'ground', GND, aPin(4), .75, 'in'],
    ['red', 'VCC', 'power', 'Powers the LCD and its backlight.', aPin(4), 1.05],
    ['yellow', 'SDA', 'A4', 'Carries the angle and distance text to the LCD.', aPin(4), 1.35],
    ['green', 'SCL', 'A5', 'The clock that keeps the Arduino and the LCD in step.', aPin(5), 1.35]] },
};
const WIRES = [];
for (const [part, l] of Object.entries(LINKS)) l.wires.forEach(([c, pin, to, job, x, z, way], i) => WIRES.push({ c, pin, to, job, x, z, back: way === 'in', part, at: l.at(i), link: l, n: i, spin: l.spin, i: WIRES.length }));
const R = .064, GAP = .15, PLUG = 1.2;              // wire radius, closest two wires may get, and how long a plug is
const plugGeo = new RoundedBoxGeometry(.235, PLUG, .235, 2, .02).translate(0, PLUG / 2, 0), slotGeo = new THREE.BoxGeometry(.09, .34, .24).translate(0, PLUG * .62, 0);
for (const w of WIRES) {
  const g = P.wires.group, skin = new THREE.MeshPhysicalMaterial({ color: C[w.c], roughness: .42, clearcoat: .35, clearcoatRoughness: .5 }), shell = M(0x161616, .55), slot = M(0x050505, .9);
  w.mesh = new THREE.Mesh(new THREE.BufferGeometry(), skin); w.mesh.castShadow = w.mesh.receiveShadow = true; w.mesh.frustumCulled = false; g.add(w.mesh);
  w.plugs = [0, 1].map(end => { const p = new THREE.Group(); if (end || !w.link.bare) { const m = new THREE.Mesh(plugGeo, shell); m.castShadow = true; const c = new THREE.Mesh(slotGeo, slot); c.scale.z = 1.01; p.add(m, c); } g.add(p); return p; });
  w.mesh.userData.wire = w; w.plugs.forEach(p => p.children.forEach(m => m.userData.wire = w));
}
for (const l of Object.values(LINKS)) if (!l.bare) { l.tie = new THREE.Group(); const m = M(0x0b0b0b, .45); l.ring = new THREE.Mesh(new THREE.BufferGeometry(), m); l.knot = new THREE.Mesh(new THREE.BoxGeometry(.16, .13, .16), m); l.tail = new THREE.Mesh(new THREE.BoxGeometry(.045, .5, .09).translate(0, .25, 0), m); l.tie.add(l.ring, l.knot, l.tail); l.tie.traverse(o => o.castShadow = true); P.wires.group.add(l.tie); }
// the blue USB cable
const usb = new THREE.Group(); P.uno.group.add(usb);
{ const clear = new THREE.MeshPhysicalMaterial({ color: 0x3c86d8, roughness: .25, clearcoat: 1 });
  box(usb, 1.9, 1.0, 1.1, clear, -5.1, .62, -1.35, .18); cyl(usb, .32, .9, clear, -6.4, .62, -1.35, 'x');
  add(usb, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-6.7, .62, -1.35), V(-8.4, .2, -1.2), V(-10.5, -1.1, -.4), V(-13, -1.15, 1), V(-16, -1.15, .6)]), 60, .22, 12), clear); }

PARTS.forEach(p => {
  p.start = p.group.position.clone(); scene.add(p.group); p.mats = [];
  const copies = new Map();                          // own copies, so one part can fade alone
  p.group.traverse(o => { if (!o.material) return; if (!copies.has(o.material)) { const m = o.material.clone(); m.userData = { base: o.material.opacity, see: o.material.transparent }; copies.set(o.material, m); p.mats.push(m); } o.material = copies.get(o.material); o.userData.part = p; });
});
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
const q = new THREE.Quaternion(), UP = V(0, 1, 0), N = 44;
const near = (p, x, y, z) => V(x, y, z).applyMatrix4(P[p].group.matrixWorld);
const PATH = {                                       // [put together, taken apart], in cm
  sensor: s => { const a = s.mid.clone().addScaledVector(s.dir, 1.5), b = near('shield', .35, 6.3, -4.1), c = near('shield', .35, 4.0, -2.3); a.y += .25; b.x += (a.x - b.x) * .25;
    const d = s.mid.clone().addScaledVector(s.dir, 1.7), e = near('shield', .5, 11.2, -4.5), f = near('shield', .35, 5.0, -2.5); return [[a, b, c], [d, e, f]]; },
  servo: () => { const t = [[.2, 1.9, -6.3], [.8, 3.0, -4.5], [1.15, 3.3, -2.6]].map(p => near('shield', ...p)); return [t, t]; },
  tft: () => [[[-3.15, 3.2, -2.5], [-3.0, 3.6, -4.1], [-1.9, 4.2, -4.6], [-1.35, 3.9, -2.9]].map(p => near('shield', ...p)),
    [near('tft', -1.7, -.1, -3.0), P.frame.face.localToWorld(V(-.8, -.1, 0)), near('shield', -.8, 4.9, 2.6), near('shield', -1.2, 4.2, -.5)]],
  pack: () => [[[2.95, .85, 3.15], [2.95, 1.5, 2.1], [2.2, 2.55, 1.35], [1.35, 2.75, 1.1]].map(p => near('shield', ...p)),
    [near('pack', 4.0, 0, -.9), near('pack', 3.6, 1.8, -4.6), near('shield', 2.0, 2.2, 3.4), near('shield', 1.3, 3.0, 1.5)]],
};
function strands(part, k) {                          // the rough path of every wire in one bundle
  const l = LINKS[part], g = spin[part] || P[part].group, all = WIRES.filter(w => w.part === part), c = all.length; g.updateWorldMatrix(true, false); g.getWorldQuaternion(q);
  const dir = l.out.clone().applyQuaternion(q), side = l.side.clone().applyQuaternion(q), mid = V(0, 0, 0);
  all.forEach(w => { w.a = w.at.clone().applyMatrix4(g.matrixWorld); w.b = near('shield', w.x, .35, w.z); w.plugs[0].position.copy(w.a); w.plugs[0].quaternion.setFromUnitVectors(UP, dir); w.plugs[1].position.copy(w.b);
    if (!l.bare) w.a.addScaledVector(dir, PLUG); w.b.y += PLUG; mid.addScaledVector(w.a, 1 / c); });
  const [t, o] = PATH[part]({ mid, dir }), way = t.map((p, i) => p.lerp(o[i], k)), end = near('shield', all.reduce((x, w) => x + w.x, 0) / c, 2.0, all.reduce((z, w) => z + w.z, 0) / c);
  const two = c > 4, stops = way.map((p, i) => {
    const along = (way[i + 1] || end).clone().sub(way[i - 1] || mid).normalize(), u = (i + 1) / (way.length + 1);
    const across = l.turn ? (u < .5 ? side.clone().lerp(l.turn, 2 * u) : l.turn.clone().lerp(l.land, 2 * u - 1)) : side.clone().lerp(l.land, u); across.addScaledVector(along, -across.dot(along)).normalize(); return { p, across, lift: along.clone().cross(across) };
  });
  l.lean = stops[Math.floor(stops.length / 2)].across;
  all.forEach((w, j) => {
    const s = two ? (Math.floor(j / 2) - 1.5) * .168 + (j % 2 ? .04 : -.04) : (j - (c - 1) / 2) * .165, h = two ? (j % 2 ? .082 : -.082) : 0;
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
function settle(movers) {
  const pairs = [], rest = movers.length < WIRES.length ? WIRES.filter(w => !movers.includes(w)) : [];
  const collect = (u, v, fixed) => { for (let i = 0; i < N - 1; i++) { const p = u.p[i], len = p.distanceTo(u.p[i + 1]); for (let j = 0; j < N - 1; j++) { const r = len + .75, z = v.p[j]; if (Math.abs(p.x - z.x) < r && Math.abs(p.y - z.y) < r && Math.abs(p.z - z.z) < r) pairs.push([u, i, v, j, fixed]); } } };
  movers.forEach((u, a) => { for (let b = a + 1; b < movers.length; b++) collect(u, movers[b], false); rest.forEach(v => collect(u, v, true)); });
  const hold = i => i < 1 || i > N - 2 ? 0 : 1, push = (p, i, amt) => { if (hold(i)) p[i].addScaledVector(d0, amt); };
  for (let it = 0; it < 22; it++) {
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
  for (const w of movers) { w.curve = new THREE.CatmullRomCurve3(w.p, false, 'centripetal'); w.curve.arcLengthDivisions = 60; w.mesh.geometry.dispose(); w.mesh.geometry = new THREE.TubeGeometry(w.curve, 84, R, 8); }
  for (const part of parts) {                        // a zip tie around the middle of the bundle
    const l = LINKS[part]; if (!l.tie) continue; const all = WIRES.filter(w => w.part === part), m = Math.round(N * .52), c = V(0, 0, 0), t = V(0, 0, 0);
    all.forEach(w => { c.addScaledVector(w.p[m], 1 / all.length); t.add(w.p[m + 1]).sub(w.p[m - 1]); }); t.normalize();
    const x = l.lean.clone().addScaledVector(t, -l.lean.dot(t)).normalize(), y = t.clone().cross(x); let a = 0, b = 0;
    all.forEach(w => { let best = 9; for (let i = m - 7; i <= m + 7; i++) { d2.subVectors(w.p[i], c); const off = Math.abs(d2.dot(t)); if (off < best) { best = off; d1.copy(d2); } } a = Math.max(a, Math.abs(d1.dot(x))); b = Math.max(b, Math.abs(d1.dot(y))); }); a += R + .05; b += R + .05;
    const loop = Array.from({ length: 20 }, (_, i) => { const r = i / 20 * Math.PI * 2, f = v => Math.sign(v) * Math.abs(v) ** .55; return V(f(Math.cos(r)) * a, f(Math.sin(r)) * b, 0); });
    l.ring.geometry.dispose(); l.ring.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 40, .042, 6, true); l.knot.position.set(0, b + .06, 0); l.tail.position.set(.02, b + .08, 0); l.tail.rotation.z = -.5;
    l.tie.position.copy(c); l.tie.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, t));
  }
}
const tags = () => $('tags').classList.toggle('on', apart > .6 && !picked);   // hidden up close, where they would cover the part
function arrange() {
  PARTS.forEach(p => { const k = ease((apart - p.when * .8) / .56); p.group.position.set(p.start.x + p.move[0] * k, p.start.y + p.move[1] * k, p.start.z + p.move[2] * k); if (p.id === 'frame') p.sides.forEach(s => s.position.x = s.userData.side * (3.95 + 3.4 * k) + .15); });
  layWires(); tags();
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
function reading() {
  const d = ping(angle), now = { a: angle, d: d >= 100 ? null : d };
  needle(angle - 2 * dir, NIGHT); needle(angle - dir, '#008c28'); needle(angle, '#14ff50');
  trail.push(now); mark(now);
  if (angle > 70 && angle < 110) fixFont();
  things();
  words(`DEG: ${angle}  `, 0, 126, '#6474ff'); words(`${d}cm `, 125, 126, '#6474ff'); tftT.needsUpdate = true;
  lx.fillStyle = '#1c3bff'; lx.fillRect(0, 0, 1024, 256); lx.fillStyle = 'rgba(8,14,90,.1)'; for (let i = 0; i < 32; i++) lx.fillRect(34 + (i % 16) * 60, 26 + (i >> 4) * 106, 52, 92);
  lx.fillStyle = '#060b4a'; lx.font = '700 84px "JetBrains Mono", monospace'; lx.textAlign = 'center'; lx.textBaseline = 'middle';
  [`Angle: ${angle} deg`, `Dist:  ${d} cm`].forEach((t, row) => [...t].forEach((ch, i) => lx.fillText(ch, 60 + i * 60, 76 + row * 106))); lcdT.needsUpdate = true;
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
const HOME = V(.78, .5, 1).normalize(), room = () => Math.max(1, 1.25 / camera.aspect);
const wide = k => ({ target: V(0, 3.9 + 2.9 * k, -6 + 4.2 * k), dist: (38 + 24 * k) * room() });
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
    ? `<div class="text">${p.src ? `<div class="from${p.src === OURS ? ' ours' : ''}">${p.src}</div>` : ''}<h4>${p.name}</h4><p>${p.text}</p>${p.facts.length ? `<dl>${p.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${p.id === 'tft' ? '<button class="btn try" type="button" data-play>play the radar</button>' : ''}${p.id === 'wires' ? Object.keys(LINKS).map(id => group(id, P[id].name)).join('') : LINKS[p.id] ? group(p.id, 'Wires') : ''}</div><div class="nav"><button class="btn" type="button" data-go="-1" aria-label="Previous part">←</button><button class="btn" type="button" data-go="1" aria-label="Next part">→</button><button class="btn" type="button" data-go="0">show everything</button></div>`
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
  root.querySelectorAll('[data-part]').forEach(b => { const on = !!p && b.dataset.part === p.id; b.classList.toggle('sel', on); if (b.closest('#s3-list')) b.setAttribute('aria-pressed', on); });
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
  P.wires.group.visible = showWires;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (apart > .6) PARTS.forEach(p => { if (p.id === 'wires') at.copy(P.shield.group.position).lerp(P.sensor.group.position, .5); else { at.copy(p.mid).applyMatrix4(p.group.matrixWorld); } at.project(camera); p.tag.style.transform = `translate(${(at.x + 1) / 2 * cw}px, ${(1 - at.y) / 2 * ch}px) translate(-12px, -12px)`; p.tag.style.display = p.id === 'wires' && !showWires ? 'none' : ''; });
  pulses.forEach((m, i) => { m.visible = !!wire && !still && apart > .9; if (m.visible) { const u = (t / 1600 + i / 3) % 1; m.position.copy(wire.curve.getPoint(wire.back ? u : 1 - u)); } });
  if (wire) [[$('endA'), 0], [$('endB'), 1]].forEach(([e, u]) => { at.copy(wire.curve.getPoint(u)).project(camera); e.style.transform = `translate(${(at.x + 1) / 2 * cw}px, ${(1 - at.y) / 2 * ch}px) translate(-50%, ${u ? '14px' : '-38px'})`; });
  renderer.render(scene, camera);
}

scene.updateMatrixWorld(true);
const MID = { sensor: [0, 3.3, -1.5], mount: [2.4, 2.6, -.5], servo: [.6, -.5, -.5], tower: [2.2, 3, 2.2], tft: [2.3, 0, .3], frame: [3.4, 8.2, -2.2], lcd: [3.3, -1.3, .6], pack: [1.2, 0, 0], card: [3.75, 0, 0], shield: [3.1, 0, 1.8], uno: [3, 0, 2], base: [3.6, 0, -1] };
PARTS.forEach(p => p.mid = V(...(MID[p.id] || [0, 0, 0])));
size(); { const h = wide(0); orbit.target.copy(h.target); camera.position.copy(HOME).multiplyScalar(h.dist).add(h.target); W0 = canvas.parentElement.clientWidth; }
clear(); reading(); arrange(); aim(); showCard();
document.fonts.ready.then(reading);
root.classList.add('ready');
new IntersectionObserver(es => renderer.setAnimationLoop(es[es.length - 1].isIntersecting ? frame : null)).observe(canvas.parentElement);   // rests while off screen
