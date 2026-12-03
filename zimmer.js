/* ============================================================
   JANS ZIMMER IN 3D  –  zimmer.js
   Papier-Diorama in der Ego-Perspektive: Du stehst selbst im Zimmer,
   deine Sachen sind Pappaufsteller, Goose lebt, der Fernseher läuft.
   ============================================================ */
import * as THREE from 'three';
import * as F from './moebel.js';

// ---- Song des Monats (läuft auf Kanal 2 im Fernseher) ----
const SONG = { month: '', artist: '', title: '', link: '' };

// ---- Sounds (Lautstärken wie im alten Zimmer) ----
const SOUNDS = {
  kirby:  { file: 'sounds/kirby.mp3',  volume: 0.16 },
  pikmin: { file: 'sounds/pikmin.mp3', volume: 0.40 },
  yoshi:  { file: 'sounds/yoshi.mp3',  volume: 0.70 }
};

// Bildgrößen (Breite × Höhe in Pixeln) für die richtigen Seitenverhältnisse
const SIZES = {
  regal: [500, 500], games: [200, 200], music: [250, 188], camera: [125, 86],
  bookbg: [500, 191], book: [25, 194], smiski: [100, 103], gamecube: [250, 250],
  lavalamp: [150, 150], rubikscube: [125, 93], gengar: [100, 168], spezi: [62, 235],
  jazzclubmm: [50, 124], deadpoolposter: [450, 696], pteranodon: [400, 238],
  wanderer: [160, 320], sessel: [500, 500], goose: [368, 293], yoshi: [375, 587],
  kirby: [375, 375], table: [440, 424], frosch: [250, 178], kopfhoerer: [250, 110]
};

// Raumgröße
const ROOM = { xMin: -8, xMax: 8, zBack: -4.6, zFront: 5, height: 6.5 };
const WALK = { xMin: -7.4, xMax: 7.4, zMin: -3.2, zMax: 4.4 };
const EYE = 2.75;            // Augenhöhe

/* ============================================================
   GRUNDGERÜST
   ============================================================ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060b');

const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 200);
camera.rotation.order = 'YXZ';
const isPortrait = () => window.innerWidth < window.innerHeight;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = isPortrait() ? 82 : 65;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- Laden ----
const manager = new THREE.LoadingManager();
const loadBlocks = document.getElementById('loadBlocks');
loadBlocks.innerHTML = '<i></i>'.repeat(12);
manager.onProgress = (url, loaded, total) => {
  const on = Math.round(loaded / total * 12);
  [...loadBlocks.children].forEach((b, i) => b.classList.toggle('on', i < on));
};
manager.onLoad = () => setTimeout(() => document.getElementById('loading').classList.add('done'), 250);
const loader = new THREE.TextureLoader(manager);

const texCache = {};
function tex(url) {
  if (!texCache[url]) {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texCache[url] = t;
  }
  return texCache[url];
}

function canvasTex(c, nearest) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; }
  return t;
}

// Alle Materialien, die bei „Licht aus“ dunkler werden
const dimmables = [];
function dimmable(mat, glow) {
  mat.userData.glow = !!glow;
  mat.userData.base = mat.color.clone();
  dimmables.push(mat);
  return mat;
}

/* ============================================================
   PAPPAUFSTELLER (ausgeschnittene Fotos als Flächen im Raum)
   ============================================================ */
const billboards = [];     // drehen sich immer zu dir
// Durchsichtiger Rand unten im Bild (Anteil der Höhe) – damit Sachen auf dem Boden stehen
const BOTTOM_PAD = { regal: 0.098, sessel: 0.022, yoshi: 0.087, table: 0.026, goose: 0.065, frosch: 0.118, kopfhoerer: 0.018 };
function cutout(name, width, opts = {}) {
  const [iw, ih] = SIZES[name];
  const h = width * ih / iw;
  const geo = new THREE.PlaneGeometry(width, h);
  const pad = opts.ground ? (BOTTOM_PAD[name] || 0) * h : 0;
  geo.translate(0, h / 2 - pad, 0);              // Ursprung = unten Mitte (sichtbarer Fuß)
  const mat = dimmable(new THREE.MeshBasicMaterial({
    map: tex('images/' + name + '.webp'),
    alphaTest: 0.5,
    side: THREE.DoubleSide
  }), opts.glow);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData = { w: width, h: h, cutout: true };
  scene.add(mesh);
  return mesh;
}

// Weicher Schatten unter Sachen auf dem Boden
const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return canvasTex(c);
})();
function blobShadow(w, d) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  scene.add(m);
  return m;
}

/* ============================================================
   DER RAUM
   ============================================================ */
// Holzboden (selbst gezeichnet)
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const tones = ['#8a5a32', '#94633a', '#7e5230', '#9a6a40', '#86582f'];
  const plank = 64;
  for (let row = 0; row < 512 / plank; row++) {
    let x = -(row % 2) * 120;
    while (x < 512) {
      const len = 160 + Math.random() * 140;
      g.fillStyle = tones[Math.floor(Math.random() * tones.length)];
      g.fillRect(x, row * plank, len, plank);
      g.strokeStyle = 'rgba(0,0,0,0.08)';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        const y = row * plank + 6 + Math.random() * (plank - 12);
        g.moveTo(x, y);
        g.bezierCurveTo(x + len * 0.3, y + 3, x + len * 0.6, y - 3, x + len, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x, row * plank, 2, plank);
      x += len;
    }
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(0, row * plank, 512, 2);
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.anisotropy = 8;
  return t;
}

// Tannen-Tapete (jede Wand bekommt ihre eigene Textur wegen der Wiederholung)
function wall(width, height, repeatX) {
  const t = loader.load('images/trees.png');
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.repeat.set(repeatX, height / 0.85);
  const mat = dimmable(new THREE.MeshBasicMaterial({ map: t, color: 0xb8c9b0 }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  scene.add(m);
  return m;
}

const roomW = ROOM.xMax - ROOM.xMin;
const roomD = ROOM.zFront - ROOM.zBack;
const roomCz = (ROOM.zBack + ROOM.zFront) / 2;

const floorMat = dimmable(new THREE.MeshBasicMaterial({ map: woodTexture() }));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, roomCz);
scene.add(floor);

// Dein alter Teppich – Perspektive herausgerechnet, damit er flach liegt
const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.4), dimmable(new THREE.MeshBasicMaterial({ map: tex('images/teppich_flach.webp') })));
rug.rotation.x = -Math.PI / 2;
rug.position.set(0, 0.01, 0.3);
scene.add(rug);

const backWall = wall(roomW, ROOM.height, 14);
backWall.position.set(0, ROOM.height / 2, ROOM.zBack);
const frontWall = wall(roomW, ROOM.height, 14);
frontWall.rotation.y = Math.PI;
frontWall.position.set(0, ROOM.height / 2, ROOM.zFront);
const leftWall = wall(roomD, ROOM.height, 8);
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(ROOM.xMin, ROOM.height / 2, roomCz);
const rightWall = wall(roomD, ROOM.height, 8);
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.set(ROOM.xMax, ROOM.height / 2, roomCz);

const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), dimmable(new THREE.MeshBasicMaterial({ color: 0xe8e2d4 })));
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, ROOM.height, roomCz);
scene.add(ceiling);

// Fußleisten & Deckenleisten rundherum
const trimMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xe9e2d0 }));
function trims(y, h) {
  const a = new THREE.Mesh(new THREE.BoxGeometry(roomW, h, 0.06), trimMat);
  a.position.set(0, y, ROOM.zBack + 0.03);
  const b = a.clone();
  b.position.z = ROOM.zFront - 0.03;
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, roomD), trimMat);
  c.position.set(ROOM.xMin + 0.03, y, roomCz);
  const d = c.clone();
  d.position.x = ROOM.xMax - 0.03;
  scene.add(a, b, c, d);
}
trims(0.09, 0.18);
trims(ROOM.height - 0.07, 0.14);

/* ---- Die Tür (führt ins alte Zimmer) ---- */
const doorCanvas = document.createElement('canvas');
doorCanvas.width = 256; doorCanvas.height = 512;
(() => {
  const g = doorCanvas.getContext('2d');
  g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#7a4b26'; g.fillRect(14, 14, 228, 498);
  g.strokeStyle = '#5c3619'; g.lineWidth = 6;
  g.strokeRect(40, 40, 176, 190); g.strokeRect(40, 260, 176, 220);
  g.fillStyle = '#d8b25a';
  g.beginPath(); g.arc(205, 280, 11, 0, Math.PI * 2); g.fill();
  // kleines Schild
  g.fillStyle = '#fff'; g.fillRect(78, 116, 100, 34);
  g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(78, 116, 100, 34);
  g.fillStyle = '#000'; g.font = 'bold 18px "Courier New", monospace'; g.textAlign = 'center';
  g.fillText('PRIVAT', 128, 139);
})();
const door = new THREE.Mesh(
  new THREE.PlaneGeometry(1.7, 3.4),
  dimmable(new THREE.MeshBasicMaterial({ map: canvasTex(doorCanvas) }))
);
door.rotation.y = Math.PI;
door.position.set(-4.5, 1.7, ROOM.zFront - 0.04);
scene.add(door);

// ゴゴゴ – irgendwas Bedrohliches lauert hinter der Tür
const menacing = [];
for (let i = 0; i < 6; i++) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 104px "Yu Gothic", "Meiryo", "Hiragino Sans", "MS Gothic", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#1a0b2a';
  g.strokeText('ゴ', 64, 68);
  g.fillStyle = '#b13bff';
  g.fillText('ゴ', 64, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
  const side = i % 2 ? 1 : -1;
  sp.userData = { x: -4.5 + side * (1.15 + Math.random() * 0.25), y: 0.9 + i * 0.42, phase: Math.random() * 6 };
  sp.scale.setScalar(0.42 + Math.random() * 0.12);
  scene.add(sp);
  menacing.push(sp);
}

/* ---- Lichtschalter neben der Tür (3D ↔ normales Zimmer) ---- */
const switchCanvas = document.createElement('canvas');
switchCanvas.width = 128; switchCanvas.height = 200;
const switchTex = canvasTex(switchCanvas);
function drawSwitch(up) {
  const g = switchCanvas.getContext('2d');
  g.clearRect(0, 0, 128, 200);
  g.fillStyle = '#f4efe2';
  g.strokeStyle = '#b9b19c';
  g.lineWidth = 4;
  g.beginPath(); g.roundRect(8, 8, 112, 150, 14); g.fill(); g.stroke();
  g.fillStyle = '#9c947f';
  g.beginPath(); g.arc(64, 22, 4, 0, Math.PI * 2); g.arc(64, 144, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d9d2bf';
  g.fillRect(44, 40, 40, 86);
  // Kippschalter
  const grd = g.createLinearGradient(0, up ? 40 : 83, 0, up ? 83 : 126);
  grd.addColorStop(0, up ? '#ffffff' : '#c9c1ac');
  grd.addColorStop(1, up ? '#d7cfba' : '#ffffff');
  g.fillStyle = grd;
  g.fillRect(46, up ? 42 : 83, 36, 41);
  g.fillStyle = '#000';
  g.font = 'bold 22px "Courier New", monospace';
  g.textAlign = 'center';
  g.fillText('3D', 64, 186);
  switchTex.needsUpdate = true;
}
drawSwitch(true);
const lightSwitch = new THREE.Mesh(
  new THREE.PlaneGeometry(0.38, 0.6),
  dimmable(new THREE.MeshBasicMaterial({ map: switchTex, alphaTest: 0.5 }), true)
);
lightSwitch.rotation.y = Math.PI;
lightSwitch.position.set(-2.95, 2.0, ROOM.zFront - 0.04);
lightSwitch.userData = { h: 0.6 };
scene.add(lightSwitch);

/* ---- Decke: Leuchtsterne + Papierlampe ---- */
const starCanvas = document.createElement('canvas');
starCanvas.width = starCanvas.height = 64;
(() => {
  const g = starCanvas.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 12 : 30, a = -Math.PI / 2 + i * Math.PI / 5;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
})();
const starTex = canvasTex(starCanvas);
const stars = [];
const STAR_DAY = new THREE.Color('#f2f0c8');
const STAR_NIGHT = new THREE.Color('#b8ff8a');
for (let i = 0; i < 70; i++) {
  const s = 0.14 + Math.random() * 0.28;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(s, s),
    new THREE.MeshBasicMaterial({ map: starTex, alphaTest: 0.5, color: STAR_DAY })
  );
  m.rotation.x = Math.PI / 2;
  m.rotation.z = Math.random() * Math.PI;
  m.position.set(
    THREE.MathUtils.randFloat(ROOM.xMin + 0.5, ROOM.xMax - 0.5),
    ROOM.height - 0.01,
    THREE.MathUtils.randFloat(ROOM.zBack + 0.5, ROOM.zFront - 0.5)
  );
  scene.add(m);
  stars.push(m);
}

// Runde Papierlampe in der Mitte
const lantern = new THREE.Group();
const lanternMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xfff6e0 }));
const lanternBall = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), lanternMat);
lanternBall.scale.y = 0.92;
const ribMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xe0d3b4 }));
for (let i = -2; i <= 2; i++) {
  const rib = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(0.36 - (i * 0.11) ** 2), 0.008, 4, 32), ribMat);
  rib.rotation.x = Math.PI / 2;
  rib.position.y = i * 0.11;
  lantern.add(rib);
}
lantern.add(lanternBall);
lantern.position.set(0, ROOM.height - 1.3, 0.3);
scene.add(lantern);
scene.add(new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, ROOM.height, 0.3), new THREE.Vector3(0, ROOM.height - 0.7, 0.3)]),
  new THREE.LineBasicMaterial({ color: 0x333333 })
));

// Sternschnuppe (nur nachts, ab und zu)
const shooter = new THREE.Mesh(
  new THREE.PlaneGeometry(1.4, 0.05),
  new THREE.MeshBasicMaterial({ color: 0xeaffd0, transparent: true, opacity: 0, depthWrite: false })
);
shooter.rotation.x = Math.PI / 2;
scene.add(shooter);
const shoot = { t: -1, next: 6, from: new THREE.Vector3(), to: new THREE.Vector3() };

/* ============================================================
   DAS REGAL UND ALLES DARAUF (Positionen wie im alten Zimmer)
   ============================================================ */
// Materialien für die 3D-Möbel (werden bei „Licht aus“ mit gedimmt)
function M(color, o = {}) {
  const params = { color };
  if (o.map) params.map = o.map;
  if (o.side) params.side = o.side;
  const mat = o.basic ? new THREE.MeshBasicMaterial(params) : new THREE.MeshLambertMaterial(params);
  return dimmable(mat, o.glow);
}
// alle echten Flächen eines Objekts (fürs Anklicken)
function meshesOf(obj) {
  const list = [];
  obj.traverse(o => { if (o.isMesh) list.push(o); });
  return list;
}

const REGAL_Z = ROOM.zBack;
const shelf = F.buildShelf(M);
shelf.position.set(0, 0, ROOM.zBack);
scene.add(shelf);
blobShadow(4.4, 1.1).position.set(0, 0.012, ROOM.zBack + 0.5);
const SH = shelf.userData;
const [L1, L2, L3] = SH.levels;
const SZ = ROOM.zBack + SH.shelfZ;        // Mitte der Wandböden
const TOPZ = ROOM.zBack + SH.boardZ;      // Mitte des Sideboards

// Foto-Aufsteller auf einem Boden abstellen
function onShelf(name, width, x, y, z, opts) {
  const m = cutout(name, width, opts);
  m.position.set(x, y, z);
  return m;
}
function place(obj, x, y, z) { obj.position.set(x, y, z); scene.add(obj); return obj; }

const items = {};
// Sideboard
items.lamp = place(F.buildLavaLamp(M), -1.45, SH.top, TOPZ);
items.spezi = onShelf('spezi', 0.17, 1.5, SH.top, TOPZ);
items.jazz = onShelf('jazzclubmm', 0.14, 1.75, SH.top, TOPZ + 0.12);
// Boden 1: Bücher, rechts das Gästebuch (links der kleine Schrank)
items.bookRow = place(F.buildBooks(M, -0.5, 1.45), 0, L1, SZ);
items.book = place(F.buildGuestbook(M), 1.72, L1, SZ);
// Boden 2
items.smiski = onShelf('smiski', 0.3, -1.45, L2, SZ, { glow: true });
items.camera = onShelf('camera', 0.4, -0.75, L2, SZ);
items.cube = place(F.buildRubik(M), 1.45, L2, SZ);
// Boden 3
items.gengar = onShelf('gengar', 0.3, -1.45, L3, SZ);
items.games = onShelf('games', 0.62, 0.0, L3, SZ);
items.music = onShelf('music', 0.7, 1.05, L3, SZ);

// An der Wand
items.poster = cutout('deadpoolposter', 1.55);
items.poster.position.set(4.2, 2.1, ROOM.zBack + 0.03);
items.poster.rotation.z = -0.04;

items.frame = cutout('wanderer', 0.85);
items.frame.position.set(-3.4, 2.4, ROOM.zBack + 0.03);

/* ---- Dein Handy im Regal (führt zu deinen Posts) ---- */
const POSTS = Array.isArray(window.posts) ? window.posts : [];
const newestPost = POSTS[0] || null;
const postIsNew = !!newestPost && (Date.now() - new Date(newestPost.date + 'T12:00:00')) < 14 * 864e5;

const phoneCanvas = document.createElement('canvas');
phoneCanvas.width = 240; phoneCanvas.height = 480;
const phoneTex = canvasTex(phoneCanvas);
const phoneWall = new Image();
phoneWall.src = 'images/goose.webp';
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawPhone() {
  const g = phoneCanvas.getContext('2d');
  const W = 240, H = 480;
  // Sperrbildschirm: Abendhimmel-Verlauf, darauf Goose
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b2350');
  sky.addColorStop(0.55, '#b0507a');
  sky.addColorStop(1, '#ff9a5a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // Hintergrundbild: Goose, abgedunkelt
  if (phoneWall.complete && phoneWall.naturalWidth) {
    const s = H / phoneWall.naturalHeight;
    const w = phoneWall.naturalWidth * s;
    g.globalAlpha = 1;
    g.drawImage(phoneWall, (W - w) / 2 - 40, 60, w, H - 60);
    g.globalAlpha = 1;
  }
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(10,8,20,0.7)');
  shade.addColorStop(0.45, 'rgba(10,8,20,0.0)');
  shade.addColorStop(1, 'rgba(10,8,20,0.35)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  g.fillStyle = '#f3eedf';
  g.textAlign = 'center';
  g.font = '92px VT323, monospace';
  g.fillText(hh + ':' + mm, W / 2, 128);
  g.font = '24px VT323, monospace';
  g.fillText(now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 160);

  // Mitteilung
  g.fillStyle = 'rgba(243,238,223,0.92)';
  roundRect(g, 14, 300, W - 28, 92, 14);
  g.fill();
  g.fillStyle = '#14121c';
  g.textAlign = 'left';
  g.font = '22px VT323, monospace';
  g.fillText('POSTS · ichbinjan', 28, 326);
  g.font = '26px VT323, monospace';
  let line = 'Noch nichts gepostet.';
  if (newestPost) {
    const cap = (newestPost.caption || '').split('\n')[0];
    line = postIsNew ? 'Neu: ' + (cap || newestPost.place || 'ein Foto') : (cap || 'Mein letzter Post');
    if (line.length > 22) line = line.slice(0, 21) + '…';
  }
  g.fillText(line, 28, 356);
  g.fillStyle = '#6b6577';
  g.font = '20px VT323, monospace';
  g.fillText('zum Öffnen tippen', 28, 380);
  if (postIsNew) {
    g.fillStyle = '#ff5a3c';
    g.beginPath(); g.arc(W - 30, 318, 7, 0, Math.PI * 2); g.fill();
  }
  // Wisch-Leiste unten
  g.fillStyle = '#f3eedf';
  roundRect(g, W / 2 - 40, H - 22, 80, 5, 3);
  g.fill();
  phoneTex.needsUpdate = true;
}
phoneWall.onload = drawPhone;
document.fonts && document.fonts.load('26px VT323').then(drawPhone, drawPhone);
drawPhone();
setInterval(drawPhone, 30000);

items.phone = F.buildPhone(M, phoneTex);      // liegt später auf dem Pilztisch

// Pteranodon hängt an einem Faden von der Decke
const pteraGroup = new THREE.Group();
pteraGroup.position.set(-1.6, 4.6, -2.2);
scene.add(pteraGroup);
items.ptera = cutout('pteranodon', 2.6);
pteraGroup.add(items.ptera);
const thread = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.6, ROOM.height, -2.2), new THREE.Vector3(-1.6, 5.9, -2.2)]),
  new THREE.LineBasicMaterial({ color: 0xdddddd })
);
scene.add(thread);
billboards.push(pteraGroup);

// Sachen auf dem Boden – stehen in Gruppen, die sich zu dir drehen
function floorGroup(x, z, shadowW) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  billboards.push(g);
  if (shadowW) {
    g.userData.shadow = blobShadow(shadowW, shadowW * 0.45);
    g.userData.shadow.position.set(x, 0.012, z);
  }
  return g;
}

// Pilztisch in 3D, darauf Froschlampe, Kopfhörer und dein Handy
items.table = place(F.buildMushroomTable(M), -4.9, 0, -1.3);
blobShadow(2.0, 1.6).position.set(-4.9, 0.012, -1.3);
const TT = items.table.userData.top;
// Höhe der Hut-Wölbung an einer Stelle (x/z relativ zur Tischmitte)
const capY = (dx, dz) => 1.0 + 0.34 * Math.sqrt(Math.max(0, 1 - (dx * dx + dz * dz) / (0.95 * 0.95)));
const TX = -4.9, TZ = -1.3;
// Froschlampe hinten links, Kopfhörer hinten rechts, Handy vorne in der Mitte
const frogGroup = floorGroup(TX - 0.38, TZ - 0.22, 0);
frogGroup.position.y = capY(-0.38, -0.22) - 0.02;
items.frog = cutout('frosch', 0.58, { glow: true, ground: true });
frogGroup.add(items.frog);
const phonesGroup = floorGroup(TX + 0.4, TZ - 0.25, 0);
phonesGroup.position.y = capY(0.4, -0.25) - 0.02;
items.phones = cutout('kopfhoerer', 0.55, { ground: true });
phonesGroup.add(items.phones);
// Handy liegt flach vorne auf dem Hut und folgt der Neigung
items.phone.rotation.set(0.13, 0.35, 0);
place(items.phone, TX + 0.02, capY(0.02, 0.3) + 0.005, TZ + 0.3);

// Goose' orangener Cord-Sessel
items.sessel = place(F.buildLoungeChair(M), 5.4, 0, -2.7);
items.sessel.rotation.y = -1.0;
blobShadow(1.9, 1.5).position.set(5.4, 0.012, -2.7);
const sesselGroup = items.sessel;

const yoshiGroup = floorGroup(2.9, -3.15, 1.0);
items.yoshi = cutout('yoshi', 1.05, { ground: true });
yoshiGroup.add(items.yoshi);

const kirbyGroup = floorGroup(3.8, 1.6, 0.9);
items.kirby = cutout('kirby', 1.0);
kirbyGroup.add(items.kirby);

/* ---- Röhrenfernseher (echtes 3D-Objekt) ---- */
const tvGroup = new THREE.Group();
const caseMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xbfb39b }));
const caseDark = dimmable(new THREE.MeshBasicMaterial({ color: 0x8c8170 }));
const standMat = dimmable(new THREE.MeshBasicMaterial({ color: 0x4a2e18 }));
const stand = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.7, 0.9), standMat);
stand.position.set(0.5, 0.35, 0);
const tvBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 0.95), [caseDark, caseDark, caseMat, caseDark, caseMat, caseDark]);
tvBox.position.y = 0.7 + 0.475;
const staticCanvas = document.createElement('canvas');
staticCanvas.width = 64; staticCanvas.height = 48;
const staticTex = canvasTex(staticCanvas, true);
const screenMat = dimmable(new THREE.MeshBasicMaterial({ map: staticTex }), true);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.62), screenMat);
screen.position.set(-0.08, 1.2, 0.48);
const knob1 = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), caseDark);
knob1.position.set(0.45, 1.35, 0.48);
const knob2 = knob1.clone();
knob2.position.y = 1.15;
const antenna = new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(-0.45, 2.35, 0),
    new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0.4, 2.4, 0)
  ]),
  new THREE.LineBasicMaterial({ color: 0x222222 })
);
tvGroup.add(stand, tvBox, screen, knob1, knob2, antenna);
// die Konsole rechts neben dem Fernseher
items.gamecube = F.buildConsole(M);
items.gamecube.position.set(1.15, 0.7, 0.02);
items.gamecube.rotation.y = -0.25;
tvGroup.add(items.gamecube);
tvGroup.position.set(-6.5, 0, 0.6);
tvGroup.rotation.y = 0.9;
scene.add(tvGroup);
blobShadow(2.6, 1.3).position.set(-6.2, 0.012, 0.25);

function drawStatic(ctx, w, h) {
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
const staticCtx = staticCanvas.getContext('2d');

/* ---- Lichtschein der Lavalampe (nur nachts) ---- */
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,80,220,0.9)');
  grd.addColorStop(1, 'rgba(255,80,220,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return canvasTex(c);
})();
const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
lampGlow.scale.set(2.6, 2.6, 1);
lampGlow.visible = false;
scene.add(lampGlow);

/* ============================================================
   DU (Ego-Perspektive)
   ============================================================ */
const player = {
  x: 0.3, z: 1.4, yaw: 0, pitch: -0.12,
  target: null, pending: null, lookAt: null, t: 0
};

/* ============================================================
   GOOSE
   ============================================================ */
const gooseMesh = cutout('goose', 1.0, { ground: true });
const gooseShadow = blobShadow(0.9, 0.35);
const goose = {
  x: 5.4, z: -2.5, y: 0.62, facing: 1,
  state: 'sleep', timer: 8 + Math.random() * 6, target: null, walks: 0, t: 0
};
const SEAT_Y = 0.86;

function textSprite(text, color, size = 64) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold ' + size + 'px "Courier New", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = '#000';
  g.strokeText(text, 128, 64);
  g.fillStyle = color;
  g.fillText(text, 128, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
  s.scale.set(1, 0.5, 1);
  scene.add(s);
  return s;
}
const zzz = textSprite('z Z z', '#fff', 54);
const floaters = [];
function floatUp(text, color, x, y, z) {
  const s = textSprite(text, color, 80);
  s.position.set(x + (Math.random() - 0.5) * 0.4, y, z);
  s.scale.set(0.7, 0.35, 1);
  floaters.push({ s, life: 1.4 });
}

/* ============================================================
   LASERPOINTER
   ============================================================ */
const laserDot = new THREE.Mesh(
  new THREE.CircleGeometry(0.07, 20),
  new THREE.MeshBasicMaterial({ color: 0xff1a1a })
);
laserDot.rotation.x = -Math.PI / 2;
laserDot.visible = false;
scene.add(laserDot);
const laserGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
laserGlow.scale.set(0.6, 0.6, 1);
laserGlow.visible = false;
scene.add(laserGlow);
let laserOn = false;          // = du hältst den Laserpointer in der Hand
let laserPoint = null;

// Licht für die echten 3D-Sachen (Laser, Couch, Weihnachtsbaum …)
scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2a2030, 2.4));
const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
sunLight.position.set(3, 8, 6);
scene.add(sunLight);

// Ein kleiner Laserpointer-Stift
function makePen(overlay) {
  const g = new THREE.Group();
  const mat = (color, glow) => {
    const m = overlay ? new THREE.MeshBasicMaterial({ color }) : dimmable(new THREE.MeshLambertMaterial({ color }), glow);
    if (overlay) { m.depthTest = false; m.depthWrite = false; }
    return m;
  };
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 14), mat(0x2b2e36));
  body.rotation.z = Math.PI / 2;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.02), mat(0xb9bcc4));
  clip.position.set(-0.07, 0.034, 0);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 14), mat(0xb9bcc4));
  cap.rotation.z = Math.PI / 2;
  cap.position.x = -0.2;
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.016, 0.03), mat(0xd8231f));
  button.position.set(0.05, 0.032, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), overlay ? mat(0xff3b2b) : dimmable(new THREE.MeshBasicMaterial({ color: 0xff3b2b }), true));
  tip.position.x = 0.19;
  g.add(body, clip, cap, button, tip);
  g.userData.tip = tip;
  if (overlay) g.traverse(o => { o.renderOrder = 999; });
  return g;
}

// liegt im Regal neben dem Zauberwürfel
const penOnShelf = makePen(false);
penOnShelf.position.set(0.55, L2 + 0.035, SZ);
penOnShelf.rotation.y = 0.35;
penOnShelf.userData.h = 0.08;
scene.add(penOnShelf);

// in deiner Hand (hängt an der Kamera, unten rechts im Bild)
scene.add(camera);
const penHand = makePen(true);
penHand.rotation.set(0.12, Math.PI / 2 + 0.22, -0.1);
penHand.position.set(0.34, -0.3, -0.75);
penHand.scale.setScalar(0.75);
penHand.visible = false;
camera.add(penHand);

// der rote Strahl von der Spitze bis zum Punkt
const beam = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
  new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.5, depthWrite: false })
);
beam.frustumCulled = false;
beam.visible = false;
scene.add(beam);

/* ============================================================
   SOUNDS
   ============================================================ */
let muted = false;
try { muted = localStorage.getItem('zimmerMuted') === '1'; } catch (e) {}
const muteBtn = document.getElementById('muteBtn');
muteBtn.textContent = muted ? 'TON: AUS' : 'TON: AN';
muteBtn.addEventListener('click', () => {
  muted = !muted;
  muteBtn.textContent = muted ? 'TON: AUS' : 'TON: AN';
  try { localStorage.setItem('zimmerMuted', muted ? '1' : '0'); } catch (e) {}
});

const playing = {};
function playSound(name) {
  if (muted) return;
  const s = SOUNDS[name];
  if (!s) return;
  let a = playing[name];
  if (!a) { a = new Audio(s.file); playing[name] = a; }
  a.pause();
  a.currentTime = 0;
  a.volume = s.volume;
  const p = a.play();
  if (p && p.catch) p.catch(() => {});
}

let audioCtx = null;
function ac() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
// Browser erlauben Töne erst nach einer Berührung – beim ersten Klick/Tastendruck freischalten
const unlockAudio = () => { ac(); };
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);
const audioReady = () => audioCtx && audioCtx.state === 'running' && !muted;

function noiseBuffer(sec) {
  const ctx = ac();
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// Schnurren: rauer, pulsierender Brumm-Ton (ca. 25 Schläge pro Sekunde),
// in zwei „Atemzügen“ – einatmen, kurz Pause, ausatmen
function purr(dur = 2.4) {
  if (muted) return;
  const ctx = ac();
  const t0 = ctx.currentTime + 0.02;

  // Grundton: tiefes Knurren aus Rauschen
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 180;
  band.Q.value = 0.7;
  // dazu ein leiser Brummton, damit es auf Handy-Lautsprechern hörbar ist
  const hum = ctx.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 52;
  const humFilter = ctx.createBiquadFilter();
  humFilter.type = 'lowpass';
  humFilter.frequency.value = 420;
  const humGain = ctx.createGain();
  humGain.gain.value = 0.22;

  // das typische Flattern: Lautstärke pulsiert ~25-mal pro Sekunde (immer positiv)
  const pulse = ctx.createGain();
  pulse.gain.value = 0.5;
  const lfo = ctx.createOscillator();
  lfo.type = 'triangle';
  lfo.frequency.value = 25;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.48;
  lfo.connect(lfoDepth).connect(pulse.gain);

  // zwei Atemzüge
  const env = ctx.createGain();
  const half = dur / 2;
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(0.9, t0 + 0.18);
  env.gain.linearRampToValueAtTime(0.75, t0 + half - 0.12);
  env.gain.linearRampToValueAtTime(0.15, t0 + half);
  env.gain.linearRampToValueAtTime(0.7, t0 + half + 0.15);
  env.gain.linearRampToValueAtTime(0, t0 + dur);

  src.connect(band).connect(pulse);
  hum.connect(humFilter).connect(humGain).connect(pulse);
  pulse.connect(env).connect(ctx.destination);
  [src, hum, lfo].forEach(n => { n.start(t0); n.stop(t0 + dur + 0.05); });
}

// Tipp-Geräusch für die Dialogbox (wie Text in alten Spielen)
function blip() {
  if (!audioReady()) return;
  const ctx = audioCtx;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(640 + Math.random() * 90, t);
  o.frequency.exponentialRampToValueAtTime(420, t + 0.045);
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  o.connect(lp).connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.06);
}

// „To Be Continued“: eigener Sound – Bandstopp (alles leiert runter), dann ein dramatischer Akkord
function tbcSting() {
  if (muted) return;
  const ctx = ac();
  const t0 = ctx.currentTime + 0.02;
  const out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);

  // 1) Bandstopp: ein Akkord, dessen Tonhöhe in 0,5 s absackt
  [196, 247, 294].forEach(f => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 0.18, t0 + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t0);
    g.gain.linearRampToValueAtTime(0, t0 + 0.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, t0);
    lp.frequency.exponentialRampToValueAtTime(200, t0 + 0.5);
    o.connect(lp).connect(g).connect(out);
    o.start(t0);
    o.stop(t0 + 0.55);
  });

  // 2) kurzer Kratzer
  const scratch = ctx.createBufferSource();
  scratch.buffer = noiseBuffer(0.25);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(2500, t0 + 0.48);
  hp.frequency.exponentialRampToValueAtTime(600, t0 + 0.7);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.0001, t0 + 0.48);
  sg.gain.linearRampToValueAtTime(0.35, t0 + 0.52);
  sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
  scratch.connect(hp).connect(sg).connect(out);
  scratch.start(t0 + 0.48);

  // 3) tiefer, verzerrter Gitarren-Akkord (eigene Akkordfolge, zweimal angeschlagen)
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.5); }
  shaper.curve = curve;
  const amp = ctx.createGain();
  amp.gain.value = 0.35;
  const cab = ctx.createBiquadFilter();
  cab.type = 'lowpass';
  cab.frequency.value = 1800;
  shaper.connect(cab).connect(amp).connect(out);
  const hit = (time, notes, len) => {
    notes.forEach((f, k) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (k - 1) * 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.5, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + len);
      o.connect(g).connect(shaper);
      o.start(time);
      o.stop(time + len + 0.05);
    });
  };
  hit(t0 + 0.78, [82.4, 123.5, 164.8], 0.32);     // E-Powerchord, kurz
  hit(t0 + 1.12, [73.4, 110.0, 146.8], 1.15);     // D-Powerchord, lang ausklingen
}

// zweimal dumpf an die Tür klopfen
function knock() {
  if (muted) return;
  const ctx = ac();
  [0, 0.18].forEach((t) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, ctx.currentTime + t);
    o.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + t + 0.12);
    g.gain.setValueAtTime(0.5, ctx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + t);
    o.stop(ctx.currentTime + t + 0.16);
  });
}
function staticNoise(sec) {
  if (muted) return;
  const ctx = ac();
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(sec);
  const g = ctx.createGain();
  g.gain.value = 0.06;
  src.connect(g).connect(ctx.destination);
  src.start();
}

/* ============================================================
   LICHT AN / AUS (Lavalampe)
   ============================================================ */
let night = false;
function setNight(on) {
  night = on;
  // Farben sind intern „linear“: 0.07 entspricht etwa 30 % Helligkeit
  for (const m of dimmables) m.color.copy(m.userData.base).multiplyScalar(on && !m.userData.glow ? 0.07 : 1);
  for (const s of stars) s.material.color.copy(on ? STAR_NIGHT : STAR_DAY);   // Leuchtsterne glühen
  lampGlow.visible = on;
  try { localStorage.setItem('darkMode', on ? 'true' : 'false'); } catch (e) {}
}

/* ============================================================
   BENUTZBARE SACHEN
   ============================================================ */
const interactables = [];
const tmpV = new THREE.Vector3();
function register(meshes, label, spot, act) {
  const list = Array.isArray(meshes) ? meshes : [meshes];
  const entry = { meshes: list, label, spot: new THREE.Vector2(spot[0], spot[1]), act };
  list.forEach(m => { m.userData.inter = entry; });
  interactables.push(entry);
  return entry;
}
const regalSpot = (mesh) => [mesh.position.x, REGAL_Z + 1.9];

/* ---- Couch links neben der Tür (olivgrüner Cord, nach Jans Vorlage) ---- */
const couch = place(F.buildCouch(M), -0.6, 0, ROOM.zFront - 0.75);
couch.rotation.y = Math.PI;
blobShadow(3.4, 1.4).position.set(-0.6, 0.012, ROOM.zFront - 0.75);
// Bogenlampe, die über die Couch ragt
const arcLamp = place(F.buildArcLamp(M), 1.35, 0, ROOM.zFront - 0.45);
arcLamp.rotation.y = Math.PI + 0.5;
const arcGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
arcGlow.scale.set(2.2, 2.2, 1);
arcGlow.visible = false;
scene.add(arcGlow);

register([items.music], 'Musikarchiv', regalSpot(items.music), () => go('MUSIC.html'));
register([items.games], 'Games (kommt bald)', regalSpot(items.games), () => toast('Die Games-Seite ist noch in Arbeit. Bald.'));
register([items.camera], 'Instagram', regalSpot(items.camera), () => goExternal('https://www.instagram.com/inthejangle/'));
register([...meshesOf(items.book), ...meshesOf(items.bookRow)], 'Gästebuch', regalSpot(items.book), openGuestbook);
register([items.smiski], 'Smiski', regalSpot(items.smiski), () => playSound('pikmin'));
register(meshesOf(items.gamecube), 'Gamecube anmachen', [-4.6, 0.75], () => openTV('gc'));
register(meshesOf(items.lamp), 'Licht an / aus', regalSpot(items.lamp), () => setNight(!night));
register([items.poster], 'Meine Filme (Letterboxd)', [4.2, -2.4], () => goExternal('https://letterboxd.com/janerbes/'));
register([items.frame], 'Drawbox – mal was', [-3.4, -2.4], () => go('drawbox.html'));
register(meshesOf(items.phone), 'Handy: meine Posts', [-4.0, 0.4], () => go('me.html'));
const penEntry = register(penOnShelf.children, 'Laserpointer nehmen', regalSpot(penOnShelf), () => (laserOn ? putBackLaser() : pickUpLaser()));
register([items.phones], 'Song des Monats', [-4.0, 0.4], () => openTV(2));
register([items.yoshi], 'Yoshi', [2.9, -1.6], () => playSound('yoshi'));
const kirbyEntry = register([items.kirby], 'Kirby', [3.3, 3.2], () => { playSound('kirby'); kirby.jump = 0.6; });
const tvEntry = register([tvBox, screen], 'Fernseher', [-5.0, 2.0], () => openTV(1));
register(meshesOf(items.sessel), 'Sessel', [4.6, -1.5], () => toast('Das ist Goose’ Sessel. Da sitzt du nicht.'));
const couchEntry = register(meshesOf(couch), 'Auf die Couch setzen', [-0.6, 3.0], () => (player.sitting ? standUp() : sitDown()));
const DOOR_LINES = [
  'Abgeschlossen.',
  '*klopf klopf* ... keiner da.',
  'Durchs Schlüsselloch: nur Dunkelheit. Und irgendwas piept.',
  'Hier entsteht was. Mehr wird nicht verraten.'
];
let doorTries = 0;
register([door], 'Tür (privat)', [-4.5, 3.6], () => {
  knock();
  toast(DOOR_LINES[Math.min(doorTries++, DOOR_LINES.length - 1)]);
});
register([lightSwitch], 'Lichtschalter: 2D', [-2.9, 3.6], flipToClassic);
const gooseEntry = register([gooseMesh], 'Goose streicheln', [0, 0], petGoose);

// Wo genau steht das Ding? (für „liegt vor mir“-Prüfung)
function entryPos(entry, out) {
  entry.meshes[0].getWorldPosition(out);
  out.y += (entry.meshes[0].userData.h || 0.8) / 2;
  return out;
}

// Hindernisse auf dem Boden (x, z, Radius)
const obstacles = [
  { x: -4.9, z: -1.3, r: 1.0 },
  { x: 5.4, z: -2.7, r: 1.0 },
  { x: 2.9, z: -3.15, r: 0.5 },
  { x: -6.5, z: 0.6, r: 0.9 }, { x: -5.75, z: -0.25, r: 0.7 },
  { x: -1.6, z: 4.25, r: 0.65 }, { x: -0.6, z: 4.25, r: 0.65 }, { x: 0.4, z: 4.25, r: 0.65 }   // Couch
];
function collide(o, radius) {
  o.x = THREE.MathUtils.clamp(o.x, WALK.xMin, WALK.xMax);
  o.z = THREE.MathUtils.clamp(o.z, WALK.zMin, WALK.zMax);
  for (const ob of obstacles) {
    const dx = o.x - ob.x, dz = o.z - ob.z;
    const d = Math.hypot(dx, dz), min = ob.r + radius;
    if (d < min && d > 0.0001) { o.x = ob.x + dx / d * min; o.z = ob.z + dz / d * min; }
  }
}

/* ============================================================
   WEIHNACHTEN (nur im Dezember – zum Testen: zimmer.html?xmas)
   ============================================================ */
const XMAS = new Date().getMonth() === 11 || /[?&]xmas\b/.test(location.search);
const twinkles = [];            // funkelnde Lämpchen
const presentAnim = { t: -1 };
if (XMAS) {
  // Etwas Licht, damit Baum und Geschenke plastisch aussehen
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2a2030, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  const lambert = (color) => dimmable(new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const bulbColors = [0xffd35a, 0xff5a3c, 0x7dff8a, 0x6cc8ff, 0xff8ad8];
  function bulb(r, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), dimmable(new THREE.MeshBasicMaterial({ color }), true));
    twinkles.push({ m, phase: Math.random() * Math.PI * 2, speed: 1.5 + Math.random() * 2.5 });
    return m;
  }

  // ---- Tannenbaum ----
  const tree = new THREE.Group();
  tree.position.set(-6.55, 0, -3.45);
  scene.add(tree);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8), lambert(0x5a3820));
  trunk.position.y = 0.35;
  tree.add(trunk);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.5, 10), lambert(0x9c2a1c));
  pot.position.y = 0.25;
  tree.add(pot);
  const tiers = [[1.35, 1.5, 1.2], [1.08, 1.35, 2.0], [0.8, 1.2, 2.75], [0.5, 1.0, 3.4]];
  const greens = [0x1f4f2c, 0x23603a, 0x1c5a31, 0x2a6e40];
  tiers.forEach(([r, h, y], i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), lambert(greens[i]));
    cone.position.y = y;
    cone.rotation.y = i * 0.6;
    tree.add(cone);
    // Kugeln und Lichter auf der Oberfläche
    const n = 10 - i * 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i;
      const t = 0.25 + Math.random() * 0.6;                 // wie weit unten am Kegel
      const rr = r * t + 0.05;
      const yy = y + h / 2 - h * t;
      if (k % 2) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8),
          dimmable(new THREE.MeshLambertMaterial({ color: [0xc8102e, 0xd9a520, 0xd0d4dc, 0x1f5fd6][(k + i) % 4] })));
        ball.position.set(Math.cos(a) * rr, yy - 0.08, Math.sin(a) * rr);
        tree.add(ball);
      } else {
        const b = bulb(0.05, bulbColors[(k + i) % bulbColors.length]);
        b.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr);
        tree.add(b);
      }
    }
  });
  const topStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xffd35a, depthWrite: false }));
  topStar.scale.set(0.55, 0.55, 1);
  topStar.position.y = 4.05;
  tree.add(topStar);
  twinkles.push({ m: topStar, phase: 0, speed: 1.2, sprite: true });
  blobShadow(2.2, 1.6).position.set(-6.55, 0.012, -3.4);
  obstacles.push({ x: -6.55, z: -3.45, r: 1.3 });

  // ---- Geschenke ----
  function present(w, h, d, color, ribbon) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
    box.position.y = h / 2;
    const rib = lambert(ribbon);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.07), rib);
    r1.position.y = h / 2;
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.01, d + 0.01), rib);
    r2.position.y = h / 2;
    const lid = new THREE.Group();
    const lidBox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.1, d + 0.06), lambert(color));
    const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), rib);
    bow1.position.set(-0.07, 0.1, 0); bow1.rotation.y = 0.5;
    const bow2 = bow1.clone(); bow2.position.x = 0.07; bow2.rotation.y = -0.5;
    lid.add(lidBox, bow1, bow2);
    lid.position.y = h + 0.03;
    g.add(box, r1, r2, lid);
    g.userData = { box, lid, h };
    scene.add(g);
    return g;
  }
  const p1 = present(0.7, 0.5, 0.6, 0xc8102e, 0xf3eedf);
  p1.position.set(-5.35, 0, -3.25); p1.rotation.y = 0.4;
  const p2 = present(0.5, 0.7, 0.5, 0x1f5fd6, 0xffd35a);
  p2.position.set(-5.6, 0, -2.45); p2.rotation.y = -0.3;
  const p3 = present(0.45, 0.35, 0.45, 0x1fa64a, 0xff5a3c);
  p3.position.set(-6.0, 0, -2.2); p3.rotation.y = 0.9;

  let opened = false;
  register([p1.userData.box, p1.userData.lid.children[0]], 'Geschenk', [-4.6, -2.3], () => {
    if (opened) { toast('Leer. Das Geschenk war wohl, dass du hier bist.'); return; }
    opened = true;
    presentAnim.t = 0;
    presentAnim.lid = p1.userData.lid;
    presentAnim.y0 = p1.userData.lid.position.y;
    const fire = () => window.confetti({ particleCount: 140, spread: 100, origin: { y: 0.65 }, colors: ['#c8102e', '#ffd35a', '#1fa64a', '#f3eedf'] });
    if (window.confetti) fire();
    else { const s = document.createElement('script'); s.src = 'confetti.js'; s.onload = fire; document.head.appendChild(s); }
    toast('Frohe Weihnachten! Schön, dass du vorbeischaust.', 5000);
  });

  // ---- Lichterkette oben am Regal ----
  const left = -1.9, right = 1.9;
  const top = L3 - 0.06;
  const pts = [];
  const swags = 4, sag = 0.22;
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const x = left + (right - left) * t;
    const local = (t * swags) % 1;
    pts.push(new THREE.Vector3(x, top - Math.sin(local * Math.PI) * sag, SZ + 0.24));
  }
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1d3b1d })));
  for (let i = 2; i < pts.length - 1; i += 4) {
    const b = bulb(0.045, bulbColors[(i / 4 | 0) % bulbColors.length]);
    b.position.copy(pts[i]);
    b.position.y -= 0.05;
    scene.add(b);
  }

  // ---- Weihnachtsmütze für Goose ----
  const hat = new THREE.Group();
  const capMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xc8102e }));
  const furMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xf6f3ea }));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 10), capMat);
  cap.position.y = 0.16; cap.rotation.z = 0.35;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 14), furMat);
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), furMat);
  pom.position.set(-0.1, 0.3, 0);
  hat.add(cap, brim, pom);
  hat.position.set(-0.3, 0.66, 0.06);
  gooseMesh.add(hat);
}

/* ============================================================
   NAVIGATION, OVERLAYS, TOASTS
   ============================================================ */
function go(url) { releaseMouse(); window.location.href = url; }
function goExternal(url) { releaseMouse(); window.open(url, '_blank', 'noopener'); }

// Dialogbox: Text erscheint Buchstabe für Buchstabe, wie in alten Spielen
const dialogEl = document.getElementById('dialog');
const dialogText = document.getElementById('dialogText');
let dialogTimer = null, typeTimer = null;
function toast(text, ms, linkHtml) {
  clearTimeout(dialogTimer);
  clearInterval(typeTimer);
  dialogEl.hidden = false;
  dialogText.textContent = '';
  let i = 0;
  typeTimer = setInterval(() => {
    dialogText.textContent = text.slice(0, ++i);
    if (i % 2 === 0) blip();
    if (i >= text.length) {
      clearInterval(typeTimer);
      if (linkHtml) dialogText.insertAdjacentHTML('beforeend', ' ' + linkHtml);
    }
  }, 28);
  dialogTimer = setTimeout(() => { dialogEl.hidden = true; }, ms || Math.max(2600, text.length * 28 + 2200));
}
dialogEl.addEventListener('click', (e) => { if (e.target.tagName !== 'A') dialogEl.hidden = true; });

function openGuestbook() {
  const f = document.getElementById('guestbookFrame');
  if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
  releaseMouse();
  document.getElementById('guestbook').classList.add('open');
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
  document.getElementById(b.dataset.close).classList.remove('open');
  updateLockHint();
}));
document.getElementById('guestbook').addEventListener('click', (e) => {
  if (e.target.id === 'guestbook') { e.target.classList.remove('open'); updateLockHint(); }
});
const overlayOpen = () => document.querySelector('.modal.open') || tv.open;


/* ============================================================
   GOOSE STREICHELN
   ============================================================ */
let pets = 0;
function petGoose() {
  if (goose.state === 'sleep') {
    floatUp('?!', '#fff', goose.x, goose.y + 1.1, goose.z);
    goose.state = 'idle';
    goose.timer = 1.5;
    return;
  }
  purr();
  for (let i = 0; i < 3; i++) setTimeout(() => floatUp('♥', '#ff4f8a', goose.x, goose.y + 0.9, goose.z), i * 180);
  if (goose.state !== 'lap') { goose.state = 'idle'; goose.timer = 2.5; }
  pets++;
  if (pets === 3) toast('Goose schnurrt. Sie mag dich.', 5000, '<a href="goose.html">Goose\' Seite →</a>');
}

/* ============================================================
   AUF DEN SESSEL SETZEN
   ============================================================ */
const SEAT = { x: -0.6, z: 4.05, eye: 2.1 };
function sitDown() {
  player.target = null;
  player.pending = null;
  player.sitting = true;
  // Blick Richtung Fernseher
  player.lookAt = new THREE.Vector3(tvGroup.position.x, 1.2, tvGroup.position.z);
  if (goose.state === 'sleep') floatUp('?!', '#fff', goose.x, goose.y + 1.1, goose.z);
  if (goose.state !== 'chase') { goose.state = 'toLap'; goose.y = 0; }
  toast('Gemütlich. Klick auf den Fernseher, oder steh einfach wieder auf.');
}
function standUp() {
  if (!player.sitting) return;
  player.sitting = false;
  player.noCollide = true;
  player.target = new THREE.Vector2(SEAT.x, SEAT.z - 1.5);
  player.pending = null;
  player.lookAt = null;
  if (goose.state === 'lap' || goose.state === 'toLap') {
    goose.state = 'idle';
    goose.timer = 2;
    floatUp('!', '#ff0', goose.x, goose.y + 0.9, goose.z);
  }
}

/* ---- Lichtschalter: zurück ins normale Zimmer ---- */
// JoJo-Moment: Bild friert sepiafarben ein, „To Be Continued“ fährt rein, dann ab ins 2D-Zimmer
function flipToClassic() {
  try { localStorage.setItem('roomMode', '2d'); } catch (e) {}
  drawSwitch(false);
  releaseMouse();
  setTagged(null);
  renderer.render(scene, camera);
  frozen = true;
  tbcSting();
  document.getElementById('lockHint').hidden = true;
  document.body.classList.add('tbc');
  setTimeout(() => document.getElementById('fade').classList.add('on'), 1700);
  setTimeout(() => { window.location.href = 'index.html'; }, 2350);
}
let frozen = false;

/* ============================================================
   EINGABE: TASTATUR, MAUS, TOUCH
   ============================================================ */
const keys = {};
let usedControls = false;
function hideHelp() {
  if (usedControls) return;
  usedControls = true;
}

window.addEventListener('keydown', (e) => {
  if (tv.open) { tvKey(e); return; }
  if (e.key === 'Escape') { document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open')); updateLockHint(); return; }
  if (overlayOpen()) return;
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if ((k === 'e' || k === 'enter') && nearby) nearby.act();
  if (k === 'q' && laserOn) putBackLaser();
  if (k === 'm') muteBtn.click();
  konami(e.key);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

// Ist an dieser Stelle der Pappfigur wirklich Bild (und nicht durchsichtig)?
const alphaCache = new Map();
function solidAt(mesh, uv) {
  if (!mesh.userData.cutout || !uv) return true;
  const img = mesh.material.map && mesh.material.map.image;
  if (!img || !img.width) return true;
  let data = alphaCache.get(img);
  if (!data) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    data = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
    if (!(img instanceof HTMLCanvasElement)) alphaCache.set(img, data);
  }
  const x = Math.min(data.w - 1, Math.max(0, Math.floor(uv.x * data.w)));
  const y = Math.min(data.h - 1, Math.max(0, Math.floor((1 - uv.y) * data.h)));
  return data.d[(y * data.w + x) * 4 + 3] > 120;
}

const pickables = [];
function pick(clientX, clientY) {
  ndc.set(clientX / window.innerWidth * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (!pickables.length) {
    interactables.forEach(i => pickables.push(...i.meshes));
    pickables.push(floor, rug);
  }
  const hits = raycaster.intersectObjects(pickables, false);
  for (const h of hits) {
    const inter = h.object.userData.inter;
    if (inter && solidAt(h.object, h.uv)) return { inter, dist: h.distance };
    if (h.object === floor || h.object === rug) return { floor: h.point };
  }
  return {};
}

/* ---- Am PC: Spiele-Steuerung (Maus wird „gefangen“, Fadenkreuz in der Mitte)
        Am Handy: Wischen zum Umschauen, Tippen = laufen oder benutzen ---- */
const crosshair = document.getElementById('crosshair');
const lockHint = document.getElementById('lockHint');
let locked = false;
let drag = null;

function useClick(p) {
  hideHelp();
  if (player.sitting) {
    // Von der Couch aus: Fernseher und Goose gehen direkt, alles andere = aufstehen
    if (p.inter === tvEntry) { tvEntry.act(); return; }
    if (p.inter === gooseEntry) { petGoose(); return; }
    standUp();
    if (!p.inter || p.inter === couchEntry) return;
  }
  if (p.inter) {
    if (p.inter === gooseEntry) {
      if (Math.hypot(goose.x - player.x, goose.z - player.z) < 4) petGoose();
      else walkTo(goose.x, goose.z + 1.2, gooseEntry);
      return;
    }
    const near = Math.hypot(p.inter.spot.x - player.x, p.inter.spot.y - player.z) < 0.6 || p.dist < 3.2;
    if (near) p.inter.act();
    else walkTo(p.inter.spot.x, p.inter.spot.y, p.inter);
  } else if (p.floor) {
    walkTo(p.floor.x, p.floor.z, null);
  }
}
const centerPick = () => pick(window.innerWidth / 2, window.innerHeight / 2);

canvas.addEventListener('pointerdown', (e) => {
  if (overlayOpen()) return;
  if (e.pointerType === 'mouse' && !isTouch) {
    if (!locked) { canvas.requestPointerLock(); return; }
    if (e.button === 0) useClick(centerPick());
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  crosshair.hidden = !locked;
  updateLockHint();
  if (locked) hideHelp();
});
function updateLockHint() {
  lockHint.hidden = locked || isTouch || !!overlayOpen() || frozen;
}
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  const mx = THREE.MathUtils.clamp(e.movementX, -150, 150);
  const my = THREE.MathUtils.clamp(e.movementY, -150, 150);
  player.yaw -= mx * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch - my * 0.0022, -1.2, 1.1);
  player.lookAt = null;
});

canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 8) {
    player.yaw += dx * 0.0065;
    player.pitch = THREE.MathUtils.clamp(player.pitch + dy * 0.0065, -1.2, 1.1);
    player.lookAt = null;
    hideHelp();
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const wasClick = drag.moved <= 8;
  drag = null;
  if (!wasClick || overlayOpen()) return;
  useClick(pick(e.clientX, e.clientY));
});
canvas.addEventListener('pointercancel', () => { drag = null; });

function releaseMouse() {
  if (document.pointerLockElement) document.exitPointerLock();
}

function walkTo(x, z, inter) {
  player.target = new THREE.Vector2(x, z);
  player.pending = inter;
  player.stuck = 0;
  player.lookAt = null;
}


// Laserpointer nehmen / zurücklegen
const dropBtn = document.getElementById('dropBtn');
function pickUpLaser() {
  laserOn = true;
  penOnShelf.visible = false;
  penHand.visible = true;
  penEntry.label = 'Laserpointer zurücklegen';
  dropBtn.hidden = false;
  toast('Laserpointer genommen. Schau auf den Boden, und guck, was Goose macht.');
}
function putBackLaser() {
  laserOn = false;
  laserPoint = null;
  penOnShelf.visible = true;
  penHand.visible = false;
  penEntry.label = 'Laserpointer nehmen';
  dropBtn.hidden = true;
}
dropBtn.addEventListener('click', putBackLaser);

// Konami-Code: Konfetti
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let kPos = 0;
function konami(k) {
  kPos = (k === KONAMI[kPos]) ? kPos + 1 : (k === KONAMI[0] ? 1 : 0);
  if (kPos === KONAMI.length) {
    kPos = 0;
    const fire = () => window.confetti({ particleCount: 200, spread: 160, origin: { y: 0.6 }, colors: ['#00ff00', '#ffffff', '#ff00de'] });
    if (window.confetti) fire();
    else { const s = document.createElement('script'); s.src = 'confetti.js'; s.onload = fire; document.head.appendChild(s); }
  }
}

/* ============================================================
   FERNSEHER (Vollbild)
   ============================================================ */
const tv = {
  el: document.getElementById('tv'),
  content: document.getElementById('tvContent'),
  noise: document.getElementById('tvNoise'),
  osd: document.getElementById('tvOsd'),
  open: false, ch: 1, anim: 0, timers: []
};
const CHANNELS = {
  0: { name: '???', render: renderMoon },
  1: { name: 'GOOSE-TV', render: renderDvd },
  2: { name: 'SONG DES MONATS', render: renderSong },
  3: { name: 'TESTBILD', render: renderTestcard },
  gc: { name: 'GAMECUBE', render: renderVideo }       // nur über die Konsole
};
const ORDER = [1, 2, 3];

function openTV(ch) {
  releaseMouse();
  tv.open = true;
  tv.el.classList.add('open');
  for (const k in keys) keys[k] = false;
  switchChannel(ch);
}
function closeTV() {
  clearChannel();
  tv.open = false;
  tv.el.classList.remove('open');
  updateLockHint();
}
function clearChannel() {
  cancelAnimationFrame(tv.anim);
  tv.timers.forEach(clearTimeout);
  tv.timers = [];
  tv.content.innerHTML = '';     // stoppt Video und Musik
}
function switchChannel(ch) {
  clearChannel();
  tv.ch = ch;
  const nctx = tv.noise.getContext('2d');
  tv.noise.style.display = 'block';
  staticNoise(0.45);
  const start = performance.now();
  const loop = (now) => {
    drawStatic(nctx, tv.noise.width, tv.noise.height);
    if (now - start < 450) tv.anim = requestAnimationFrame(loop);
    else { tv.noise.style.display = 'none'; CHANNELS[ch].render(tv.content); }
  };
  tv.anim = requestAnimationFrame(loop);
  tv.osd.textContent = (ch === 'gc' ? 'AV 1' : 'CH ' + String(ch).padStart(2, '0')) + '  ' + CHANNELS[ch].name;
  tv.osd.style.opacity = 1;
  tv.timers.push(setTimeout(() => { tv.osd.style.opacity = 0; }, 2500));
}
function nextChannel(dir) {
  let i = ORDER.indexOf(tv.ch);
  if (i < 0) i = 0;
  switchChannel(ORDER[(i + dir + ORDER.length) % ORDER.length]);
}
function tvKey(e) {
  if (e.key === 'Escape') closeTV();
  else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') nextChannel(1);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') nextChannel(-1);
  else if (/^[0-3]$/.test(e.key)) switchChannel(Number(e.key));
}
document.getElementById('chUp').addEventListener('click', () => nextChannel(1));
document.getElementById('chDown').addEventListener('click', () => nextChannel(-1));
document.getElementById('tvOff').addEventListener('click', closeTV);
let brandClicks = 0;
document.getElementById('tvBrand').addEventListener('click', () => {
  brandClicks++;
  if (brandClicks >= 3) { brandClicks = 0; switchChannel(0); }
});

function renderVideo(el) {
  el.innerHTML = '<div class="ch-full"><video src="gamecube.mp4" autoplay playsinline loop></video></div>';
  const v = el.querySelector('video');
  v.muted = muted;
  const p = v.play();
  if (p && p.catch) p.catch(() => {});
  v.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
}

function songEmbed(link) {
  let m = link.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)/);
  if (m) return 'https://open.spotify.com/embed/' + m[1] + '/' + m[2];
  m = link.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
  if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1';
  return null;
}
function renderSong(el) {
  const url = SONG.link && songEmbed(SONG.link);
  if (url && url.indexOf('youtube') > -1) {
    el.innerHTML = '<div class="ch-full"><iframe allow="autoplay; encrypted-media; fullscreen" title="Song des Monats"></iframe></div>';
    el.querySelector('iframe').src = url;
  } else if (url) {
    el.innerHTML = '<div class="ch-center" style="background:#111"><div></div><iframe style="width:90%;height:152px;border:0;border-radius:12px" allow="autoplay; encrypted-media" title="Song des Monats"></iframe></div>';
    el.querySelector('div > div').textContent = '♪ ' + (SONG.month || 'Song des Monats');
    el.querySelector('iframe').src = url;
  } else {
    el.innerHTML = '<div class="bars"></div><div class="bars-low"></div><div class="testcard-circle"><span>SENDEPAUSE</span><span style="font-size:.6em">Song des Monats<br>kommt bald</span></div>';
  }
}

function renderDvd(el) {
  el.innerHTML = '<div class="ch-full" style="background:#000"><img class="dvd" src="images/goose.webp" alt=""></div>';
  const box = el.firstChild;
  const img = box.querySelector('img');
  let x = 20, y = 20, vx = 1.6, vy = 1.2, hue = 0;
  const step = () => {
    const W = box.clientWidth, H = box.clientHeight;
    const w = img.clientWidth, h = img.clientHeight;
    x += vx; y += vy;
    let hitX = false, hitY = false;
    if (x <= 0 || x + w >= W) { vx = -vx; x = Math.max(0, Math.min(x, W - w)); hitX = true; }
    if (y <= 0 || y + h >= H) { vy = -vy; y = Math.max(0, Math.min(y, H - h)); hitY = true; }
    if (hitX || hitY) { hue = (hue + 70) % 360; img.style.filter = 'hue-rotate(' + hue + 'deg) saturate(2)'; }
    if (hitX && hitY) {
      const f = document.createElement('div');
      f.className = 'corner-flash';
      f.textContent = 'ECKE!!!';
      box.appendChild(f);
      tv.timers.push(setTimeout(() => f.remove(), 1300));
    }
    img.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    tv.anim = requestAnimationFrame(step);
  };
  tv.anim = requestAnimationFrame(step);
}

function renderTestcard(el) {
  el.innerHTML = '<div class="bars"></div><div class="bars-low"></div><div class="testcard-circle"><span>JAN-VISION</span><span class="clock"></span></div>';
  const clock = el.querySelector('.clock');
  const tick = () => {
    clock.textContent = new Date().toLocaleTimeString('de-DE');
    tv.timers.push(setTimeout(tick, 1000));
  };
  tick();
}

function renderMoon(el) {
  el.innerHTML = '<div class="ch-full" style="background:radial-gradient(#1a0d2a,#000)"><img class="moon" src="images/majorasmask.webp" alt=""><div class="countdown"></div></div>';
  const moon = el.querySelector('.moon');
  const cd = el.querySelector('.countdown');
  let hours = 72;
  const tick = () => {
    cd.textContent = 'Noch ' + hours + ' Stunden';
    moon.style.width = (20 + (72 - hours) * 1.1) + '%';
    if (hours > 0) { hours--; tv.timers.push(setTimeout(tick, 1000)); }
    else cd.textContent = '…';
  };
  tick();
}

/* ============================================================
   SPIELSCHLEIFE
   ============================================================ */
const clock = new THREE.Clock();
let nearby = null;
let nearbyLabel = null;
const isTouch = window.matchMedia('(hover: none)').matches;
let frame = 0;

// kürzester Drehwinkel von a nach b
function angleTo(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
// Blickrichtung (yaw) zu einem Punkt: yaw 0 = nach hinten zur Regalwand (-z)
const yawTowards = (x, z) => Math.atan2(-(x - player.x), -(z - player.z));

function updatePlayer(dt) {
  // Drehen mit ← →
  const turn = (keys['arrowleft'] ? 1 : 0) - (keys['arrowright'] ? 1 : 0);
  if (turn) { player.yaw += turn * 2.2 * dt; player.lookAt = null; }

  // Laufen mit W/A/S/D bzw. ↑ ↓
  const fwd = ((keys['w'] || keys['arrowup']) ? 1 : 0) - ((keys['s'] || keys['arrowdown']) ? 1 : 0);
  const side = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
  let mx = 0, mz = 0;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  if ((fwd || side) && player.sitting) {
    standUp();                       // Laufen = vom Sessel aufstehen
  } else if (fwd || side) {
    mx = -sin * fwd + cos * side;
    mz = -cos * fwd - sin * side;
    player.target = null;
    player.pending = null;
    player.lookAt = null;
    player.noCollide = false;
    hideHelp();
  } else if (player.target) {
    const tx = player.target.x - player.x, tz = player.target.y - player.z;
    const d = Math.hypot(tx, tz);
    // beim Laufen in Laufrichtung drehen
    player.yaw += angleTo(player.yaw, yawTowards(player.target.x, player.target.y)) * Math.min(1, dt * 5);
    if (d < 0.15) arrive();
    else { mx = tx / d; mz = tz / d; }
  }

  const len = Math.hypot(mx, mz);
  if (len > 0) {
    const speed = 3.6;
    const bx = player.x, bz = player.z;
    player.x += mx / len * speed * dt;
    player.z += mz / len * speed * dt;
    if (!player.noCollide) collide(player, 0.45);
    player.t += dt;
    if (player.target && Math.hypot(player.x - bx, player.z - bz) < speed * dt * 0.2) {
      player.stuck = (player.stuck || 0) + dt;
      if (player.stuck > 0.35) arrive();
    }
  }

  // Sitzen: sanft in den Sessel sinken – Aufstehen: wieder hoch
  const k = Math.min(1, dt * 5);
  if (player.sitting) {
    player.x += (SEAT.x - player.x) * k;
    player.z += (SEAT.z - player.z) * k;
  }
  player.eye = (player.eye || EYE) + ((player.sitting ? SEAT.eye : EYE) - (player.eye || EYE)) * k;

  // Nach dem Ankommen sanft zum Ding hinschauen
  if (player.lookAt) {
    const la = player.lookAt;
    player.yaw += angleTo(player.yaw, yawTowards(la.x, la.z)) * Math.min(1, dt * 6);
    const dist = Math.hypot(la.x - player.x, la.z - player.z);
    const wantPitch = Math.atan2(la.y - player.eye, Math.max(dist, 0.5));
    player.pitch += (wantPitch - player.pitch) * Math.min(1, dt * 6);
  }

  const bob = len > 0 ? Math.sin(player.t * 9) * 0.035 : 0;
  camera.position.set(player.x, player.eye + bob, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}

function arrive() {
  player.target = null;
  player.noCollide = false;
  const p = player.pending;
  player.pending = null;
  if (p) {
    player.lookAt = entryPos(p, new THREE.Vector3()).clone();
    setTimeout(() => p.act(), 250);
  }
}

// ---- Kirby hüpft durchs Zimmer ----
const kirby = { x: 3.8, z: 1.6, state: 'idle', timer: 2, target: null, t: 0, jump: 0 };
function updateKirby(dt) {
  kirby.t += dt;
  let moving = false;
  if (kirby.state === 'idle') {
    kirby.timer -= dt;
    if (kirby.timer < 0) {
      kirby.state = 'walk';
      kirby.target = new THREE.Vector2(
        THREE.MathUtils.randFloat(WALK.xMin + 1, WALK.xMax - 1),
        THREE.MathUtils.randFloat(WALK.zMin + 0.5, WALK.zMax - 0.8)
      );
    }
  } else {
    const tx = kirby.target.x - kirby.x, tz = kirby.target.y - kirby.z;
    const d = Math.hypot(tx, tz);
    if (d < 0.12) { kirby.state = 'idle'; kirby.timer = 2 + Math.random() * 5; }
    else {
      const bx = kirby.x, bz = kirby.z;
      const s = Math.min(1.1 * dt, d);
      kirby.x += tx / d * s;
      kirby.z += tz / d * s;
      collide(kirby, 0.45);
      if (Math.hypot(kirby.x - bx, kirby.z - bz) < s * 0.2) { kirby.state = 'idle'; kirby.timer = 1; }
      moving = true;
    }
  }
  // kleine Hüpfer beim Laufen, großer Sprung nach Anklicken
  let y = moving ? Math.abs(Math.sin(kirby.t * 7)) * 0.16 : 0;
  if (kirby.jump > 0) { kirby.jump -= dt; y = Math.sin((1 - kirby.jump / 0.6) * Math.PI) * 0.9; }
  kirbyGroup.position.set(kirby.x, y, kirby.z);
  const squash = moving && y < 0.03 ? 0.9 : 1;
  items.kirby.scale.set(2 - squash, squash, 1);
  kirbyGroup.userData.shadow.position.set(kirby.x, 0.012, kirby.z);
  kirbyGroup.userData.shadow.scale.setScalar(1 - y * 0.35);
  kirbyEntry.spot.set(kirby.x, kirby.z + 1.4);
}

function updateGoose(dt) {
  goose.t += dt;
  const chasing = laserOn && laserPoint;
  if (chasing && goose.state !== 'chase') { goose.state = 'chase'; goose.y = 0; }
  if (!chasing && goose.state === 'chase') { goose.state = 'idle'; goose.timer = 2; }

  // Sitzplatz: etwas vor dem Sessel, in deine Richtung
  const sp = sesselGroup.position;
  const toCam = Math.atan2(player.x - sp.x, player.z - sp.z);
  const seatX = sp.x + Math.sin(toCam) * 0.25, seatZ = sp.z + Math.cos(toCam) * 0.25;

  // Platz auf deinem Schoß, wenn du im Sessel sitzt
  const lapX = player.x - Math.sin(player.yaw) * 0.9 + Math.cos(player.yaw) * 0.62;
  const lapZ = player.z - Math.cos(player.yaw) * 0.9 - Math.sin(player.yaw) * 0.62;

  let speed = 0;
  switch (goose.state) {
    case 'lap':
      goose.x = lapX; goose.z = lapZ;
      goose.y += (0.72 - goose.y) * Math.min(1, dt * 8);
      if (Math.random() < dt * 0.15) floatUp('♥', '#ff4f8a', goose.x, goose.y + 0.8, goose.z);
      break;
    case 'toLap': {
      const tx = lapX - goose.x, tz = lapZ - goose.z;
      const d = Math.hypot(tx, tz);
      speed = 2.6;
      if (d < 0.4) { goose.state = 'lap'; purr(); speed = 0; }
      else {
        const s = Math.min(speed * dt, d);
        goose.x += tx / d * s;
        goose.z += tz / d * s;
        goose.y = Math.max(0, goose.y - dt * 2);
      }
      break;
    }
    case 'sleep':
      goose.x = seatX; goose.z = seatZ; goose.y = SEAT_Y;
      goose.timer -= dt;
      if (goose.timer < 0) { goose.state = 'idle'; goose.timer = 1; goose.y = 0; goose.x = sp.x - 0.6; goose.z = sp.z + 1.0; }
      break;
    case 'idle':
      goose.timer -= dt;
      if (goose.y > 0) goose.y = Math.max(0, goose.y - dt * 2);
      if (goose.timer < 0) {
        goose.walks++;
        if (goose.walks > 4 && Math.random() < 0.4) {
          goose.state = 'toSeat';
          goose.target = new THREE.Vector2(sp.x - 0.2, sp.z + 1.0);
        } else {
          goose.state = 'walk';
          goose.target = new THREE.Vector2(
            THREE.MathUtils.randFloat(WALK.xMin + 0.5, WALK.xMax - 0.5),
            THREE.MathUtils.randFloat(WALK.zMin + 0.3, WALK.zMax - 0.5)
          );
        }
      }
      break;
    case 'walk':
    case 'toSeat':
    case 'chase': {
      const target = goose.state === 'chase' ? new THREE.Vector2(laserPoint.x, laserPoint.z) : goose.target;
      speed = goose.state === 'chase' ? 5.2 : 1.5;
      const tx = target.x - goose.x, tz = target.y - goose.z;
      const d = Math.hypot(tx, tz);
      if (d < 0.15) {
        if (goose.state === 'walk') { goose.state = 'idle'; goose.timer = 1.5 + Math.random() * 3; }
        else if (goose.state === 'toSeat') { goose.state = 'sleep'; goose.timer = 15 + Math.random() * 15; goose.walks = 0; }
        else if (Math.random() < 0.02) floatUp('!', '#ff0', goose.x, 1, goose.z);
        speed = 0;
      } else {
        const s = Math.min(speed * dt, d);
        goose.x += tx / d * s;
        goose.z += tz / d * s;
        // Blickrichtung von dir aus gesehen: läuft sie nach rechts oder links?
        const right = (tx * Math.cos(player.yaw) - tz * Math.sin(player.yaw));
        if (Math.abs(right) > 0.02) goose.facing = right > 0 ? -1 : 1;
        if (goose.state !== 'chase') collide(goose, 0.3);
        else { goose.x = THREE.MathUtils.clamp(goose.x, WALK.xMin, WALK.xMax); goose.z = THREE.MathUtils.clamp(goose.z, WALK.zMin, WALK.zMax); }
      }
      break;
    }
  }

  const moving = speed > 0;
  const hop = moving ? Math.abs(Math.sin(goose.t * (goose.state === 'chase' ? 22 : 11))) * 0.12 : 0;
  gooseMesh.position.set(goose.x, goose.y + hop, goose.z);
  gooseMesh.rotation.y = Math.atan2(player.x - goose.x, player.z - goose.z);
  gooseMesh.scale.x = goose.facing;
  gooseMesh.rotation.z = moving ? Math.sin(goose.t * 11) * 0.06 : 0;
  gooseShadow.position.set(goose.x, goose.state === 'sleep' ? -1 : 0.013, goose.z + 0.05);

  zzz.visible = goose.state === 'sleep';
  if (zzz.visible) zzz.position.set(goose.x, goose.y + 1.05 + Math.sin(goose.t * 2) * 0.08, goose.z);

  gooseEntry.spot.set(goose.x, goose.z + 1.2);
}

// Welches Ding schaust du an / liegt nah vor dir?
const fwdV = new THREE.Vector3();
let aimFrame = 0;
function updateNearby() {
  if (locked) {
    // Mit Fadenkreuz: genau das, was du anvisierst
    if (++aimFrame % 3) return;
    const p = centerPick();
    const aimed = p.inter && p.dist < 9 ? p.inter : null;
    crosshair.classList.toggle('aim', !!aimed);
    setTagged(aimed);
    return;
  }
  camera.getWorldDirection(fwdV);
  const fx = fwdV.x, fz = fwdV.z, fl = Math.hypot(fx, fz) || 1;
  let best = null, bestScore = Infinity;
  for (const i of interactables) {
    entryPos(i, tmpV);
    const dx = tmpV.x - player.x, dz = tmpV.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 3.4) continue;
    const cos = (dx * fx + dz * fz) / (d * fl || 1);
    if (cos < 0.72) continue;                 // muss ungefähr vor dir liegen
    const score = d * (2 - cos);
    if (score < bestScore) { bestScore = score; best = i; }
  }
  setTagged(best);
}

/* ---- Anvisieren: das Ding leuchtet sanft, daneben baumelt ein Papier-Anhänger ---- */
const tagEl = document.getElementById('tag');
const tagText = tagEl.querySelector('.txt');
const tagHint = tagEl.querySelector('.hint');
const tagString = document.getElementById('tagString');
let tagged = null;
const hlCache = new Map();
const labelOf = (e) => (player.sitting && e === couchEntry ? 'Aufstehen' : e.label);
function highlightOf(mesh) {
  let h = hlCache.get(mesh);
  if (!h) {
    const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffefc4, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: src.side
    });
    if (mesh.userData.cutout && src.map) { mat.map = src.map; mat.alphaTest = 0.5; }
    h = new THREE.Mesh(mesh.geometry, mat);
    h.renderOrder = 5;
    h.raycast = () => {};            // soll beim Anklicken nicht stören
    mesh.add(h);
    hlCache.set(mesh, h);
  }
  return h;
}
function setTagged(entry) {
  if (entry === tagged) {
    if (entry) tagText.textContent = labelOf(entry);
    return;
  }
  if (tagged) tagged.meshes.forEach(m => { const h = hlCache.get(m); if (h) h.visible = false; });
  tagged = entry;
  nearby = entry;
  if (!entry) { tagEl.hidden = true; tagString.hidden = true; return; }
  entry.meshes.forEach(m => { highlightOf(m).visible = true; });
  tagText.textContent = labelOf(entry);
  tagHint.textContent = isTouch ? 'antippen' : (locked ? 'klick' : 'taste E');
  tagEl.hidden = false;
  tagString.hidden = false;
  tagEl.classList.remove('swing');
  void tagEl.offsetWidth;              // Animation neu starten
  tagEl.classList.add('swing');
}
const tagBox = new THREE.Box3();
const tagV = new THREE.Vector3();
function updateTag(time) {
  if (!tagged) return;
  for (const h of hlCache.values()) if (h.visible) h.material.opacity = 0.16 + Math.sin(time * 4) * 0.07;
  tagBox.makeEmpty();
  tagged.meshes.forEach(m => tagBox.expandByObject(m));
  tagBox.getCenter(tagV);
  tagV.y = tagBox.max.y;
  tagV.project(camera);
  const show = tagV.z < 1 && Math.abs(tagV.x) < 1.1 && Math.abs(tagV.y) < 1.1;
  tagEl.style.visibility = tagString.style.visibility = show ? 'visible' : 'hidden';
  if (!show) return;
  // Befestigungspunkt oben am Ding, der Anhänger hängt rechts daneben
  const ax = (tagV.x + 1) / 2 * window.innerWidth;
  const ay = (1 - tagV.y) / 2 * window.innerHeight;
  const w = tagEl.offsetWidth;
  let hx = ax + 46, hy = ay - 36;                           // Loch des Anhängers
  if (hx + w > window.innerWidth - 10) hx = ax - 46 - w + 24;
  hy = Math.max(30, Math.min(hy, window.innerHeight - 120));
  tagEl.style.left = (hx - 16) + 'px';
  tagEl.style.top = (hy - 16) + 'px';
  const dx = hx - ax, dy = hy - ay;
  tagString.style.left = ax + 'px';
  tagString.style.top = ay + 'px';
  tagString.style.width = Math.hypot(dx, dy) + 'px';
  tagString.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
}
tagEl.addEventListener('click', () => { if (tagged) tagged.act(); });

function updateWorld(dt, time) {
  // Freistehende Sachen drehen sich zu dir (wie Pappaufsteller)
  for (const b of billboards) b.rotation.y = Math.atan2(player.x - b.position.x, player.z - b.position.z);

  // ゴゴゴ schweben und zittern an der Tür
  for (const m of menacing) {
    const u = m.userData;
    m.position.set(u.x + Math.sin(time * 23 + u.phase) * 0.015, u.y + Math.sin(time * 1.6 + u.phase) * 0.12, ROOM.zFront - 0.25);
    m.material.opacity = 0.65 + Math.sin(time * 3 + u.phase) * 0.3;
  }

  // Pteranodon schaukelt
  items.ptera.rotation.z = Math.sin(time * 0.9) * 0.08;
  pteraGroup.position.y = 4.6 + Math.sin(time * 1.3) * 0.05;

  // Handy vibriert kurz, wenn es einen neuen Post gibt
  if (postIsNew) {
    const ph = time % 5;
    items.phone.rotation.y = 0.35 + (ph < 0.45 ? Math.sin(ph * 90) * 0.05 : 0);
  }

  // Weihnachtslichter funkeln
  for (const tw of twinkles) {
    const v = 0.55 + 0.45 * Math.max(0, Math.sin(time * tw.speed + tw.phase));
    if (tw.sprite) tw.m.material.opacity = 0.75 + 0.25 * v;
    else tw.m.material.color.copy(tw.m.material.userData.base).multiplyScalar(v);
  }
  // Geschenkdeckel fliegt hoch und landet daneben
  if (presentAnim.t >= 0 && presentAnim.t < 1) {
    presentAnim.t = Math.min(1, presentAnim.t + dt / 0.9);
    const t = presentAnim.t;
    const lid = presentAnim.lid;
    lid.position.y = presentAnim.y0 + Math.sin(t * Math.PI) * 1.1 - t * presentAnim.y0 * 0.85;
    lid.position.x = t * 0.75;
    lid.rotation.z = -t * 2.4;
  }

  // Fernseher-Rauschen
  if (frame % 3 === 0) { drawStatic(staticCtx, 64, 48); staticTex.needsUpdate = true; }

  // Lampe
  lampGlow.position.set(items.lamp.position.x, items.lamp.position.y + 0.45, items.lamp.position.z + 0.15);
  for (const b of items.lamp.userData.blobs) b.position.y = 0.08 + ((time * 0.06 + b.userData.phase) % 1) * 0.48;
  arcGlow.visible = night;
  if (night) arcLamp.localToWorld(arcGlow.position.copy(arcLamp.userData.lightPos));
  lampGlow.material.opacity = 0.7 + Math.sin(time * 2) * 0.2;

  // Laser in der Hand: der Punkt landet dort auf dem Boden, wo du hinschaust
  if (laserOn && frame % 2 === 0) {
    camera.updateMatrixWorld();
    ndc.set(0, 0);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects([floor, rug], false)[0];
    laserPoint = hit ? hit.point.clone() : null;
  }
  const showLaser = laserOn && laserPoint;
  laserDot.visible = laserGlow.visible = beam.visible = !!showLaser;
  if (showLaser) {
    laserDot.position.set(laserPoint.x, 0.02, laserPoint.z);
    laserGlow.position.set(laserPoint.x, 0.08, laserPoint.z);
    penHand.userData.tip.getWorldPosition(tmpV);
    const pos = beam.geometry.attributes.position;
    pos.setXYZ(0, tmpV.x, tmpV.y, tmpV.z);
    pos.setXYZ(1, laserPoint.x, 0.02, laserPoint.z);
    pos.needsUpdate = true;
  }
  // Stift wackelt beim Laufen leicht mit
  if (laserOn) penHand.position.y = -0.3 + Math.sin(player.t * 9) * 0.008;

  // Sternschnuppe an der Decke (nur bei Licht aus)
  if (night) {
    if (shoot.t < 0) {
      shoot.next -= dt;
      if (shoot.next < 0) {
        shoot.t = 0;
        const z = THREE.MathUtils.randFloat(ROOM.zBack + 1, ROOM.zFront - 1);
        const dir = Math.random() < 0.5 ? 1 : -1;
        shoot.from.set(-6 * dir, ROOM.height - 0.03, z);
        shoot.to.set(6 * dir, ROOM.height - 0.03, z + THREE.MathUtils.randFloat(-2, 2));
        shooter.rotation.z = Math.atan2(shoot.to.z - shoot.from.z, shoot.to.x - shoot.from.x);
      }
    } else {
      shoot.t += dt / 1.1;
      shooter.position.lerpVectors(shoot.from, shoot.to, Math.min(shoot.t, 1));
      shooter.material.opacity = Math.sin(Math.min(shoot.t, 1) * Math.PI) * 0.95;
      if (shoot.t >= 1) { shoot.t = -1; shoot.next = 7 + Math.random() * 12; shooter.material.opacity = 0; }
    }
  } else shooter.material.opacity = 0;

  // Aufsteigende Herzen & Co.
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    f.s.position.y += dt * 0.8;
    f.s.material.opacity = Math.max(0, f.life / 1.4);
    if (f.life <= 0) { scene.remove(f.s); f.s.material.map.dispose(); f.s.material.dispose(); floaters.splice(i, 1); }
  }
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  frame++;
  if (!tv.open && !frozen) {
    updatePlayer(dt);
    updateGoose(dt);
    updateKirby(dt);
    updateWorld(dt, time);
    updateNearby();
    renderer.render(scene, camera);
    updateTag(time);
  }
  requestAnimationFrame(loop);
}

// Für die Fehlersuche in der Browser-Konsole
window.__zimmer = {
  player, goose, tv, interactables, walkTo, openTV, setNight,
  laser: () => ({ laserOn, laserPoint }),
  nearby: () => nearby && nearby.label,
  // zum Testen: Sounds in einen anderen AudioContext umleiten
  sounds: { purr, blip, tbcSting, useCtx: (c) => { audioCtx = c; } },
  // spult das Spiel um n Schritte à 50 ms vor (zum Testen)
  step(n) {
    for (let i = 0; i < n; i++) {
      frame++;
      updatePlayer(0.05); updateGoose(0.05); updateKirby(0.05); updateWorld(0.05, clock.elapsedTime + i * 0.05); updateNearby();
    }
    renderer.render(scene, camera);
    updateTag(clock.elapsedTime);
  }
};

try { if (localStorage.getItem('darkMode') === 'true') setNight(true); } catch (e) {}
if (isTouch) setTimeout(() => toast('Wisch zum Umschauen. Tipp auf den Boden zum Laufen, tipp Sachen an, um sie zu benutzen.', 7000), 900);
updateLockHint();
// Wer hier ist, will beim Zurückkommen wieder ins 3D-Zimmer
try { localStorage.setItem('roomMode', '3d'); } catch (e) {}
// Mit dem Zurück-Pfeil aus dem Zwischenspeicher geholt, nachdem der Schalter gedrückt war? Neu laden.
window.addEventListener('pageshow', (e) => { if (e.persisted && frozen) location.reload(); });
loop();
