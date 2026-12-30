// The lot and everything outside the walls, from data/spec/roof_site.json (A.02, A.05, C.1, A.103, survey) and
// the photo study (garage studio, ADU, side alley, backyard). Sheet points + feet above the first floor.
import * as THREE from 'three';
import { inPoly } from '../house.js';

export function buildSite(B, M, { px, pz, P, box, face, surface, model, L, addSolid, FT, PT, guard }) {
  const S = model.site, fy = S.front_yard, prop = S.property;
  const XA = prop.alley_PL_x_f1, XS = prop.street_PL_x_f1, YE = prop.east_PL_y_f1, YW = prop.west_PL_y_f1;   // -419.2, 2145.8, 402.7, 1163.5
  const G = { east: -1.04, west: -1.3, rear: -0.9, walk: -4.83, street: -5.3 };
  const flat = (h) => () => h;
  const rectOf = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const slab = (mat, poly, top, thick = 0.5) => { surface(mat, poly, flat(top), true); const n = poly.length; for (let i = 0; i < n; i++) { const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % n]; const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1; let nx = dy / len, ny = -dx / len; if (inPoly(poly, (ax + bx) / 2 + nx, (ay + by) / 2 + ny)) { nx = -nx; ny = -ny; } face(mat, [P(ax, ay, top - thick), P(bx, by, top - thick), P(bx, by, top), P(ax, ay, top)], [nx, 0, ny]); } };
  const shrub = (x, y, h, r = 0.4, mat = 'leaf') => B.blob(mat, px(x), h * FT + r * 0.55, pz(y), r, 0.8, 1);
  const tree = (x, y, h, ht = 3.2, r = 1.0, mat = 'olive') => { B.cyl('trunk', px(x), h * FT, pz(y), 0.06, 0.09, ht * 0.6); B.blob(mat, px(x), h * FT + ht * 0.72, pz(y), r, 0.72, 1); B.blob(mat, px(x) + r * 0.45, h * FT + ht * 0.62, pz(y) - r * 0.3, r * 0.7, 0.7, 1); };

  // ───────── ground: street, sidewalk, lot terraces, side and rear yards ─────────
  box('asphalt', XS + 190, -1500, XS + 720, 3000, -8, G.street); box('concrete', XS + 180, -1500, XS + 190, 3000, -8, G.street + 0.5);
  box('grass', XS + 108, -1500, XS + 180, 3000, -8, G.walk - 0.02); box('concrete', XS, -1500, XS + 108, 3000, -8, G.walk);
  box('concrete', XS + 720, -1500, XS + 730, 3000, -8, G.street + 0.5); box('concrete', XS + 730, -1500, XS + 840, 3000, -8, G.walk); box('grass', XS + 840, -1500, XS + 2400, 3000, -8, G.walk + 0.4);
  const terr = fy.lawn.terraces_on_A103;                                       // three front-yard levels (A.103)
  for (const t of terr) box('grass', t.x_f1[0], YE, t.x_f1[1], YW, -8, t.level.ft_rel_FF);
  for (let i = 1; i < terr.length; i++) box('corten', terr[i].x_f1[0] - 0.6, 860.5, terr[i].x_f1[0] + 0.6, YW - 10, terr[i].level.ft_rel_FF - 0.1, terr[i - 1].level.ft_rel_FF + 0.06);   // steel lawn edging
  box('pavers', 290, YE, 1587.6, 493.8, -8, G.east);                           // east side alley: poured pavers, black joints (photos)
  box('mulch', 360, 1083.6, 1696.4, YW, -8, G.west);                           // west side yard
  box('concrete', XA, YE, 426.5, YW, -8, G.rear);                              // rear yard paving
  box('asphalt', XA - 360, -1500, XA, 3000, -8, G.rear - 0.3);                 // alley
  box('grass', -1500, -1500, XS + 2400, YE - 10, -8.2, -1.6); box('grass', -1500, YW + 10, XS + 2400, 3000, -8.2, -1.6);
  { const t = S.rear_yard.lawn_between_adu_and_house_lot_ft.map(([lx, ly]) => [XS - 18 * lx, YE + 18 * ly]); surface('turf', t, flat(G.rear + 0.03), true);
    for (let x = 0; x < 380; x += 36) box('concrete', x, 760, x + 22, 800, G.rear, G.rear + 0.045); }

  // ───────── front yard (A.02 + site plan): patio, steps, fire-pit terrace, floating walk pads, planters ─────────
  const patio = fy.patio.outline_f1, pr = rectOf(patio), PATIO = fy.patio.level.ft_rel_FF;
  slab('charcoal', patio, PATIO, 1.4);
  const treadL = fy.patio_steps.tread_L_shape_f1, TREAD = fy.patio_steps.tread_level.ft_rel_FF, strip2 = fy.patio_steps.second_strip_f1;
  slab('charcoal', treadL, TREAD, 0.7); slab('charcoal', strip2, -0.9, 0.9);
  const fpt = fy.fire_pit_terrace, FPT = fpt.level.ft_rel_FF;
  surface('concrete', fpt.outline_f1, flat(FPT + 0.03), true);
  const fp = rectOf(fpt.fire_pit.body_f1), fb = rectOf(fpt.fire_pit.burner_f1);
  box('concrete', fp[0], fp[1], fp[2], fp[3], FPT, FPT + 1.4); box('lava', fb[0], fb[1], fb[2], fb[3], FPT + 1.4, FPT + 1.5); box('flame', fb[0] + 8, (fb[1] + fb[3]) / 2 - 14, fb[2] - 8, (fb[1] + fb[3]) / 2 + 14, FPT + 1.5, FPT + 1.85);
  addSolid(1, fp[0], fp[1], fp[2], fp[3]);
  for (const [x, y] of fpt.stools.centres_f1) { B.cyl('charcoal', px(x), FPT * FT, pz(y), 0.27, 0.3, 1.45 * FT, 18); addSolid(1, x - 14, y - 14, x + 14, y + 14); }
  const slabs = fy.walk.slabs.map((s) => ({ poly: s.pts_f1, h: s.level.in_rel_FF / 12 }));
  for (const s of [...slabs].reverse()) slab('concrete', s.poly, s.h, 0.55);  // 6" floating pads with a shadow reveal
  for (const p of fy.planters) { const r = rectOf(p.pts_f1), ri = rectOf(p.inner_f1), top = p.top.ft_rel_FF;
    box('charcoal', r[0], r[1], r[2], ri[1], -6, top); box('charcoal', r[0], ri[3], r[2], r[3], -6, top); box('charcoal', r[0], ri[1], ri[0], ri[3], -6, top); box('charcoal', ri[2], ri[1], r[2], ri[3], -6, top);
    box('mulch', ri[0], ri[1], ri[2], ri[3], -6, top - 0.15); addSolid(1, r[0], r[1], r[2], r[3]);
    const n = Math.max(1, Math.round((r[2] - r[0]) / 34)); for (let i = 0; i < n; i++) shrub(r[0] + ((i + 0.5) * (r[2] - r[0])) / n, (r[1] + r[3]) / 2, top - 0.1, 0.3, i % 2 ? 'leaf' : 'olive'); }
  for (const w of fy.site_walls) { const r = rectOf(w.pts_f1); box('sitewall', r[0], r[1], r[2], r[3], -6, w.top.ft_rel_FF); addSolid(1, r[0], r[1], r[2], r[3]); }
  const beds = fy.planting_beds; for (const k of ['north_bed_f1', 'east_bed_f1', 'street_strip_f1']) { const r = rectOf(beds[k]); box('mulch', r[0], r[1], r[2], r[3], -6, (k === 'street_strip_f1' ? -2.96 : FPT) + 0.05); }
  for (const h of fy.hedges) { const tall = h.where.includes('east PL'), under = h.where.includes('NW 01'); if (h.where.includes('planter')) continue;
    const base = under ? -1.75 : h.x_f1[0] > 1950 ? FPT : FPT; const r = tall ? 0.55 : 0.42;
    if (tall) { box('leafDark', h.x_f1[0], h.y_f1[0] + 8, h.x_f1[1], h.y_f1[1], base, base + 6.2); addSolid(1, h.x_f1[0], h.y_f1[0], h.x_f1[1], h.y_f1[1]); }
    const alongX = h.x_f1[1] - h.x_f1[0] > h.y_f1[1] - h.y_f1[0], len = alongX ? h.x_f1[1] - h.x_f1[0] : h.y_f1[1] - h.y_f1[0], n = Math.round(len / 30);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; shrub(alongX ? h.x_f1[0] + len * t : (h.x_f1[0] + h.x_f1[1]) / 2, alongX ? (h.y_f1[0] + h.y_f1[1]) / 2 : h.y_f1[0] + len * t, base + (tall ? 5.6 : 0), r, tall ? 'leafDark' : (i % 3 ? 'leaf' : 'olive')); } }
  tree(1880, 1040, -1.75, 3.6, 1.25, 'olive'); for (const [x, y, h] of [[1760, 900, -1.75], [1960, 980, -2.36], [2080, 1040, -2.96], [2100, 600, -2.96], [2060, 480, -2.96]]) shrub(x, y, h, 0.38, 'leaf');

  // property and street walls
  const wallH = (x) => (x < 1362 ? 4.9 : x < 1700 ? 4.2 : x < 2012 ? 2.6 : -1.6);
  for (const y of [[YE, YE + 9.8], [YW - 9.8, YW]]) for (const [x0, x1] of [[XA, 1362], [1362, 1700], [1700, 2012], [2012, XS]]) { box('sitewall', x0, y[0], x1, y[1], -6, wallH(x0)); addSolid(1, x0, y[0], x1, y[1]); }
  for (const w of model.site_walls) if (w.id.startsWith('S-front')) { box('sitewall', w.rect[0], w.rect[1], w.rect[2], w.rect[3], -6, -2.3); addSolid(1, w.rect[0], w.rect[1], w.rect[2], w.rect[3]); }
  box('sitewall', XA - 6, 760, XA, YW, -6, 5.2); addSolid(1, XA - 6, 760, XA, YW);     // rear wall; the driveway gate is beside the garage
  for (let y = YE + 12; y < 420; y += 3) box('gate', XA - 4, y, XA - 2, y + 2, G.rear, 5.0);
  // east side-yard double gate (A.02, A.101)
  { const g = S.side_yards.east.gate, x = g.hinge_x_f1; box('white', x, YE + 10, x + 2.5, 493.5, G.east + 0.2, G.east + 5.6); addSolid(1, x, YE, x + 2.5, 493.8); box('sitewall', 1435.4, YE, 1453.4, YE + 18, -6, 5.6); }

  // ───────── pergola (A.05 + A.101): 6x6 posts, double beam, 9 rafters ─────────
  { const pg = model.roof.pergola, top = 8.17;
    for (const p of pg.posts_f1) { const r = rectOf(p); box('cedar', r[0], r[1], r[2], r[3], PATIO, top - 0.66); addSolid(1, r[0], r[1], r[2], r[3]); }
    for (const [a, b] of pg.beam.x_pairs_f1) box('cedar', a, pg.beam.y_from, b, pg.beam.y_to, top - 0.66, top);
    box('cedar', pg.ledger.x_f1[0], pg.ledger.y_from, pg.ledger.x_f1[1], pg.ledger.y_to, top - 0.5, top);
    for (const y of pg.rafters.y_centres_f1) box('cedar', pg.rafters.x_from + 3, y - 1.5, pg.rafters.x_to + 10, y + 1.5, top, top + 0.5); }
  // entry portico: two stone piers and a flat cast cap, the door landing, three 7" risers down (A.101 south)
  for (const p of fy.patio.piers_at_entry_side_f1) { const r = rectOf(p); box('stone', r[0] - 3, r[1] - 3, r[2] + 3, r[3] + 3, -6, 7.75); addSolid(1, r[0] - 3, r[1] - 3, r[2] + 3, r[3] + 3); }
  box('sill', 1650, 722, 1702, 739, 7.75, 8.3); box('sill', 1689, 722, 1702, 812, 7.75, 8.3);
  box('stone', 1689, 800, 1699, 812, -6, 7.75);
  box('coir', 1656, 757, 1682, 789, -0.6, -0.57);
  // sconces (renders): either side of NW 01 and on the patio wall
  for (const [x, y, ax] of [[1697.2, 872, 'x'], [1697.2, 1021, 'x'], [1588.4, 700, 'x']]) { box('black', x, y - 2.6, x + 3.2, y + 2.6, 5.2, 6.3); box('lamp', x + 0.6, y - 1.8, x + 3.4, y + 1.8, 5.35, 6.1); }
  // patio guard on the side-yard edge, lounge set
  guard(1, pr[0], fy.patio.guard_rail_north_edge_f1.y[0] + 2, PATIO, pr[2], fy.patio.guard_rail_north_edge_f1.y[0] + 2, PATIO);
  for (const y of [560, 650]) { box('fabricDark', 1600, y - 14, 1630, y + 14, PATIO + 0.3, PATIO + 1.35); box('fabricDark', 1596, y - 14, 1603, y + 14, PATIO + 1.35, PATIO + 2.5); box('cedar', 1598, y - 15, 1632, y + 15, PATIO, PATIO + 0.3); }
  box('cedar', 1650, 590, 1676, 622, PATIO, PATIO + 1.3);

  // ───────── covered deck off the dining room (A.02, A.102 east) ─────────
  { const d = S.side_yards.east.covered_deck, r = rectOf(d.platform_f1), st = rectOf(S.side_yards.east.deck_steps.tread_f1), po = rectOf(d.post_f1), DK = -0.06;
    box('deck', r[0], r[1], r[2], r[3], G.east, DK); box('deck', st[0], st[1], st[2], st[3], G.east, DK - 0.625);
    box('cedar', po[0], po[1], po[2], po[3], DK, L.ceil1); addSolid(1, po[0], po[1], po[2], po[3]);
    for (let h = 0.35; h < 3.5; h += 0.42) box('black', st[0], r[1], r[2] - 4, r[1] + 1.2, DK + h, DK + h + 0.2);   // horizontal-slat guard, 3'-6"
    for (let x = st[0]; x <= r[2] - 4; x += 54) box('black', x, r[1], x + 1.6, r[1] + 1.6, DK, DK + 3.5);
    addSolid(1, st[0], r[1] - 2, r[2], r[1] + 3);
    for (const x of [600, 760, 920, 1100, 1260]) { box('black', x, 598.2, x + 8, 601, 5.6, 6.9); }                   // lantern sconces on the alley wall (photos)
    for (const x of [470, 640, 810, 980, 1150, 1310]) { tree(x, YE + 26, G.east, 3.0, 0.7, 'leaf'); box('lamp', x - 3, YE + 12, x + 3, YE + 16, G.east, G.east + 0.25); } }

  // ───────── garage studio (existing, renovated; photos): glazed bifold to the yard, glass sectional door to the alley ─────────
  { const g = rectOf(S.garage.outline_f1), fl = -0.9, wt = 8.0, t = 7, ridge = 12.93, ym = (g[1] + g[3]) / 2;
    box('lightwood', g[0], g[1], g[2], g[3], -6, fl);
    const wall = (x0, y0, x1, y1, h0 = fl, h1 = wt) => { box('garageStucco', x0, y0, x1, y1, h0, h1); if (h0 === fl) addSolid(1, x0, y0, x1, y1); };
    wall(g[0], g[1], g[2], g[1] + t); wall(g[2] - t, g[1], g[2], g[3]);                                                // east wall, house-facing wall
    const b0 = XS - 18 * 119.72, b1 = XS - 18 * 107.47;                                                                // bifold opening on the yard (west) wall
    wall(g[0], g[3] - t, b0, g[3]); wall(b1, g[3] - t, g[2], g[3]); wall(b0, g[3] - t, b1, g[3], fl + 7.2, wt);
    for (let i = 0; i < 4; i++) { const x = b0 + 4 + i * 5, gm = new THREE.BoxGeometry(0.05, 7.0 * FT, 0.85); gm.rotateY(0.3 * (i % 2 ? 1 : -1)); gm.translate(px(x), (fl + 3.6) * FT, pz(g[3] + 16)); B.add('frame', gm); const gg = new THREE.BoxGeometry(0.012, 6.3 * FT, 0.7); gg.rotateY(0.3 * (i % 2 ? 1 : -1)); gg.translate(px(x), (fl + 3.6) * FT, pz(g[3] + 16)); B.add('glass', gg); }
    wall(g[0], g[1], g[0] + t, g[1] + 30); wall(g[0], g[3] - 30, g[0] + t, g[3]); wall(g[0], g[1] + 30, g[0] + t, g[3] - 30, fl + 7.2, wt);
    for (let k = 0; k <= 4; k++) { const y = g[1] + 30 + ((g[3] - g[1] - 60) * k) / 4; box('frame', g[0] + 1, y - 1, g[0] + 4, y + 1, fl, fl + 7.2); }
    for (let k = 1; k < 4; k++) box('frame', g[0] + 1, g[1] + 30, g[0] + 4, g[3] - 30, fl + k * 1.8 - 0.1, fl + k * 1.8 + 0.1);
    box('glass', g[0] + 2.2, g[1] + 30, g[0] + 2.8, g[3] - 30, fl, fl + 7.2); addSolid(1, g[0], g[1] + 30, g[0] + t, g[3] - 30);
    const rh = (y) => ridge - ((ridge - 8.44) * Math.abs(y - ym)) / ((g[3] - g[1]) / 2 + 12);
    for (const [ya, yb] of [[g[1] - 12, ym], [ym, g[3] + 12]]) { const poly = [[g[0] - 12, ya], [g[2] + 12, ya], [g[2] + 12, yb], [g[0] - 12, yb]]; surface('shingle', poly, (x, y) => rh(y), true); surface('trusses', poly, (x, y) => rh(y) - 0.3, false); }
    for (const x of [g[0], g[2] - t]) face('garageStucco', [P(x + t / 2, g[1], wt), P(x + t / 2, g[3], wt), P(x + t / 2, ym, ridge - 0.3)], [x === g[0] ? -1 : 1, 0, 0]);
    for (let x = g[0] + 30; x < g[2]; x += 44) box('woodRich', x, g[1], x + 3, g[3], wt - 0.15, wt + 0.25);
    box('darkwood', 60, 560, 200, 600, fl + 2.35, fl + 2.5); for (const [x, y] of [[64, 564], [196, 564], [64, 596], [196, 596]]) box('black', x - 1, y - 1, x + 1, y + 1, fl, fl + 2.35);
    for (const x of [85, 130, 175]) for (const y of [540, 620]) B.cyl('fabric', px(x), fl * FT, pz(y), 0.24, 0.24, 0.45, 12);
    for (const x of [20, 110, 200]) box('lamp', x, ym - 2, x + 10, ym + 2, wt + 2.6, wt + 2.75); }

  // ───────── ADU (existing, unchanged): grey stucco cottage with white French doors ─────────
  { const a = rectOf(S.adu.outline_f1), fl = -0.28, wt = 9.56, ridge = 14.39, t = 7, ym = (a[1] + a[3]) / 2, d0 = 925, d1 = 1000;
    box('oak', a[0], a[1], a[2], a[3], -6, fl);
    const wall = (x0, y0, x1, y1, h0 = fl, h1 = wt) => box('aduStucco', x0, y0, x1, y1, h0, h1);
    wall(a[0], a[1], a[2], a[1] + t); wall(a[0], a[3] - t, a[2], a[3]); wall(a[0], a[1], a[0] + t, a[3]);
    wall(a[2] - t, a[1], a[2], d0); wall(a[2] - t, d1, a[2], a[3]); wall(a[2] - t, d0, a[2], d1, fl + 8.2, wt);
    for (const y of [d0, (d0 + d1) / 2 - 1, d1 - 2]) box('white', a[2] - 5, y, a[2] - 1, y + 2, fl, fl + 8.2);
    box('white', a[2] - 5, d0, a[2] - 1, d1, fl + 6.7, fl + 6.9); box('white', a[2] - 5, d0, a[2] - 1, d1, fl + 8.0, fl + 8.2); box('white', a[2] - 5, d0, a[2] - 1, d1, fl, fl + 0.5);
    box('glass', a[2] - 3.3, d0, a[2] - 2.7, d1, fl + 0.5, fl + 8.0);
    for (const y of [880, 1040]) { box('white', a[2] - 0.5, y - 14, a[2] + 0.8, y + 14, 3.2, 6.6); box('glass', a[2] + 0.8, y - 12, a[2] + 1.1, y + 12, 3.4, 6.4); }
    const wx = S.adu.west_window_lot_x_ft.map((v) => XS - 18 * v); box('white', wx[1], a[3] - 0.5, wx[0], a[3] + 0.8, 3.59, 7.08); box('glass', wx[1] + 2, a[3] + 0.8, wx[0] - 2, a[3] + 1.1, 3.8, 6.9);
    addSolid(1, a[0], a[1], a[2], a[3]);
    const rh = (y) => ridge - ((ridge - wt) * Math.abs(y - ym)) / ((a[3] - a[1]) / 2);
    for (const [ya, yb] of [[a[1] - 16, ym], [ym, a[3] + 16]]) surface('shingle', [[a[0] - 18, ya], [a[2] + 18, ya], [a[2] + 18, yb], [a[0] - 18, yb]], (x, y) => rh(y), true);
    for (const x of [a[0] + 1, a[2] - 1]) face('aduStucco', [P(x, a[1], wt), P(x, a[3], wt), P(x, ym, ridge - 0.1)], [x < ym ? -1 : 1, 0, 0]);
    box('concrete', a[2], 892, a[2] + 56, 1034, -6, fl - 0.5);
    // backyard: umbrella, loungers, string-light posts (photos)
    B.cyl('darkwood', px(190), G.rear * FT, pz(960), 0.03, 0.03, 2.5); B.cyl('umbrella', px(190), G.rear * FT + 2.25, pz(960), 1.45, 0.06, 0.38, 16);
    for (const y of [925, 1000]) { box('cedar', 235, y - 11, 330, y + 11, G.rear, G.rear + 1.0); const gm = new THREE.BoxGeometry(0.75, 0.06, 0.62); gm.rotateZ(-0.9); gm.translate(px(240), (G.rear + 1.9) * FT, pz(y)); B.add('cedar', gm); }
    for (const [x, y] of [[400, YW - 16], [-40, YW - 16], [400, 780]]) { B.cyl('black', px(x), G.rear * FT, pz(y), 0.035, 0.035, 3.0); B.blob('lamp', px(x), G.rear * FT + 3.0, pz(y), 0.05, 1, 0); } }

  // ───────── street context: neighbours, across the street, palms ─────────
  const house = (x0, y0, x1, y1, base, h, mat = 'neighbour') => { box(mat, x0, y0, x1, y1, base - 3, base + h); const ym = (y0 + y1) / 2, ridge = base + h + ((y1 - y0) / 36) * 0.4; const rh = (y) => ridge - ((ridge - base - h) * Math.abs(y - ym)) / ((y1 - y0) / 2 + 14);
    for (const [ya, yb] of [[y0 - 14, ym], [ym, y1 + 14]]) surface('neighbourRoof', [[x0 - 14, ya], [x1 + 14, ya], [x1 + 14, yb], [x0 - 14, yb]], (x, y) => rh(y), true);
    for (const x of [x0, x1]) face(mat, [P(x, y0, base + h), P(x, y1, base + h), P(x, ym, ridge - 0.2)], [x === x0 ? -1 : 1, 0, 0]); addSolid(1, x0, y0, x1, y1); };
  house(700, YE - 660, 1660, YE - 90, -1.6, 10); house(520, YW + 90, 1640, YW + 640, -1.6, 19);
  for (let y = -900; y < 2400; y += 760) house(XS + 1000, y, XS + 1700, y + 600, G.walk + 0.4, (y / 760) % 2 ? 19 : 10.5);
  for (const y of [120, 1420]) { for (let i = 0; i < 8; i++) B.cyl('palmTrunk', px(XS + 144) + Math.sin(i * 0.3) * 0.04 * i, G.walk * FT + i * 1.1, pz(y), 0.2 - i * 0.008, 0.19 - i * 0.008, 1.12, 8);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; B.boxR('leafDark', px(XS + 144) + Math.cos(a), G.walk * FT + 8.5, pz(y) + Math.sin(a), 2.2, 0.05, 0.4, -a, 0, -0.35); } }

  // ───────── ground height (feet) for walking outside the house ─────────
  const dk = rectOf(S.side_yards.east.covered_deck.platform_f1), dst = rectOf(S.side_yards.east.deck_steps.tread_f1), gr = rectOf(S.garage.outline_f1), ad = rectOf(S.adu.outline_f1), s2 = rectOf(strip2);
  const inR = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
  function ground(x, y) {
    let h;
    if (inR(dk, x, y)) h = -0.06; else if (inR(dst, x, y)) h = -0.68;
    else if (inR(gr, x, y)) h = -0.9; else if (inR(ad, x, y)) h = -0.28;
    else if (x > XS + 190 && x < XS + 720) h = G.street; else if (x >= XS) h = x < XS + 840 ? G.walk : G.walk + 0.4;
    else if (y < YE || y > YW) h = -1.6;
    else if (x >= 1587.6) {
      let best = null; for (const s of slabs) if (inPoly(s.poly, x, y) && (best === null || s.h > best)) best = s.h;
      if (inR(pr, x, y)) h = PATIO; else if (best !== null) h = best; else if (inPoly(treadL, x, y)) h = TREAD; else if (inR(s2, x, y)) h = -0.9;
      else if (inPoly(fpt.outline_f1, x, y)) h = FPT; else if (x < 1696.4) h = y < 783 ? FPT : G.west;
      else { h = terr[terr.length - 1].level.ft_rel_FF; for (const t of terr) if (x >= t.x_f1[0] && x < t.x_f1[1]) h = t.level.ft_rel_FF; }
    } else if (y < 620 && x >= 290) h = G.east; else if (y > 1070 && x >= 360) h = G.west; else h = G.rear;
    return h * FT;
  }
  return { ground };
}
