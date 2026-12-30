// world/tour.js — the list of places, shared by the VR wrist menu ("Next room") and the on-screen navigation.
export async function init(ctx) {
  const { THREE, rig } = ctx, { meta } = ctx.get('house'), stops = meta.stops, v = new THREE.Vector3(); let idx = 0;
  function go(i) { idx = (i + stops.length) % stops.length; const s = stops[idx]; if (!ctx.isXR() && !ctx.params.has('fakexr')) return ctx.get('nav')?.goStop(idx); rig.position.y = s.p[1]; ctx.get('player').teleportTo(v.set(...s.p), { fade: true, keepY: true }); setTimeout(() => { rig.rotation.y = s.yaw; }, 180); }
  ctx.on('tour-next', () => go(idx + 1)); ctx.provide('tour', { stops, go, index: () => idx });
}
