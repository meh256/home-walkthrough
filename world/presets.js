// world/presets.js — the three light settings. sunDir points towards the sun (+x = street/south, +z = west). Used by the viewer and the baker.
export const PRESETS = {
  golden: { name: 'golden', label: 'Golden hour', sunDir: [0.62, 0.34, 0.71], sunColor: '#ffc58a', sunI: 6.2, skyGain: 0.75, skyRot: 0, lamps: 0.42, gainIn: 1.25, exp: { ext: 0.52, in: 0.78 } },
  day: { name: 'day', label: 'Midday', sunDir: [0.70, 0.86, 0.34], sunColor: '#fff1dc', sunI: 7.0, skyGain: 2.3, skyRot: 0, lamps: 0.3, gainIn: 1.25, exp: { ext: 0.42, in: 1.05 } },
  evening: { name: 'evening', label: 'Evening', sunDir: [0.35, 0.10, 0.93], sunColor: '#ff9d6a', sunI: 0.35, skyGain: 0.16, skySat: 0.4, skyRot: 0, lamps: 1, gainIn: 1.0, exp: { ext: 0.95, in: 0.7 } },
};
