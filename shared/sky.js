/* Live wallpaper: a landscape (painted here, or rendered in Blender under five lights: wallpapers/live) whose sky follows the real sun and moon for your location.
   Dawn, sunrise, morning, noon, afternoon, golden hour, sunset, dusk, night — all blended continuously.
   Static layers are cached and re-painted every few seconds; only stars, clouds, sun, moon and birds move per frame (30 fps).
   Photo mode: drop wallpapers/<phase>.jpg (dawn, sunrise, morning, noon, afternoon, sunset, dusk, night) and they take over.
   Keys: T = time-lapse a whole day in one minute. */
window.TV = window.TV || {};

(function () {
  const W = 1920, H = 1080, R = Math.PI / 180;
  let cv, ctx, scene = 'dunes', sky = null, landCache, skyCache, lastSky = 0, lastLand = 0, t0 = performance.now();
  let lapse = null; // { real: ms, virt: ms, rate }
  let mode = 'live', dirty = true;
  const SKY = .5; // sky render scale
  const showCanvas = v => { cv.style.opacity = v; document.body.classList.toggle('scrim-baked', !!v); };
  const FRAME = window.Horizon ? 66 : 32;
  let busyUntil = 0;
  document.addEventListener('keydown', () => { busyUntil = performance.now() + 650; }, true);

  /* ---------- utils ---------- */
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = t => t * t * (3 - 2 * t);

  /* ---------- astronomy ---------- */
  function sunMoon(date, lat, lng) {
    const d = date.getTime() / 864e5 - 10957.5;
    const e = (23.439 - 0.00000036 * d) * R;
    const g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d;
    const sunLon = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * R;
    const gmst = (280.46061837 + 360.98564736629 * d) % 360;
    const altAz = (ra, dec) => {
      const H = (gmst + lng) * R - ra, la = lat * R;
      const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
      const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + Math.PI;
      return { alt: alt / R, az: ((az / R) % 360 + 360) % 360 };
    };
    const eq = (lon, b) => ({
      ra: Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(lon)),
      dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(lon)),
    });
    const s = eq(sunLon, 0);
    const L = (218.316 + 13.176396 * d) * R, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.229350 * d) * R;
    const moonLon = L + 6.289 * R * Math.sin(M), moonLat = 5.128 * R * Math.sin(F);
    const m = eq(moonLon, moonLat);
    const elong = moonLon - sunLon;
    return { sun: altAz(s.ra, s.dec), moon: altAz(m.ra, m.dec), phase: (1 - Math.cos(elong)) / 2, waxing: Math.sin(elong) > 0 };
  }

  /* ---------- sky palettes keyed by sun altitude (z=zenith u=upper h=horizon g=sun glow n=near land s=stars) ---------- */
  const K = (a, z, u, h, g, n, s) => ({ a, z: hex(z), u: hex(u), h: hex(h), g: hex(g), n: hex(n), s });
  const MORNING = [
    K(-18, '#040817', '#0c1634', '#22305c', '#2a3a70', '#05070f', 1),
    K(-12, '#07102a', '#13224c', '#2e3d72', '#3a4a86', '#070a18', .85),
    K(-7,  '#0f1a42', '#2a3a78', '#7a6aa0', '#a07ab0', '#0d1030', .45),
    K(-3,  '#1d3170', '#4f63a8', '#e3a3a8', '#ffb490', '#1e1838', .1),
    K(0,   '#2f4a90', '#7a8fc8', '#ffc9a0', '#ffd2a0', '#2a2440', 0),
    K(4,   '#3b62b0', '#8eaedc', '#ffe2c0', '#fff0d8', '#2c3448', 0),
    K(12,  '#3a70c4', '#86b4e8', '#dceaf5', '#ffffff', '#263a50', 0),
    K(30,  '#2b68cc', '#6aa6ee', '#c4def4', '#ffffff', '#22394f', 0),
    K(60,  '#2260cc', '#5c9cea', '#b6d6f2', '#ffffff', '#1f364c', 0),
  ];
  const EVENING = [
    MORNING[0],
    K(-12, '#08102a', '#182050', '#3a2e66', '#4a3670', '#08081a', .85),
    K(-7,  '#141a48', '#3b2f6e', '#b0507a', '#d0607a', '#140f2c', .45),
    K(-3,  '#232f6c', '#6a4a8a', '#ff7a5a', '#ff6a40', '#24142c', .1),
    K(0,   '#2d3f80', '#8a6a9a', '#ff9a5a', '#ff8a3a', '#2e1a2c', 0),
    K(4,   '#3a5aa4', '#a08cb0', '#ffc080', '#ffb050', '#33283a', 0),
    K(12,  '#3a6cbc', '#8ab0e0', '#f0dcc0', '#fff0d0', '#2a3548', 0),
    MORNING[7], MORNING[8],
  ];
  function palette(alt, evening) {
    const sample = keys => {
      if (alt <= keys[0].a) return keys[0];
      for (let i = 1; i < keys.length; i++) if (alt <= keys[i].a) {
        const A = keys[i - 1], B = keys[i], t = smooth((alt - A.a) / (B.a - A.a));
        return { z: mix(A.z, B.z, t), u: mix(A.u, B.u, t), h: mix(A.h, B.h, t), g: mix(A.g, B.g, t), n: mix(A.n, B.n, t), s: A.s + (B.s - A.s) * t };
      }
      return keys[keys.length - 1];
    };
    const m = sample(MORNING), e = sample(EVENING), t = evening;
    return { z: mix(m.z, e.z, t), u: mix(m.u, e.u, t), h: mix(m.h, e.h, t), g: mix(m.g, e.g, t), n: mix(m.n, e.n, t), s: m.s + (e.s - m.s) * t };
  }

  function phaseOf(alt, evening) {
    if (alt < -12) return 'night';
    if (!evening) return alt < -4 ? 'dawn' : alt < 6 ? 'sunrise' : alt < 30 ? 'morning' : 'noon';
    return alt < -4 ? 'dusk' : alt < 2 ? 'sunset' : alt < 12 ? 'golden' : alt < 30 ? 'afternoon' : 'noon';
  }

  /* ---------- noise for terrain ---------- */
  function noise(seed) {
    const r = rng(seed), v = Array.from({ length: 512 }, r);
    const n = x => { const i = Math.floor(x), f = x - i, a = v[i & 511], b = v[(i + 1) & 511]; return a + (b - a) * smooth(f); };
    return (x, oct = 4, ridged = false) => { let s = 0, amp = .5, fr = 1; for (let o = 0; o < oct; o++) { let k = n(x * fr + o * 31.7); if (ridged) k = 1 - Math.abs(k * 2 - 1); s += k * amp; amp *= .5; fr *= 2.03; } return s; };
  }
  const line = (f, step = 6) => { const p = []; for (let x = -20; x <= W + 20; x += step) p.push([x, f(x)]); return p; };
  function fillLine(c, pts, color, bottom = H) {
    c.beginPath(); c.moveTo(pts[0][0], bottom);
    for (const [x, y] of pts) c.lineTo(x, y);
    c.lineTo(pts[pts.length - 1][0], bottom); c.closePath(); c.fillStyle = color; c.fill();
  }

  /* ---------- silhouettes ---------- */
  function mosque(c, x, gy, s, color) {
    c.fillStyle = color; c.save(); c.translate(x, gy); c.scale(s, s);
    c.fillRect(-130, -64, 260, 64);                       // prayer hall
    c.fillRect(-60, -92, 120, 30);                         // drum
    c.beginPath(); c.moveTo(-58, -92); c.bezierCurveTo(-60, -150, -8, -170, 0, -192); c.bezierCurveTo(8, -170, 60, -150, 58, -92); c.fill(); // onion dome
    c.fillRect(-1.5, -212, 3, 22); c.beginPath(); c.arc(0, -214, 5, 0, 7); c.fill();
    for (const dx of [-100, 100]) { c.beginPath(); c.arc(dx, -64, 22, Math.PI, 0); c.fill(); }
    // square Maghrebi minaret
    c.fillRect(150, -300, 46, 300); c.fillRect(144, -308, 58, 12);
    c.fillRect(158, -352, 30, 44); c.beginPath(); c.arc(173, -352, 15, Math.PI, 0); c.fill();
    c.fillRect(171.5, -388, 3, 22); c.beginPath(); c.arc(173, -392, 4, 0, 7); c.fill();
    c.restore();
  }
  function palm(c, x, gy, h, lean, color) {
    c.strokeStyle = color; c.fillStyle = color; c.lineCap = 'round';
    const tx = x + lean, ty = gy - h;
    c.lineWidth = h * .045; c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x + lean * .2, gy - h * .5, tx, ty); c.stroke();
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * .38 + (i % 2 ? .1 : -.1), len = h * (.42 + (i % 3) * .07);
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .55 + len * .32;
      c.lineWidth = h * .02;
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * len * .5, ty + Math.sin(a) * len * .5 - h * .05, ex, ey); c.stroke();
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * len * .55, ty + Math.sin(a) * len * .55 + h * .02, ex, ey); c.lineTo(ex, ey); c.stroke();
    }
  }

  function camel(c, x, gy, s, color) {
    c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round'; c.save(); c.translate(x, gy); c.scale(s, s);
    c.beginPath(); c.ellipse(0, -62, 34, 16, 0, 0, 7); c.fill();                               // body
    c.beginPath(); c.ellipse(-4, -76, 16, 14, 0, Math.PI, 0); c.fill();                          // hump
    c.lineWidth = 7; c.beginPath(); c.moveTo(28, -66); c.quadraticCurveTo(46, -76, 44, -96); c.stroke(); // neck
    c.beginPath(); c.ellipse(50, -98, 10, 6, .3, 0, 7); c.fill();                                // head
    c.lineWidth = 5; for (const lx of [-24, -14, 16, 26]) { c.beginPath(); c.moveTo(lx, -54); c.lineTo(lx + (lx > 0 ? 3 : -3), 0); c.stroke(); }
    c.lineWidth = 3; c.beginPath(); c.moveTo(-34, -64); c.quadraticCurveTo(-44, -52, -40, -40); c.stroke(); // tail
    c.restore();
  }

  /* ---------- scenes: each paints layers far→near, colored from horizon → near (atmospheric perspective) ---------- */
  const SCENES = {
    dunes: { name: 'Sahara', horizon: 700, land: 'sahara' },
    coast: { name: 'Essaouira coast', horizon: 704, water: 704, paint(c, p, night, lights) {
      const n1 = noise(31), r = rng(8);
      const col = k => css(mix(p.h, p.n, k));
      fillLine(c, line(x => x > 1180 && x < 1560 ? 704 - 46 * Math.sin((x - 1180) / 380 * Math.PI) * (.8 + .2 * n1(x / 40)) : 760), col(.35), 706); // Mogador island
      // ramparts on the promontory, left
      c.fillStyle = col(.62);
      c.beginPath(); c.moveTo(-20, 1080); c.lineTo(-20, 650); c.lineTo(560, 650); c.lineTo(700, 720); c.lineTo(760, 1080); c.fill();
      for (let x = -10; x < 560; x += 18) c.fillRect(x, 640, 10, 12);
      for (const [x, h] of [[60, 70], [250, 54], [430, 80]]) { c.fillRect(x, 650 - h, 70, h + 2); for (let i = 0; i < 70; i += 16) c.fillRect(x + i, 650 - h - 10, 9, 10); }
      c.fillRect(300, 470, 38, 182); c.fillRect(294, 462, 50, 10); c.fillRect(306, 432, 26, 32); c.beginPath(); c.arc(319, 432, 13, Math.PI, 0); c.fill();
      for (let i = 0; i < 26; i++) lights.push([20 + r() * 520, 670 + r() * 60, 5, 6, .4 + r() * .6]);
      palm(c, 640, 724, 150, 18, col(.62));
    }, fore(c, p) {
      const col = css(mix(p.h, p.n, 1)), n4 = noise(17);
      fillLine(c, line(x => x > 1320 ? 1080 - ((x - 1320) / 600) * 240 - 60 * n4(x / 70) : 1300), col);
      fillLine(c, line(x => x < 520 ? 1000 + (x / 520) * 90 - 40 * n4(x / 50 + 9) : 1300), col);
    } },
    hills: { name: 'Rolling hills', horizon: 720, paint(c, p, night) {
      const n1 = noise(44), n2 = noise(45), n3 = noise(46), n4 = noise(47);
      const day = clamp(1 - night * 1.4, 0, 1);
      const near = mix(p.n, hex('#2f5a2a'), .78 * day);
      const haze = mix(p.h, mix(p.u, hex('#8fb4d8'), .4), .5 * day);
      const col = k => css(mix(haze, near, k));
      fillLine(c, line(x => 690 - 70 * n1(x / 700)), col(.3));
      mosque(c, 1380, 668, .34, col(.25));
      fillLine(c, line(x => 760 - 90 * n2(x / 520)), col(.48));
      fillLine(c, line(x => 860 - 110 * n3(x / 460)), col(.72));
      const ground = x => 980 - 120 * n4(x / 380);
      fillLine(c, line(ground), col(1));
      // a lone tree on the near crest
      const tx = 1500, ty = ground(tx) + 4; c.fillStyle = col(1); c.strokeStyle = col(1);
      c.lineWidth = 12; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 4, ty - 120); c.stroke();
      for (const [dx, dy, rr] of [[0, -150, 70], [-60, -120, 52], [60, -118, 56], [-30, -190, 50], [36, -186, 48]]) { c.beginPath(); c.arc(tx + dx, ty + dy, rr, 0, 7); c.fill(); }
    } },
    medina: { name: 'Medina', horizon: 770, paint(c, p, night, lights) {
      const r = rng(42), n1 = noise(9);
      const col = k => css(mix(p.h, p.n, k));
      fillLine(c, line(x => 700 - 90 * n1(x / 600, 3)), col(.22));
      const row = (base, minH, maxH, k, lit) => {
        let x = -30; c.fillStyle = col(k);
        while (x < W + 30) {
          const w = 40 + r() * 90, h = minH + r() * (maxH - minH);
          c.fillRect(x, base - h, w + 1, h + 200);
          if (r() < .35) for (let i = 0; i < w; i += 12) c.fillRect(x + i, base - h - 6, 6, 6); // crenellation
          if (lit) for (let wy = base - h + 14; wy < base - 10; wy += 22) for (let wx = x + 8; wx < x + w - 10; wx += 20) if (r() < .18) lights.push([wx, wy, 6 + r() * 4, 7, .5 + r() * .5]);
          x += w;
        }
      };
      row(760, 20, 90, .42, false);
      mosque(c, 1240, 760, 1.05, col(.5));
      row(840, 40, 120, .68, true);
      palm(c, 300, 850, 260, 20, col(.78)); palm(c, 1650, 860, 230, -25, col(.78));
      row(960, 70, 170, .88, true);
      c.fillStyle = col(1); c.fillRect(0, 1000, W, 80);
    } },

    /* ---------- more of Morocco ---------- */
    kasbah: { name: 'Aït Benhaddou', horizon: 690, land: 'kasbah', smoke: [[1045, 420, .8], [1684, 381, .8], [1385, 272, .6]], flock: [1000, 430] },
    koutoubia: { name: 'Marrakech · Koutoubia', horizon: 700, land: 'koutoubia', snow: true, flock: [1012, 300] },
    fes: { name: 'Fès · the old medina', horizon: 700, land: 'fes', smoke: [[410, 617, .8], [1523, 529, .8], [821, 476, .6], [1738, 460, .6]], flock: [985, 290] },
    chefchaouen: { name: 'Chefchaouen · the blue town', horizon: 700, land: 'chefchaouen', smoke: [[263, 510, .8], [1697, 497, .8], [1520, 298, .6]], flock: [985, 260] },
    essaouira: { name: 'Essaouira · the sea wall', horizon: 700, land: 'essaouira', smoke: [[1542, 621, .7]], flock: [1190, 480], gulls: true },
    atlas: { name: 'Atlas · the mountain lake', horizon: 700, land: 'atlas', smoke: [[1252, 684, .7], [1429, 687, .7], [1540, 686, .5]] },
    erg: { name: 'Merzouga caravan', horizon: 720, paint(c, p, night) {
      const n1 = noise(101);
      const day = clamp(1 - night * 1.4, 0, 1);
      const sand = mix(p.n, hex('#c0662e'), .62 * day);
      const col = k => css(mix(p.h, sand, k));
      const dune = (y0, amp, per, ph, sk) => x => { const t = ((x / per + ph) % 1 + 1) % 1; const crest = t < sk ? Math.pow(t / sk, 1.7) : Math.pow((1 - t) / (1 - sk), 1.15); return y0 - amp * crest - n1(x / 260) * amp * .25; };
      fillLine(c, line(dune(720, 140, 1500, .2, .62)), col(.3));                       // Erg Chebbi's big dunes
      const crest = dune(830, 170, 2000, .55, .58);
      fillLine(c, line(crest), col(.58));
      // a caravan walking the crest
      for (let i = 0; i < 6; i++) { const x = 760 + i * 92; camel(c, x, crest(x) + 4, .9 - i * .03, col(.58)); }
      c.strokeStyle = col(.58); c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const x = 760 + i * 92; c.lineTo(x + 46, crest(x + 46) - 92); } c.stroke();
      // a Berber tent at the foot of the dune
      c.fillStyle = col(.8);
      c.beginPath(); c.moveTo(220, 930); c.lineTo(300, 872); c.lineTo(440, 866); c.lineTo(520, 930); c.fill();
      fillLine(c, line(dune(960, 120, 2400, .9, .66)), col(.8));
      fillLine(c, line(dune(1060, 130, 3000, .3, .7)), col(1));
    } },
  };
  for (const k in SCENES) SCENES[k].kind = SCENES[k].land ? 'places' : 'painted';   // places: Horizon's own, made in Blender
  // rendered land: five lights per place, transparent where the sky is, far land slightly see-through so it takes the live sky's color
  // which two lights to mix for this sun height, and how much of the second
  function landLight() {
    const a = st.sun.alt, low = st.evening > .5 ? 'low_pm' : 'low_am', seg = (x, y) => smooth(clamp((a - x) / (y - x), 0, 1));
    return a < -5 ? ['night', 'dusk', seg(-12, -5)] : a < 4 ? ['dusk', low, seg(-4, 3)] : [low, 'day', seg(7, 22)];
  }
  // decoded off the main thread, and closed as soon as they are painted: each one is 8 MB of graphics memory
  const bitmap = src => fetch(src).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => createImageBitmap(b));
  const landImgs = new Map();
  const closeImg = p => p.then(i => i.close()).catch(() => { });
  function dropLand() { for (const p of landImgs.values()) closeImg(p); landImgs.clear(); }
  function landImg(name, l) {
    const src = WALL + 'live/' + name + '-' + l + '.webp';
    if (!landImgs.has(src)) { const q = bitmap(src); q.catch(() => landImgs.delete(src)); landImgs.set(src, q); }
    const p = landImgs.get(src); landImgs.delete(src); landImgs.set(src, p);
    while (landImgs.size > 2) { const [k, old] = landImgs.entries().next().value; landImgs.delete(k); closeImg(old); }
    return p;
  }
  function paintRendered(sc) {
    const req = ++photoReq, [a, b, t] = landLight();
    const snow = sc.snow && wx && wx.snow;
    Promise.all([landImg(sc.land, a), t > .01 ? landImg(sc.land, b) : null, snow ? bitmap(WALL + 'live/' + sc.land + '-snow.webp').catch(() => null) : null]).then(([A, B, mask]) => {
      if (req !== photoReq || asleep || SCENES[scene] !== sc) { if (mask) mask.close(); return; }
      const c = landCache.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
      c.globalAlpha = B ? 1 - t : 1; c.drawImage(A, 0, 0, W, H);
      if (B) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = t; c.drawImage(B, 0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = 1;
      if (mask) { c.globalAlpha = .85 - st.night * .6; c.drawImage(mask, 0, 0, W, H); c.globalAlpha = 1; mask.close(); }
      if (!lapse) dropLand();      // the next repaint is minutes or hours away
      paintWeather(c); paintScrim(c); landReady = landDirty = dirty = landSeen = true;
      // what the TV shows at the very start, before this page exists (see MainActivity.splash)
      if (!lapse && window.Horizon && Horizon.splash) Horizon.splash([sc.land + '-' + (t > .5 ? b : a), ...['z', 'u', 'h'].map(k => st.p[k].map(Math.round).join()), hz()].join('|'));
    }).catch(() => { landReady = landSeen = true; console.log('HZSKY land missing ' + sc.land); });
  }
  const aiReady = new Set();       // which AI paintings you have added (checked once at start)

  /* ---------- real weather (shared/weather.js): { cover, rain, snow, fog } from 0 to 1, or null ----------
     Clouds, grey light and mist are painted into the cached layers; only the rain or snow itself is drawn per frame. */
  let wx = null, landReady = true;
  const gloom = () => wx ? Math.max(smooth(clamp((wx.cover - .55) / .45, 0, 1)) * .8, wx.rain ? .85 : 0, wx.snow ? .75 : 0, wx.fog * .7) : 0;
  const greyed = (c, k) => { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; return mix(c, [l * .88, l * .95, l * 1.06], k); };
  function paintWeather(c) {
    if (!wx) return;
    const g = gloom(), { p, night } = st;
    c.globalCompositeOperation = 'source-atop';
    if (g > .05) { c.fillStyle = css(mix(p.h, [34, 44, 70], .6), .15 * g); c.fillRect(0, 0, W, H); }
    if (wx.snow) { const s = c.createLinearGradient(0, 560, 0, H), w = .34 * wx.snow * (1 - night * .7); s.addColorStop(0, css([236, 242, 252], w * .5)); s.addColorStop(1, css([236, 242, 252], w)); c.fillStyle = s; c.fillRect(0, 560, W, H - 560); }
    c.globalCompositeOperation = 'source-over';
    const f = Math.max(wx.fog, wx.snow * .3);
    if (wx.rain) { const y = hz(), m = c.createLinearGradient(0, y - 330, 0, y + 130), v = .34 * wx.rain; m.addColorStop(0, css(p.h, 0)); m.addColorStop(.62, css(p.h, v)); m.addColorStop(1, css(p.h, 0)); c.globalCompositeOperation = 'source-atop'; c.fillStyle = m; c.fillRect(0, y - 330, W, 460); c.globalCompositeOperation = 'source-over'; } // rain hides what is far away, not the foreground
    if (f > .05) { const m = c.createLinearGradient(0, 180, 0, H), h = mix(p.h, [205, 212, 222], .35 * (1 - night)); m.addColorStop(0, css(h, .4 * wx.fog)); m.addColorStop(.5, css(h, .82 * f)); m.addColorStop(1, css(h, .5 * f)); c.fillStyle = m; c.fillRect(0, wx.fog ? 0 : 180, W, H); }
  }
  const drops = (() => { const r = rng(12); return Array.from({ length: 120 }, () => [r(), r(), .6 + r() * .4, r() * 6.28]); })();
  /* Rain with depth. Far away it is a fine veil (one prepared picture, sliding down); nearer, single drops fall at their own
     speed to their own spot on the ground and splash there; a few large ones pass close by, out of focus. Every fall starts
     somewhere new, and the rain swells and eases like real showers. */
  let veil = null, streak = null;
  const hash = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  function makeRain() {
    const r = rng(21);
    veil = document.createElement('canvas'); veil.width = 960; veil.height = 540;
    let g = veil.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < 620; i++) {
      const x = r() * 960, y = r() * 540, l = 9 + r() * 17, a = .08 + r() * r() * .34;
      g.strokeStyle = `rgba(214,226,244,${a})`; g.lineWidth = .5 + r() * .45; g.beginPath();
      for (const dx of [0, 960, -960]) for (const dy of [0, -540]) { g.moveTo(x + dx, y + dy); g.lineTo(x + dx - l * .07, y + dy + l); }   // wraps at the edges, so it repeats without a seam
      g.stroke();
    }
    streak = document.createElement('canvas'); streak.width = 8; streak.height = 128;   // a drop blurred by its own speed: nothing at the tail, brightest near the head
    g = streak.getContext('2d');
    for (let x = 0; x < 8; x++) { const e = Math.exp(-(((x - 3.5) / 1.7) ** 2)), f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, 'rgba(222,232,248,0)'); f.addColorStop(.7, `rgba(222,232,248,${.5 * e})`); f.addColorStop(.94, `rgba(236,243,255,${e})`); f.addColorStop(1, 'rgba(236,243,255,0)'); g.fillStyle = f; g.fillRect(x, 0, 1, 128); }
  }
  function drawRain(t) {
    if (!veil) makeRain();
    const r = wx.rain, dim = 1 - st.night * .35, swell = .82 + .18 * Math.sin(t * .37) * Math.sin(t * .13 + 2);
    // the veil
    const off = (t * 620) % 1080, side = -(t * 43) % 1920;
    ctx.globalAlpha = (.34 + .5 * r) * dim * swell;
    for (const x of [side, side + 1920]) for (const y of [off - 1080, off]) if (x < W && y < H) ctx.drawImage(veil, x, y, W, H);
    // single drops, and their splash where they land
    ctx.save(); ctx.transform(1, 0, -.07, 1, 0, 0);
    const n = Math.round((26 + 90 * r) * swell), hits = [];
    for (let i = 0; i < n; i++) {
      const z = drops[i % 120][2] * 2.5 - 1.5, land = 690 + 360 * z * z + drops[i % 120][1] * 40, v = 1150 + 850 * z, fall = (land + 160) / v, T = fall + .22, q = t / T + drops[i % 120][0], c = Math.floor(q), at = (q - c) * T;
      const x = hash(i, c) * (W + 140) + land * .07 - 20, l = 34 + 62 * z;
      if (at < fall) { ctx.globalAlpha = (.16 + .30 * z) * dim; ctx.drawImage(streak, x, at * v - 160, 1.6 + 1.9 * z, l); }
      else hits.push(x - land * .07, land, (at - fall) / .22, z);
    }
    // a few close to the eye
    for (let i = 0, m = Math.round(2 + 7 * r); i < m; i++) {
      const T = .62 + .5 * hash(i, 7), q = t / T + hash(i, 3), c = Math.floor(q);
      if (hash(i, c + 50) > .55) continue;
      ctx.globalAlpha = .10 * dim; ctx.drawImage(streak, hash(i, c) * (W + 140), (q - c) * 1700 - 420, 9 + 5 * hash(i, 5), 330);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgb(220,231,248)'; ctx.lineWidth = 1;
    for (let i = 0; i < hits.length; i += 4) {
      const [x, y, k, z] = hits.slice(i, i + 4), w = (2 + 9 * k) * (.5 + .6 * z);
      ctx.globalAlpha = (1 - k) * (.22 + .3 * z) * dim; ctx.beginPath(); ctx.ellipse(x, y, w, w * .3, 0, 0, 6.3); ctx.moveTo(x - w * .5, y - 2); ctx.lineTo(x - w * .8, y - 2 - 7 * k * z); ctx.moveTo(x + w * .5, y - 2); ctx.lineTo(x + w * .9, y - 2 - 6 * k * z); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawFalling(t) {
    if (!wx || !(wx.rain || wx.snow)) return;
    if (wx.rain) { drawRain(t); return; }
    {
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath();
      for (let i = 0, n = 50 + wx.snow * 70; i < n; i++) { const [a, b, z, q] = drops[i], y = ((b + t * .07 * z) % 1) * (H + 20) - 10, x = a * W + Math.sin(t * .6 + q) * 26, s = 1.4 + z * z * 2.6; ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, 6.3); }
      ctx.fill();
    }
  }

  let photoReq = 0, landDirty = true, moonlit = false;
  function paintPhoto(sc) {
    const req = ++photoReq, img = new Image();
    img.src = sc.src;
    (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; })).then(() => {
      if (req !== photoReq || asleep || SCENES[scene] !== sc) return;
      const c = landCache.getContext('2d');
      c.globalCompositeOperation = 'source-over';
      c.drawImage(img, 0, 0, W, H);                                   // 2560×1440 → the 1920×1080 still layer
      moonlit = tod() === 'night' && sc.tod !== 'night';
      if (moonlit) {                                                  // an evening painting at night: gently moonlit
        c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgb(92,104,150)'; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'screen'; c.fillStyle = 'rgba(20,28,60,.18)'; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'source-over';
      }
      paintScrim(c);
      img.src = '';                                                   // let the decoded photo go
      landDirty = true;
    }).catch(() => { if (req === photoReq) console.log('HZSKY photo missing ' + sc.src); });
  }

  /* ---------- picture scenes: your AI paintings, chosen to match the time of day ----------
     Each image is 2560×1440 in wallpapers/ai. It is decoded only to repaint the still layer
     (when the light changes), then released, so it costs no memory or frames in between. */
  const WALL = '../wallpapers/';
  // generate these with the prompts in wallpapers/ai/PROMPTS.md and save them as wallpapers/ai/<id>.jpg
  const AI = [
    ['chaouen-dusk', 'Chefchaouen at dusk', 'evening'], ['riad', 'Riad courtyard', 'noon'], ['sahara-night', 'Sahara night camp', 'night'],
    ['atlas-dawn', 'Atlas village at dawn', 'morning'], ['essaouira-storm', 'Essaouira, Atlantic light', 'evening'], ['fes-tannery', 'Fes from the rooftops', 'evening'],
    ['koutoubia-moon', 'Koutoubia under the moon', 'night'], ['oasis', 'Draa valley oasis', 'evening'], ['zellige', 'Zellige & arches', 'noon'], ['caravan-gold', 'Golden caravan', 'evening'],
  ];
  for (const [id, name, tod] of AI) SCENES['a-' + id] = { name, tod, kind: 'ai', src: WALL + 'ai/' + id + '.jpg', horizon: 700 };

  /* ---------- sprites ---------- */
  function sprite(r, stops) {
    const s = document.createElement('canvas'); s.width = s.height = r * 2;
    const g = s.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return s;
  }
  const makeGlow = () => sprite(256, [[0, 'rgba(255,255,255,1)'], [.08, 'rgba(255,255,255,.55)'], [.3, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]);
  let glow = makeGlow();

  const clouds = [];
  function makeClouds() {
    const r = rng(77);
    for (let i = 0; i < 7; i++) {
      const w = Math.round(620 + r() * 620), h = Math.round(w * (.25 + r() * .09));
      clouds.push({ seed: 1000 + i * 31, w, h, tinted: document.createElement('canvas'), x: r() * W * 1.4 - 200, y: 30 + i * 62 + r() * 40, v: 3 + r() * 7, a: .45 + r() * .4 });
    }
  }
  const CS = .5; // cloud sprites at half size: soft shapes, a quarter of the memory
  // their shapes (body, and its sunlit top) come from one small picture made once in polish/clouds.js: nothing to compute at start
  let sheet = null, sheetTimer = 0, sheetBusy = false;
  function loadClouds() {
    if (sheetBusy) return;
    sheetBusy = true;
    bitmap(WALL + 'live/clouds.webp').then(b => { sheet = b; sheetBusy = false; if (st && !asleep) update(); }).catch(() => { sheetBusy = false; });
  }
  let cloudKey = '';
  function tintClouds(p, night, warm) {
    const top = mix(mix([255, 255, 255], p.g, warm * .8), p.u, night * .85);
    const bot = mix(mix(p.u, [255, 255, 255], .35), p.g, warm * .9);
    const key = css(top) + css(mix(bot, p.n, night * .6));
    if (key === cloudKey) return;
    if (!sheet) return loadClouds();
    clearTimeout(sheetTimer); sheetTimer = setTimeout(() => { if (sheet) sheet.close(); sheet = null; }, 60000);
    cloudKey = key;
    let sy = 0;
    for (const c of clouds) {
      const t = c.tinted, tw = c.w * CS | 0, th = c.h * CS | 0;
      if (t.width !== tw || t.height !== th) { t.width = tw; t.height = th; }
      const g = t.getContext('2d'), y0 = sy; sy += th;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, tw, th); g.drawImage(sheet, 0, y0, tw, th, 0, 0, tw, th);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(mix(bot, p.n, night * .6)); g.fillRect(0, 0, tw, th);
      if (!tintTmp) tintTmp = document.createElement('canvas'); tintTmp.width = tw; tintTmp.height = th;
      const q = tintTmp.getContext('2d'); q.drawImage(sheet, 630, y0, tw, th, 0, 0, tw, th); q.globalCompositeOperation = 'source-in'; q.fillStyle = css(top); q.fillRect(0, 0, tw, th);
      g.globalCompositeOperation = 'source-over'; g.drawImage(tintTmp, 0, 0);
    }
    if (tintTmp) tintTmp.width = tintTmp.height = 0;
    // the sun's halo takes the color of its light (white over an orange sky turned greenish)
    const k = warm; sunGlow = sprite(256, [[0, css(mix([255, 255, 255], p.g, k * .6))], [.08, css(mix([255, 250, 238], p.g, k * .8), .55)], [.3, css(mix([255, 244, 224], p.g, k), .16)], [1, css(p.g, 0)]]);
  }
  let tintTmp = null, sunGlow = null;

  // faint Milky Way band, painted once
  const makeMilky = () => {
    const m = document.createElement('canvas'); m.width = W; m.height = 760; const g = m.getContext('2d'), r = rng(11);
    g.translate(W / 2, 380); g.rotate(-.42);
    for (let i = 0; i < 90; i++) { const x = (r() - .5) * 2600, y = (r() - .5) * 120 * (1 + r()), rad = 60 + r() * 140;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${170 + r() * 60},${170 + r() * 50},255,.05)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 1600; i++) { const x = (r() - .5) * 2600, y = (r() + r() + r() - 1.5) * 110; g.fillStyle = `rgba(255,255,255,${r() * .5})`; g.fillRect(x, y, r() < .9 ? 1 : 1.6, 1); }
    return m;
  };
  let milky = null; // created at dusk, released at dawn

  const stars = (() => { const r = rng(3); return Array.from({ length: 280 }, () => ({ x: r() * W, y: r() * 680, s: .5 + r() ** 3 * 1.8, p: r() * 6.28, f: .5 + r() * 2 })); })();

  /* ---------- state ---------- */
  let st = null, lights = [], birds = null, shooting = null, phase = '', photo = null;

  function now() { return lapse ? new Date(lapse.virt + (performance.now() - lapse.real) * (lapse.rate ?? 1440)) : new Date(); }

  function update(force) {
    const loc = (TV.state && TV.state.location) || { lat: 33.57, lng: -7.59 };
    const date = now();
    const sm = sunMoon(date, loc.lat, loc.lng);
    const evening = sm.sun.az > 180 ? 1 : 0;
    const eBlend = st ? st.evening + (evening - st.evening) * .2 : evening;
    const p = palette(sm.sun.alt, eBlend), gl = gloom();
    if (gl) { const keep = 1 - .5 * clamp((-sm.sun.alt - 2) / 12, 0, 1); for (const k of ['z', 'u', 'h', 'g', 'n']) p[k] = greyed(p[k], gl * keep); /* a rainy night stays blue, not grey */ p.s *= 1 - gl; }
    const night = clamp((-sm.sun.alt - 2) / 12, 0, 1);
    const warm = clamp(1 - Math.abs(sm.sun.alt - 1) / 9, 0, 1);
    st = { ...sm, p, night, warm, evening: eBlend, date };
    const sc = SCENES[scene];
    if (sc && sc.src && sc.tod && cv && !asleep && TV.sky) {
      const now = tod(), list = TV.sky.list(sc.kind);
      const want = list.some(k => SCENES[k].tod === now) ? now : now === 'night' ? 'evening' : null;
      if (want && sc.tod !== want) setTimeout(nextPhoto, 0);
      else if ((now === 'night' && sc.tod !== 'night') !== moonlit && performance.now() - lastLand > 2000) paintLand();   // dusk ↔ night on the same painting
    }
    const ph = phaseOf(sm.sun.alt, evening);
    if (ph !== phase) { phase = ph; document.dispatchEvent(new CustomEvent('tv:phase', { detail: ph })); tryPhoto(ph); }
    if (p.s <= 0 && milky) { milky.width = milky.height = 0; milky = null; }
    paintSky(); tintClouds(p, night, warm); dirty = true;
    const key = landKey();
    if (force || (!SCENES[scene].src && key !== lastLandKey && performance.now() - lastLand > 30000)) paintLand();
  }

  const hz = () => SCENES[scene].horizon;
  // azimuth → x: view faces the equator (south for north hemisphere), ~200° wide
  function project(alt, az) {
    const lat = ((TV.state && TV.state.location) || {}).lat || 30;
    const center = lat >= 0 ? 180 : 0;
    let d = ((az - center + 540) % 360) - 180;
    return [W / 2 + d / 100 * W * .5, hz() - alt / 62 * (hz() - 60)];
  }

  function paintSky() {
    const c = skyCache.getContext('2d'), { p, sun } = st, h = hz();
    c.setTransform(SKY, 0, 0, SKY, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, h + 40);
    g.addColorStop(0, css(p.z)); g.addColorStop(.55, css(p.u)); g.addColorStop(1, css(p.h));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const [sx] = project(sun.alt, sun.az), low = clamp(1 - sun.alt / 25, 0, 1) * clamp((sun.alt + 14) / 10, 0, 1) * (1 - gloom());
    if (low > 0) {
      const sy = clamp(project(sun.alt, sun.az)[1], h - 400, h + 60);
      const rg = c.createRadialGradient(sx, sy, 0, sx, sy, 1100);
      rg.addColorStop(0, css(p.g, .75 * low)); rg.addColorStop(.35, css(p.g, .28 * low)); rg.addColorStop(1, css(p.g, 0));
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      const band = c.createLinearGradient(0, h - 260, 0, h + 20);
      band.addColorStop(0, css(p.g, 0)); band.addColorStop(1, css(p.g, .35 * low));
      c.fillStyle = band; c.fillRect(0, h - 260, W, 300);
    }
    // water: mirrored sky
    const sc = SCENES[scene];
    if (sc.water) {
      const wg = c.createLinearGradient(0, sc.water, 0, H);
      wg.addColorStop(0, css(mix(p.h, p.u, .45))); wg.addColorStop(1, css(mix(p.z, p.n, .35)));
      c.fillStyle = wg; c.fillRect(0, sc.water, W, H - sc.water);
    }
  }

  // the landscape's colors, rounded: it is only repainted when this changes (a full-screen repaint is the costliest thing here)
  let lastLandKey = '';
  const q = c => c.map(v => v >> 3).join(',');
  const landKey = () => (wx ? [wx.cover, wx.rain, wx.snow, wx.fog].map(v => Math.round(v * 8)).join() : '') + (SCENES[scene].land ? (([a, b, t]) => a + b + Math.round(t * 16))(landLight()) : [q(st.p.n), q(st.p.g), q(st.p.h), Math.round(st.night * 20)].join('|'));
  function paintLand() {
    lastLand = performance.now(); lastLandKey = landKey();
    if (!SCENES[scene].land && !lapse && window.Horizon && Horizon.splash) Horizon.splash('');   // other wallpapers start without a picture, not with the wrong one
    if (SCENES[scene].src) return paintPhoto(SCENES[scene]);
    if (SCENES[scene].land) return paintRendered(SCENES[scene]);
    landDirty = true;
    const c = landCache.getContext('2d'); c.clearRect(0, 0, W, H); lights = [];
    SCENES[scene].paint(c, st.p, st.night, lights);
    if (SCENES[scene].fore) SCENES[scene].fore(c, st.p);
    // window lights are baked into the still layer
    if (st.night > 0) for (const [x, y, w, h, k] of lights) { c.fillStyle = `rgba(255,196,120,${st.night * k})`; c.fillRect(x, y, w, h); }
    paintScrim(c);
  }

  // the legibility shade behind the text, baked into this layer (same as the page's .scrim)
  /* ---------- ambient mode: a clean picture ----------
     The shade behind the text is normally baked into the land (free per frame). For ambient mode the land is repainted
     without it, and a small copy of the shade is faded out on top; coming back, it fades in and is baked again. */
  let ambient = false, bare = false, baked = true, shade = 1, shadeCv = null;
  function setAmbient(on) {
    if (!cv || on === ambient) return;
    ambient = on;
    if (on && !bare) { bare = true; shade = 1; paintLand(); }
  }
  const fading = () => !baked && shade !== (ambient ? 0 : 1);
  function stepShade(dt) {
    if (baked) return;
    shade = ambient ? Math.max(0, shade - dt / 1.8) : Math.min(1, shade + dt / .35);
    if (!ambient && shade === 1 && bare) { bare = false; paintLand(); }
  }
  function overlayScrim() {
    if (baked || shade <= 0) return;
    if (!shadeCv) { shadeCv = document.createElement('canvas'); shadeCv.width = W / 4; shadeCv.height = H / 4; const g = shadeCv.getContext('2d'); g.scale(.25, .25); drawScrim(g); }
    ctx.globalAlpha = shade; ctx.drawImage(shadeCv, 0, 0, W, H); ctx.globalAlpha = 1;
  }
  function paintScrim(c) {
    baked = !bare;
    if (baked) { drawScrim(c); shadeCv = null; }
  }
  function drawScrim(c) {
    const ink = a => `rgba(4,6,14,${a})`;
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, ink(.46)); g.addColorStop(.24, ink(0));
    c.fillStyle = g; c.fillRect(0, 0, W, H * .24);
    g = c.createLinearGradient(0, H, 0, 0); g.addColorStop(0, ink(.70)); g.addColorStop(.30, ink(.42)); g.addColorStop(.40, ink(.30)); g.addColorStop(.52, ink(0));
    c.fillStyle = g; c.fillRect(0, H * .48, W, H * .52);
    const rx = W * .55, ry = H * .48;
    c.save(); c.translate(W * .16, H * .32); c.scale(1, ry / rx);
    g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, ink(.40)); g.addColorStop(.85, ink(0));
    c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
  }

  function drawWater(t) {
    const sc = SCENES[scene]; if (!sc.water) return;
    const { sun, moon, p, night } = st;
    const body = sun.alt > -3 ? { o: sun, c: p.g, a: clamp((sun.alt + 3) / 6, 0, 1) * (1 - clamp((sun.alt - 30) / 30, 0, .7)) } : { o: moon, c: [235, 230, 210], a: moon.alt > 0 ? .6 * night : 0 };
    if (body.a <= 0) return;
    const [x] = project(body.o.alt, body.o.az);
    ctx.fillStyle = css(body.c);
    for (let y = sc.water + 6; y < H; y += 7) {
      const k = (y - sc.water) / (H - sc.water), w = 30 + k * 160 + Math.sin(t * 1.3 + y * .21) * 18;
      ctx.globalAlpha = clamp(body.a * (1 - k) * (.35 + .25 * Math.sin(t * 2 + y)), 0, 1);
      ctx.fillRect(x - w / 2 + Math.sin(t + y * .05) * 8, y, w, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(t) {
    const { moon, phase: ph, waxing, night } = st;
    if (moon.alt < -3 || night < .15) return;
    const [x, y] = project(moon.alt, moon.az), r = 30, a = clamp(night * 1.3, 0, 1);
    ctx.globalAlpha = .4 * a; ctx.drawImage(glow, x - 220, y - 220, 440, 440); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y); if (!waxing) ctx.scale(-1, 1);
    ctx.fillStyle = `rgba(30,36,60,${.55 * a})`; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(246,240,222,${a})`;
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    const k = Math.cos(ph * Math.PI); // 1 new → -1 full
    ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    ctx.fill(); ctx.restore();
  }

  function drawSun() {
    const { sun, p } = st;
    if (sun.alt < -2) return;
    const [x, y] = project(sun.alt, sun.az), low = clamp(1 - sun.alt / 20, 0, 1);
    ctx.globalCompositeOperation = 'screen';   // adding light turned the blue sky around the sun green
    ctx.globalAlpha = .55 + .3 * (1 - low); ctx.drawImage(sunGlow || glow, x - 420, y - 420, 840, 840);
    ctx.globalAlpha = .9; ctx.drawImage(sunGlow || glow, x - 150, y - 150, 300, 300);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = css(mix([255, 253, 246], p.g, low * .75)); ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill();
  }

  function drawBirds(t, dt) {
    const { sun } = st;
    if (!birds && sun.alt > 3 && sun.alt < 40 && Math.random() < dt / 40) {
      const dir = Math.random() < .5 ? 1 : -1;
      birds = { x: dir > 0 ? -120 : W + 120, y: 260 + Math.random() * 220, dir, list: Array.from({ length: 5 + (Math.random() * 5 | 0) }, (_, i) => [Math.ceil(i / 2), i % 2 ? 1 : -1, Math.random() * 6]) };
    }
    if (!birds) return;
    birds.x += birds.dir * 60 * dt; birds.y -= 4 * dt;
    ctx.strokeStyle = css(st.p.n, .7); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const [rank, side, ph] of birds.list) {
      const bx = birds.x - birds.dir * rank * 30, by = birds.y + side * rank * 16, f = Math.sin(t * 9 + ph) * 5;
      ctx.beginPath(); ctx.moveTo(bx - 9, by - f); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by); ctx.quadraticCurveTo(bx + 4, by - 4, bx + 9, by - f); ctx.stroke();
    }
    if (birds.x < -400 || birds.x > W + 400) birds = null;
  }

  /* ---------- life in Horizon's places ----------
     Everything big is in the still picture. These are a few small stamps per frame (under 20 smoke puffs, 7 birds),
     and like the rest of the sky they stop while you move around the launcher. */
  let puff = null, puffKey = '';
  function drawLife(t) {
    const sc = SCENES[scene]; if (!sc.land) return;
    if (sc.smoke && !(wx && wx.rain > .3)) {
      const col = mix(mix([232, 232, 236], st.p.g, .25), st.p.n, st.night * .55), key = q(col);
      if (key !== puffKey) { puffKey = key; puff = sprite(64, [[0, css(col, .5)], [.45, css(col, .2)], [1, css(col, 0)]]); }
      for (const [x, y, s] of sc.smoke) for (let i = 0; i < 5; i++) {
        const k = (t * .055 + i / 5 + x * .01) % 1, d = (14 + k * 62) * s;
        ctx.globalAlpha = Math.sin(k * Math.PI) * .5;
        ctx.drawImage(puff, x + (k * k * 70 + Math.sin(t * .4 + i * 2 + x) * 7 * k) * s - d / 2, y - k * 125 * s - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    }
    if (sc.flock && st.sun.alt > -3 && !(wx && (wx.rain || wx.snow))) {
      const g = sc.gulls, [cx, cy] = sc.flock;
      ctx.strokeStyle = g ? css(mix([250, 250, 252], st.p.g, .2), .9) : css(mix(st.p.n, [0, 0, 0], .3), .7); ctx.lineWidth = g ? 2.6 : 2; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = t * (g ? .13 : .22) + i * .55 + Math.sin(i * 9) * .5, r = (g ? 230 : 150) + Math.sin(i * 5) * 50, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .28 + Math.sin(i * 3) * 24;
        const z = (g ? 11 : 7) * (1 + .25 * Math.sin(a)), f = Math.sin(t * (g ? 3.2 : 8) + i * 2) * z * .55;
        ctx.moveTo(x - z, y - f); ctx.quadraticCurveTo(x - z * .45, y - z * .45, x, y); ctx.quadraticCurveTo(x + z * .45, y - z * .45, x + z, y - f);
      }
      ctx.stroke();
    }
  }

  function drawShooting(t, dt) {
    if (st.night < .8) return;
    if (!shooting && Math.random() < dt / 22) shooting = { x: 300 + Math.random() * 1300, y: 60 + Math.random() * 220, life: 0 };
    if (!shooting) return;
    shooting.life += dt / .9; const k = shooting.life;
    const x = shooting.x + k * 420, y = shooting.y + k * 160;
    const g = ctx.createLinearGradient(x - 160, y - 60, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${.8 * Math.sin(Math.min(k, 1) * Math.PI)})`);
    ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 160, y - 60); ctx.lineTo(x, y); ctx.stroke();
    if (k >= 1) shooting = null;
  }

  // the first complete picture is on screen
  let first = true, landSeen = false;
  const shown = () => { if (first) { first = false; document.dispatchEvent(new Event('tv:painted')); } };
  let last = 0;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (ms - last < FRAME) return;       // the sky moves slowly: 24 fps on the TV leaves the GPU free for the UI
    const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    if (asleep || (photo && photo.active)) return;
    const fade = fading(); stepShade(dt);
    if (ms < busyUntil && !fade) return; // navigating: let the UI have every frame
    if (ms - lastSky > (lapse ? 120 : mode === 'still' ? 30000 : 2000)) { lastSky = ms; update(lapse && ms - lastLand > 400); }
    if (SCENES[scene].src) { if (landDirty || fade) { landDirty = false; ctx.drawImage(landCache, 0, 0); overlayScrim(); shown(); } return; }
    if (!landReady) return;              // back from another app: keep the last picture until the land is painted again
    if (mode === 'still' && !lapse) { if (!dirty && !fade) return; dirty = false; }
    const t = (ms - t0) / 1000;
    ctx.drawImage(skyCache, 0, 0, W, H);
    if (st.p.s > 0) {
      if (!milky) milky = makeMilky();
      ctx.globalAlpha = st.p.s * .9; ctx.drawImage(milky, 0, 0); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff';
      const top = hz() - 20;
      for (const s of stars) {
        if (s.y > top) continue;
        ctx.globalAlpha = st.p.s * (.55 + .45 * Math.sin(t * s.f + s.p)) * (s.s > 1.5 ? 1 : .8);
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
    drawShooting(t, dt);
    if (gloom() < .6) { drawMoon(t); drawSun(); }
    const many = wx ? Math.ceil(clamp(.2 + wx.cover * 1.3, 0, 1) * clouds.length) : clouds.length, thick = wx ? .75 + wx.cover * .5 : 1;
    for (const c of clouds.slice(0, many)) {
      c.x += c.v * dt * (lapse ? 30 : 1); if (c.x > W + 50) c.x = -c.w - 50;
      ctx.globalAlpha = Math.min(1, c.a * thick) * (1 - st.night * .72); ctx.drawImage(c.tinted, c.x, c.y, c.w, c.h); ctx.globalAlpha = 1;
    }
    if (!wx || !(wx.rain || wx.snow)) drawBirds(t, dt);
    drawWater(t);
    ctx.drawImage(landCache, 0, 0);
    drawLife(t);
    drawFalling(t);
    overlayScrim();
    if (!SCENES[scene].land || landSeen) shown();
  }

  /* ---------- photo mode: your own images per phase ---------- */
  function tryPhoto(ph) {
    if (!photo) return;
    if (mode !== 'photos') { if (photo.active) { photo.active = false; showCanvas(1); photo.host.innerHTML = ''; } return; }
    const img = new Image();
    img.onload = () => {
      const el = document.createElement('div'); el.className = 'sky-photo'; el.style.backgroundImage = `url("${img.src}")`;
      photo.host.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
      [...photo.host.children].slice(0, -1).forEach(o => { o.classList.remove('in'); setTimeout(() => o.remove(), 2000); });
      photo.active = true; showCanvas(0);
    };
    img.onerror = () => { if (photo.active) { photo.active = false; showCanvas(1); photo.host.innerHTML = ''; } };
    img.src = `${photo.base}${ph}.jpg`;
  }

  /* ---------- recovery: the TV can drop canvas memory (low GPU memory, coming back from another app).
     A lost canvas is blank/black and nothing repaints the cached layers, so rebuild them all. ---------- */
  function rebuild(why) {
    if (!cv) return;
    console.log('HZSKY rebuild ' + (why || ''));
    glow = makeGlow(); milky = null;
    clouds.length = 0; makeClouds(); cloudKey = '';
    lastLandKey = ''; lastSky = performance.now();
    update(true); dirty = true; last = 0;
  }
  let asleep = false;
  function sleep() {
    if (!cv || asleep) return;
    asleep = true;
    // keep only the visible canvas (it still shows the last frame); free the caches (~20 MB)
    for (const c of [skyCache, landCache, ...clouds.map(c => c.tinted)]) { c.width = 0; c.height = 0; }
    if (milky) { milky.width = milky.height = 0; milky = null; }
    dropLand(); landReady = !SCENES[scene].land;
    cloudKey = ''; lastLandKey = ''; photoReq++;
  }
  function wake() {
    if (!cv || !asleep) return;
    skyCache.width = W * SKY; skyCache.height = H * SKY; landCache.width = W; landCache.height = H;
    asleep = false; lastSky = performance.now();
    update(true); dirty = true;
  }
  let rebuildTimer = 0;
  const soon = why => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(() => rebuild(why), 120); };
  // isContextLost() is free; the one-pixel read (a lost canvas reads back transparent) only runs when coming back on screen,
  // never periodically, so the browser keeps the canvases on the GPU
  const isLost = () => [cv, skyCache, landCache].some(c => { const g = c.getContext('2d'); return g.isContextLost && g.isContextLost(); });
  function blank() {
    try { return skyCache.getContext('2d').getImageData(4, 4, 1, 1).data[3] === 0; } catch (e) { return false; }
  }

  /* ---------- photos follow the time of day ----------
     Morning, midday, evening and night each have their own photos. When the time of day changes, the wallpaper moves
     to a photo taken at that time; within it, a new photo every hour (Settings → Wallpaper → Photo changes), shuffled
     without repeats, with one short fade. */
  const tod = () => !st ? 'noon' : st.sun.alt < -6 ? 'night' : st.sun.alt >= 12 ? 'noon' : st.sun.az < 180 ? 'morning' : 'evening';
  let order = [], switching = false;
  function nextPhoto() {
    if (switching) return;
    const kind = SCENES[scene].kind, every = TV.sky.list(kind), now = tod();
    let timed = every.filter(k => SCENES[k].tod === now);
    if (!timed.length && now === 'night') timed = every.filter(k => SCENES[k].tod === 'evening');   // night: the evening ones, moonlit
    const all = timed.length ? timed : every;
    if (!all.length || (all.length === 1 && all[0] === scene)) return;
    order = order.filter(k => all.includes(k) && k !== scene);
    if (!order.length) { order = all.filter(k => k !== scene); for (let i = order.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; } }
    const next = order.shift();
    switching = true;
    cv.style.transition = 'opacity .9s ease'; cv.style.opacity = 0;       // one short fade, then everything is still again
    setTimeout(() => {
      TV.sky.setScene(next); switching = false;
      if (TV.settings) { TV.settings.scenes = { ...(TV.settings.scenes || {}), [location.pathname]: next }; TV.saveSettings && TV.saveSettings(); }
      setTimeout(() => { cv.style.opacity = 1; }, 450);
    }, 950);
    TV.store && TV.store.set('photoAt', Date.now());
  }
  setInterval(() => {
    const every = (TV.settings && TV.settings.photoEvery) ?? 60;          // minutes; 0 = never
    if (!cv || asleep || document.hidden || !every || !SCENES[scene].src) return;
    const at = (TV.store && TV.store.get('photoAt', 0)) || 0;
    if (!at) { TV.store && TV.store.set('photoAt', Date.now()); return; }
    if (Date.now() - at >= every * 60e3) nextPhoto();
  }, 60e3);

  /* ---------- time-lapse preview ---------- */
  let label;
  function toggleLapse() {
    lapse = lapse ? null : { real: performance.now(), virt: Date.now() };
    if (!label) { label = document.createElement('div'); label.className = 'sky-label'; document.getElementById('stage').appendChild(label); }
    label.classList.toggle('show', !!lapse);
    lastSky = 0;
  }
  setInterval(() => {
    if (!lapse || !label) return;
    const d = now(); label.innerHTML = `<b>Time-lapse</b> ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${PHASE_NAMES[phase]}<span>T to stop</span>`;
  }, 100);

  const PHASE_NAMES = { night: 'Night', dawn: 'Dawn', sunrise: 'Sunrise', morning: 'Morning', noon: 'Midday', afternoon: 'Afternoon', golden: 'Golden hour', sunset: 'Sunset', dusk: 'Dusk' };

  TV.sky = {
    SCENES, PHASE_NAMES,
    start(canvas, opts = {}) {
      // ONE opaque on-screen layer: the soft sky gradient is cached at half resolution, the crisp landscape is
      // cached at full resolution and repainted rarely; each sky frame stamps both. While the UI animates, the
      // TV only has to copy this single opaque layer instead of blending a sky and a landscape every frame.
      cv = canvas; cv.width = W; cv.height = H; ctx = cv.getContext('2d', { alpha: false });
      skyCache = document.createElement('canvas'); skyCache.width = W * SKY; skyCache.height = H * SKY;
      landCache = document.createElement('canvas'); landCache.width = W; landCache.height = H;
      for (const c of [cv, skyCache, landCache]) c.addEventListener('contextrestored', () => soon('restored'));
      // back on screen after standby / another app: check the layers survived
      document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { if (asleep) wake(); else if (isLost() || blank()) rebuild('back'); else dirty = true; }, 300); });
      setInterval(() => { if (!document.hidden && !asleep && isLost()) soon('lost'); }, 10000);
      scene = ((TV.settings && TV.settings.scenes) || {})[location.pathname] || opts.scene || 'dunes';
      if (opts.photoHost) photo = { host: opts.photoHost, base: opts.photoBase || '../wallpapers/', active: false };
      mode = (TV.settings && TV.settings.wallMode) || 'live';
      document.body.classList.add('scrim-baked');
      if (!SCENES[scene]) scene = 'dunes';   // a removed picture
      makeClouds(); update(true); requestAnimationFrame(frame);
      new MutationObserver(() => setAmbient(document.body.classList.contains('idle'))).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      // which AI paintings exist
      setTimeout(() => {
        for (const [id] of AI) fetch(WALL + 'ai/' + id + '.jpg', { method: 'HEAD' }).then(r => { if (r.ok) aiReady.add('a-' + id); }).catch(() => { });
      }, 3000);
    },
    setScene(s) { if (!SCENES[s]) return; if (!SCENES[s].land) { dropLand(); landReady = true; } scene = s; lastLand = 0; landDirty = true; update(true); TV.store && TV.store.set('photoAt', Date.now()); }, // the hour starts again from a new photo
    // scenes you can pick in a category: places, painted, ai (only the AI paintings you have added)
    list(kind) { return Object.keys(SCENES).filter(k => SCENES[k].kind === kind && (kind !== 'ai' || aiReady.has(k))); },
    nextPhoto, get timeOfDay() { return tod(); },
    rebuild, sleep,
    wake() { setTimeout(wake, 150); }, // after the first frame is back on screen
    setMode(m) { mode = m; dirty = true; tryPhoto(phase); },
    get scene() { return scene; },
    get mode() { return mode; },
    get phase() { return phase; },
    get state() { return st; },
    toggleLapse, refresh() { update(true); },
    setWeather(w) { if (JSON.stringify(w) === JSON.stringify(wx)) return; wx = w; if (cv && !asleep) update(true); },
    get weather() { return wx; },
    // freeze the sky at a given hour (debug / previews): TV.sky.at(18.2)
    at(h) { const d = new Date(); d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); lapse = { real: performance.now(), virt: d.getTime(), rate: 0 }; lastLand = 0; update(true); },
  };

  document.addEventListener('keydown', e => { if ((e.key === 't' || e.key === 'T') && TV.sky && cv) toggleLapse(); });
})();
