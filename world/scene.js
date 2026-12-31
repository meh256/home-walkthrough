// world/scene.js — loads the packed house (assets/house/scene.{json,bin.gz}) with its baked light and builds the meshes.
// Light: real-time sun (soft shadow map, rendered once) + baked indirect light (lightmaps for big surfaces, per-vertex for detail)
// + sky / room reflections from environment probes. All values share three.js units (outgoing = E * albedo / PI).
import * as THREE from 'three';
import { MATS } from './materials.js';

const isPhone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
async function gunzip(res) { const b = await res.arrayBuffer(), u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
const need = async (u) => { for (let i = 0; ; i++) { try { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); } } };

const SHADOW4 = THREE.ShaderChunk.shadowmap_pars_fragment.replace('shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', 'vec2 sp = shadowCoord.xy * shadowMapSize - .5, sf = fract( sp ), sb = ( floor( sp ) + .5 ) / shadowMapSize, sd = 1. / shadowMapSize; shadow = mix( mix( texture2DCompare( shadowMap, sb, shadowCoord.z ), texture2DCompare( shadowMap, sb + vec2( sd.x, 0. ), shadowCoord.z ), sf.x ), mix( texture2DCompare( shadowMap, sb + vec2( 0., sd.y ), shadowCoord.z ), texture2DCompare( shadowMap, sb + sd, shadowCoord.z ), sf.x ), sf.y );');
const shiny = (d) => d.glass || (d.m ?? 0) >= 0.3 || (!d.t && !d.leaf && (d.r ?? 1) <= 0.45) || !!d.t2;
const both = (m) => { m.shadowSide = THREE.DoubleSide; return m; };   // walls are single skins: cast from both faces so sun never leaks along skirtings
export class HouseScene {
  constructor(renderer, { base = './assets/', dir = 'house', lite = false, onProgress = () => {} } = {}) {
    this.lite = lite;   // standalone headsets: same baked light and sun shadows, without fine bumps, and reflections only where they show
    this.r = renderer; this.base = base; this.dir = base + dir + '/'; this.onProgress = onProgress; this.root = new THREE.Group(); this.root.name = 'house'; this.layers = {}; this.mats = new Map(); this.tex = {}; this.nodes = {}; this.lit = false;
    this.u = { scale: { value: 1 }, gainIn: { value: 1 }, sky: { value: new THREE.Vector3(0, 1, 0) }, occ: { value: 1 }, sunIn: { value: 1 } };
    this.sun = new THREE.DirectionalLight(0xffffff, 3); const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.setScalar(isPhone ? 2048 : 4096); s.bias = -0.00025; s.normalBias = 0.025; s.radius = 2.2;
    this.root.add(this.sun, this.sun.target);
  }
  async load() {
    const man = new THREE.LoadingManager(); this.tl = new THREE.TextureLoader(man);
    const [meta, bin] = await Promise.all([need(this.dir + 'scene.json').then((r) => r.json()), need(this.dir + 'scene.bin.gz').then(gunzip)]);
    this.meta = meta; this.bin = bin; this.onProgress(0.35);
    const V = (T, o, n) => new T(bin, o, n);
    for (const n of meta.nodes) { const g = new THREE.Group(); g.position.fromArray(n.pivot); this.nodes[n.name] = Object.assign(g, { userData: n }); this.layer(n.layer).add(g); }
    this.vmeshes = [];
    for (const m of meta.meshes) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(V(Int16Array, m.p, m.nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(V(Int8Array, m.n, m.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(V(Float32Array, m.t, m.nv * 2), 2));
      if (m.page >= 0) g.setAttribute('uv1', new THREE.BufferAttribute(V(Uint16Array, m.l, m.nv * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(m.nv < 65536 ? V(Uint16Array, m.i, m.ni) : V(Uint32Array, m.i, m.ni), 1));
      const o = new THREE.Mesh(g, both(this.material(m.mat, m.zone, m.page >= 0 ? 'lm' + m.page : 'vx'))); o.scale.setScalar(1 / m.q); o.position.set(-14, 0, 0); if (m.node) o.position.sub(this.nodes[m.node].position);
      const d = MATS[m.mat]; o.castShadow = !d.glass && !d.lamp && m.layer !== 'far'; o.receiveShadow = !d.glass; o.userData = m; o.updateMatrix(); o.matrixAutoUpdate = false; if (d.glass) o.renderOrder = 5; else if (this.lite && d.leaf) o.renderOrder = 2;
      (m.node ? this.nodes[m.node] : this.layer(m.layer)).add(o); if (m.page < 0) this.vmeshes.push(o);
    }
    this.insts = [];
    for (const it of meta.inst) for (const p of meta.protos[it.name]) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(V(Float32Array, p.p, p.nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(V(Int8Array, p.n, p.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(V(Float32Array, p.t, p.nv * 2), 2)); g.setIndex(new THREE.BufferAttribute(p.nv < 65536 ? V(Uint16Array, p.i, p.ni) : V(Uint32Array, p.i, p.ni), 1));
      const o = new THREE.InstancedMesh(g, this.material(p.mat, 'ext', 'in'), it.n), a = V(Float32Array, it.m, it.n * 7), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
      for (let i = 0; i < it.n; i++) { const b = i * 7; o.setMatrixAt(i, M.compose(new THREE.Vector3(a[b], a[b + 1], a[b + 2]), q.setFromAxisAngle(up, a[b + 5]), new THREE.Vector3(a[b + 3], a[b + 4], a[b + 3]))); o.setColorAt(i, c.setScalar(a[b + 6])); }
      g.setAttribute('irr', new THREE.InstancedBufferAttribute(new Uint8Array(it.n * 3).fill(128), 3, true)); o.castShadow = it.layer !== 'far'; o.receiveShadow = true; o.userData = it; if (this.lite && MATS[p.mat].leaf) o.renderOrder = 2; o.computeBoundingSphere(); this.layer(it.layer).add(o); this.insts.push(o);
    }
    this.onProgress(0.5); return this;
  }
  layer(n) { let g = this.layers[n]; if (!g) { this.layers[n] = g = new THREE.Group(); g.name = 'layer-' + n; this.root.add(g); } return g; }
  map(name, srgb, repeat = true) { const k = name; if (this.tex[k]) return this.tex[k]; const t = (this.tex[k] = this.tl.load(this.base + 'tex/' + name)); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(isPhone || this.lite ? 4 : 8, this.r.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
  material(name, zone, mode) {
    const key = name + '|' + zone + '|' + mode; let m = this.mats.get(key); if (m) return m; const d = MATS[name];
    if (d.glass) { m = new THREE.MeshPhysicalMaterial({ color: d.c, roughness: d.r, metalness: 0, transparent: true, opacity: name === 'smokeglass' ? 0.42 : name === 'showerglass' ? 0.12 : name === 'railglass' ? 0.13 : 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1, specularIntensity: 1, ior: 1.52, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); }
    else if (d.leaf) { const t = this.map(`leaf_${d.leaf}.png`, true, false); if (this.lite) t.anisotropy = 1; m = this.lite ? new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72, metalness: 0 }); }
    else if (this.lite && !shiny(d)) { m = new THREE.MeshLambertMaterial({ color: d.c ?? '#ffffff' }); if (d.t) m.map = this.map(d.t + '_c.jpg', true); if (d.e) { m.emissive.set(d.e); m.emissiveIntensity = 0; } }
    else { m = new THREE.MeshStandardMaterial({ color: d.c ?? '#ffffff', roughness: d.r ?? 1, metalness: d.m ?? 0 });
      if (d.t && this.lite) m.map = this.map(d.t + '_c.jpg', true); else if (d.t) { m.map = this.map(d.t + '_c.jpg', true); m.normalMap = this.map(d.t + '_n.jpg'); m.normalScale.setScalar(d.n ?? 1); m.roughnessMap = m.aoMap = this.map(d.t + '_r.jpg'); m.aoMapIntensity = 0.9; }
      if (d.t2 && this.lite) m.roughness *= 0.6; else if (d.t2) m.roughnessMap = this.map(d.t2 + '_r.jpg'); if (d.e) { m.emissive.set(d.e); m.emissiveIntensity = 0; } }
    m.name = name; m.userData = { zone, def: d, mode }; if (mode.startsWith('lm')) m.userData.page = +mode.slice(2); this.patch(m, mode); this.mats.set(key, m); return m;
  }
  patch(m, mode) {
    const S = this, lm = mode.startsWith('lm'), leaf = !!m.userData.def.leaf, glass = !!m.userData.def.glass, inside = m.userData.zone !== 'ext';
    m.userData.uLM = { value: null }; m.userData.uHas = { value: 0 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uLM: m.userData.uLM, uHas: m.userData.uHas, uScale: S.u.scale, uSky: S.u.sky, uGain: inside ? S.u.gainIn : { value: 1 }, uOcc: S.u.occ });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${lm ? 'attribute vec2 uv1; centroid varying vec2 vLm;' : 'attribute vec3 irr; centroid varying vec3 vIrr;'}`).replace('#include <uv_vertex>', `#include <uv_vertex>\n${lm ? 'vLm = uv1;' : 'vIrr = irr;'}`);
      let f = (S.lite && !leaf ? sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', SHADOW4) : sh.fragmentShader).replace('#include <common>', `#include <common>\nuniform sampler2D uLM; uniform float uHas, uScale, uGain, uOcc; uniform vec3 uSky;\n${lm ? 'centroid varying vec2 vLm;' : 'centroid varying vec3 vIrr;'}`);
      if (leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ), 0.55 ) );');
      f = f.replace('#include <lights_fragment_maps>', `
        vec3 bakedE = ${lm ? 'texture2D( uLM, vLm ).rgb' : 'vIrr * vIrr'} * uScale * uGain;   // lightmap is sRGB-decoded by the GPU, vertex light is sqrt-coded
        float skyRef = max( 1e-3, uOcc );
        #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
          if ( uHas < 0.5 ) bakedE = getIBLIrradiance( geometryNormal ) * 0.75;
        #endif
        float relief = dot( normal, normalize( uSky ) ) - dot( ${leaf || glass ? 'normal' : 'nonPerturbedNormal'}, normalize( uSky ) );
        irradiance += bakedE * clamp( 1. + relief * 0.85, 0.35, 1.8 );
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          float so = uHas < 0.5 ? 1. : ${inside || glass ? '1.' : 'clamp( dot( bakedE, vec3( .333 ) ) / skyRef, 0.04, 1. )'};
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * so;
        #endif`);
      if (glass) f = f.replace('#include <opaque_fragment>', 'outgoingLight = ( reflectedLight.directSpecular + reflectedLight.indirectSpecular ) * ' + (inside ? '0.8' : '1.') + '; diffuseColor.a = opacity * 0.6;\n#include <opaque_fragment>');   // clear glass: reflections on top of a slight tint, no milky veil
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `hs5|${S.lite}|${lm}|${leaf}|${glass}|${inside}`;
  }
  /** preset: { name, sunDir:[x,y,z] (towards the sun), sunColor, sunI, lamps, gainIn } ; bake optional */
  async light(preset, { bake = true } = {}) {
    const L = (this.L = { ...preset }), P = this.dir + 'light_' + L.name;
    const [env, vx, ...pages] = await Promise.all([need(this.base + `sky/${L.name}.bin.gz`).then(gunzip), bake ? need(P + '_v.bin.gz').then(gunzip) : null, ...(bake ? Array.from({ length: this.meta.pages }, (_, i) => this.lmTex(P + `_p${i}.jpg`)) : [])]);
    const hw = new Uint16Array(env), px = new Uint16Array((hw.length / 3) * 4); for (let i = 0, j = 0; i < hw.length; i += 3, j += 4) { px[j] = hw[i]; px[j + 1] = hw[i + 1]; px[j + 2] = hw[i + 2]; px[j + 3] = 15360; }
    const eq = new THREE.DataTexture(px, 512, 256, THREE.RGBAFormat, THREE.HalfFloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.minFilter = eq.magFilter = THREE.LinearFilter; eq.flipY = true; eq.needsUpdate = true;
    this.pm ??= new THREE.PMREMGenerator(this.r); this.skyEnv?.dispose(); this.skyEnv = this.pm.fromEquirectangular(eq).texture; eq.dispose();
    if (bake) { const sc = this.meta.light[L.name]; this.u.scale.value = sc.scale; this.u.occ.value = sc.skyE * 0.8; const b = new Uint8Array(vx);
      for (const o of this.vmeshes) { const r = o.userData; o.geometry.setAttribute('irr', new THREE.BufferAttribute(b.subarray(r.v0 * 3, (r.v0 + r.nv) * 3), 3, true)); }
      for (const o of this.insts) { const it = o.userData, a = o.geometry.attributes.irr; it.first.forEach((s, i) => { const k = (this.meta.vcount + s) * 3; a.array[i * 3] = b[k]; a.array[i * 3 + 1] = b[k + 1]; a.array[i * 3 + 2] = b[k + 2]; }); a.needsUpdate = true; } }
    for (const m of this.mats.values()) { m.userData.uHas.value = bake ? 1 : 0; if (m.userData.page !== undefined) { m.userData.uLM.value = pages[m.userData.page] ?? null; } m.envMap = this.lite && !shiny(m.userData.def) ? null : this.skyEnv; m.envMapIntensity = m.userData.def.env ?? 1; if (m.userData.def.e) m.emissiveIntensity = (L.lamps ?? 0) * (m.userData.def.lamp ?? 1) * 6; m.needsUpdate = true; }
    this.pages?.forEach((t) => t.dispose()); this.pages = pages; this.lit = bake; this.u.gainIn.value = L.gainIn ?? 1;
    const c = new THREE.Vector3(...(this.meta.center ?? [-12, 0, 0])), d = new THREE.Vector3(...L.sunDir).normalize(); this.sun.color.set(L.sunColor); this.sun.intensity = L.sunI; this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(d, 60);
    const s = this.sun.shadow.camera, R = this.meta.shadowR ?? 25; s.left = s.bottom = -R; s.right = s.top = R; s.near = 5; s.far = 120; s.updateProjectionMatrix(); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld();
    return this;
  }
  lmTex(u) { return new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; ok(t); }, undefined, () => no(new Error('lightmap ' + u)))); }
  /** capture room reflections from inside the lit house (positions from meta.probes: {in1:[x,y,z], in2:[…]}) */
  probes(scene) {
    const P = this.meta.probes ?? {}; for (const [zone, pos] of Object.entries(P)) { const rt = new THREE.WebGLCubeRenderTarget(isPhone ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.05, 80, rt); cam.position.fromArray(pos); const tm = this.r.toneMapping, ex = this.r.toneMappingExposure, xr = this.r.xr.enabled; this.r.toneMapping = THREE.NoToneMapping; this.r.toneMappingExposure = 1; this.r.xr.enabled = false; cam.update(this.r, scene); this.r.toneMapping = tm; this.r.toneMappingExposure = ex; this.r.xr.enabled = xr;
      const e = this.pm.fromCubemap(rt.texture).texture; rt.dispose(); this['env_' + zone]?.dispose(); this['env_' + zone] = e; }
    for (const m of this.mats.values()) { const e = this['env_' + m.userData.zone]; if (e && m.envMap && !m.userData.def.glass) { m.envMap = e; m.needsUpdate = true; } }
  }
}
