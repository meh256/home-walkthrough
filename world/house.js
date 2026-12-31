// world/house.js — loads the packed, light-baked house and provides the services the rest of the app uses:
// terrain (walk height), colliders, sky (light presets), house (data, sections, exposure), pathfinding.
import { MATS } from './materials.js';
import * as THREE from 'three';
import { HouseScene } from './scene.js';
import { PRESETS } from './presets.js';

const SECTIONS = { full: [], main: ['c1', 'r1', 'f2', 'c2', 'r2'], up: ['c2', 'r2'] };   // layers hidden in each overview
export async function init(ctx) {
  const { scene, renderer, params, rig, camera } = ctx;
  const lite = params.has('lite') ? params.get('lite') !== '0' : ['localhost', '127.0.0.1'].includes(location.hostname) && !!(await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false)); ctx.lite = lite;   // only the copy running on the headset itself; the public link always gets full quality. ?lite=1 / 0 forces it
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = lite ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const H = new HouseScene(renderer, { lite, onProgress: ctx.progress }); await H.load(); scene.add(H.root); const meta = H.meta;
  const name0 = PRESETS[params.get('light')] ? params.get('light') : 'golden';

  // ───────── sky dome (photographic sky, LDR with 4x headroom) ─────────
  const skyU = { map: { value: null }, vmax: { value: 0.56 }, scale: { value: 4 }, low: { value: new THREE.Color(0.3, 0.28, 0.25) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: skyU, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4( mat3( modelViewMatrix ) * position, 1. ); gl_Position = p.xyww; }',
    fragmentShader: 'uniform sampler2D map; uniform float vmax, scale; uniform vec3 low; varying vec3 vD; void main(){ vec3 d = normalize( vD ); float u = atan( d.z, d.x ) * .15915494 + .5, v = .5 - asin( clamp( d.y, -1., 1. ) ) * .31830989; vec3 c = pow( textureGrad( map, vec2( u, 1. - min( v, vmax - .012 ) / vmax ), vec2( dFdx( d.x ) * .16, 0. ), vec2( 0., dFdy( d.y ) * .3 ) ).rgb, vec3( 2.2 ) ) * scale; c = mix( c, low, smoothstep( .505, .56, v ) ); gl_FragColor = vec4( c, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  dome.renderOrder = -100; dome.frustumCulled = false; dome.name = 'sky'; dome.scale.setScalar(50); scene.add(dome);
  let cur = null, busy = null;
  async function setLight(name) {
    if (cur === name) return; if (busy) await busy; busy = (async () => { showAll(); const L = PRESETS[name], tex = await new Promise((ok, no) => new THREE.TextureLoader().load(`./assets/sky/${name}.jpg`, ok, undefined, no)); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
      await H.light(L, { bake: !!meta.light[name] }); skyU.map.value?.dispose(); skyU.map.value = tex; skyU.low.value.setRGB(0.20, 0.185, 0.165).multiplyScalar(L.name === 'evening' ? 0.3 : L.name === 'day' ? 2.2 : 1.5); cur = name; H.root.updateMatrixWorld(true); renderer.shadowMap.needsUpdate = true;
      const vis = Object.fromEntries(Object.entries(H.layers).map(([k, l]) => [k, l.visible])); for (const l of Object.values(H.layers)) l.visible = true; labels.visible = false; H.probes(scene); for (const [k, v] of Object.entries(vis)) H.layers[k].visible = v; labels.visible = labelsOn; ctx.dirty = 30; ctx.emit('light', name); })(); await busy; busy = null;
  }

  // ───────── walk surfaces and collisions ─────────
  const W = meta.walk, wb = new Int16Array(await new Response(new Blob([await (await fetch('./assets/house/walk.bin.gz')).arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), N = W.w * W.h, lay = [wb.subarray(0, N), wb.subarray(N, 2 * N)];
  const hAt = (l, x, z) => { const i = Math.floor((x - W.x0) / W.d), j = Math.floor((z - W.z0) / W.d); if (i < 0 || j < 0 || i >= W.w || j >= W.h) return null; const v = lay[l][j * W.w + i]; return v === -32768 ? null : v / 100; };
  /** height of the surface nearest to a reference height */
  function height(x, z, y) { const a = hAt(0, x, z), b = hAt(1, x, z); if (a === null) return b; if (b === null) return a; return Math.abs(a - y) <= Math.abs(b - y) ? a : b; }
  const up = (y) => y > meta.f2 * 0.72;
  function hits(x, z, r = 0.22, y = rig.position.y) { for (const s of meta.solids[up(y) ? 2 : 1]) { const cx = Math.max(s[0], Math.min(x, s[2])), cz = Math.max(s[1], Math.min(z, s[3])); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true; } return false; }
  // A* over both storeys on a 20 cm grid; the stair joins them because its heights match step by step
  const C = 0.2, gw = Math.floor((W.w * W.d) / C), gh = Math.floor((W.h * W.d) / C); let gHt = null;
  function grids() { if (gHt) return; gHt = [0, 1].map((l) => { const a = new Float32Array(gw * gh).fill(NaN); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = W.x0 + (i + 0.5) * C, z = W.z0 + (j + 0.5) * C, h = hAt(l, x, z); if (h !== null && !hits(x, z, 0.24, h)) a[j * gw + i] = h; } return a; }); }
  function path(from, to) { grids(); const cell = (p) => { let best = -1, bd = 1e9; const ci = Math.floor((p.x - W.x0) / C), cj = Math.floor((p.z - W.z0) / C); for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= gw || j >= gh) continue; for (let l = 0; l < 2; l++) { const h = gHt[l][j * gw + i]; if (Number.isNaN(h) || Math.abs(h - p.y) > 0.5) continue; const d = di * di + dj * dj + Math.abs(h - p.y) * 8; if (d < bd) { bd = d; best = l * gw * gh + j * gw + i; } } } return best; };
    const S = cell(from), T = cell(to); if (S < 0 || T < 0) return null; const M = gw * gh, g = new Float32Array(M * 2).fill(1e9), par = new Int32Array(M * 2).fill(-1), heap = [], push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[a][0] >= heap[i][0]) break; [heap[a], heap[i]] = [heap[i], heap[a]]; i = a; } } return t; };
    const ti = (T % M) % gw, tj = Math.floor((T % M) / gw), hf = (n) => Math.hypot((n % M) % gw - ti, Math.floor((n % M) / gw) - tj); g[S] = 0; push(hf(S), S); let near = S, nd = 1e9, it = 0;
    while (heap.length && it++ < 60000) { const [, n] = pop(); if (n === T) { near = T; break; } const c = n % M, l0 = n >= M ? 1 : 0, i = c % gw, j = (c - i) / gw, h = gHt[l0][c], q = hf(n); if (q < nd) { nd = q; near = n; } for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= gw || b >= gh) continue; for (let l = 0; l < 2; l++) { const m = b * gw + a, k = gHt[l][m]; if (Number.isNaN(k) || Math.abs(k - h) > 0.24) continue; if (di && dj && (Number.isNaN(gHt[l0][j * gw + a]) || Number.isNaN(gHt[l0][b * gw + i]))) continue; const nn = l * M + m, ng = g[n] + Math.hypot(di, dj) + (l !== l0 ? 0.3 : 0); if (ng < g[nn] - 1e-4) { g[nn] = ng; par[nn] = n; push(ng + hf(nn), nn); } } } }
    const out = []; for (let n = near; n >= 0; n = par[n]) { const c = n % M, i = c % gw; out.push(new THREE.Vector3(W.x0 + (i + 0.5) * C, gHt[n >= M ? 1 : 0][c], W.z0 + ((c - i) / gw + 0.5) * C)); if (n === S) break; } out.reverse();
    const clear = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.1); let y = a.y; for (let i = 1; i <= n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, h = height(x, z, y); if (h === null || Math.abs(h - y) > 0.24 || hits(x, z, 0.23, h)) return false; y = h; } return Math.abs(y - b.y) < 0.3; };
    const s = [out[0]]; let i = 0; while (i < out.length - 1) { let j = Math.min(out.length - 1, i + 40); while (j > i + 1 && !clear(out[i], out[j])) j--; s.push(out[j]); i = j; } return s; }
  /** first walkable point hit by a ray: marches along it, stops at walls */
  function pick(o, d, maxD = 40) { let y = o.y - 1.6, blocked = false; for (let t = 0.2; t < maxD; t += 0.05) { const x = o.x + d.x * t, z = o.z + d.z * t, yy = o.y + d.y * t; for (const l of [1, 0]) { const h = hAt(l, x, z); if (h !== null && yy <= h && yy > h - 0.35) return new THREE.Vector3(x, h, z); } if (hAt(0, x, z) === null && hAt(1, x, z) === null && t > 2) return null; void y; void blocked; } return null; }

  // ───────── doors that open as you come near ─────────
  const doors = meta.nodes.map((n) => ({ g: H.nodes[n.name], n, a: 0 })); const wp = new THREE.Vector3();
  ctx.onUpdate((dt) => { camera.getWorldPosition(wp); let moved = false; for (const d of doors) { const near = ctx.walking?.() !== false && Math.hypot(wp.x - d.n.at[0], wp.z - d.n.at[1]) < 2.3 && wp.y < meta.f2 + 0.4; const t = near ? d.n.open : 0; if (Math.abs(d.a - t) > 0.004) { d.a += (t - d.a) * Math.min(1, dt * 3.2); d.g.rotation.y = d.a; moved = true; } } if (moved) { ctx.dirty = Math.max(ctx.dirty ?? 0, 3); if (!ctx.isXR()) renderer.shadowMap.needsUpdate = true; } });

  // ───────── what can be seen from here (headsets draw only that; made by tools/pvs.mjs) ─────────
  const pieces = []; H.root.traverse((o) => { if (o.isMesh) pieces.push(o); }); const always = (o) => !!o.material.userData.def.glass || doors.some((d) => o.parent === d.g), pvsKey = `${pieces.length}-${pieces.reduce((n, o) => (n * 31 + o.geometry.index.count) % 1e9, 7)}`;
  let pvs = null, cell = -1; if (lite) try { const j = await (await fetch('./assets/house/pvs.json')).json(); if (j.key === pvsKey) pvs = { ...j, sets: j.sets.map((q) => Uint8Array.from(atob(q), (c) => c.charCodeAt(0))) }; else console.warn('pvs.json is from another build: drawing everything'); } catch (e) { console.warn('no pvs.json', e); }
  const showAll = () => { cell = -1; for (const o of pieces) o.visible = true; }; let hold = 0;
  ctx.onUpdate(() => { if (!pvs || !(ctx.isXR() || params.has('fakexr')) || busy) { if (cell !== -1) showAll(); return; } if (hold > 0) { hold--; return showAll(); }
    camera.getWorldPosition(wp); const a = hAt(0, wp.x, wp.z), b = hAt(1, wp.x, wp.z), l = b !== null && (a === null || Math.abs(b - rig.position.y) < Math.abs(a - rig.position.y)) ? 1 : 0, k = l * pvs.w * pvs.h + Math.floor(wp.z - W.z0) * pvs.w + Math.floor(wp.x - W.x0);
    if (k === cell) return; const set = pvs.sets[pvs.cells[k]]; if (!set) return; cell = k;   // off the map (leaning into a wall): keep what was drawn
    for (let i = 0; i < pieces.length; i++) pieces[i].visible = always(pieces[i]) || !!(set[i >> 3] & (1 << (i & 7))); });
  ctx.on('light', () => { hold = 3; });   // the sun's shadow is redrawn after a light change: everything must cast

  // ───────── room names (VR + optional on screens) ─────────
  const labels = new THREE.Group(); let labelsOn = false; labels.name = 'room-labels'; scene.add(labels); for (const l of meta.labels) { const s = sprite(l.t); s.position.fromArray(l.p); s.userData = l; labels.add(s); } labels.visible = false; const setLabels = (on) => { labelsOn = on; labels.visible = on; ctx.dirty = 5; }; ctx.on('labels-toggle', ({ on }) => setLabels(on)); ctx.on('xrstart', () => setLabels(false));

  // ───────── exposure that adapts like an eye between garden and rooms ─────────
  const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  let ex = PRESETS[name0].exp.ext, sect = 'full'; const indoor = (p) => (p.y < meta.f2 + 0.2 ? inPoly(meta.plan1, p.x, p.z) && p.y > -0.4 : inPoly(meta.plan2, p.x, p.z) && p.y < 7) || meta.rooms2?.some((r) => p.x > r[0] && p.x < r[2] && p.z > r[1] && p.z < r[3] && p.y < 3);
  const LG = meta.lum, lmap = {}; const lumAt = (n, p) => { const L = meta.light[n]?.lum; if (!L) return null; const m = (lmap[n] ??= new Map(LG.cells.map((c, i) => [c, L[i] / 100]))), up = p.y > meta.f2 + 0.3 ? LG.w * LG.h : 0, fx = (p.x - LG.x0) / LG.d - 0.5, fz = (p.z - LG.z0) / LG.d - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j; let s = 0, w = 0; for (const [a, b, q] of [[0, 0, (1 - tx) * (1 - tz)], [1, 0, tx * (1 - tz)], [0, 1, (1 - tx) * tz], [1, 1, tx * tz]]) { const v = m.get(up + (j + b) * LG.w + i + a); if (v !== undefined && v > -6) { s += v * q; w += q; } } return w > 0.02 ? s / w : null; };
  const refP = (id) => { const s = meta.stops.find((q) => q.id === id).p; return { x: s[0], y: s[1] + 1.5, z: s[2] }; }, REF = { in: refP('great'), ext: refP('front') };
  ctx.exposure = (dt) => { const n = cur ?? name0, P = PRESETS[n].exp; camera.getWorldPosition(wp); const inn = indoor(wp); let t = inn ? P.in : P.ext; if (sect !== 'full') t = P.ext * 0.4 + P.in * 0.6; else if (wp.y < 7) { const l = lumAt(n, wp), r = lumAt(n, inn ? REF.in : REF.ext); if (l !== null && r !== null) t *= Math.max(inn ? 0.22 : 1.1, Math.min(inn ? 2.4 : 2.1, 2 ** ((r - l) * (inn ? (l > r ? 0.95 : 0.72) : 0.6)))); } const k = dt === undefined ? 1 : 1 - Math.exp(-dt * 2.6); if (Math.abs(t - ex) > 0.002) { ex += (t - ex) * k; ctx.dirty = Math.max(ctx.dirty ?? 0, 2); } renderer.toneMappingExposure = ex; };
  const section = (s) => { sect = s; const hide = SECTIONS[s] ?? []; for (const [k, l] of Object.entries(H.layers)) l.visible = !hide.includes(k); ctx.dirty = 5; };

  const TOD = { golden: 0.76, day: 0.5, evening: 0 };
  ctx.provide('terrain', { getHeight: (x, z) => height(x, z, rig.position.y) ?? -1.7, bounds: { radius: 60 }, waterLevel: -99, spawn: { x: meta.stops[0].p[0], z: meta.stops[0].p[2], yaw: meta.stops[0].yaw } });
  ctx.provide('colliders', { hits });
  ctx.provide('sky', { setTime(v) { setLight(v < 0.18 || v > 0.86 ? 'evening' : v > 0.62 || v < 0.34 ? 'golden' : 'day'); }, timeOfDay: () => TOD[cur ?? name0] });
  ctx.provide('house', { scene: H, meta, pieces, always, pvsKey, hAt, height, hits, path, pick, section, labels, setLabels, setLight, light: () => cur, PRESETS });
  await setLight(name0); ctx.progress?.(1);
}
function sprite(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.font = '600 60px system-ui, sans-serif'; const w = Math.min(500, g.measureText(text).width + 70); g.fillStyle = 'rgba(28,26,23,.74)'; g.beginPath(); g.roundRect((512 - w) / 2, 16, w, 96, 48); g.fill(); g.fillStyle = '#fff8ec'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, toneMapped: false })); s.scale.set(0.8, 0.2, 1); s.renderOrder = 7000; return s; }
