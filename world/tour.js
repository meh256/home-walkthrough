// world/tour.js — room labels + quick jumps between rooms.
// Desktop: L toggles room names, 1-9 / 0 jump to a stop. VR: wrist menu "Room names" and "Next room".
export async function init(ctx) {
  const { THREE, rig, params } = ctx;
  const house = ctx.get('house');
  const { px, pz, L, FT } = house, F2 = L.f2 * FT;
  const STOPS = [
    { name: 'Front walk', x: px(2190), z: pz(796), y: -4.83 * FT, yaw: Math.PI / 2 },
    { name: 'Front door', x: px(1740), z: pz(775), y: -1.18 * FT, yaw: Math.PI / 2 },
    { name: 'Great room', x: px(1560), z: pz(760), y: 0, yaw: Math.PI * 0.42 },
    { name: 'Kitchen', x: px(1260), z: pz(690), y: 0, yaw: Math.PI / 2 },
    { name: 'Main bedroom', x: px(800), z: pz(840), y: 0, yaw: Math.PI * 0.25 },
    { name: 'Upstairs hall', x: px(1000), z: pz(836), y: F2, yaw: -Math.PI / 2 },
    { name: 'Den (over the great room)', x: px(1090), z: pz(770), y: F2, yaw: -Math.PI / 2 },
    { name: 'Patio and fire pit', x: px(1800), z: pz(600), y: -1.75 * FT, yaw: Math.PI / 2 },
    { name: 'Side alley', x: px(1250), z: pz(455), y: -1.04 * FT, yaw: Math.PI / 2 },
    { name: 'Backyard', x: px(390), z: pz(900), y: -0.9 * FT, yaw: Math.PI / 2 },
  ];
  let idx = 0;
  const v = new THREE.Vector3();
  function go(i) {
    idx = (i + STOPS.length) % STOPS.length; const s = STOPS[idx];
    const player = ctx.get('player');
    rig.position.y = s.y;                           // pick the level before the move resolves the floor height
    if (player?.teleportTo) player.teleportTo(v.set(s.x, s.y, s.z), { fade: ctx.isXR(), keepY: true });
    else rig.position.set(s.x, s.y, s.z);
    setTimeout(() => { rig.rotation.y = s.yaw; }, ctx.isXR() ? 180 : 0);
    toast(s.name);
  }
  const labels = house.labels;
  labels.visible = params.get('labels') !== '0';
  ctx.on('labels-toggle', ({ on }) => { labels.visible = on; });
  ctx.on('tour-next', () => go(idx + 1));
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT') return;
    if (e.code === 'KeyL') labels.visible = !labels.visible;
    const m = /^Digit(\d)$/.exec(e.code); if (m) go(m[1] === '0' ? 9 : +m[1] - 1);
  });
  if (params.has('stop')) setTimeout(() => go(+params.get('stop')), 50);
  let el = null, t = 0;
  function toast(text) {
    if (ctx.isXR()) return;
    if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);padding:10px 18px;border-radius:999px;background:rgba(20,24,40,.75);color:#fff6e6;font:600 16px system-ui;z-index:20;pointer-events:none;transition:opacity .4s'; document.body.appendChild(el); }
    el.textContent = text; el.style.opacity = '1'; clearTimeout(t); t = setTimeout(() => { el.style.opacity = '0'; }, 1800);
  }
  if (params.has('selftest')) setTimeout(() => {
    const T = ctx.get('terrain'), C = ctx.get('colliders'), r = [];
    const at = (label, x, y, h) => { rig.position.y = h * FT; r.push(`${label}: h=${(T.getHeight(px(x), pz(y)) / FT).toFixed(2)}ft hit=${C.hits(px(x), pz(y), 0.2)}`); };
    at('sidewalk', 2190, 796, -4.8); at('walk pad P2', 1850, 800, -1.7); at('door landing', 1675, 775, -0.6); at('front door opening', 1647, 772, 0); at('entry', 1612, 773, 0);
    at('living', 1500, 940, 0); at('kitchen', 1080, 700, 0); at('stair lower mid', 1227, 945, 2); at('landing', 1190, 1040, 4.4); at('stair upper mid', 1150, 945, 6.5);
    at('upstairs hall', 1000, 836, 8.9); at('den', 1100, 720, 8.9); at('void edge (hit)', 1182, 840, 8.9); at('front wall (hit)', 1691, 940, 0); at('window NW01 (hit)', 1691, 946, 0);
    at('patio', 1640, 600, -0.58); at('fire terrace', 1800, 560, -1.75); at('covered deck', 1100, 550, -0.06); at('side alley', 1000, 450, -1.04); at('garage', 100, 580, -0.9); at('backyard', 300, 950, -0.9);
    console.log('[selftest]\n' + r.join('\n'));
  }, 800);
  ctx.provide('tour', { stops: STOPS, go });
}
