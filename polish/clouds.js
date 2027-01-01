// Draws the seven clouds' masks into one picture (run in the preview page, then save as wallpapers/live/clouds.webp).
// The launcher used to compute these at every start.
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, smooth = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), CS = .5;
  function puffs(c) { // two masks: the body and its sunlit top
    const w = c.w * CS | 0, h = c.h * CS | 0, r = rng(c.seed), G = Float32Array.from({ length: 4096 }, r), at = (i, j) => G[(i & 63) + 64 * (j & 63)];
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v; };
    const fb = (x, y) => vn(x, y) * .56 + vn(x * 2.1 + 9, y * 2.1) * .27 + vn(x * 4.3, y * 4.3 + 5) * .12 + vn(x * 8.7 + 3, y * 8.7) * .05;
    const D = new Float32Array(w * h), k = 1 / 62;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w * 2 - 1, v = (y / h * 2 - 1.15), e = 1 - u * u * 1.05 - (v < 0 ? v * v * .95 : v * v * 3.6);
      const q = fb(x * k * .8, y * k * .95); D[y * w + x] = clamp((e * .66 + (fb(x * k * 1.05 + q * 1.1, y * k * 1.2 + q * 1.1) - .5) * 1.7) * 1.3, 0, 1) * clamp(Math.min(x, w - x, y, h - y) / 14, 0, 1);
    }
    return [0, 1].map(top => { const m = document.createElement('canvas'); m.width = w; m.height = h; const g = m.getContext('2d'), im = g.createImageData(w, h);
      for (let i = 0; i < w * h; i++) { const d = D[i], up = i >= w * 7 ? D[i - w * 7 - 2] : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * (top ? d * clamp(.34 + (d - up) * 1.15 + d * .12, 0, 1) : d * .72); }
      g.putImageData(im, 0, 0); return m; });
  }
window.cloudSheet = list => { const m = document.createElement('canvas'), h = list.map(c => c.h * CS | 0); m.width = 1260; m.height = h.reduce((a, b) => a + b, 0); const g = m.getContext('2d'); let y = 0; list.forEach((c, i) => { const [a, b] = puffs(c); g.drawImage(a, 0, y); g.drawImage(b, 630, y); y += h[i]; }); return m; };
window.cloudList = () => { const r = rng(77), l = []; for (let i = 0; i < 7; i++) { const w = Math.round(620 + r() * 620), h = Math.round(w * (.25 + r() * .09)); l.push({ seed: 1000 + i * 31, w, h }); r(); r(); r(); r(); } return l; }; // same order as makeClouds in shared/sky.js
