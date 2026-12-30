// world/house.js (v2) — builds the remodelled house from data/model.json, which tools/build_model.py merges from
// the measured drawing specs in data/spec/ (plans, elevations, roof + site, look). Provides the services the
// player needs: terrain (level-aware floor height), colliders, sky.
// Plan coordinates are "floor-1 sheet points" (18 pt = 1 ft; +x street, +y west side); heights are feet above the
// first floor. World metres: X = (x - 1696.4) pt, Z = (y - 783) pt, Y = feet * 0.3048.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeTextures, makeMaterials } from './house/textures.js';
import { Builder } from './house/geo.js';
import { buildInterior } from './house/interior.js';
import { buildSite } from './house/site.js';

export const FT = 0.3048, PT = FT / 18, X0 = 1696.4, Y0 = 783;
export const px = (x) => (x - X0) * PT, pz = (y) => (y - Y0) * PT;
export const sx = (X) => X / PT + X0, sy = (Z) => Z / PT + Y0;          // world -> sheet
export const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };

export async function init(ctx) {
  const { scene, renderer, params, rig } = ctx;
  const model = await (await fetch('./data/model.json')).json();
  makeTextures();
  const M = makeMaterials();
  const shadows = params.get('shadows') !== '0';
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const root = new THREE.Group(); root.name = 'house'; scene.add(root);
  const B = new Builder(M);
  const L = model.levels;                                 // ceil1 8.156, f2 8.861, ceil2 17.87, door_head 6.667
  const P = (x, y, h) => [px(x), h * FT, pz(y)];

  // a quad / triangle oriented so its normal points along n (world vector)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  function face(mat, pts, n) {
    _a.fromArray(pts[0]); _b.fromArray(pts[1]).sub(_a); _c.fromArray(pts[2]).sub(_a); _b.cross(_c);
    const flip = _b.x * n[0] + _b.y * n[1] + _b.z * n[2] < 0;
    const q = flip ? [...pts].reverse() : pts;
    if (q.length === 4) B.quad(mat, q[0], q[1], q[2], q[3]); else B.tri(mat, q[0], q[1], q[2]);
  }
  // horizontal (or sloped) polygon with optional holes; hfn(x, y) gives the height in feet
  function surface(mat, poly, hfn, up = true, holes = []) {
    const c = poly.map(([x, y]) => new THREE.Vector2(x, y)), hs = holes.map((h) => h.map(([x, y]) => new THREE.Vector2(x, y)));
    const all = [...poly, ...holes.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(c, hs)) face(mat, t.map((i) => P(all[i][0], all[i][1], hfn(all[i][0], all[i][1]))), [0, up ? 1 : -1, 0]);
  }
  // box given in sheet points + feet
  const box = (mat, x0, y0, x1, y1, h0, h1) => B.box(mat, px(x0), h0 * FT, pz(y0), px(x1), h1 * FT, pz(y1));

  // ───────── reference polygons ─────────
  const FP1 = [[360, 877], [360, 1081], [1696.4, 1083.6], [1696.5, 810.4], [1652.5, 810.4], [1652.5, 726.1], [1587.6, 726.1], [1587.6, 493.8], [1203.3, 493.5], [1203.3, 603.5], [426.5, 601.5], [426.5, 877]];
  const OUT2 = [[680.8, 601.9], [939, 601.9], [939, 492.4], [1472.7, 492.4], [1472.7, 701], [1436.8, 701], [1436.8, 877.2], [1472.7, 877.2], [1472.7, 1083.2], [680.8, 1083.2]];
  const VOID = model.void2, PLATE = model.plate2, CLX = model.ceiling_line_x;
  const inside1 = (x, y) => inPoly(FP1, x, y), inside2 = (x, y) => inPoly(OUT2, x, y);

  // ───────── roof height (feet) at a plan point, per roof level ─────────
  const planes = model.roof.planes;
  const planeH = (p, y) => p.ridge_h - (p.slope * Math.abs(y - p.ridge_y)) / 18;
  function roofH(level, x, y) { let h = null; for (const p of planes) if (p.level === level && inPoly(p.pts, x, y)) { const v = planeH(p, y); if (h === null || v > h) h = v; } return h; }
  const breaksX = new Set([CLX]), breaksY = new Set();
  for (const p of planes) { breaksY.add(p.ridge_y); for (const [x, y] of p.pts) { breaksX.add(x); breaksY.add(y); } }

  // ───────── walls ─────────
  const STONE = new Set(['X-front-living', 'X-porch-south', 'X-entry-door', 'X-entry-north']);
  const BATTEN = new Set(['EXT-STREET-N-BAY', 'EXT-STREET-S-BAY', 'EXT-STREET-JOG-N', 'EXT-STREET-JOG-S', 'EXT-BATH1-REAR']);
  const extMat = (level, id, x) => level === 1 ? (STONE.has(id) ? 'stone' : 'stucco')
    : (BATTEN.has(id) || (id === 'EXT-EAST' && x < 1212) || (id === 'EXT-WEST' && x > 1411)) ? 'batten' : 'stucco';
  const solids = { 1: [], 2: [] };                         // collision rects [X0, Z0, X1, Z1] in metres
  const addSolid = (level, x0, y0, x1, y1) => solids[level].push([px(Math.min(x0, x1)), pz(Math.min(y0, y1)), px(Math.max(x0, x1)), pz(Math.max(y0, y1))]);
  const openings = [];                                     // for windows / doors built after the walls

  function wallTop(level, w, x, y) {
    if (level === 1) { if (!w.ext || inside2(x, y)) return L.ceil1; const r = roofH(1, x, y); return r === null ? L.ceil1 + 0.2 : r - 0.04; }
    if (w.pony) return L.f2 + 3.5;
    if (w.box || /JOG/.test(w.id || '')) { const r = roofH(2, 1425, y); return r === null ? L.ceil2 : r - 0.04; }   // boxed-out bays: the flat inside face runs up to the vault
    if (w.ext || x > CLX) { const r = roofH(2, x, y); return r === null ? L.ceil2 : r - 0.04; }
    return L.ceil2;
  }
  function buildWall(level, F, w) {
    const r = w.rect, horiz = r[2] - r[0] >= r[3] - r[1];
    const [A0, A1, C0, C1] = horiz ? [r[0], r[2], r[1], r[3]] : [r[1], r[3], r[0], r[2]];
    const axis = horiz ? 'x' : 'y';
    const XY = (a, c) => (horiz ? [a, c] : [c, a]);
    const mine = (o) => o.axis === axis && o.cross > C0 - 5 && o.cross < C1 + 5 && o.a1 > A0 + 1 && o.a0 < A1 - 1;
    const ops = [...F.windows.filter(mine).map((o) => ({ ...o, win: true })), ...F.doors.filter(mine)];
    const cuts = new Set([A0, A1]);
    for (const o of ops) { cuts.add(Math.max(A0, o.a0)); cuts.add(Math.min(A1, o.a1)); }
    for (const b of horiz ? breaksX : breaksY) if (b > A0 + 1 && b < A1 - 1) cuts.add(b);
    const cs = [...cuts].sort((p, q) => p - q);
    const floorH = level === 1 ? 0 : L.f2, base = level === 1 ? (w.ext ? -2.6 : 0) : L.ceil1;
    const cm = (C0 + C1) / 2, nA = horiz ? [1, 0, 0] : [0, 0, 1], nC = horiz ? [0, 0, 1] : [1, 0, 0];
    const neg = (v) => v.map((k) => -k);
    const insideL = level === 1 ? inside1 : inside2;
    function piece(s, e, h0, hs, he, capS, capE, under) {
      if (hs - h0 < 0.02 && he - h0 < 0.02) return;
      const am = (s + e) / 2, [mx, my] = XY(am, cm);
      const m0 = insideL(...XY(am, C0 - 6)) ? 'plaster' : extMat(level, w.id, mx), m1 = insideL(...XY(am, C1 + 6)) ? 'plaster' : extMat(level, w.id, mx);
      const p = (a, c, h) => P(...XY(a, c), h);
      face(m0, [p(s, C0, h0), p(e, C0, h0), p(e, C0, he), p(s, C0, hs)], neg(nC));
      face(m1, [p(s, C1, h0), p(e, C1, h0), p(e, C1, he), p(s, C1, hs)], nC);
      face(w.pony ? 'trim' : m0, [p(s, C0, hs), p(e, C0, he), p(e, C1, he), p(s, C1, hs)], [0, 1, 0]);
      const mEnd = m0 === 'plaster' && m1 === 'plaster' ? 'plaster' : (m0 !== 'plaster' ? m0 : m1);
      if (capS) face(mEnd, [p(s, C0, h0), p(s, C1, h0), p(s, C1, hs), p(s, C0, hs)], neg(nA));
      if (capE) face(mEnd, [p(e, C0, h0), p(e, C1, h0), p(e, C1, he), p(e, C0, he)], nA);
      if (under) face(mEnd, [p(s, C0, h0), p(e, C0, h0), p(e, C1, h0), p(s, C1, h0)], [0, -1, 0]);
    }
    let solidFrom = null;
    const flush = (to) => { if (solidFrom !== null) { addSolid(level, ...XY(solidFrom, C0), ...XY(to, C1)); solidFrom = null; } };
    for (let i = 0; i < cs.length - 1; i++) {
      const s = cs[i], e = cs[i + 1]; if (e - s < 0.3) continue;
      const am = (s + e) / 2, o = ops.find((q) => am > q.a0 && am < q.a1);
      const ts = wallTop(level, w, ...XY(s + 0.2, cm)), te = wallTop(level, w, ...XY(e - 0.2, cm));
      const isEndS = i === 0, isEndE = i === cs.length - 2;
      if (!o) { piece(s, e, base, ts, te, isEndS || !!ops.find((q) => Math.abs(q.a1 - s) < 0.2), isEndE || !!ops.find((q) => Math.abs(q.a0 - e) < 0.2)); if (solidFrom === null) solidFrom = s; continue; }
      if (o.win) { piece(s, e, base, o.sill, o.sill); piece(s, e, o.head, ts, te, false, false, true); if (solidFrom === null) solidFrom = s; continue; }
      const head = floorH + L.door_head;
      if (o.kind !== 'open') piece(s, e, head, ts, te, false, false, true);
      if (base < floorH - 0.01) piece(s, e, base, floorH, floorH);                 // wall below the threshold
      if (o.kind === 'sliding') { if (solidFrom === null) solidFrom = s; } else flush(s);
    }
    flush(A1);
    for (const o of ops) if (!openings.includes(o)) { o.level = level; o.wall = { horiz, C0, C1, id: w.id }; openings.push(o); }
  }
  model.floors.forEach((F, i) => F.walls.forEach((w) => buildWall(i + 1, F, w)));
  // gable infill above the entry roof: the stucco face of the mid gable, set back behind the stone gable
  { const x0 = 1580, x1 = 1587.6; for (const [s, e] of [[735.8, 773.6], [773.6, 905.1]]) {
      const lo = (y) => Math.max(L.ceil1, roofH(1, 1600, y) ?? L.ceil1), hi = (y) => planeH(planes.find((p) => p.id === 'F1'), y) - 0.04;
      const q = (x, y, h) => P(x, y, h);
      face('stucco', [q(x1, s, lo(s + 0.1)), q(x1, e, lo(e - 0.1)), q(x1, e, hi(e)), q(x1, s, hi(s))], [1, 0, 0]);
      face('plaster', [q(x0, s, L.ceil1), q(x0, e, L.ceil1), q(x0, e, hi(e)), q(x0, s, hi(s))], [-1, 0, 0]); } }
  // the drop from the flat upstairs ceiling to the vault, along the CEILING LINE ABV.
  { const hi = (y) => (roofH(2, CLX + 2, y) ?? L.ceil2) - 0.04; for (const [s, e] of [[608, 788.7], [788.7, 1072.9]]) face('plaster', [P(CLX, s, L.ceil2), P(CLX, e, L.ceil2), P(CLX, e, hi(e)), P(CLX, s, hi(s))], [1, 0, 0]); }

  // ───────── windows + doors ─────────
  const doorsAnim = [];
  for (const o of openings) {
    const { horiz, C0, C1 } = o.wall, XY = (a, c) => (horiz ? [a, c] : [c, a]), cm = (C0 + C1) / 2, am = (o.a0 + o.a1) / 2;
    const insideL = o.level === 1 ? inside1 : inside2;
    const out0 = !insideL(...XY(am, C0 - 6)), out1 = !insideL(...XY(am, C1 + 6));
    // b(mat, a0, a1, c0, c1, h0, h1): box in wall coordinates
    const b = (mat, a0, a1, c0, c1, h0, h1) => { const [x0, y0] = XY(a0, c0), [x1, y1] = XY(a1, c1); box(mat, x0, y0, x1, y1, h0, h1); };
    if (o.win) {
      const ext = out0 !== out1, s = out0 ? 1 : -1;                        // s: +1 when the outside is on the C0 side
      const fc = ext ? (out0 ? C0 + 3.5 : C1 - 3.5) : cm;                 // frame plane: ~2" in from the outside face
      const F = 1.9, D = 2.2;                                             // frame face width / depth (pt): ~1 1/4" x 1 1/2"
      const fa = 1.9 / 18;                                                // frame width in feet
      b('frame', o.a0, o.a1, fc - D, fc + D, o.sill, o.sill + fa); b('frame', o.a0, o.a1, fc - D, fc + D, o.head - fa, o.head);
      b('frame', o.a0, o.a0 + F, fc - D, fc + D, o.sill, o.head); b('frame', o.a1 - F, o.a1, fc - D, fc + D, o.sill, o.head);
      const [cols, rows] = o.lites, mw = 0.55, mh = 0.55 / 18;
      for (let i = 1; i < cols; i++) { const a = o.a0 + ((o.a1 - o.a0) * i) / cols; b('frame', a - mw, a + mw, fc - 1.2, fc + 1.2, o.sill, o.head); }
      for (let j = 1; j < rows; j++) { const h = o.sill + ((o.head - o.sill) * j) / rows; b('frame', o.a0, o.a1, fc - 1.2, fc + 1.2, h - mh, h + mh); }
      b('glass', o.a0 + F, o.a1 - F, fc - 0.25, fc + 0.25, o.sill + fa, o.head - fa);
      if (ext) { // exterior sill + head trim, interior stool
        const oc = out0 ? C0 : C1; b('sill', o.a0 - 1.5, o.a1 + 1.5, Math.min(oc, oc - s * 1.6), Math.max(oc, oc - s * 1.6), o.sill - 0.17, o.sill);
        const ic = out0 ? C1 : C0; b('trim', o.a0 - 1, o.a1 + 1, Math.min(ic, ic + s * 1.4), Math.max(ic, ic + s * 1.4), o.sill - 0.08, o.sill + 0.02);
      }
      continue;
    }
    const fl = o.level === 1 ? 0 : L.f2, head = fl + L.door_head, w = o.a1 - o.a0;
    if (o.kind === 'open') continue;
    // casing
    b('trim', o.a0 - 2.2, o.a0, C0 - 0.6, C1 + 0.6, fl, head + 0.18); b('trim', o.a1, o.a1 + 2.2, C0 - 0.6, C1 + 0.6, fl, head + 0.18); b('trim', o.a0 - 2.2, o.a1 + 2.2, C0 - 0.6, C1 + 0.6, head, head + 0.18);
    if (o.kind === 'pocket') { b('door', o.a1 - 6, o.a1, cm - 0.8, cm + 0.8, fl, head); continue; }
    if (o.kind === 'sliding') { const n = Math.max(2, Math.round(w / 55)); for (let i = 0; i < n; i++) { const off = (i % 2 ? 1 : -1) * 0.9; b('door', o.a0 + (w * i) / n, o.a0 + (w * (i + 1)) / n + (i < n - 1 ? 1 : 0), cm + off - 0.7, cm + off + 0.7, fl, head); } continue; }
    // swing leaves (drawn open), hinge + swing direction from the plan
    const sgn = o.swing ? (o.swing[0] === '+' ? 1 : -1) : 1;                // which side of the wall the leaf swings to
    const hingeA = (o.hinge ? (horiz ? o.hinge[0] : o.hinge[1]) : o.a0), atA0 = Math.abs(hingeA - o.a0) <= Math.abs(hingeA - o.a1);
    const leaf = (hA, dir, width, mat, glazed, group) => {                 // hA: hinge along-position, dir: +1 leaf closes toward +along
      const g = new THREE.Group(); const [hx, hy] = XY(hA, sgn > 0 ? C1 : C0); g.position.set(px(hx), fl * FT, pz(hy));
      const W = width * PT, H = (head - fl) * FT, T = 0.045;
      const mk = (m, x0, y0, x1, y1, t = T) => { const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, t); geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); const me = new THREE.Mesh(geo, M[m]); me.castShadow = !M[m].transparent; me.receiveShadow = true; g.add(me); };
      if (glazed === 'front') { // oak door: 3x3 lites over two vertical panels (A.101, renders)
        const st = 0.115, top = H - 0.115, mid = H * 0.5, gl = W - 2 * st;
        mk(mat, 0, 0, st, H); mk(mat, W - st, 0, W, H); mk(mat, st, top, W - st, H); mk(mat, st, 0, W - st, 0.2); mk(mat, st, mid - 0.06, W - st, mid + 0.06);
        mk(mat, W / 2 - 0.05, 0.2, W / 2 + 0.05, mid - 0.06); mk(mat, st, 0.2, W / 2 - 0.05, mid - 0.06, 0.025); mk(mat, W / 2 + 0.05, 0.2, W - st, mid - 0.06, 0.025);
        for (let i = 1; i < 3; i++) { mk(mat, st + (gl * i) / 3 - 0.012, mid + 0.06, st + (gl * i) / 3 + 0.012, top); mk(mat, st, mid + 0.06 + ((top - mid - 0.06) * i) / 3 - 0.012, W - st, mid + 0.06 + ((top - mid - 0.06) * i) / 3 + 0.012); }
        mk('glass', st, mid + 0.06, W - st, top, 0.008); mk('black', W - 0.09, 0.86, W - 0.03, 1.16, 0.07); mk('black', W - 0.2, 0.98, W - 0.05, 1.01, 0.11);
      } else if (glazed) { const st = 0.1; mk(mat, 0, 0, st, H); mk(mat, W - st, 0, W, H); mk(mat, st, H - st, W - st, H); mk(mat, st, 0, W - st, 0.22); mk('glass', st, 0.22, W - st, H - st, 0.008); }
      else { mk(mat, 0, 0, W, H); mk('black', W - 0.11, 0.95, W - 0.04, 0.98, 0.1); }
      // local +x of the leaf = along the closed direction; rotate into the wall frame, then open by `open` radians
      const closed = horiz ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      const turn = (horiz ? -1 : 1) * dir * sgn;                             // sign of rotation that opens toward the swing side
      g.userData = { closed, turn, open: 0 }; g.rotation.y = closed; root.add(g); return g;
    };
    const setOpen = (g, a) => { g.userData.open = a; g.rotation.y = g.userData.closed + g.userData.turn * a; };
    if (o.tag === 'ND 01') { const g = leaf(atA0 ? o.a0 : o.a1, atA0 ? 1 : -1, w, 'oakDoor', 'front'); const [cx, cy] = XY(am, cm); doorsAnim.push({ g, x: px(cx), z: pz(cy), max: 1.5, setOpen }); }
    else if (o.kind === 'double') { for (const [h, d] of [[o.a0, 1], [o.a1, -1]]) { const g = leaf(h, d, w / 2, 'frame', true); const [cx, cy] = XY(am, cm); doorsAnim.push({ g, x: px(cx), z: pz(cy), max: 1.5, setOpen }); } }
    else setOpen(leaf(atA0 ? o.a0 : o.a1, atA0 ? 1 : -1, w, o.tag === 'D-07' ? 'frame' : 'door'), 1.48);
  }
  // doors that open as you walk up to them
  ctx.onUpdate((dt) => { for (const d of doorsAnim) { const near = Math.hypot(rig.position.x - d.x, rig.position.z - d.z) < 2.6 && rig.position.y < 1.5; const t = near ? d.max : 0, a = d.g.userData.open; if (Math.abs(a - t) > 0.002) d.setOpen(d.g, a + (t - a) * Math.min(1, dt * 4)); } });

  // ───────── floors, ceilings, slab ─────────
  const flat = (h) => () => h;
  surface('oak', FP1, flat(0.0), true);
  surface('ceiling', FP1, flat(L.ceil1), false, [VOID]);
  surface('oak', PLATE, flat(L.f2), true);
  surface('oak', [[1118.9, 871.2], [1181.9, 871.2], [1181.9, 889], [1118.9, 889]], flat(L.f2), true);                    // floor-level strip at the top of the stair
  const CEIL2 = [[681.7, 601.9], [939.3, 601.9], [939.3, 492.4], [1207.7, 492.4], [1207.7, 608], [CLX, 608], [CLX, 1072.9], [681.7, 1072.9]];
  surface('ceiling', CEIL2, flat(L.ceil2), false);
  for (const [F, i] of [[model.floors[0], 0], [model.floors[1], 1]]) for (const r of F.rooms) if (/bath|toilet|laundry/i.test(r.name) && !/closet/i.test(r.name)) surface('tile', r.poly, flat((i ? L.f2 : 0) + 0.012), true);
  // slab edge where the upstairs floor meets the void without a wall
  box('trim', 1178.5, 810.7, 1181.9, 871.2, L.ceil1, L.f2); box('trim', 1118.9, 886, 1181.9, 889, L.ceil1, L.f2);

  // ───────── roofs: shingle top, lining below (the vaulted great-room ceiling), fascia on free edges ─────────
  for (const p of planes) {
    const h = (x, y) => planeH(p, y);
    surface('shingle', p.pts, h, true); surface('ceiling', p.pts, (x, y) => h(x, y) - 0.42, false);
    for (let i = 0; i < p.pts.length; i++) {
      const [ax, ay] = p.pts[i], [bx, by] = p.pts[(i + 1) % p.pts.length], mx = (ax + bx) / 2, my = (ay + by) / 2;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len;
      const outside = (s) => !planes.some((q) => q.level === p.level && inPoly(q.pts, mx + nx * 3 * s, my + ny * 3 * s));
      const s = inPoly(p.pts, mx + nx * 2, my + ny * 2) ? -1 : 1;
      if (!outside(s)) continue;                                          // shared with another plane (ridge / step)
      const n = [nx * s, 0, ny * s];
      face('fascia', [P(ax, ay, h(ax, ay) - 0.5), P(bx, by, h(bx, by) - 0.5), P(bx, by, h(bx, by) + 0.02), P(ax, ay, h(ax, ay) + 0.02)], n);
      face('bronze', [P(ax, ay, h(ax, ay) - 0.06), P(bx, by, h(bx, by) - 0.06), P(bx, by, h(bx, by) + 0.04), P(ax, ay, h(ax, ay) + 0.04)].map((v) => [v[0] + n[0] * 0.012, v[1], v[2] + n[2] * 0.012]), n);
    }
  }
  // faux beams under the vault (A.03: four beams parallel to the street wall + a ridge beam)
  for (const bm of model.beams) {
    if (bm.id === 'RIDGE') { box('darkwood', bm.a[0], bm.a[1] - 4, 1427, bm.a[1] + 4, 23.88 - 1.15, 23.88 - 0.42); continue; }
    const x = bm.a[0];
    for (const [s, e] of [[Math.max(bm.a[1], 504), 788.7], [788.7, 1072.9]]) {
      const hs = (roofH(2, x, s + 1) ?? L.ceil2) - 0.44, he = (roofH(2, x, e - 1) ?? L.ceil2) - 0.44, d = 0.55;
      face('darkwood', [P(x - 3, s, hs - d), P(x - 3, e, he - d), P(x - 3, e, he), P(x - 3, s, hs)], [-1, 0, 0]);
      face('darkwood', [P(x + 3, s, hs - d), P(x + 3, e, he - d), P(x + 3, e, he), P(x + 3, s, hs)], [1, 0, 0]);
      face('darkwood', [P(x - 3, s, hs - d), P(x - 3, e, he - d), P(x + 3, e, he - d), P(x + 3, s, hs - d)], [0, -1, 0]);
    }
  }
  // chimney: stone shaft with a cast cap (A.101/A.102: top 22'-5")
  { const c = model.roof.chimney, bs = c.base_on_A02_f1, sh = c.shaft_f1;
    box('stone', bs[0][0], bs[0][1], bs[2][0], bs[2][1], -2.6, 9.6); box('stone', sh[0][0], sh[0][1], sh[2][0], sh[2][1], 9.6, c.top_ft_above_FF);
    box('sill', sh[0][0] - 3, sh[0][1] - 3, sh[2][0] + 3, sh[2][1] + 3, c.top_ft_above_FF, c.top_ft_above_FF + 0.4); box('black', sh[0][0] + 5, sh[0][1] + 5, sh[2][0] - 5, sh[2][1] - 5, c.top_ft_above_FF + 0.4, c.cap_top_ft_above_FF + 0.3);
    addSolid(1, bs[0][0], bs[0][1], bs[2][0], bs[2][1]); }

  // ───────── stair: 7 + 7 risers, floating oak treads, black stringers, baluster guards ─────────
  const ST = model.stair, RISE = L.f2 / 14, lx = ST.lower_x, ux = ST.upper_x, td = ST.tread, yL = ST.landing[1];
  for (let k = 0; k < 6; k++) box('oak', lx[0] + 2, ST.y0 + k * td - 1, lx[1], ST.y0 + (k + 1) * td, (k + 1) * RISE - 0.15, (k + 1) * RISE);
  box('oak', ST.landing[0], yL, ST.landing[2], ST.landing[3], 7 * RISE - 0.2, 7 * RISE);
  for (let k = 0; k < 6; k++) box('oak', ux[0], yL - (k + 1) * td, ux[1], yL - k * td + 1, (8 + k) * RISE - 0.15, (8 + k) * RISE);
  const slopeBar = (mat, x, y0, h0, y1, h1, w, d) => { const len = Math.hypot((y1 - y0) / 18, h1 - h0) * FT, g = new THREE.BoxGeometry(w, d, len); g.rotateX(-Math.atan2((h1 - h0) * FT, (y1 - y0) * PT)); g.translate(px(x), ((h0 + h1) / 2) * FT, pz((y0 + y1) / 2)); B.add(mat, g); };
  for (const x of [lx[0] + 3, lx[1] - 1.5]) slopeBar('black', x, ST.y0, RISE * 0.3, yL, 7 * RISE - 0.5, 0.04, 0.24);
  for (const x of [ux[0] + 1.5, ux[1] - 1.5]) slopeBar('black', x, yL, 7 * RISE - 0.5, ST.y0, 14 * RISE - 0.5, 0.04, 0.24);
  function guard(level, ax, ay, ah, bx, by, bh, solid = true) {          // vertical balusters + oak-capped black rail, 3'-6" high
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / 7));
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, h = ah + (bh - ah) * t; box('black', x - 0.35, y - 0.35, x + 0.35, y + 0.35, h, h + 3.4); }
    const L3 = Math.hypot(len / 18, bh - ah) * FT, g = new THREE.BoxGeometry(0.05, 0.04, L3), horizRun = Math.abs(bx - ax) > Math.abs(by - ay);
    g.rotateX(-Math.atan2((bh - ah) * FT, len * PT)); if (horizRun) g.rotateY((bx > ax ? 1 : -1) * Math.PI / 2); else if (by < ay) g.rotateY(Math.PI);
    g.translate(px((ax + bx) / 2), ((ah + bh) / 2 + 3.45) * FT, pz((ay + by) / 2)); B.add('black', g);
    if (solid) addSolid(level, Math.min(ax, bx) - 2, Math.min(ay, by) - 2, Math.max(ax, bx) + 2, Math.max(ay, by) + 2);
  }
  guard(1, lx[1], ST.y0, RISE, lx[1], yL, 7 * RISE);                       // open (living-room) side of the lower flight
  guard(1, lx[1], yL, 7 * RISE, lx[1], ST.landing[3] - 2, 7 * RISE);
  guard(1, 1187.7, yL, 7 * RISE, 1187.7, ST.y0, 14 * RISE, false);         // between the flights
  addSolid(1, 1181.9, ST.y0, 1193.7, yL); addSolid(2, 1181.9, ST.y0 - 18, 1193.7, yL);
  guard(2, 1181.9, 810.7, L.f2, 1181.9, 871.2, L.f2);                      // hall edge over the great room
  addSolid(1, ux[0], 871.5, ux[1] + 12, ST.y0 + 2);                        // can't walk under the top of the upper flight
  addSolid(2, 1212.5, 603.5, 1217, 810.7); addSolid(2, 1181.9, 805.8, 1212.5, 810.7);

  // ───────── fixtures + furniture, then the site ─────────
  const labels = buildInterior(B, M, { px, pz, P, box, face, surface, model, L, root, addSolid, FT, PT });
  const site = buildSite(B, M, { px, pz, P, box, face, surface, model, L, root, addSolid, FT, PT, planeH, roofH, guard });
  const meshes = B.build(root, { shadows });
  root.traverse((o) => { if (o.isMesh) { o.castShadow = shadows && !o.material.transparent; o.receiveShadow = shadows; } });
  ctx.log(`house v2: ${meshes.length} merged meshes, ${openings.filter((o) => o.win).length} windows, ${openings.filter((o) => !o.win).length} doors`);

  const sky = makeSky(ctx, M, shadows);

  // ───────── services: floor height + collisions ─────────
  const curLevel = () => (rig.position.y > 1.6 ? 2 : 1);
  const F2m = L.f2 * FT, stairPolyUp = [[ux[0], 871.2], [ux[1] + 6, 871.2], [ux[1] + 6, yL], [ux[0], yL]];
  function getHeight(X, Z) {
    const x = sx(X), y = sy(Z), level = curLevel(), ry = rig.position.y;
    if (x >= ST.landing[0] && x <= ST.landing[2] && y >= yL && y <= ST.landing[3] && inside1(x, y)) return 7 * RISE * FT;
    if (x >= lx[0] && x <= lx[1] && y >= ST.y0 && y < yL && ry < 7.5 * RISE * FT + 0.3) return Math.min(7, Math.max(0, (y - ST.y0) / td + 0.5)) * RISE * FT;
    if (inPoly(stairPolyUp, x, y) && ry > 5 * RISE * FT) return Math.min(14, 7 + Math.max(0, (yL - y) / td + 0.5)) * RISE * FT;
    if (level === 2 && (inPoly(PLATE, x, y) || inside2(x, y)) && !inPoly(VOID, x, y)) return F2m;
    if (inside1(x, y)) return 0;
    return site.ground(x, y);
  }
  function hits(X, Z, r = 0.25) {
    const list = solids[curLevel()];
    for (let i = 0; i < list.length; i++) { const s = list[i]; const cx = Math.max(s[0], Math.min(X, s[2])), cz = Math.max(s[1], Math.min(Z, s[3])); if ((X - cx) * (X - cx) + (Z - cz) * (Z - cz) < r * r) return true; }
    return false;
  }
  ctx.provide('terrain', { getHeight, bounds: { radius: 60 }, waterLevel: -99, spawn: { x: px(2190), z: pz(796), yaw: Math.PI / 2 } });
  ctx.provide('colliders', { hits });
  ctx.provide('house', { model, L, px, pz, FT, labels, root, sky });
  if (shadows) renderer.shadowMap.needsUpdate = true;
}

function makeSky(ctx, M, shadows) {
  const { scene, renderer } = ctx;
  const uni = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0. ? mix(mid, top, pow(min(h*1.6,1.),0.8)) : mix(mid, bot, min(-h*4.,1.)); gl_FragColor = vec4(c,1.); }',
  }));
  dome.name = 'sky'; dome.renderOrder = -10; scene.add(dome);
  const hemi = new THREE.HemisphereLight(0xe8f0ff, 0xc9b79a, 0.8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.castShadow = shadows; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 140;
  sun.target.position.set(-12, 0, 0); scene.add(sun, sun.target);
  let tod = 0.5;
  const PRE = {   // street = +x is the "south" face, +z is the west side
    day: { pos: [28, 40, 22], sun: 0xfff0d8, si: 2.4, hemi: 0.8, top: 0x4f8fd6, mid: 0xb4d2ee, bot: 0xd9e6ea, exp: 0.95, lamps: 0 },
    sunset: { pos: [8, 9, 40], sun: 0xffb070, si: 2.0, hemi: 0.55, top: 0x46518a, mid: 0xf2a36b, bot: 0xf6c99a, exp: 1.05, lamps: 0.7 },
    night: { pos: [-10, 30, -20], sun: 0x9fb4ff, si: 0.2, hemi: 0.16, top: 0x050a1c, mid: 0x15224a, bot: 0x1b2440, exp: 1.3, lamps: 1 },
    dawn: { pos: [12, 10, -40], sun: 0xffc9a0, si: 1.4, hemi: 0.55, top: 0x5a6fae, mid: 0xf0b8a0, bot: 0xf3d9c6, exp: 1.05, lamps: 0.3 },
  };
  function apply(p) {
    sun.position.set(...p.pos).add(sun.target.position); sun.color.setHex(p.sun); sun.intensity = p.si; hemi.intensity = p.hemi;
    uni.top.value.setHex(p.top); uni.mid.value.setHex(p.mid); uni.bot.value.setHex(p.bot); renderer.toneMappingExposure = p.exp;
    M.lamp.color.setRGB(1, 0.92, 0.78).multiplyScalar(0.5 + 0.5 * p.lamps); scene.environmentIntensity = 0.3 + 0.5 * (p.hemi / 0.8);
    if (shadows) renderer.shadowMap.needsUpdate = true;
  }
  apply(PRE.day);
  ctx.onUpdate(() => { ctx.camera.getWorldPosition(dome.position); });
  const api = { setTime(v) { tod = v; apply(v < 0.18 || v > 0.86 ? PRE.night : v < 0.34 ? PRE.dawn : v > 0.68 ? PRE.sunset : PRE.day); }, timeOfDay: () => tod };
  ctx.provide('sky', api);
  return api;
}
