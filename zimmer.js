/* ============================================================
   JANS ZIMMER IN 3D  –  zimmer.js  (Testversion)
   Papier-Diorama: Deine Sachen stehen als Pappaufsteller im Raum,
   du läufst als Pixel-Figur herum, Goose lebt, der Fernseher läuft.
   ============================================================ */
import * as THREE from 'three';

// ---- Song des Monats (läuft auf Kanal 2 im Fernseher) ----
const SONG = { month: '', artist: '', title: '', link: '' };

// ---- Sounds (Lautstärken wie im alten Zimmer) ----
const SOUNDS = {
  kirby:  { file: 'sounds/kirby.mp3',  volume: 0.16 },
  pikmin: { file: 'sounds/pikmin.mp3', volume: 0.40 },
  yoshi:  { file: 'sounds/yoshi.mp3',  volume: 0.70 },
  click:  { file: 'sounds/click.mp3',  volume: 0.30 }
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

// Raumgröße (in Metern, ungefähr)
const ROOM = { xMin: -8, xMax: 8, zBack: -4.6, zFront: 5, height: 6.5 };
const WALK = { xMin: -7.3, xMax: 7.3, zMin: -3.45, zMax: 4.2 };

/* ============================================================
   GRUNDGERÜST
   ============================================================ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const BG_DAY = new THREE.Color('#132016');
const BG_NIGHT = new THREE.Color('#04060b');
scene.background = BG_DAY.clone();

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
const isPortrait = () => window.innerWidth < window.innerHeight;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = isPortrait() ? 50 : 42;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- Laden ----
const manager = new THREE.LoadingManager();
manager.onProgress = (url, loaded, total) => {
  document.getElementById('loadBar').style.width = Math.round(loaded / total * 100) + '%';
};
manager.onLoad = () => setTimeout(() => document.getElementById('loading').classList.add('done'), 250);
const loader = new THREE.TextureLoader(manager);

const texCache = {};
function tex(url) {
  if (!texCache[url]) {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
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
function cutout(name, width, opts = {}) {
  const [iw, ih] = SIZES[name];
  const h = width * ih / iw;
  const geo = new THREE.PlaneGeometry(width, h);
  geo.translate(0, h / 2, 0);                    // Ursprung = unten Mitte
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
  return t;
}

// Orientteppich (selbst gezeichnet)
function rugTexture() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 400;
  const g = c.getContext('2d');
  g.fillStyle = '#7a1414'; g.fillRect(0, 0, 640, 400);
  const band = (inset, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.strokeRect(inset, inset, 640 - inset * 2, 400 - inset * 2); };
  band(10, '#1b2440', 16); band(26, '#e8d6a8', 4); band(40, '#9c2a1c', 18); band(56, '#e8d6a8', 3);
  // Muster in der Bordüre
  g.fillStyle = '#e8d6a8';
  for (let x = 50; x < 600; x += 22) { g.fillRect(x, 36, 8, 8); g.fillRect(x, 356, 8, 8); }
  for (let y = 50; y < 360; y += 22) { g.fillRect(36, y, 8, 8); g.fillRect(596, y, 8, 8); }
  // Rauten-Medaillon
  const diamond = (cx, cy, rx, ry, color) => {
    g.fillStyle = color; g.beginPath();
    g.moveTo(cx, cy - ry); g.lineTo(cx + rx, cy); g.lineTo(cx, cy + ry); g.lineTo(cx - rx, cy); g.closePath(); g.fill();
  };
  diamond(320, 200, 170, 120, '#1b2440');
  diamond(320, 200, 140, 98, '#c58a2a');
  diamond(320, 200, 110, 76, '#7a1414');
  diamond(320, 200, 60, 42, '#e8d6a8');
  diamond(320, 200, 30, 21, '#1b2440');
  for (const [cx, cy] of [[120, 110], [520, 110], [120, 290], [520, 290]]) {
    diamond(cx, cy, 40, 28, '#c58a2a'); diamond(cx, cy, 20, 14, '#1b2440');
  }
  // Fransen-Look & Struktur
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = 'rgba(0,0,0,' + Math.random() * 0.12 + ')';
    g.fillRect(Math.random() * 640, Math.random() * 400, 2, 2);
  }
  return canvasTex(c);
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

// Boden als dicke Platte (Diorama-Sockel)
const floorDepth = ROOM.zFront - ROOM.zBack;
const floorMat = dimmable(new THREE.MeshBasicMaterial({ map: woodTexture() }));
const baseMat = dimmable(new THREE.MeshBasicMaterial({ color: 0x3a2412 }));
const floor = new THREE.Mesh(
  new THREE.BoxGeometry(ROOM.xMax - ROOM.xMin, 0.5, floorDepth),
  [baseMat, baseMat, floorMat, baseMat, baseMat, baseMat]
);
floor.position.set(0, -0.25, (ROOM.zBack + ROOM.zFront) / 2);
scene.add(floor);

const floorPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM.xMax - ROOM.xMin, floorDepth),
  new THREE.MeshBasicMaterial({ visible: false })
);
floorPlane.rotation.x = -Math.PI / 2;
floorPlane.position.set(0, 0, (ROOM.zBack + ROOM.zFront) / 2);
scene.add(floorPlane);

const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 5.2), dimmable(new THREE.MeshBasicMaterial({ map: rugTexture() })));
rug.rotation.x = -Math.PI / 2;
rug.position.set(0, 0.01, 0.4);
scene.add(rug);

const backWall = wall(ROOM.xMax - ROOM.xMin, ROOM.height, 14);
backWall.position.set(0, ROOM.height / 2, ROOM.zBack);
const leftWall = wall(floorDepth, ROOM.height, 8);
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(ROOM.xMin, ROOM.height / 2, (ROOM.zBack + ROOM.zFront) / 2);
const rightWall = wall(floorDepth, ROOM.height, 8);
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.set(ROOM.xMax, ROOM.height / 2, (ROOM.zBack + ROOM.zFront) / 2);

// Fußleisten
const trimMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xe9e2d0 }));
const trimBack = new THREE.Mesh(new THREE.BoxGeometry(ROOM.xMax - ROOM.xMin, 0.18, 0.06), trimMat);
trimBack.position.set(0, 0.09, ROOM.zBack + 0.03);
scene.add(trimBack);
for (const side of [-1, 1]) {
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, floorDepth), trimMat);
  t.position.set(side * (ROOM.xMax - 0.03), 0.09, (ROOM.zBack + ROOM.zFront) / 2);
  scene.add(t);
}

/* ============================================================
   DAS REGAL UND ALLES DARAUF (Positionen wie im alten Zimmer)
   ============================================================ */
const REGAL_W = 4.2;
const K = REGAL_W / 600;           // alte Pixel -> Meter
const REGAL_Z = ROOM.zBack + 0.35;
const regal = cutout('regal', REGAL_W);
regal.position.set(0, 0, REGAL_Z);
blobShadow(REGAL_W * 0.9, 0.8).position.set(0, 0.012, REGAL_Z + 0.15);

// left/top wie im alten CSS: relativ zur Regalmitte (fromCenter) oder zur Ecke
function onRegal(name, w, left, top, fromCenter = true, dz = 0.06, opts) {
  const [iw, ih] = SIZES[name];
  const h = w * ih / iw;
  const o = fromCenter ? 300 : 0;
  const m = cutout(name, w * K, opts);
  m.position.set((o + left + w / 2 - 300) * K, (600 - (o + top + h)) * K, REGAL_Z + dz);
  return m;
}

const items = {};
items.bookRow  = onRegal('bookbg', 200, -68, -48, true, 0.04);
items.book     = onRegal('book', 10, 81, -55, true, 0.07);
items.games    = onRegal('games', 80, 65.5, -199.5);
items.music    = onRegal('music', 100, 138.6, -189.4);
items.camera   = onRegal('camera', 50, -4, -110);
items.smiski   = onRegal('smiski', 40, -69.7, -118.8, true, 0.06, { glow: true });
items.gamecube = onRegal('gamecube', 100, -58.1, 53.8);
items.lamp     = onRegal('lavalamp', 60, -200.5, 74.4, true, 0.06, { glow: true });
items.cube     = onRegal('rubikscube', 50, 175.3, -113.8);
items.gengar   = onRegal('gengar', 40, -211.4, -136.8);
items.spezi    = onRegal('spezi', 25, 460, 340, false);
items.jazz     = onRegal('jazzclubmm', 20, 270, 177, false);

// An der Wand
items.poster = cutout('deadpoolposter', 1.55);
items.poster.position.set(4.2, 2.1, ROOM.zBack + 0.03);
items.poster.rotation.z = -0.04;

items.frame = cutout('wanderer', 0.85);
items.frame.position.set(-3.4, 2.4, ROOM.zBack + 0.03);

// Spiegel (führt zu deinen Posts) – wird gezeichnet, sobald dein Gesicht geladen ist
const mirrorCanvas = document.createElement('canvas');
mirrorCanvas.width = 200; mirrorCanvas.height = 280;
const mirrorTex = canvasTex(mirrorCanvas);
items.mirror = new THREE.Mesh(
  new THREE.PlaneGeometry(1.1, 1.54).translate(0, 0.77, 0),
  dimmable(new THREE.MeshBasicMaterial({ map: mirrorTex, alphaTest: 0.5 }))
);
items.mirror.userData = { cutout: true };
items.mirror.position.set(-5.7, 1.9, ROOM.zBack + 0.03);
scene.add(items.mirror);

// Pteranodon hängt an einem Faden von der Decke
items.ptera = cutout('pteranodon', 2.6);
items.ptera.position.set(-1.6, 4.6, -2.2);
const thread = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.6, ROOM.height + 2, -2.2), new THREE.Vector3(-1.6, 5.9, -2.2)]),
  new THREE.LineBasicMaterial({ color: 0xdddddd })
);
scene.add(thread);

// Auf dem Boden
items.table = cutout('table', 1.6);
items.table.position.set(-4.9, 0, -1.3);
blobShadow(1.6, 0.7).position.set(-4.9, 0.012, -1.25);
items.frog = cutout('frosch', 0.75, { glow: true });
items.frog.position.set(-5.15, 1.22, -1.22);
items.phones = cutout('kopfhoerer', 0.8);
items.phones.position.set(-4.55, 1.24, -1.2);

items.sessel = cutout('sessel', 2.0);
items.sessel.position.set(5.4, 0, -2.7);
blobShadow(1.8, 0.8).position.set(5.4, 0.012, -2.6);

items.yoshi = cutout('yoshi', 1.05);
items.yoshi.position.set(2.7, 0, -2.4);
blobShadow(1.0, 0.5).position.set(2.7, 0.012, -2.35);

items.kirby = cutout('kirby', 1.0);
items.kirby.position.set(3.8, 0, 1.6);
blobShadow(0.9, 0.45).position.set(3.8, 0.012, 1.65);

/* ---- Röhrenfernseher (echtes 3D-Objekt) ---- */
const tvGroup = new THREE.Group();
const caseMat = dimmable(new THREE.MeshBasicMaterial({ color: 0xbfb39b }));
const caseDark = dimmable(new THREE.MeshBasicMaterial({ color: 0x8c8170 }));
const standMat = dimmable(new THREE.MeshBasicMaterial({ color: 0x4a2e18 }));
const stand = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.9), standMat);
stand.position.y = 0.35;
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
const antMat = new THREE.LineBasicMaterial({ color: 0x222222 });
const antenna = new THREE.LineSegments(
  new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(-0.45, 2.35, 0),
    new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0.4, 2.4, 0)
  ]),
  antMat
);
tvGroup.add(stand, tvBox, screen, knob1, knob2, antenna);
tvGroup.position.set(-6.5, 0, 0.6);
tvGroup.rotation.y = 0.55;
scene.add(tvGroup);
blobShadow(1.6, 1.2).position.set(-6.5, 0.012, 0.65);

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
   DEINE PIXEL-FIGUR
   ============================================================ */
const PX = 8;                  // Größe eines Körper-Pixels
const FIG_W = 128, FIG_H = 96 + 16 * PX;

function drawFigure(frame, faceImg) {
  const c = document.createElement('canvas');
  c.width = FIG_W; c.height = FIG_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * PX, 96 + y * PX, w * PX, h * PX); };

  const HOOD = '#2b2b33', HOOD2 = '#3e3e4a', SKIN = '#f0c08a', JEANS = '#3b5ea8', JEANS2 = '#2f4c8a', SHOE = '#f4f4f4', LINE = '#111';
  const arm = frame === 0 ? 0 : (frame === 1 ? 1 : -1);

  // Umriss-Effekt: alles einmal dunkel und versetzt zeichnen
  const body = (o) => {
    px(7, 0, 2, 1, o || SKIN);
    px(4, 1, 8, 8, o || HOOD);
    if (!o) { px(4, 1, 8, 1, HOOD2); px(6, 2, 1, 2, '#ddd'); px(9, 2, 1, 2, '#ddd'); px(5, 6, 6, 2, HOOD2); }
    px(2, 2 + (arm > 0 ? 1 : 0), 2, 6, o || HOOD);
    px(12, 2 + (arm < 0 ? 1 : 0), 2, 6, o || HOOD);
    px(2, 8 + (arm > 0 ? 1 : 0), 2, 1, o || SKIN);
    px(12, 8 + (arm < 0 ? 1 : 0), 2, 1, o || SKIN);
    if (frame === 0) {
      px(5, 9, 3, 6, o || JEANS); px(8, 9, 3, 6, o || JEANS2);
      px(4, 15, 4, 1, o || SHOE); px(8, 15, 4, 1, o || SHOE);
    } else if (frame === 1) {
      px(4, 9, 3, 6, o || JEANS); px(9, 9, 3, 5, o || JEANS2);
      px(3, 15, 4, 1, o || SHOE); px(9, 14, 4, 1, o || SHOE);
    } else {
      px(5, 9, 3, 5, o || JEANS); px(9, 9, 3, 6, o || JEANS2);
      px(4, 14, 4, 1, o || SHOE); px(9, 15, 4, 1, o || SHOE);
    }
  };
  g.save();
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { g.translate(dx, dy); body(LINE); g.translate(-dx, -dy); }
  g.restore();
  body();

  // Kopf: dein Gesicht, verpixelt, in einem Pixel-Kreis
  if (faceImg) {
    const N = 24;
    const small = document.createElement('canvas');
    small.width = small.height = N;
    const sg = small.getContext('2d');
    sg.drawImage(faceImg, 0, 0, N, N);
    const d = sg.getImageData(0, 0, N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2);
        const i = (y * N + x) * 4;
        if (r > N / 2) d.data[i + 3] = 0;
        else if (r > N / 2 - 1.1) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 17; d.data[i + 3] = 255; }
      }
    }
    sg.putImageData(d, 0, 0);
    g.drawImage(small, 16, 2, 96, 96);
  }
  return c;
}

const figGeo = new THREE.PlaneGeometry(1.15, 1.15 * FIG_H / FIG_W);
figGeo.translate(0, 1.15 * FIG_H / FIG_W / 2, 0);
const figTex = [0, 1, 2].map(f => canvasTex(drawFigure(f, null), true));
const playerMat = dimmable(new THREE.MeshBasicMaterial({ map: figTex[0], alphaTest: 0.5, side: THREE.DoubleSide }));
const playerMesh = new THREE.Mesh(figGeo, playerMat);
scene.add(playerMesh);
const playerShadow = blobShadow(0.9, 0.4);

const faceImg = new Image();
faceImg.onload = () => {
  [0, 1, 2].forEach(f => { figTex[f].image = drawFigure(f, faceImg); figTex[f].needsUpdate = true; });
  drawMirror();
};
faceImg.src = 'images/me.webp';

function drawMirror() {
  const g = mirrorCanvas.getContext('2d');
  const W = 200, H = 280;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#6b4220';
  g.beginPath(); g.ellipse(W / 2, H / 2, 96, 136, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c99a4a';
  g.beginPath(); g.ellipse(W / 2, H / 2, 86, 126, 0, 0, Math.PI * 2); g.fill();
  const grd = g.createLinearGradient(0, 0, W, H);
  grd.addColorStop(0, '#dff3ff'); grd.addColorStop(1, '#8fb4c9');
  g.fillStyle = grd;
  g.beginPath(); g.ellipse(W / 2, H / 2, 76, 116, 0, 0, Math.PI * 2); g.fill();
  g.save();
  g.beginPath(); g.ellipse(W / 2, H / 2, 76, 116, 0, 0, Math.PI * 2); g.clip();
  g.globalAlpha = 0.85;
  g.imageSmoothingEnabled = false;
  g.drawImage(drawFigure(0, faceImg), 36, 52, 128, 128 * FIG_H / FIG_W);
  g.globalAlpha = 0.35;
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(40, 60); g.lineTo(80, 30); g.lineTo(100, 30); g.lineTo(50, 90); g.fill();
  g.restore();
  mirrorTex.needsUpdate = true;
}

const player = {
  x: 0, z: 2.2, facing: 1, moving: false, t: 0,
  target: null, pending: null
};

/* ============================================================
   GOOSE
   ============================================================ */
const SEAT = { x: 5.35, y: 0.62, z: -2.5 };
const gooseMesh = cutout('goose', 1.0);
const gooseShadow = blobShadow(0.9, 0.35);
const goose = {
  x: SEAT.x, z: SEAT.z, y: SEAT.y, facing: 1,
  state: 'sleep', timer: 8 + Math.random() * 6, target: null, walks: 0, t: 0
};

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
let laserOn = false;
let laserPoint = null;

/* ============================================================
   SOUNDS
   ============================================================ */
let muted = false;
try { muted = localStorage.getItem('zimmerMuted') === '1'; } catch (e) {}
const muteBtn = document.getElementById('muteBtn');
muteBtn.textContent = muted ? '🔇' : '🔊';
muteBtn.addEventListener('click', () => {
  muted = !muted;
  muteBtn.textContent = muted ? '🔇' : '🔊';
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
  return audioCtx;
}
function noiseBuffer(sec) {
  const ctx = ac();
  const buf = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
// Schnurren: tiefes Rauschen, das 25-mal pro Sekunde pulsiert
function purr() {
  if (muted) return;
  const ctx = ac();
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(1.6);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 260;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 24;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.18;
  lfo.connect(lfoGain).connect(gain.gain);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, ctx.currentTime);
  env.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.2);
  env.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.6);
  src.connect(lp).connect(gain).connect(env).connect(ctx.destination);
  src.start(); lfo.start();
  src.stop(ctx.currentTime + 1.6); lfo.stop(ctx.currentTime + 1.6);
}
// Fernseh-Rauschen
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
  scene.background.copy(on ? BG_NIGHT : BG_DAY);
  // Farben sind intern „linear“: 0.07 entspricht etwa 30 % Helligkeit
  for (const m of dimmables) m.color.copy(m.userData.base).multiplyScalar(on && !m.userData.glow ? 0.07 : 1);
  lampGlow.visible = on;
  try { localStorage.setItem('darkMode', on ? 'true' : 'false'); } catch (e) {}
}

/* ============================================================
   BENUTZBARE SACHEN
   ============================================================ */
const interactables = [];
function register(meshes, label, spot, act) {
  const list = Array.isArray(meshes) ? meshes : [meshes];
  const entry = { meshes: list, label, spot: new THREE.Vector2(spot[0], spot[1]), act };
  list.forEach(m => { m.userData.inter = entry; });
  interactables.push(entry);
  return entry;
}
const regalSpot = (mesh) => [mesh.position.x, REGAL_Z + 0.95];

register([items.music], 'Musikarchiv', regalSpot(items.music), () => go('MUSIC.html'));
register([items.games], 'Games (kommt bald)', regalSpot(items.games), () => toast('Die Games-Seite kommt bald 🎮'));
register([items.camera], 'Instagram', regalSpot(items.camera), () => goExternal('https://www.instagram.com/inthejangle/'));
register([items.book, items.bookRow], 'Gästebuch', regalSpot(items.bookRow), openGuestbook);
register([items.smiski], 'Smiski', regalSpot(items.smiski), () => playSound('pikmin'));
register([items.gamecube], 'Gamecube (Fernseher)', regalSpot(items.gamecube), () => openTV(1));
register([items.lamp], 'Licht an / aus', regalSpot(items.lamp), () => setNight(!night));
register([items.poster], 'Meine Filme (Letterboxd)', [4.2, -3.4], () => goExternal('https://letterboxd.com/janerbes/'));
register([items.frame], 'Drawbox – mal was', [-3.4, -3.4], () => go('drawbox.html'));
register([items.mirror], 'Meine Posts', [-5.7, -3.4], () => go('me.html'));
register([items.phones], 'Song des Monats', [-4.6, -0.2], () => openTV(2));
register([items.yoshi], 'Yoshi', [2.7, -1.5], () => playSound('yoshi'));
register([items.kirby], 'Kirby', [3.0, 1.8], () => playSound('kirby'));
register([tvBox, screen, stand], 'Fernseher', [-5.4, 1.4], () => openTV(1));
const gooseEntry = register([gooseMesh], 'Goose streicheln', [0, 0], petGoose);

// Hindernisse auf dem Boden (x, z, Radius)
const obstacles = [
  { x: -4.9, z: -1.3, r: 0.75 },
  { x: 5.4, z: -2.7, r: 0.95 },
  { x: 2.7, z: -2.4, r: 0.45 },
  { x: 3.8, z: 1.6, r: 0.45 },
  { x: -6.5, z: 0.6, r: 0.85 }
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
   NAVIGATION, OVERLAYS, TOASTS
   ============================================================ */
function go(url) { window.location.href = url; }
function goExternal(url) { window.open(url, '_blank', 'noopener'); }

let toastTimer = null;
function toast(html, ms = 2600) {
  const t = document.getElementById('toast');
  t.innerHTML = html;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

function openGuestbook() {
  const f = document.getElementById('guestbookFrame');
  if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
  document.getElementById('guestbook').classList.add('open');
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
  document.getElementById(b.dataset.close).classList.remove('open');
}));
document.getElementById('guestbook').addEventListener('click', (e) => {
  if (e.target.id === 'guestbook') e.target.classList.remove('open');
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
  goose.state = 'idle';
  goose.timer = 2.5;
  pets++;
  if (pets === 3) toast('Goose mag dich! <a href="goose.html">Goose\' Seite →</a>', 4500);
}

/* ============================================================
   EINGABE: TASTATUR, MAUS, TOUCH
   ============================================================ */
const keys = {};
let usedControls = false;
function hideHelp() {
  if (usedControls) return;
  usedControls = true;
  setTimeout(() => document.getElementById('help').classList.add('gone'), 2500);
}

window.addEventListener('keydown', (e) => {
  if (tv.open) { tvKey(e); return; }
  if (e.key === 'Escape') { document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open')); return; }
  if (overlayOpen()) return;
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter') && nearby) nearby.act();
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
    pickables.push(floorPlane);
  }
  const hits = raycaster.intersectObjects(pickables, false);
  for (const h of hits) {
    const inter = h.object.userData.inter;
    if (inter && solidAt(h.object, h.uv)) return { inter };
    if (h.object === floorPlane) return { floor: h.point };
  }
  return {};
}

const tip = document.getElementById('tip');
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const p = pick(e.clientX, e.clientY);
  if (laserOn && p.floor) laserPoint = p.floor.clone();
  if (p.inter && !laserOn) {
    canvas.style.cursor = 'pointer';
    tip.textContent = p.inter.label;
    tip.style.display = 'block';
    tip.style.left = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = (e.clientY + 18) + 'px';
  } else {
    canvas.style.cursor = laserOn ? 'none' : 'default';
    tip.style.display = 'none';
  }
});
canvas.addEventListener('pointerleave', () => { tip.style.display = 'none'; if (laserOn) laserPoint = null; });

canvas.addEventListener('pointerdown', (e) => {
  if (overlayOpen()) return;
  const p = pick(e.clientX, e.clientY);
  hideHelp();
  if (laserOn) {
    if (p.floor) laserPoint = p.floor.clone();
    return;
  }
  if (p.inter) {
    if (p.inter === gooseEntry) { petGoose(); return; }
    walkTo(p.inter.spot.x, p.inter.spot.y, p.inter);
  } else if (p.floor) {
    walkTo(p.floor.x, p.floor.z, null);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' && laserOn && e.buttons) {
    const p = pick(e.clientX, e.clientY);
    if (p.floor) laserPoint = p.floor.clone();
  }
});

function walkTo(x, z, inter) {
  player.target = new THREE.Vector2(x, z);
  player.pending = inter;
  player.stuck = 0;
}

document.getElementById('prompt').addEventListener('click', () => { if (nearby) nearby.act(); });

const laserBtn = document.getElementById('laserBtn');
laserBtn.addEventListener('click', () => {
  laserOn = !laserOn;
  laserBtn.classList.toggle('on', laserOn);
  laserBtn.textContent = laserOn ? '● Laser an' : '● Laserpointer';
  if (!laserOn) { laserPoint = null; canvas.style.cursor = 'default'; }
  else toast('Zeig mit dem Laser auf den Boden – Goose wird verrückt 😼');
});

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
  1: { name: 'GAMECUBE', render: renderVideo },
  2: { name: 'SONG DES MONATS', render: renderSong },
  3: { name: 'GOOSE-TV', render: renderDvd },
  4: { name: 'TESTBILD', render: renderTestcard }
};
const ORDER = [1, 2, 3, 4];

function openTV(ch) {
  tv.open = true;
  tv.el.classList.add('open');
  tip.style.display = 'none';
  for (const k in keys) keys[k] = false;
  switchChannel(ch);
}
function closeTV() {
  clearChannel();
  tv.open = false;
  tv.el.classList.remove('open');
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
  tv.osd.textContent = 'CH ' + String(ch).padStart(2, '0') + '  ' + CHANNELS[ch].name;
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
  else if (CHANNELS[e.key] !== undefined) switchChannel(Number(e.key));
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
const camPos = new THREE.Vector3(0, 5, 14);
const camLook = new THREE.Vector3(0, 1.6, 0);
const wantPos = new THREE.Vector3();
const wantLook = new THREE.Vector3();
let nearby = null;
const promptEl = document.getElementById('prompt');
const isTouch = window.matchMedia('(hover: none)').matches;
let frame = 0;

function updatePlayer(dt) {
  let dx = 0, dz = 0;
  if (keys['arrowleft'] || keys['a']) dx -= 1;
  if (keys['arrowright'] || keys['d']) dx += 1;
  if (keys['arrowup'] || keys['w']) dz -= 1;
  if (keys['arrowdown'] || keys['s']) dz += 1;

  if (dx || dz) {
    player.target = null;
    player.pending = null;
    hideHelp();
  } else if (player.target) {
    const tx = player.target.x - player.x, tz = player.target.y - player.z;
    const d = Math.hypot(tx, tz);
    if (d < 0.12) {
      player.target = null;
      if (player.pending) { const p = player.pending; player.pending = null; p.act(); }
    } else { dx = tx / d; dz = tz / d; }
  }

  const len = Math.hypot(dx, dz);
  player.moving = len > 0;
  if (player.moving) {
    const speed = 3.4;
    const bx = player.x, bz = player.z;
    player.x += dx / len * speed * dt;
    player.z += dz / len * speed * dt;
    collide(player, 0.35);
    if (Math.abs(dx) > 0.1) player.facing = dx > 0 ? 1 : -1;
    // Hängt fest? Dann aufgeben bzw. trotzdem benutzen
    if (player.target && Math.hypot(player.x - bx, player.z - bz) < speed * dt * 0.2) {
      player.stuck = (player.stuck || 0) + dt;
      if (player.stuck > 0.4) {
        player.target = null;
        if (player.pending) { const p = player.pending; player.pending = null; p.act(); }
      }
    }
    player.t += dt;
  }

  const step = player.moving ? (Math.floor(player.t * 8) % 2) + 1 : 0;
  if (playerMat.map !== figTex[step]) { playerMat.map = figTex[step]; playerMat.needsUpdate = true; }
  const bob = player.moving ? Math.abs(Math.sin(player.t * 12)) * 0.06 : 0;
  playerMesh.position.set(player.x, bob, player.z);
  playerMesh.scale.x = player.facing;
  playerShadow.position.set(player.x, 0.013, player.z + 0.05);
}

function updateGoose(dt) {
  goose.t += dt;
  const chasing = laserOn && laserPoint;
  if (chasing && goose.state !== 'chase') { goose.state = 'chase'; goose.y = 0; }
  if (!chasing && goose.state === 'chase') { goose.state = 'idle'; goose.timer = 2; }

  let speed = 0;
  switch (goose.state) {
    case 'sleep':
      goose.x = SEAT.x; goose.z = SEAT.z; goose.y = SEAT.y;
      goose.timer -= dt;
      if (goose.timer < 0) { goose.state = 'idle'; goose.timer = 1; goose.y = 0; goose.z = SEAT.z + 0.9; }
      break;
    case 'idle':
      goose.timer -= dt;
      if (goose.y > 0) goose.y = Math.max(0, goose.y - dt * 2);
      if (goose.timer < 0) {
        goose.walks++;
        if (goose.walks > 4 && Math.random() < 0.4) {
          goose.state = 'toSeat';
          goose.target = new THREE.Vector2(SEAT.x - 0.1, SEAT.z + 0.8);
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
      } else {
        const sp = Math.min(speed * dt, d);
        goose.x += tx / d * sp;
        goose.z += tz / d * sp;
        if (Math.abs(tx) > 0.05) goose.facing = tx > 0 ? -1 : 1;
        if (goose.state !== 'chase') collide(goose, 0.3);
        else { goose.x = THREE.MathUtils.clamp(goose.x, WALK.xMin, WALK.xMax); goose.z = THREE.MathUtils.clamp(goose.z, WALK.zMin, WALK.zMax); }
      }
      break;
    }
  }

  const moving = speed > 0;
  const hop = moving ? Math.abs(Math.sin(goose.t * (goose.state === 'chase' ? 22 : 11))) * 0.12 : 0;
  gooseMesh.position.set(goose.x, goose.y + hop, goose.z);
  gooseMesh.scale.x = goose.facing;
  gooseMesh.rotation.z = moving ? Math.sin(goose.t * 11) * 0.06 : 0;
  gooseShadow.position.set(goose.x, goose.state === 'sleep' ? -1 : 0.013, goose.z + 0.05);

  zzz.visible = goose.state === 'sleep';
  if (zzz.visible) zzz.position.set(goose.x + 0.3, goose.y + 1.05 + Math.sin(goose.t * 2) * 0.08, goose.z + 0.05);

  gooseEntry.spot.set(goose.x, goose.z + 0.6);
}

function updateNearby() {
  let best = null, bestD = 1.25;
  for (const i of interactables) {
    if (i === gooseEntry) continue;
    const d = Math.hypot(i.spot.x - player.x, i.spot.y - player.z);
    if (d < bestD) { bestD = d; best = i; }
  }
  const dg = Math.hypot(goose.x - player.x, goose.z - player.z);
  if (dg < 1.3 && dg < bestD + 0.3) best = gooseEntry;
  if (best !== nearby) {
    nearby = best;
    if (best) {
      promptEl.innerHTML = (isTouch ? '' : '<kbd>E</kbd>') + best.label;
      promptEl.hidden = false;
    } else promptEl.hidden = true;
  }
}

function updateCamera(dt) {
  const portrait = isPortrait();
  const follow = portrait ? 0.95 : 0.6;
  const cx = THREE.MathUtils.clamp(player.x * follow, portrait ? -6 : -4.2, portrait ? 6 : 4.2);
  wantPos.set(cx, portrait ? 4.4 : 4.6, player.z * 0.5 + (portrait ? 8.4 : 8.6));
  wantLook.set(cx, portrait ? 2.5 : 1.9, player.z * 0.5 - (portrait ? 2.6 : 2.2));
  const k = 1 - Math.exp(-dt * 3.5);
  camPos.lerp(wantPos, k);
  camLook.lerp(wantLook, k);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function updateWorld(dt, time) {
  // Pteranodon schaukelt
  items.ptera.rotation.z = Math.sin(time * 0.9) * 0.08;
  items.ptera.position.y = 4.6 + Math.sin(time * 1.3) * 0.05;

  // Fernseher-Rauschen
  if (frame % 3 === 0) { drawStatic(staticCtx, 64, 48); staticTex.needsUpdate = true; }

  // Lampe
  lampGlow.position.set(items.lamp.position.x, items.lamp.position.y + 0.25, items.lamp.position.z + 0.1);
  lampGlow.material.opacity = 0.7 + Math.sin(time * 2) * 0.2;

  // Laser
  const showLaser = laserOn && laserPoint;
  laserDot.visible = laserGlow.visible = !!showLaser;
  if (showLaser) {
    laserDot.position.set(laserPoint.x, 0.02, laserPoint.z);
    laserGlow.position.set(laserPoint.x, 0.08, laserPoint.z);
  }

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
  if (!tv.open) {
    updatePlayer(dt);
    updateGoose(dt);
    updateNearby();
    updateCamera(dt);
    updateWorld(dt, time);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);
}

// Für die Fehlersuche in der Browser-Konsole
window.__zimmer = { player, goose, tv, interactables, walkTo, openTV, setNight, laser: () => ({ laserOn, laserPoint }) };

try { if (localStorage.getItem('darkMode') === 'true') setNight(true); } catch (e) {}
if (isTouch) document.getElementById('help').textContent = 'Tipp auf den Boden zum Laufen · Tipp Sachen an, um sie zu benutzen';
loop();
