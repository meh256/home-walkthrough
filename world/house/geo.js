// Geometry builder: collects pieces per material, maps textures in world space (so a 1.6 m plank texture is
// 1.6 m everywhere), merges each material into one mesh (few draw calls for the headset).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEX } from './textures.js';

const TEX_OF = { oak: 'oak', tile: 'tile', plaster: 'plaster', stucco: 'stucco', stone: 'stone', batten: 'batten', shingle: 'shingle',
  concrete: 'concrete', pavers: 'pavers', grass: 'grass', turf: 'turf', mulch: 'mulch', asphalt: 'asphalt', deck: 'deck',
  trusses: 'trusses', lightwood: 'lightwood', rug: 'rug', backsplash: 'backsplash', neighbour: 'stucco', charcoal: 'concrete', sitewall: 'stucco', garageStucco: 'stucco', aduStucco: 'stucco' };

const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export function worldUV(geo, size) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1); _c.fromBufferAttribute(p, i + 2);
    _n.subVectors(_c, _b).cross(_a.clone().sub(_b)).normalize();
    const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k);
      let u, v;
      if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
      uv[(i + k) * 2] = u / size; uv[(i + k) * 2 + 1] = v / size;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export class Builder {
  constructor(M) { this.M = M; this.parts = new Map(); }
  add(mat, geo) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return g;
  }
  box(mat, x0, y0, z0, x1, y1, z1) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; if (z1 < z0) [z0, z1] = [z1, z0];
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); this.add(mat, g);
  }
  boxR(mat, cx, cy, cz, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(cx, cy, cz); this.add(mat, g);
  }
  cyl(mat, cx, cy, cz, r0, r1, h, seg = 12) { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(cx, cy + h / 2, cz); this.add(mat, g); }
  blob(mat, cx, cy, cz, r, sy = 1, detail = 1) { const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, sy, 1); g.translate(cx, cy, cz); this.add(mat, g); }
  // one-sided quad a,b,c,d (counter-clockwise when seen from the front)
  quad(mat, a, b, c, d) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.computeVertexNormals(); this.add(mat, g);
  }
  tri(mat, a, b, c) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
    g.computeVertexNormals(); this.add(mat, g);
  }
  // horizontal polygon (array of [x,z]) at height y, facing up (or down)
  flat(mat, pts, y, down = false) {
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const pos = [];
    for (const t of tris) {
      const idx = down ? [t[0], t[1], t[2]] : [t[0], t[2], t[1]];
      for (const i of idx) pos.push(contour[i].x, y, contour[i].y);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    this.add(mat, g);
  }
  rect(mat, x0, z0, x1, z1, y, down = false) { this.flat(mat, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, down); }
  build(parent, { shadows = true } = {}) {
    const meshes = [];
    for (const [name, geos] of this.parts) {
      const mat = this.M[name];
      if (!mat) { console.warn('[house] no material', name); continue; }
      const g = mergeGeometries(geos, false);
      if (!g) continue;
      if (TEX_OF[name]) worldUV(g, TEX[TEX_OF[name]].size);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = 'house-' + name;
      m.castShadow = shadows && !mat.transparent; m.receiveShadow = shadows && !(mat instanceof THREE.MeshBasicMaterial);
      m.matrixAutoUpdate = false; m.updateMatrix();
      parent.add(m); meshes.push(m);
    }
    this.parts.clear();
    return meshes;
  }
}
