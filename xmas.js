/* ============================================================
   WEIHNACHTSDEKO  –  xmas.js
   Schaltet sich nur im Dezember ein (zum Testen: ?xmas an die Adresse hängen).
   Schnee, Lichterkette am Regal und eine Mütze für Jan.
   ============================================================ */
(function () {
  const forced = /[?&]xmas\b/.test(location.search);
  if (new Date().getMonth() !== 11 && !forced) return;

  document.body.classList.add('xmas');
  const stage = document.getElementById('stage');
  const SVG = 'http://www.w3.org/2000/svg';

  // Position eines Elements in Bühnen-Koordinaten (ohne Zoom)
  function stagePos(el) {
    let x = 0, y = 0;
    while (el && el !== stage) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent;
    }
    return { x: x, y: y };
  }

  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  // ---- Lichterkette oben am Regal ----
  function addGarland() {
    const regal = document.querySelector('.regal');
    const p = stagePos(regal);
    const w = regal.offsetWidth;
    const h = regal.offsetHeight;

    const left = p.x + w * 0.115;
    const right = p.x + w * 0.885;
    const top = p.y + h * 0.205;
    const width = right - left;
    const swags = 4;
    const sag = 26;

    const svg = svgEl('svg', {
      class: 'xmas-garland',
      width: width + 20,
      height: sag + 40,
      viewBox: '-10 -10 ' + (width + 20) + ' ' + (sag + 40)
    });
    svg.style.left = (left - 10) + 'px';
    svg.style.top = (top - 10) + 'px';

    let d = 'M 0 0';
    const seg = width / swags;
    for (let i = 0; i < swags; i++) {
      d += ' Q ' + (seg * i + seg / 2) + ' ' + (sag * 2) + ' ' + (seg * (i + 1)) + ' 0';
    }
    svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: '#1d3b1d', 'stroke-width': 2 }));

    const colors = ['#ff3b3b', '#ffd23b', '#3bff6a', '#3bb4ff', '#ff6bd6'];
    const path = svg.lastChild;
    document.body.appendChild(svg);           // kurz einhängen, damit getPointAtLength geht
    const len = path.getTotalLength();
    const bulbs = 22;
    for (let i = 0; i <= bulbs; i++) {
      const pt = path.getPointAtLength(len * i / bulbs);
      const c = colors[i % colors.length];
      const bulb = svgEl('ellipse', {
        cx: pt.x, cy: pt.y + 6, rx: 4, ry: 6,
        fill: c, class: 'xmas-bulb'
      });
      bulb.style.color = c;
      bulb.style.animationDelay = (i % 3) * 0.6 + 's';
      svg.appendChild(svgEl('rect', { x: pt.x - 2, y: pt.y - 1, width: 4, height: 4, fill: '#333' }));
      svg.appendChild(bulb);
    }
    stage.appendChild(svg);
  }

  // ---- Weihnachtsmütze auf Jans Kopf ----
  function addHat() {
    const me = document.querySelector('.item.me');
    if (!me) return;
    const p = stagePos(me);
    const w = me.offsetWidth;

    const svg = svgEl('svg', { class: 'xmas-hat', viewBox: '0 0 100 80', width: w * 0.95, height: w * 0.76 });
    svg.style.left = (p.x + w * 0.04) + 'px';
    svg.style.top = (p.y - w * 0.58) + 'px';
    svg.appendChild(svgEl('path', { d: 'M 12 62 C 25 30, 50 8, 80 10 C 92 11, 96 22, 90 30 C 78 26, 66 34, 88 62 Z', fill: '#d0161b' }));
    svg.appendChild(svgEl('path', { d: 'M 12 62 C 25 30, 40 18, 60 14 C 45 30, 40 45, 42 62 Z', fill: '#e83a3f', opacity: 0.6 }));
    svg.appendChild(svgEl('rect', { x: 4, y: 56, width: 90, height: 18, rx: 9, fill: '#fbfbfb' }));
    svg.appendChild(svgEl('circle', { cx: 92, cy: 30, r: 9, fill: '#fbfbfb' }));
    stage.appendChild(svg);
  }

  // ---- Schnee ----
  function addSnow() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'snow';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let flakes = [];
    let w = 0, h = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(160, (w * h) / 9000));
      while (flakes.length < target) flakes.push(newFlake(true));
      flakes.length = target;
    }

    function newFlake(anywhere) {
      const r = 1 + Math.random() * 2.6;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -5,
        r: r,
        speed: 0.35 + r * 0.32,
        drift: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.45
      };
    }

    let last = performance.now();
    function tick(now) {
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.drift += 0.012 * dt;
        f.y += f.speed * dt;
        f.x += Math.sin(f.drift) * 0.4 * dt;
        if (f.y > h + 5) flakes[i] = newFlake(false);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + f.alpha + ')';
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(tick);
  }

  addGarland();
  addHat();
  addSnow();
})();
