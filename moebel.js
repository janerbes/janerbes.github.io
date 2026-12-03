/* ============================================================
   MÖBEL IN 3D  –  moebel.js
   Alles aus einfachen Formen gebaut, mit selbst gezeichneten
   Texturen (Teakholz, Cord, Leder). Jede Funktion gibt eine
   Gruppe zurück. M(farbe, optionen) liefert das Material.
   ============================================================ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- Texturen ---------- */
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// Teakholz mit Maserung
export function teak(base = '#a4653a', rx = 1, ry = 1) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * h;
      g.strokeStyle = `rgba(${60 + Math.random() * 30},${30 + Math.random() * 20},10,${0.08 + Math.random() * 0.14})`;
      g.lineWidth = 1 + Math.random() * 2.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3);
      g.stroke();
    }
  }, rx, ry);
}

// Cord-Stoff: feine Rippen
export function cord(base, rx = 1, ry = 1) {
  const c = new THREE.Color(base);
  const hex = (k) => '#' + c.clone().multiplyScalar(k).getHexString();
  return tex(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 8) {
      const grd = g.createLinearGradient(x, 0, x + 8, 0);
      grd.addColorStop(0, hex(0.72));
      grd.addColorStop(0.5, hex(1.12));
      grd.addColorStop(1, hex(0.72));
      g.fillStyle = grd;
      g.fillRect(x, 0, 8, h);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1, 2);
    }
  }, rx, ry);
}

// Buchrücken in Leder mit Goldbändern
function spine(color) {
  return tex(64, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
    g.fillStyle = '#d6b25a';
    for (const y of [22, 30, 200, 208, 236]) g.fillRect(4, y, w - 8, 3);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(10, 70, w - 20, 40);
    g.strokeStyle = '#d6b25a';
    g.lineWidth = 2;
    g.strokeRect(12, 72, w - 24, 36);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#d6b25a'; g.fillRect(14 + Math.random() * (w - 30), 130 + i * 10, 6 + Math.random() * 14, 2); }
  });
}

/* ---------- kleine Helfer ---------- */
function add(g, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
const rbox = (w, h, d, r, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);

/* ============================================================
   REGAL (Teak, wie dein echtes: Sideboard unten, drei Böden oben)
   Ursprung = Wand, Mitte, Boden. Vorne ist +z.
   ============================================================ */
export function buildShelf(M) {
  const g = new THREE.Group();
  const wood = M(0xffffff, { map: teak('#a8693a', 2, 1) });
  const woodDark = M(0xffffff, { map: teak('#7c4a26', 1, 1) });
  const gap = M(0x2a1a0e);
  const brass = M(0xc9a650);

  // Sideboard
  const SB = { w: 4.0, h: 0.85, d: 0.8, y: 0.35 };
  add(g, new THREE.BoxGeometry(SB.w, SB.h, SB.d), wood, 0, SB.y + SB.h / 2, SB.d / 2 + 0.02);
  const front = SB.d + 0.025;
  // linke Tür, rechts zwei Schubladen
  add(g, new THREE.BoxGeometry(0.02, SB.h - 0.1, 0.01), gap, -0.02, SB.y + SB.h / 2, front);
  add(g, new THREE.BoxGeometry(1.95, 0.02, 0.01), gap, 1.0, SB.y + SB.h / 2, front);
  add(g, new THREE.BoxGeometry(SB.w - 0.06, 0.02, 0.01), gap, 0, SB.y + 0.05, front);
  add(g, new THREE.BoxGeometry(SB.w - 0.06, 0.02, 0.01), gap, 0, SB.y + SB.h - 0.05, front);
  add(g, new THREE.BoxGeometry(0.22, 0.03, 0.03), brass, -0.25, SB.y + SB.h / 2, front + 0.01);
  add(g, new THREE.BoxGeometry(0.3, 0.03, 0.03), brass, 1.0, SB.y + SB.h * 0.75, front + 0.01);
  add(g, new THREE.BoxGeometry(0.3, 0.03, 0.03), brass, 1.0, SB.y + SB.h * 0.27, front + 0.01);
  // schräge Beine
  for (const [x, z] of [[-1.8, 0.15], [1.8, 0.15], [-1.8, 0.7], [1.8, 0.7]]) {
    const leg = add(g, new THREE.CylinderGeometry(0.045, 0.028, SB.y + 0.04, 10), woodDark, x, SB.y / 2, z);
    leg.rotation.z = Math.sign(x) * -0.12;
    leg.rotation.x = (z > 0.4 ? 0.1 : -0.1);
  }

  // Wandleisten und Böden
  const top = SB.y + SB.h;
  for (const x of [-1.95, 0.05, 1.95]) add(g, new THREE.BoxGeometry(0.06, 3.25, 0.04), woodDark, x, top + 1.62, 0.03);
  const levels = [top + 0.9, top + 1.75, top + 2.6];
  for (const y of levels) {
    add(g, new THREE.BoxGeometry(4.05, 0.05, 0.44), wood, 0, y, 0.25);
    for (const x of [-1.95, 0.05, 1.95]) add(g, new THREE.BoxGeometry(0.05, 0.05, 0.4), woodDark, x, y - 0.05, 0.22);
  }
  // kleiner geschlossener Schrank links auf dem ersten Boden
  const cab = add(g, new THREE.BoxGeometry(1.3, 0.72, 0.42), wood, -1.25, levels[0] + 0.385, 0.24);
  add(g, new THREE.BoxGeometry(1.2, 0.02, 0.01), gap, -1.25, levels[0] + 0.385, 0.455);
  add(g, new THREE.BoxGeometry(0.18, 0.03, 0.03), brass, -1.25, levels[0] + 0.5, 0.47);

  g.userData = {
    top: top,                         // Oberkante Sideboard
    levels: levels.map(y => y + 0.025),
    shelfZ: 0.25,
    boardZ: SB.d / 2,
    cab
  };
  return g;
}

/* ---- Bücherreihe ---- */
export function buildBooks(M, x0, x1) {
  const g = new THREE.Group();
  const colors = ['#5a1e1e', '#1d3550', '#2f4a2a', '#6b3a1a', '#3b2a4a', '#7a2b2b', '#24403e', '#4a3418'];
  const mats = colors.map(c => M(0xffffff, { map: spine(c) }));
  let x = x0;
  const list = [];
  while (x < x1) {
    const w = 0.07 + Math.random() * 0.06;
    const h = 0.48 + Math.random() * 0.14;
    const d = 0.3 + Math.random() * 0.05;
    const mat = mats[Math.floor(Math.random() * mats.length)];
    const b = add(g, new THREE.BoxGeometry(w, h, d), [mat, mat, mat, mat, mat, mat], x + w / 2, h / 2, 0);
    if (Math.random() < 0.08) { b.rotation.z = 0.12; b.position.x += 0.02; }
    list.push(b);
    x += w + 0.004;
  }
  g.userData.books = list;
  return g;
}

// Das Gästebuch: dicker, rot, leicht herausgezogen
export function buildGuestbook(M) {
  const g = new THREE.Group();
  const mat = M(0xffffff, { map: spine('#9c1c22') });
  const page = M(0xf1e6cc);
  add(g, new THREE.BoxGeometry(0.15, 0.62, 0.34), [page, page, mat, mat, mat, mat], 0, 0.31, 0.05);
  g.rotation.z = -0.08;
  return g;
}

/* ============================================================
   PILZTISCH
   ============================================================ */
export function buildMushroomTable(M) {
  const g = new THREE.Group();
  const stemPts = [
    [0.0, 0], [0.42, 0], [0.5, 0.12], [0.52, 0.32], [0.44, 0.58], [0.34, 0.84], [0.3, 1.02], [0.0, 1.02]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  add(g, new THREE.LatheGeometry(stemPts, 28), M(0xc9b597), 0, 0, 0);
  const capGeo = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const cap = add(g, capGeo, M(0xa3243f), 0, 1.0, 0);
  cap.scale.set(0.95, 0.34, 0.95);
  const under = add(g, new THREE.CircleGeometry(0.95, 36), M(0xd9b3a0), 0, 1.0, 0);
  under.rotation.x = Math.PI / 2;
  // Punkte auf dem Hut
  const spotMat = M(0xf0dcc0);
  const spots = [[0.45, 0.2], [0.62, 1.4], [0.3, 2.6], [0.68, 3.5], [0.5, 4.5], [0.2, 5.4], [0.72, 5.9], [0.0, 0]];
  for (const [t, a] of spots) {
    const theta = t * Math.PI / 2;
    const n = new THREE.Vector3(Math.sin(theta) * Math.cos(a), Math.cos(theta), Math.sin(theta) * Math.sin(a));
    const p = new THREE.Vector3(n.x * 0.95, n.y * 0.34 + 1.0, n.z * 0.95);
    const s = add(g, new THREE.CircleGeometry(0.075 + Math.random() * 0.03, 16), spotMat, p.x, p.y + 0.004, p.z);
    s.lookAt(p.clone().add(new THREE.Vector3(n.x / 0.95, n.y / 0.34, n.z / 0.95)));
  }
  g.userData.top = 1.0 + 0.34;
  return g;
}

/* ============================================================
   ORANGENER CORD-SESSEL auf Chrom-Drehfuß
   ============================================================ */
export function buildLoungeChair(M) {
  const g = new THREE.Group();
  const fabric = M(0xffffff, { map: cord('#e8641c', 3, 2) });
  const chrome = M(0xd3d7de);
  const button = M(0x8a3a10);
  add(g, rbox(1.45, 0.34, 1.25, 0.13), fabric, 0, 0.72, 0.08);
  const back = add(g, rbox(1.45, 1.25, 0.34, 0.15), fabric, 0, 1.32, -0.5);
  back.rotation.x = -0.32;
  for (const x of [-0.42, 0, 0.42]) {
    for (const y of [1.15, 1.55]) {
      const b = add(g, new THREE.SphereGeometry(0.035, 8, 6), button, x, y, -0.33 - (y - 1.15) * 0.33);
      b.scale.z = 0.5;
    }
    add(g, new THREE.SphereGeometry(0.035, 8, 6), button, x, 0.89, 0.15).scale.y = 0.5;
  }
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 0.5, 12), chrome, 0, 0.32, 0);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const leg = add(g, new THREE.BoxGeometry(0.7, 0.04, 0.07), chrome, Math.cos(a) * 0.33, 0.07, Math.sin(a) * 0.33);
    leg.rotation.y = -a;
    leg.rotation.z = 0.08;
    add(g, new THREE.SphereGeometry(0.045, 8, 6), M(0x222222), Math.cos(a) * 0.66, 0.04, Math.sin(a) * 0.66);
  }
  g.userData.seatY = 0.89;
  return g;
}

/* ============================================================
   UFO-LAVALAMPE
   ============================================================ */
export function buildLavaLamp(M) {
  const g = new THREE.Group();
  const glass = M(0x5cff3a, { glow: true, basic: true });
  add(g, new THREE.CylinderGeometry(0.075, 0.15, 0.62, 20), glass, 0, 0.31, 0);
  const blobMat = M(0x0f3d14, { glow: true, basic: true });
  const blobs = [];
  for (let i = 0; i < 4; i++) {
    const b = add(g, new THREE.SphereGeometry(0.035 + Math.random() * 0.03, 10, 8), blobMat, (Math.random() - 0.5) * 0.08, 0.1 + i * 0.13, 0.08);
    b.userData.phase = Math.random() * 6;
    blobs.push(b);
  }
  const saucer = add(g, new THREE.CylinderGeometry(0.3, 0.12, 0.08, 24), M(0x8d7fd8), 0, 0.66, 0);
  add(g, new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x8fd0ff, { glow: true, basic: true }), 0, 0.7, 0);
  add(g, new THREE.TorusGeometry(0.29, 0.015, 6, 24), M(0x6a5cc0), 0, 0.66, 0).rotation.x = Math.PI / 2;
  g.userData = { blobs, h: 0.8, saucer };
  return g;
}

/* ============================================================
   KONSOLE (silberner Würfel mit Griff) + Controller
   ============================================================ */
export function buildConsole(M) {
  const g = new THREE.Group();
  const silver = M(0xb9bec8);
  const dark = M(0x3a3d45);
  add(g, rbox(0.52, 0.46, 0.52, 0.04), silver, 0, 0.23, 0);
  add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.012, 24), dark, 0, 0.465, 0.03);
  // Griff hinten
  add(g, new THREE.BoxGeometry(0.04, 0.08, 0.04), silver, -0.18, 0.5, -0.22);
  add(g, new THREE.BoxGeometry(0.04, 0.08, 0.04), silver, 0.18, 0.5, -0.22);
  add(g, rbox(0.42, 0.04, 0.05, 0.015), silver, 0, 0.55, -0.22);
  // vier Anschlüsse vorne
  for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.07, 0.045, 0.01), dark, -0.165 + i * 0.11, 0.11, 0.262);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12), dark, 0.18, 0.33, 0.262).rotation.x = Math.PI / 2;

  // Controller daneben
  const pad = new THREE.Group();
  add(pad, rbox(0.34, 0.07, 0.17, 0.03), silver, 0, 0.035, 0);
  add(pad, rbox(0.11, 0.07, 0.17, 0.035), silver, -0.15, 0.03, 0.08).rotation.y = 0.5;
  add(pad, rbox(0.11, 0.07, 0.17, 0.035), silver, 0.15, 0.03, 0.08).rotation.y = -0.5;
  add(pad, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14), M(0x1fa64a), 0.08, 0.08, -0.01);
  add(pad, new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), M(0xd8231f), 0.03, 0.08, 0.03);
  add(pad, new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), dark, -0.08, 0.08, -0.02);
  add(pad, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), M(0xffd21f), 0.06, 0.08, 0.05);
  pad.position.set(0.5, 0, 0.12);
  pad.rotation.y = -0.4;
  g.add(pad);
  g.userData.h = 0.5;
  return g;
}

/* ============================================================
   HANDY (liegt mit dem Bildschirm nach oben)
   ============================================================ */
export function buildPhone(M, screenTex) {
  const g = new THREE.Group();
  add(g, rbox(0.21, 0.024, 0.42, 0.02), M(0x1b1a20), 0, 0.012, 0);
  const screen = add(g, new THREE.PlaneGeometry(0.19, 0.4), M(0xffffff, { map: screenTex, glow: true, basic: true }), 0, 0.0252, 0);
  screen.rotation.x = -Math.PI / 2;
  // Kamera-Buckel an der Unterseite gucken wir uns nicht an – dafür seitliche Tasten
  add(g, new THREE.BoxGeometry(0.006, 0.01, 0.06), M(0x333238), 0.107, 0.012, -0.06);
  g.userData = { h: 0.05, screen };
  return g;
}

/* ============================================================
   ZAUBERWÜRFEL (nur Deko)
   ============================================================ */
export function buildRubik(M, size = 0.22) {
  const cols = ['#f5f5f0', '#ffd21f', '#1fa64a', '#1f5fd6', '#d8231f', '#ff7a12'];
  const face = () => M(0xffffff, { map: tex(96, 96, (g) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      g.fillStyle = cols[Math.floor(Math.random() * 6)];
      g.beginPath(); g.roundRect(3 + i * 31, 3 + j * 31, 28, 28, 4); g.fill();
    }
  }) });
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(size, size, size), [face(), face(), face(), face(), face(), face()], 0, size / 2, 0).rotation.y = 0.5;
  return g;
}

/* ============================================================
   COUCH in olivgrünem Cord (nach Jans Vorlage)
   Vorne ist +z.
   ============================================================ */
export function buildCouch(M) {
  const g = new THREE.Group();
  const c1 = M(0xffffff, { map: cord('#76734c', 6, 1) });
  const c2 = M(0xffffff, { map: cord('#6c6944', 6, 1) });
  const c3 = M(0xffffff, { map: cord('#7d7a52', 2, 2) });
  add(g, rbox(3.0, 0.4, 1.15, 0.12), c2, 0, 0.22, 0);                 // Unterbau
  add(g, rbox(2.5, 0.3, 1.0, 0.14), c1, 0, 0.56, 0.06);                // Sitzpolster
  for (const x of [-0.62, 0.62]) {                                     // zwei dicke Rückenkissen
    const p = add(g, rbox(1.24, 0.78, 0.44, 0.2, 5), c3, x, 1.0, -0.36);
    p.rotation.x = -0.12;
  }
  for (const x of [-1.33, 1.33]) {                                     // runde Armlehnen
    const a = add(g, rbox(0.44, 0.66, 1.15, 0.21, 5), c3, x, 0.72, 0.0);
    a.rotation.z = x > 0 ? -0.05 : 0.05;
  }
  g.userData.seatY = 0.71;
  return g;
}

/* ============================================================
   BOGENLAMPE (Chrom, Schirm mit orangem Glühen oben)
   ============================================================ */
export function buildArcLamp(M) {
  const g = new THREE.Group();
  const chrome = M(0xd8dce2);
  add(g, new THREE.BoxGeometry(0.42, 0.14, 0.42), M(0xe9e6df), 0, 0.07, 0);
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0.14, 0),
    new THREE.Vector3(0, 3.9, 0),
    new THREE.Vector3(0, 4.6, 1.6),
    new THREE.Vector3(0, 3.35, 2.25)
  );
  add(g, new THREE.TubeGeometry(curve, 48, 0.03, 8, false), chrome);
  const shade = add(g, new THREE.SphereGeometry(0.36, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(0xc4c8cf, { side: THREE.DoubleSide }), 0, 3.05, 2.25);
  shade.rotation.x = 0;
  add(g, new THREE.CircleGeometry(0.2, 20), M(0xff6a2a, { glow: true, basic: true }), 0, 3.42, 2.25).rotation.x = -Math.PI / 2;
  const bulb = add(g, new THREE.SphereGeometry(0.1, 12, 8), M(0xfff1d6, { glow: true, basic: true }), 0, 3.05, 2.25);
  g.userData = { lightPos: new THREE.Vector3(0, 2.95, 2.25), bulb };
  return g;
}
