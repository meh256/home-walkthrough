// world/tour.js — the list of places, shared by the VR wrist menu ("Next room") and the on-screen navigation.
export async function init(ctx) {
  const { THREE } = ctx, { meta } = ctx.get('house'), stops = meta.stops; let idx = 0;
  function go(i) { idx = (i + stops.length) % stops.length; const s = stops[idx]; if (!ctx.isXR() && !ctx.params.has('fakexr')) return ctx.get('nav')?.goStop(idx); ctx.get('player').teleportTo(new THREE.Vector3(...s.p), { fade: true, keepY: true, yaw: s.yaw }); }
  ctx.on('tour-next', () => go(idx + 1)); ctx.provide('tour', { stops, go, index: () => idx });
}
