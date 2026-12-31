// world/materials.js — the material table (shared by the viewer and, via MATS, by the offline light baker).
// t: texture set in assets/tex, s: metres per repeat, c: tint (multiplies the map), r/m: roughness/metalness, n: normal strength
export const MATS = {
  stonecap: { t: 'paver', s: 1.3, c: '#c3bab0' }, stonetaupe: { t: 'limestone', s: 1.9, n: 1.1, c: '#b8b5b8' }, slab: { t: 'slab', s: 4.6, n: .3 },   // colour-matched stone accent on the front; veined slab behind the range
  limestone: { t: 'limestone', s: 2.1, n: 1.15 }, render: { t: 'render', s: 3, c: '#bfb3a6' },   // render: smooth taupe stucco of the front
  capstone: { t: 'paver', s: 1.3, c: '#f3ead9', b: 1 }, stucco: { t: 'render', s: 3, c: '#bfb3a6' }, battenpaint: { t: 'render', s: 3, c: '#bfb3a6' },
  plaster: { t: 'plaster', s: 2.6, c: '#f6efe4', n: .8 }, ceiling: { t: 'plaster', s: 3.1, c: '#fffaf1', n: .5 }, trim: { t: 'plaster', s: 1.4, c: '#fffaf0', r: .55, n: .2 }, white: { c: '#f3f0ea', r: .42 },
  shingle: { t: 'shingle', s: 3.2, n: 1.2 }, fascia: { t: 'plaster', s: 1.5, c: '#a99c90', r: .7, n: .3 }, metalroof: { c: '#33302d', r: .45, m: .6 }, bronze: { c: '#3d3128', r: .42, m: .75 }, frame: { c: '#17181a', r: .4, m: .35 },
  oakfloor: { t: 'oakfloor', s: 2.28, r: .95 }, oak: { t: 'oak', s: .75, c: '#f3ebe2' }, cabinet: { t: 'oak', s: .75, c: '#ece3da', r: 1.05 }, oakdoor: { t: 'oak', s: .7, c: '#d9c2a4' }, doordark: { t: 'oak', s: .7, c: '#76675b', r: 1.1 }, walnut: { t: 'oak', s: .7, c: '#7d6c60' }, beam: { t: 'oak', s: .8, c: '#6e6258', r: 1.2, n: 1.4 },
  cedar: { t: 'oak', s: .6, c: '#7f6f62', r: 1.35 }, teak: { t: 'oak', s: .6, c: '#c9b196', r: 1.3 }, deck: { t: 'deck', s: 1.4 },
  paver: { t: 'paver', s: 1.9, n: 1.2 }, charcoal: { t: 'paver', s: 1.7, c: '#6f6a64', n: 1.2 }, sidewalk: { t: 'sidewalk', s: 3.6 }, asphalt: { t: 'asphalt', s: 4.5 }, gravel: { t: 'gravel', s: 1.1, n: 1.4 }, pebble: { t: 'pebble', s: .75, n: 1.6, c: '#ffffff' },
  lawn: { t: 'lawn', s: 1.5, c: '#e6dccb' }, turf: { t: 'lawn', s: 1.1, c: '#d2d6b4' }, mulch: { t: 'mulch', s: 1.3 }, corten: { t: 'plaster', s: .9, c: '#5a4436', r: 1, n: .6 }, sitewall: { t: 'render', s: 3, c: '#a69a8d' },
  tile: { t: 'tile', s: 1.7 }, quartz: { t2: 'smudge', s: 1.6, c: '#e2dccf', r: .32 }, steel: { t2: 'smudge', s: .9, c: '#dcdbd8', r: .7, m: .92 }, black: { t2: 'smudge', s: .8, c: '#1b1c1d', r: .8, m: .55 }, brass: { t2: 'smudge', s: .5, c: '#b8935a', r: .55, m: 1 },
  mirror: { c: '#e9edee', r: .04, m: 1 }, porcelain: { c: '#f6f4ef', r: .1 }, screen: { c: '#08090a', r: .12, m: .2 }, coir: { t: 'mulch', s: .5, c: '#d8b489' },
  linen: { t: 'linen', s: .5, c: '#f7efe1' }, linenwhite: { t: 'linen', s: .5, c: '#ffffff' }, fabricgrey: { t: 'linen', s: .45, c: '#a09b93' }, charcoalfabric: { t: 'linen', s: .45, c: '#55534f' }, rug: { t: 'linen', s: .9, c: '#e2d6c0', n: 2 }, curtain: { t: 'linen', s: .6, c: '#fff8ea' },
  bark: { t: 'bark', s: .8, c: '#d2d2c8' }, ceramic: { t: 'plaster', s: .7, c: '#efe6d8', r: .75 }, terracotta: { t: 'plaster', s: .6, c: '#c98a63', r: 1 }, soil: { t: 'mulch', s: .8, c: '#9a8c80' },
  neighbour: { t: 'stucco', s: 2, c: '#efe9df' }, neighbourroof: { t: 'shingle', s: 3.2, c: '#d8cec4' }, garagestucco: { t: 'render', s: 3, c: '#bfb3a6' }, adustucco: { t: 'render', s: 3, c: '#bfb3a6' }, gate: { c: '#26262a', r: .6, m: .3 },
  cap: { c: '#3a3937', r: .9 },
  bulb: { c: '#fff3dc', e: '#ffd9a0', lamp: 1 }, shade: { t: 'linen', s: .4, c: '#fff4e0', e: '#ffcf94', lamp: .35 }, fire: { c: '#ff9a3c', e: '#ff8a30', lamp: 1.2 }, log: { t: 'bark', s: .5, c: '#5b4a3c' },
  glass: { c: '#dfe9ea', r: .02, glass: 1 }, showerglass: { c: '#eef5f3', r: .03, glass: 1 }, railglass: { c: '#e4efeb', r: .03, glass: 1, env: .5 },
  olive: { leaf: 'olive', c: '#ffffff' }, boxwood: { leaf: 'boxwood', c: '#ffffff' }, hedge: { leaf: 'hedge', c: '#ffffff' }, lavender: { leaf: 'lavender', c: '#ffffff' }, grassblade: { leaf: 'grass', c: '#ffffff' }, whiteflower: { leaf: 'whiteflower', c: '#ffffff' }, foliage: { leaf: 'foliage', c: '#ffffff' }, palm: { leaf: 'palm', c: '#ffffff' },
  // furniture and decor (build/furniture.mjs)
  espresso: { t: 'oak', s: .8, c: '#3e424d', r: .95 }, rustic: { t: 'oak', s: .95, c: '#7c7673', r: .95, n: 1.5 }, chairwood: { t: 'oak', s: .7, c: '#968b80', r: 1 },
  flax: { t: 'linen', s: .42, c: '#c7b8a0' }, rush: { t: 'linen', s: .22, c: '#cbb089', n: 2.6 }, ruggreige: { t: 'linen', s: .7, c: '#c9b9a4', n: 2.6 }, stoneware: { t: 'plaster', s: .5, c: '#57504a', r: .8 },
  sage: { t: 'linen', s: .45, c: '#a6a696' }, clay: { t: 'linen', s: .45, c: '#b59d88' }, slate: { t: 'linen', s: .45, c: '#5d656b' }, pear: { t: 'plaster', s: .3, c: '#a3a070', r: .6 }, zellige: { t2: 'smudge', s: .5, c: '#ece5d7', r: .34 },
};
