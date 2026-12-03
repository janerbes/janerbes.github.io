/* ============================================================
   ZAUBERWÜRFEL  –  wuerfel.js
   Ein echter 3×3-Würfel zum selber Lösen.
   Ziehen = ganzen Würfel anschauen, Knöpfe/Tasten = Seite drehen.
   Tasten: U D L R F B (mit Shift = andersrum)
   ============================================================ */
import * as THREE from 'three';

// Farben wie beim echten Würfel
const COLORS = {
  U: 0xf5f5f0,   // oben: weiß
  D: 0xffd21f,   // unten: gelb
  F: 0x1fa64a,   // vorne: grün
  B: 0x1f5fd6,   // hinten: blau
  R: 0xd8231f,   // rechts: rot
  L: 0xff7a12    // links: orange
};
// Seite -> Drehachse, Ebene, Richtung im Uhrzeigersinn (von außen gesehen)
const FACES = {
  U: ['y', 1, -1], D: ['y', -1, 1],
  R: ['x', 1, -1], L: ['x', -1, 1],
  F: ['z', 1, -1], B: ['z', -1, 1]
};
const NAMES = { U: 'weiß', D: 'gelb', F: 'grün', B: 'blau', R: 'rot', L: 'orange' };

let ready = false;
let renderer, scene, camera, view, cube, pivot;
let cubies = [];
let queue = [];
let turning = null;
let moves = 0, startTime = 0, timerOn = false, solvedShown = false, scrambling = false;
let raf = 0, open = false;
let onSolvedCb = null;

const el = (id) => document.getElementById(id);

function sticker(color) {
  // Aufkleber mit dunklem Rand – wie echte Würfel-Aufkleber
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#111';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#' + color.toString(16).padStart(6, '0');
  g.beginPath();
  g.roundRect(5, 5, 54, 54, 9);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.roundRect(9, 9, 46, 16, 6);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t });
}

function build() {
  const canvas = el('cubeCanvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  view = new THREE.Group();
  view.rotation.set(0.5, -0.65, 0);
  view.position.y = 0.45;
  scene.add(view);
  cube = new THREE.Group();
  view.add(cube);
  pivot = new THREE.Group();
  cube.add(pivot);

  const black = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const mats = {};
  for (const f in COLORS) mats[f] = sticker(COLORS[f]);
  const geo = new THREE.BoxGeometry(0.98, 0.98, 0.98);

  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    // Reihenfolge der Box-Seiten: +x, -x, +y, -y, +z, -z
    const m = new THREE.Mesh(geo, [
      x === 1 ? mats.R : black, x === -1 ? mats.L : black,
      y === 1 ? mats.U : black, y === -1 ? mats.D : black,
      z === 1 ? mats.F : black, z === -1 ? mats.B : black
    ]);
    m.position.set(x, y, z);
    m.userData.home = new THREE.Vector3(x, y, z);
    m.userData.center = (Math.abs(x) + Math.abs(y) + Math.abs(z)) === 1;
    cube.add(m);
    cubies.push(m);
  }

  // Knöpfe: pro Seite zweimal (im / gegen den Uhrzeigersinn)
  const pad = el('cubePad');
  for (const f of ['U', 'F', 'R', 'D', 'B', 'L']) {
    const wrap = document.createElement('div');
    wrap.className = 'turn';
    wrap.innerHTML =
      '<span class="sw" style="background:#' + COLORS[f].toString(16).padStart(6, '0') + '" title="' + NAMES[f] + '"></span>' +
      '<button data-f="' + f + '" data-d="1" aria-label="' + NAMES[f] + ' im Uhrzeigersinn">↻</button>' +
      '<button data-f="' + f + '" data-d="-1" aria-label="' + NAMES[f] + ' gegen den Uhrzeigersinn">↺</button>';
    pad.appendChild(wrap);
  }
  pad.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) userMove(b.dataset.f, Number(b.dataset.d));
  });

  el('cubeScramble').addEventListener('click', scramble);
  el('cubeClose').addEventListener('click', close);

  // Ganzen Würfel mit der Maus / dem Finger drehen
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.rotation.y += (e.clientX - drag.x) * 0.01;
    view.rotation.x = THREE.MathUtils.clamp(view.rotation.x + (e.clientY - drag.y) * 0.01, -1.3, 1.3);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  canvas.addEventListener('pointerup', () => { drag = null; canvas.style.cursor = 'grab'; });

  window.addEventListener('keydown', (e) => {
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { close(); return; }
    const f = e.key.toUpperCase();
    if (FACES[f]) userMove(f, e.shiftKey ? -1 : 1);
  }, true);

  window.addEventListener('resize', resize);
  ready = true;
}

function resize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.z = w < h ? 14 : 11;
  camera.updateProjectionMatrix();
}

function userMove(face, dir) {
  if (scrambling) return;
  if (!timerOn && !isSolved()) { timerOn = true; startTime = performance.now(); }
  moves++;
  solvedShown = false;
  queue.push({ face, dir, speed: 170 });
}

function scramble() {
  if (scrambling) return;
  scrambling = true;
  const fs = Object.keys(FACES);
  let last = '';
  for (let i = 0; i < 24; i++) {
    let f;
    do { f = fs[Math.floor(Math.random() * 6)]; } while (f === last);
    last = f;
    queue.push({ face: f, dir: Math.random() < 0.5 ? 1 : -1, speed: 70 });
  }
  queue.push({ end: true });
  moves = 0;
  timerOn = false;
  solvedShown = false;
  updateHud();
}

const history = [];
function startTurn(m) {
  history.push(m);
  const [axis, layer, cw] = FACES[m.face];
  const angle = cw * m.dir * Math.PI / 2;
  pivot.rotation.set(0, 0, 0);
  pivot.updateMatrixWorld();
  const layerCubies = cubies.filter(c => Math.round(c.position[axis]) === layer);
  layerCubies.forEach(c => pivot.attach(c));
  turning = { axis, angle, t0: performance.now(), speed: m.speed, list: layerCubies };
}

function finishTurn() {
  pivot.rotation[turning.axis] = turning.angle;
  pivot.updateMatrixWorld();
  turning.list.forEach(c => {
    cube.attach(c);
    c.position.set(Math.round(c.position.x), Math.round(c.position.y), Math.round(c.position.z));
    // Drehung auf glatte 90°-Schritte runden
    const e = new THREE.Euler().setFromQuaternion(c.quaternion);
    const r = (v) => Math.round(v / (Math.PI / 2)) * (Math.PI / 2);
    c.rotation.set(r(e.x), r(e.y), r(e.z));
  });
  pivot.rotation.set(0, 0, 0);
  turning = null;
}

const ident = new THREE.Quaternion();
function isSolved() {
  return cubies.every(c =>
    c.position.distanceTo(c.userData.home) < 0.01 &&
    (c.userData.center || Math.abs(c.quaternion.dot(ident)) > 0.999)
  );
}

function fmt(ms) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function updateHud() {
  el('cubeTime').textContent = timerOn ? fmt(performance.now() - startTime) : (moves ? el('cubeTime').textContent : '0:00');
  el('cubeMoves').textContent = moves + (moves === 1 ? ' ZUG' : ' ZÜGE');
}

function loop(now) {
  if (!open) return;
  tick(now);
  raf = requestAnimationFrame(loop);
}

function tick(now) {
  if (!turning && queue.length) {
    const m = queue.shift();
    if (m.end) { scrambling = false; }
    else startTurn(m);
  }
  if (turning) {
    const k = Math.min(1, (now - turning.t0) / turning.speed);
    const eased = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
    pivot.rotation[turning.axis] = turning.angle * eased;
    if (k >= 1) {
      finishTurn();
      if (!queue.length && !scrambling && moves > 0 && isSolved() && !solvedShown) {
        solvedShown = true;
        timerOn = false;
        const t = el('cubeTime').textContent;
        if (onSolvedCb) onSolvedCb(t, moves);
      }
    }
  }
  if (timerOn) updateHud();
  else el('cubeMoves').textContent = moves + (moves === 1 ? ' ZUG' : ' ZÜGE');
  renderer.render(scene, camera);
}

export function openCube(onSolved) {
  if (!ready) build();
  onSolvedCb = onSolved || null;
  open = true;
  el('cubeView').classList.add('open');
  resize();
  if (isSolved() && !queue.length) scramble();   // gelöst hingelegt? -> erst mal mischen
  raf = requestAnimationFrame(loop);
}

export function close() {
  open = false;
  cancelAnimationFrame(raf);
  el('cubeView').classList.remove('open');
  window.dispatchEvent(new CustomEvent('cubeclosed'));
}

export const cubeIsOpen = () => open;

// Nur zum Testen: alle bisherigen Züge rückwärts ausführen (= Würfel lösen)
export function __undoAll() {
  const back = history.slice().reverse().map(m => ({ face: m.face, dir: -m.dir }));
  back.forEach(m => userMove(m.face, m.dir));
}
// Nur zum Testen: n Schritte im Schnellvorlauf
export function __run(n) { let t = performance.now(); for (let i = 0; i < n; i++) tick(t += 1000); }
export const __state = () => ({ solved: isSolved(), queue: queue.length, moves, scrambling });
