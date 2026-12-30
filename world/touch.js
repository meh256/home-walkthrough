// world/touch.js — on-screen controls for phones and tablets (no keyboard, no headset):
// a walk stick bottom-left, room buttons bottom-right. Drag anywhere else to look (player.js handles that).
// The stick drives the same key state as W A S D by sending synthetic key events.
export async function init(ctx) {
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || ctx.params.has('touch');
  if (!touch || ctx.params.has('cam') || ctx.params.has('spectate')) return;
  const tour = ctx.get('tour');
  const css = document.createElement('style');
  css.textContent = `
    #tc-stick { position: fixed; left: max(18px, env(safe-area-inset-left)); bottom: max(22px, env(safe-area-inset-bottom)); width: 128px; height: 128px; border-radius: 50%;
      background: rgba(20,24,40,.42); border: 2px solid rgba(255,255,255,.35); z-index: 30; touch-action: none; }
    #tc-knob { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; margin: -27px 0 0 -27px; border-radius: 50%; background: rgba(255,246,230,.9); pointer-events: none; }
    #tc-rooms { position: fixed; right: max(14px, env(safe-area-inset-right)); bottom: max(26px, env(safe-area-inset-bottom)); z-index: 30; display: flex; flex-direction: column; gap: 10px; align-items: flex-end; }
    #tc-rooms button { font: 600 17px system-ui, sans-serif; color: #fff6e6; background: rgba(20,24,40,.72); border: 2px solid rgba(255,255,255,.35); border-radius: 999px; padding: 12px 18px; min-width: 132px; touch-action: manipulation; }
    #tc-rooms button:active { background: rgba(255,179,71,.85); color: #1a1838; }
    #tc-name { color: #fff6e6; font: 600 15px system-ui, sans-serif; text-shadow: 0 1px 4px #000; text-align: right; max-width: 60vw; }
    body.invr #tc-stick, body.invr #tc-rooms { display: none; }`;
  document.head.appendChild(css);
  const stick = Object.assign(document.createElement('div'), { id: 'tc-stick' });
  const knob = Object.assign(document.createElement('div'), { id: 'tc-knob' }); stick.appendChild(knob);
  const rooms = Object.assign(document.createElement('div'), { id: 'tc-rooms' });
  const name = Object.assign(document.createElement('div'), { id: 'tc-name' });
  const mk = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); return b; };
  let i = 0;
  const go = (d) => { if (!tour) return; i = (i + d + tour.stops.length) % tour.stops.length; tour.go(i); name.textContent = tour.stops[i].name; };
  rooms.append(name, mk('Next room  ›', () => go(1)), mk('‹  Previous', () => go(-1)), mk('Room names', () => { const l = ctx.get('house')?.labels; if (l) l.visible = !l.visible; }));
  document.body.append(stick, rooms);
  if (tour) name.textContent = tour.stops[0].name;
  const setHint = () => { const hint = document.getElementById('hint'); if (hint && !ctx.isXR()) hint.textContent = 'Drag to look around. Use the stick to walk, or the buttons to jump between rooms.'; };
  if (ctx.ready) setHint(); else ctx.on('ready', setHint);

  const held = new Set();
  const set = (code, on) => { if (on === held.has(code)) return; on ? held.add(code) : held.delete(code); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })); };
  const release = () => { for (const c of [...held]) set(c, false); knob.style.transform = ''; };
  let id = null;
  const move = (e) => {
    const r = stick.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy), max = r.width / 2 - 18; if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const t = max * 0.3;
    set('KeyW', dy < -t); set('KeyS', dy > t); set('KeyD', dx > t); set('KeyA', dx < -t);
  };
  // stop these from reaching the window listeners in player.js, which would treat them as a look-drag
  stick.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); id = e.pointerId; stick.setPointerCapture(id); move(e); });
  stick.addEventListener('pointermove', (e) => { e.stopPropagation(); if (e.pointerId === id) move(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(ev, (e) => { e.stopPropagation(); if (e.pointerId === id) { id = null; release(); } });
  rooms.addEventListener('pointerdown', (e) => e.stopPropagation()); rooms.addEventListener('pointerup', (e) => e.stopPropagation());
  ctx.on('xrstart', () => { document.body.classList.add('invr'); release(); }); ctx.on('xrend', () => document.body.classList.remove('invr'));
}
