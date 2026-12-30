// Fixtures and furniture, placed from the measured plan specs (model.floors[i].fixtures, sheet points) and styled
// after data/spec/look.json: rift-oak cabinets, white quartz, plaster hood and fireplace, cream linen seating.
import * as THREE from 'three';

export function buildInterior(B, M, { px, pz, box, model, L, root, addSolid, FT, PT }) {
  const F2 = L.f2;
  const bb = (o) => { if (!o) return null; if (typeof o[0] === 'number') return o; const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const cab = (r, f, top = 3.0) => { box('cabinet', r[0], r[1], r[2], r[3], f + 0.33, f + top - 0.13); box('black', r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1, f, f + 0.33); box('quartz', r[0] - 0.6, r[1] - 0.6, r[2] + 0.6, r[3] + 0.6, f + top - 0.13, f + top); };
  const toilet = (r, f) => { const w = r[2] - r[0], d = r[3] - r[1], long = w >= d; box('porcelain', r[0], r[1], r[2], r[3], f, f + 1.3); if (long) box('porcelain', r[2] - 8, r[1] - 3, r[2], r[3] + 3, f + 1.3, f + 2.5); else box('porcelain', r[0] - 3, r[3] - 8, r[2] + 3, r[3], f + 1.3, f + 2.5); };
  const shower = (r, f) => { box('tile', r[0], r[1], r[2], r[3], f, f + 0.12); const w = r[2] - r[0], d = r[3] - r[1]; if (d > w) box('glass', r[0] - 0.3, r[1], r[0] + 0.3, r[3], f + 0.12, f + 6.6); else box('glass', r[0], r[3] - 0.3, r[2], r[3] + 0.3, f + 0.12, f + 6.6); box('steel', r[2] - 3, r[1] + 4, r[2] - 1.5, r[1] + 6, f + 6.2, f + 6.5); };
  const solid = (level, r) => addSolid(level, r[0], r[1], r[2], r[3]);

  // ───────── first floor ─────────
  for (const f of model.floors[0].fixtures) {
    const r = bb(f.outline), n = f.label.toLowerCase(); if (!r) continue;
    if (n.startsWith('kitchen counter') || n.startsWith('kitchen peninsula')) { cab(r, 0); solid(1, r); }
    else if (n.startsWith('sk sink')) { box('steel', r[0] + 5, r[1] + 8, r[2] - 5, r[3] - 6, 2.9, 3.02); box('black', (r[0] + r[2]) / 2 - 0.6, r[1] + 3, (r[0] + r[2]) / 2 + 0.6, r[1] + 4.2, 3.0, 4.1); box('black', (r[0] + r[2]) / 2 - 0.5, r[1] + 3, (r[0] + r[2]) / 2 + 0.5, r[1] + 12, 4.0, 4.1); }
    else if (n.includes('refrigerator')) { box('steel', r[0], r[1], r[2], r[3], 0, 7.0); box('black', r[2], (r[1] + r[3]) / 2 - 2.2, r[2] + 1.2, (r[1] + r[3]) / 2 - 1.2, 2.6, 5.6); box('black', r[2], (r[1] + r[3]) / 2 + 1.2, r[2] + 1.2, (r[1] + r[3]) / 2 + 2.2, 2.6, 5.6); solid(1, r); }
    else if (n.startsWith('rg range')) { box('steel', r[0], r[1], r[2], r[3], 0, 3.02); box('black', r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 3, 3.02, 3.08);
      box('plaster', r[0] - 4, r[3] - 22, r[2] + 4, r[3] + 0.5, 5.3, L.ceil1); box('backsplash', 986, 803, 1151, 803.7, 3.0, 5.3);
      for (const [dx, dy] of [[0.27, 0.3], [0.73, 0.3], [0.27, 0.72], [0.73, 0.72]]) B.cyl('black', px(r[0] + (r[2] - r[0]) * dx), 3.08 * FT, pz(r[1] + (r[3] - r[1]) * dy), 0.09, 0.09, 0.015, 14); }
    else if (n.startsWith('w washer')) { box('white', r[0], r[1], r[2], r[3], 0, 3.2); box('black', r[0] - 0.4, r[1] + 8, r[0], r[3] - 8, 0.8, 2.4); solid(1, r); }
    else if (n.startsWith('laundry counter')) { cab(r, 0); solid(1, r); }
    else if (n.includes('closet shelving')) { for (const h of [1.3, 3.2, 5.6, 6.9]) box('white', r[0], r[1], r[2], r[3], h, h + 0.08); box('steel', (r[0] + r[2]) / 2 - 0.4, r[1], (r[0] + r[2]) / 2 + 0.4, r[3], 5.3, 5.36); }
    else if (n.includes('shower')) shower(r, 0);
    else if (n.includes('toilet')) toilet(r, 0);
    else if (n.includes('vanity')) { cab(r, 0, 2.85); solid(1, r); const w = r[2] - r[0], d = r[3] - r[1]; if (w >= d) box('frame', r[0] + 4, r[3] - 0.4, r[2] - 4, r[3], 3.6, 6.4); else box('frame', r[0], r[1] + 4, r[0] + 0.4, r[3] - 4, 3.6, 6.4); }
    else if (n.includes('soaking tub')) { const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, g = new THREE.BoxGeometry(60 * PT, 1.9 * FT, 32 * PT); g.rotateY(-Math.atan2(1, 1)); g.translate(px(cx), 0.95 * FT, pz(cy)); B.add('porcelain', g); addSolid(1, cx - 24, cy - 24, cx + 24, cy + 24); }
    else if (n.startsWith('ln linen')) box('white', r[0], r[1], r[0] + 1.2, r[3], 0, 6.67);
    else if (n.startsWith('fire place')) { // plaster surround + breast, black firebox, stone hearth (interior render)
      box('plaster', r[0], r[1], r[2], r[3], 0, 4.4); box('plaster', r[0] + 14, r[1] + 8, r[2] - 14, r[3], 4.4, L.ceil1);
      const cx = (r[0] + r[2]) / 2; box('black', cx - 22, r[1] - 0.6, cx + 22, r[1] + 0.2, 0.5, 2.9); box('sill', r[0] - 6, r[1] - 12, r[2] + 6, r[1], 0, 0.35); box('flame', cx - 12, r[1] - 0.9, cx + 12, r[1] - 0.6, 0.7, 1.5); solid(1, r); }
    else if (n.startsWith('sofa')) { const long = r[3] - r[1] > r[2] - r[0]; box('fabric', r[0], r[1], r[2], r[3], 0.25, 1.4); if (long) box('fabric', r[2] - 9, r[1], r[2], r[3], 1.4, 2.7); else box('fabric', r[0], r[1], r[2], r[1] + 9, 1.4, 2.7); box('black', r[0] + 2, r[1] + 2, r[2] - 2, r[3] - 2, 0, 0.25); solid(1, r); }
    else if (n.startsWith('coffee table')) { box('darkwood', r[0], r[1], r[2], r[3], 1.05, 1.3); for (const [x, y] of [[r[0] + 3, r[1] + 3], [r[2] - 3, r[1] + 3], [r[0] + 3, r[3] - 3], [r[2] - 3, r[3] - 3]]) box('darkwood', x - 1.3, y - 1.3, x + 1.3, y + 1.3, 0, 1.05); solid(1, r); box('rug', 1400, 850, 1620, 1030, 0.012, 0.04); }
    else if (n.startsWith('lounge chair')) { const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; const g = new THREE.BoxGeometry(0.82, 0.42, 0.82); g.rotateY(Math.PI / 4); g.translate(px(cx), 0.21, pz(cy)); B.add('fabric', g); const k = new THREE.BoxGeometry(0.82, 0.45, 0.16); k.translate(0, 0, -0.33); k.rotateY(Math.PI / 4 + Math.PI / 2); k.translate(px(cx), 0.64, pz(cy)); B.add('fabric', k); addSolid(1, cx - 16, cy - 16, cx + 16, cy + 16); }
    else if (n.startsWith('dining table')) { box('woodRich', r[0], r[1], r[2], r[3], 2.3, 2.5); for (const [x, y] of [[r[0] + 6, r[1] + 5], [r[2] - 6, r[1] + 5], [r[0] + 6, r[3] - 5], [r[2] - 6, r[3] - 5]]) box('woodRich', x - 1.6, y - 1.6, x + 1.6, y + 1.6, 0, 2.3); solid(1, r);
      const chair = (cx, cy, fx, fy) => { box('darkwood', cx - 9, cy - 9, cx + 9, cy + 9, 1.38, 1.5); for (const [ox, oy] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) box('darkwood', cx + ox - 0.9, cy + oy - 0.9, cx + ox + 0.9, cy + oy + 0.9, 0, 1.38); if (fx) box('darkwood', cx - fx * 9 - 0.9, cy - 9, cx - fx * 9 + 0.9, cy + 9, 1.5, 3.1); else box('darkwood', cx - 9, cy - fy * 9 - 0.9, cx + 9, cy - fy * 9 + 0.9, 1.5, 3.1); };
      for (const x of [1349, 1395, 1441]) { chair(x, r[1] - 14, 0, 1); chair(x, r[3] + 14, 0, -1); } chair(r[0] - 14, (r[1] + r[3]) / 2, 1, 0); chair(r[2] + 14, (r[1] + r[3]) / 2, -1, 0);
      const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, h = 5.6;    // black open-frame linear chandelier
      box('black', cx - 40, cy - 9, cx + 40, cy + 9, h, h + 0.06); box('black', cx - 40, cy - 9, cx + 40, cy + 9, h + 1.1, h + 1.16); for (const dx of [-40, 39.3]) for (const dy of [-9, 8.3]) box('black', cx + dx, cy + dy, cx + dx + 0.7, cy + dy + 0.7, h, h + 1.16);
      for (const dx of [-24, 0, 24]) box('lamp', cx + dx - 2, cy - 2, cx + dx + 2, cy + 2, h + 0.3, h + 0.6); box('black', cx - 0.4, cy - 0.4, cx + 0.4, cy + 0.4, h + 1.16, L.ceil1); }
    else if (n.startsWith('shoes/coats')) { box('oak', r[0], r[1], r[2], r[3], 1.4, 1.55); box('oak', r[0], r[1], r[2], r[1] + 1, 0, 6.6); for (const x of [r[0] + 12, (r[0] + r[2]) / 2, r[2] - 12]) box('black', x - 0.4, r[1] + 1, x + 0.4, r[1] + 3, 5.4, 5.55); }
  }
  // beds for the two first-floor bedrooms (not drawn on A.02)
  const bed = (x0, y0, x1, y1, f, headSide, level) => { box('darkwood', x0, y0, x1, y1, f, f + 1.0); box('linen', x0 + 1, y0 + 1, x1 - 1, y1 - 1, f + 1.0, f + 1.85);
    if (headSide === 'y0') { box('fabric', x0, y0, x1, y0 + 2.5, f, f + 3.8); box('white', x0 + 8, y0 + 5, x1 - 8, y0 + 22, f + 1.85, f + 2.25); } else if (headSide === 'y1') { box('fabric', x0, y1 - 2.5, x1, y1, f, f + 3.8); box('white', x0 + 8, y1 - 22, x1 - 8, y1 - 5, f + 1.85, f + 2.25); }
    else { box('fabric', x0, y0, x0 + 2.5, y1, f, f + 3.8); box('white', x0 + 5, y0 + 8, x0 + 22, y1 - 8, f + 1.85, f + 2.25); } addSolid(level, x0, y0, x1, y1); };
  bed(650, 613.5, 758, 733.5, 0, 'y0', 1); bed(717, 950, 837, 1058, 0, 'x0', 1);
  // olive tree by the front window (interior render)
  B.cyl('darkwood', px(1660), 0, pz(1045), 0.2, 0.24, 0.42); B.cyl('trunk', px(1660), 0.42, pz(1045), 0.025, 0.035, 1.0); B.blob('olive', px(1660), 1.62, pz(1045), 0.42, 0.85);

  // ───────── second floor ─────────
  for (const f of model.floors[1].fixtures) {
    const r = bb(f.poly), t = (f.type || '').toLowerCase(); if (!r || f.room === 'exterior') continue;
    if (t === 'shower') shower(r, F2); else if (t === 'toilet') toilet(r, F2);
    else if (t.startsWith('vanity')) { cab(r, F2, 2.85); solid(2, r); const w = r[2] - r[0], d = r[3] - r[1]; if (w >= d) box('frame', r[0] + 4, r[3] - 0.4, r[2] - 4, r[3], F2 + 3.6, F2 + 6.4); else box('frame', r[0], r[1] + 4, r[0] + 0.4, r[3] - 4, F2 + 3.6, F2 + 6.4); }
    else if (t.startsWith('linen cabinet')) { box('white', r[0], r[1], r[2], r[3], F2, F2 + 6.67); solid(2, r); }
    else if (t.startsWith('built-in desk')) { box('oak', r[0], r[1], r[2], r[3], F2 + 2.35, F2 + 2.5); box('oak', r[0], r[1], r[2], r[3], F2 + 4.6, F2 + 4.7); solid(2, r); }
    else if (t === 'closet') { box('steel', r[0] + 16, r[1] + 2, r[0] + 17, r[3] - 2, F2 + 5.5, F2 + 5.56); box('white', r[0], r[1], r[2], r[3], F2 + 6.0, F2 + 6.08); }
    else if (t === 'bed') bed(r[0], r[1], r[2], r[3], F2, r[1] < 700 ? 'y0' : 'y1', 2);
    else if (t === 'nightstand') { box('darkwood', r[0], r[1], r[2], r[3], F2, F2 + 1.8); solid(2, r); }
    else if (t.startsWith('built-in media')) { box('oak', r[0], r[1], r[2], r[3], F2, F2 + 1.9); solid(2, r); box('black', r[2], r[1] + 60, r[2] + 0.5, r[3] - 60, F2 + 2.7, F2 + 5.0); }
    else if (t.startsWith('sectional')) { const long = r[3] - r[1] > r[2] - r[0]; box('fabric', r[0], r[1], r[2], r[3], F2 + 0.2, F2 + 1.4); if (long) box('fabric', r[2] - 8, r[1], r[2], r[3], F2 + 1.4, F2 + 2.6); else box('fabric', r[0], r[1], r[2], r[1] + 8, F2 + 1.4, F2 + 2.6); solid(2, r); }
    else if (t.startsWith('round table')) { const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; B.cyl('darkwood', px(cx), (F2 + 1.3) * FT, pz(cy), 0.3, 0.3, 0.05, 20); B.cyl('darkwood', px(cx), F2 * FT, pz(cy), 0.05, 0.05, 1.3 * FT, 8); }
  }

  // ───────── recessed ceiling lights ─────────
  for (const [x, y] of [[497, 740], [697, 740], [888, 700], [1080, 705], [1010, 840], [1160, 840], [540, 960], [830, 980], [1080, 930], [1300, 560], [1396, 700], [1500, 560], [1520, 900], [1620, 950], [1610, 775]]) box('lamp', x - 3, y - 3, x + 3, y + 3, L.ceil1 - 0.02, L.ceil1 - 0.005);
  for (const [x, y] of [[840, 700], [850, 980], [1010, 835], [900, 835], [1070, 550], [1035, 990], [709, 720], [709, 960]]) box('lamp', x - 3, y - 3, x + 3, y + 3, L.ceil2 - 0.02, L.ceil2 - 0.005);

  // ───────── room-name labels (wrist menu / L key) ─────────
  const labels = new THREE.Group(); labels.name = 'room-labels'; root.add(labels);
  const LABELS = [['Entry', 1612, 773, 0], ['Dining', 1396, 660, 0], ['Living room', 1500, 940, 0], ['Kitchen', 1075, 705, 0], ['Laundry', 888, 705, 0],
    ['Bedroom', 697, 800, 0], ['Walk-in closet', 497, 740, 0], ['Bathroom', 560, 950, 0], ['Bedroom', 830, 915, 0], ['Hall bath', 1020, 940, 0],
    ['Bedroom 1', 880, 740, F2], ['Bedroom 2', 860, 930, F2], ['Den', 1110, 760, F2], ['Bath', 1070, 560, F2], ['Bath', 1020, 960, F2], ['Hall', 930, 836, F2]];
  for (const [text, x, y, f] of LABELS) labels.add(makeLabel(text, px(x), (f + 6.3) * FT, pz(y)));
  return labels;
}

function makeLabel(text, x, y, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'); g.font = '600 64px system-ui, -apple-system, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 70);
  g.fillStyle = 'rgba(20,24,40,0.72)'; g.beginPath(); g.roundRect((512 - w) / 2, 14, w, 100, 50); g.fill();
  g.fillStyle = '#fff6e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
  s.scale.set(0.8, 0.2, 1); s.position.set(x, y, z); s.renderOrder = 7000; s.name = 'label:' + text;
  return s;
}
