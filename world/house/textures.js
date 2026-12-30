// Procedural canvas textures + the shared material palette for the house.
// Colours follow the renders (R.1 / 3D views) and the photos: cream stone + board-and-batten + warm stucco,
// charcoal shingles, black window frames, white-oak floors, warm white plaster inside.
import * as THREE from 'three';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function shade(c, k) { // c: 0xRRGGBB, k: -1..1
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function noise(g, w, h, base, amp, n = 9000, size = 2) {
  g.fillStyle = hex(base); g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade(base, (rnd() - 0.5) * amp);
    g.fillRect(rnd() * w, rnd() * h, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
}

// each texture covers `size` metres (used by the world-space UV mapper: uv = world / size)
export const TEX = {};
export function makeTextures() {
  TEX.oak = { size: 1.6, map: canvas(512, 512, (g, w, h) => {           // 8" white-oak planks, 1.6 m tile
    const n = 8, pw = w / n;
    for (let i = 0; i < n; i++) {
      let y = -rnd() * h;
      while (y < h) {
        const len = h * (0.35 + rnd() * 0.5), base = [0xcfae84, 0xc8a679, 0xd6b892, 0xc29f73][Math.floor(rnd() * 4)];
        g.fillStyle = hex(base); g.fillRect(i * pw, y, pw, len);
        for (let k = 0; k < 26; k++) { g.strokeStyle = shade(base, (rnd() - 0.6) * 0.18); g.lineWidth = 0.6 + rnd(); g.beginPath(); const xx = i * pw + rnd() * pw; g.moveTo(xx, y); g.bezierCurveTo(xx + 3, y + len * 0.3, xx - 3, y + len * 0.6, xx + 1, y + len); g.stroke(); }
        g.fillStyle = 'rgba(80,55,30,0.55)'; g.fillRect(i * pw, y, pw, 1.2);
        y += len;
      }
      g.fillStyle = 'rgba(70,48,28,0.6)'; g.fillRect(i * pw, 0, 1.2, h);
    }
  }) };
  TEX.tile = { size: 1.2, map: canvas(256, 256, (g, w, h) => {          // 12x24 porcelain, light warm grey
    noise(g, w, h, 0xdcd8d1, 0.08, 3000, 2);
    g.strokeStyle = '#b8b2a8'; g.lineWidth = 2;
    for (let r = 0; r < 4; r++) { g.beginPath(); g.moveTo(0, r * h / 4); g.lineTo(w, r * h / 4); g.stroke(); for (let c = 0; c < 2; c++) { const x = (c * w / 2 + (r % 2) * w / 4) % w; g.beginPath(); g.moveTo(x, r * h / 4); g.lineTo(x, (r + 1) * h / 4); g.stroke(); } }
  }) };
  TEX.stucco = { size: 2.0, map: canvas(256, 256, (g, w, h) => noise(g, w, h, 0xe8decb, 0.07, 12000, 1.6)) };
  TEX.plaster = { size: 2.0, map: canvas(128, 128, (g, w, h) => noise(g, w, h, 0xebe2d3, 0.035, 2500, 1.4)) };
  TEX.stone = { size: 2.4, map: canvas(512, 512, (g, w, h) => {         // cream limestone, irregular coursed
    g.fillStyle = '#b9ab92'; g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const ch = 22 + rnd() * 34; let x = -rnd() * 40;
      while (x < w) {
        const cw = 30 + rnd() * 70, base = [0xe2d3b4, 0xd8c7a4, 0xeadcc0, 0xd2bf9a, 0xdccaa8][Math.floor(rnd() * 5)];
        g.fillStyle = hex(base);
        g.beginPath(); const r = 6;
        const x0 = x + 2, y0 = y + 2, x1 = x + cw - 2, y1 = y + ch - 2;
        g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0 + rnd() * 2); g.quadraticCurveTo(x1, y0, x1, y0 + r); g.lineTo(x1 - rnd() * 2, y1 - r); g.quadraticCurveTo(x1, y1, x1 - r, y1); g.lineTo(x0 + r, y1 - rnd() * 2); g.quadraticCurveTo(x0, y1, x0, y1 - r); g.lineTo(x0 + rnd() * 2, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.fill();
        for (let k = 0; k < 40; k++) { g.fillStyle = shade(base, (rnd() - 0.5) * 0.2); g.fillRect(x0 + rnd() * (cw - 4), y0 + rnd() * (ch - 4), 2, 2); }
        x += cw;
      }
      y += ch;
    }
  }) };
  TEX.batten = { size: 2.4, map: canvas(256, 256, (g, w, h) => {        // board-and-batten, battens every 16"
    noise(g, w, h, 0xece3d0, 0.05, 3000, 1.5);
    const n = 6;
    for (let i = 0; i < n; i++) { const x = i * w / n; g.fillStyle = 'rgba(120,100,70,0.35)'; g.fillRect(x + 7, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x, 0, 3, h); g.fillStyle = '#efe7d6'; g.fillRect(x + 2, 0, 5, h); }
  }) };
  TEX.shingle = { size: 2.0, map: canvas(256, 256, (g, w, h) => {
    noise(g, w, h, 0x3b3d41, 0.25, 9000, 2);
    for (let r = 0; r < 10; r++) {
      const y = r * h / 10; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, w, 2.5);
      let x = (r % 2) * 13; while (x < w) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y, 1.6, h / 10); x += 16 + rnd() * 18; }
    }
  }) };
  TEX.concrete = { size: 3.0, map: canvas(256, 256, (g, w, h) => noise(g, w, h, 0xcdcac3, 0.09, 9000, 1.6)) };
  TEX.pavers = { size: 2.0, map: canvas(256, 256, (g, w, h) => {        // 3'x2' poured pavers with black pebble joints
    g.fillStyle = '#26262a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = shade(0x3a3a40, (rnd() - 0.5) * 0.6); g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 2, 0, 7); g.fill(); }
    const pw = w * 0.92, ph = h * 0.42;
    for (const oy of [h * 0.04, h * 0.54]) { g.fillStyle = '#d0ccc3'; g.fillRect(w * 0.04, oy, pw, ph); for (let i = 0; i < 1500; i++) { g.fillStyle = shade(0xd0ccc3, (rnd() - 0.5) * 0.1); g.fillRect(w * 0.04 + rnd() * pw, oy + rnd() * ph, 2, 2); } }
  }) };
  TEX.grass = { size: 3.0, map: canvas(256, 256, (g, w, h) => noise(g, w, h, 0x56783a, 0.35, 26000, 1.4)) };
  TEX.turf = { size: 2.0, map: canvas(256, 256, (g, w, h) => noise(g, w, h, 0x6a9a3e, 0.22, 30000, 1.2)) };
  TEX.mulch = { size: 2.0, map: canvas(128, 128, (g, w, h) => noise(g, w, h, 0x5a4636, 0.5, 6000, 2)) };
  TEX.asphalt = { size: 4.0, map: canvas(256, 256, (g, w, h) => noise(g, w, h, 0x4a4a4c, 0.3, 20000, 1.5)) };
  TEX.deck = { size: 1.4, map: canvas(256, 256, (g, w, h) => {          // grey composite deck boards
    const n = 9; for (let i = 0; i < n; i++) { const base = [0x8d8b87, 0x96938e, 0x87847f][i % 3]; g.fillStyle = hex(base); g.fillRect(0, i * h / n, w, h / n - 2); for (let k = 0; k < 60; k++) { g.fillStyle = shade(base, (rnd() - 0.5) * 0.15); g.fillRect(rnd() * w, i * h / n + rnd() * (h / n - 3), 8 + rnd() * 20, 1); } }
    g.fillStyle = '#4a4946'; for (let i = 0; i < n; i++) g.fillRect(0, (i + 1) * h / n - 2, w, 2);
  }) };
  TEX.trusses = { size: 2.4, map: canvas(256, 256, (g, w, h) => {      // garage: stained wood roof decking
    for (let i = 0; i < 12; i++) { const base = [0x8a5a35, 0x7a4f2e, 0x95633c][i % 3]; g.fillStyle = hex(base); g.fillRect(0, i * h / 12, w, h / 12); for (let k = 0; k < 40; k++) { g.fillStyle = shade(base, (rnd() - 0.5) * 0.2); g.fillRect(rnd() * w, i * h / 12 + rnd() * h / 12, 20 + rnd() * 40, 1); } g.fillStyle = 'rgba(40,20,10,.6)'; g.fillRect(0, (i + 1) * h / 12 - 1.5, w, 1.5); }
  }) };
  TEX.lightwood = { size: 1.6, map: canvas(256, 256, (g, w, h) => {     // garage: light wood-look floor
    for (let i = 0; i < 6; i++) { const base = [0xcdbfa8, 0xc5b69e, 0xd4c7b1][i % 3]; g.fillStyle = hex(base); g.fillRect(i * w / 6, 0, w / 6, h); for (let k = 0; k < 30; k++) { g.fillStyle = shade(base, (rnd() - 0.5) * 0.12); g.fillRect(i * w / 6 + rnd() * w / 6, 0, 1, h); } g.fillStyle = 'rgba(90,80,70,.5)'; g.fillRect(i * w / 6, 0, 1, h); }
  }) };
  TEX.rug = { size: 3.0, map: canvas(256, 256, (g, w, h) => { noise(g, w, h, 0xd9cfbf, 0.08, 8000, 1.5); g.strokeStyle = 'rgba(140,120,95,.5)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); }) };
  TEX.backsplash = { size: 0.6, map: canvas(128, 128, (g, w, h) => { noise(g, w, h, 0xe9e5dc, 0.05, 800, 2); g.strokeStyle = '#cfc8bb'; g.lineWidth = 1.5; for (let r = 0; r < 8; r++) { g.beginPath(); g.moveTo(0, r * 16); g.lineTo(w, r * 16); g.stroke(); for (let c = 0; c < 4; c++) { const x = c * 32 + (r % 2) * 16; g.beginPath(); g.moveTo(x, r * 16); g.lineTo(x, r * 16 + 16); g.stroke(); } } }) };
  return TEX;
}

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.55, ...o });
export function makeMaterials() {
  const T = TEX;
  const M = {
    oak: std({ map: T.oak.map, roughness: 0.55 }), tile: std({ map: T.tile.map, roughness: 0.35 }),
    plaster: std({ map: T.plaster.map, color: 0xffffff, roughness: 0.92 }), ceiling: std({ color: 0xf1ebe1, roughness: 0.95 }),
    stucco: std({ map: T.stucco.map }), stone: std({ map: T.stone.map, roughness: 0.95 }), batten: std({ map: T.batten.map }),
    shingle: std({ map: T.shingle.map, roughness: 0.9 }), soffit: std({ color: 0xf2eee6 }), fascia: std({ color: 0xe0d6c4, roughness: 0.6 }),
    frame: std({ color: 0x111312, roughness: 0.4, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x8fa9b8, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.28, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    trim: std({ color: 0xf4f0e8, roughness: 0.6 }), sill: std({ color: 0xe6dccb, roughness: 0.7 }),
    concrete: std({ map: T.concrete.map }), pavers: std({ map: T.pavers.map }), grass: std({ map: T.grass.map, roughness: 1 }),
    turf: std({ map: T.turf.map, roughness: 1 }), mulch: std({ map: T.mulch.map, roughness: 1 }), asphalt: std({ map: T.asphalt.map, roughness: 0.95 }),
    deck: std({ map: T.deck.map, roughness: 0.8 }), cedar: std({ color: 0xa07a55, roughness: 0.8 }), darkwood: std({ color: 0x4a3626, roughness: 0.7 }),
    woodRich: std({ color: 0x9b6a40, roughness: 0.6 }), cabinet: std({ color: 0xb98f5f, roughness: 0.5 }), quartz: std({ color: 0xf3f1ec, roughness: 0.25 }),
    steel: std({ color: 0xb9bcbf, roughness: 0.3, metalness: 0.8 }), black: std({ color: 0x151515, roughness: 0.5 }),
    fabric: std({ color: 0xe8e0d2, roughness: 1 }), fabricDark: std({ color: 0x5b5a58, roughness: 1 }), linen: std({ color: 0xf5f2ec, roughness: 1 }),
    porcelain: std({ color: 0xfbfbfa, roughness: 0.2 }), leaf: std({ color: 0x5c7d3a, roughness: 0.9, flatShading: true }),
    leafDark: std({ color: 0x3f5f2c, roughness: 0.9, flatShading: true }), olive: std({ color: 0x8a9a6a, roughness: 0.9, flatShading: true }),
    trunk: std({ color: 0x6d5a45, roughness: 1 }), palmTrunk: std({ color: 0x8f7a5f, roughness: 1 }),
    lava: std({ color: 0x2b2624, roughness: 1, flatShading: true }), neighbour: std({ map: T.stucco.map, color: 0xf2f0ea }),
    neighbourRoof: std({ color: 0x6e6a66, roughness: 0.9 }), oakDoor: std({ color: 0xb08a63, roughness: 0.55 }), teal: std({ color: 0x2e6f73 }),
    trusses: std({ map: T.trusses.map, roughness: 0.8 }), lightwood: std({ map: T.lightwood.map, roughness: 0.6 }), rug: std({ map: T.rug.map, roughness: 1 }),
    backsplash: std({ map: T.backsplash.map, roughness: 0.3 }), white: std({ color: 0xf7f7f5, roughness: 0.6 }), gate: std({ color: 0x2a2a2c, roughness: 0.6 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff1d6 }), flame: new THREE.MeshBasicMaterial({ color: 0xffa040 }),
    // v2 additions (colours from data/spec/look.json)
    charcoal: std({ map: T.concrete.map, color: 0x6a655e }), corten: std({ color: 0x5b412a, roughness: 0.9 }),
    sitewall: std({ map: T.stucco.map, color: 0xf2e9da }), bronze: std({ color: 0x3b2f26, roughness: 0.45, metalness: 0.5 }),
    door: std({ color: 0xf1ede4, roughness: 0.5 }), coir: std({ color: 0x8a6b45, roughness: 1 }),
    garageStucco: std({ map: T.stucco.map, color: 0xd6e0de }), aduStucco: std({ map: T.stucco.map, color: 0xc4cdc6 }),
    umbrella: std({ color: 0xe9e2d2, roughness: 1, side: THREE.DoubleSide }),
    label: null,
  };
  return M;
}
