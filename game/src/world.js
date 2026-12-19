// THERMAL world: a sun-baked valley of patchwork fields, a river, a coast,
// ridge lines on both flanks, and the rising columns of air the glider lives on.
// Coordinates are metres: x east, z north, y altitude above the valley floor.

export const THERMALS = [
  { x: 0,    z: 900,  r: 260, strength: 4.6, name: "Wheatfield Thermal" },
  { x: -650, z: 2100, r: 300, strength: 5.4, name: "Quarry Thermal" },
  { x: 520,  z: 3300, r: 280, strength: 4.9, name: "Riverside Thermal" },
  { x: -420, z: 4600, r: 340, strength: 6.1, name: "Sunbowl Thermal" },
  { x: 300,  z: 5900, r: 300, strength: 5.2, name: "Harbour Thermal" },
  { x: -150, z: 7100, r: 260, strength: 4.4, name: "Homefield Thermal" },
];

export const RINGS = [
  { x: 0,    z: 1500, y: 620, r: 95,  label: "Gate 1 · Wheatfield" },
  { x: -650, z: 2750, y: 780, r: 90,  label: "Gate 2 · Quarry" },
  { x: 520,  z: 3950, y: 700, r: 90,  label: "Gate 3 · Riverside" },
  { x: -420, z: 5300, y: 860, r: 85,  label: "Gate 4 · Sunbowl" },
  { x: 300,  z: 6550, y: 640, r: 85,  label: "Gate 5 · Harbour" },
  { x: 0,    z: 7600, y: 420, r: 80,  label: "Gate 6 · Final Glide" },
];

export const RUNWAY = { x: 0, z: 8300, length: 900, width: 46, heading: 0 };

export const MISSIONS = [
  "Climb in the Wheatfield thermal to 1,900 ft",
  "Thread Gate 1 over the wheat",
  "Cross to the Quarry thermal and thread Gate 2",
  "Ride Riverside lift, then Gate 3",
  "Top out in the Sunbowl, thread Gate 4",
  "Harbour thermal, Gate 5, keep your energy",
  "Final glide through Gate 6",
  "Land on the home strip — gentle, aligned, slow",
];

export function terrainHeight(x, z) {
  const ridge = Math.max(0, Math.abs(x) - 1150) * 0.34;
  const hills = 26 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0011)
              + 14 * Math.sin(z * 0.0023 + x * 0.0007);
  const valley = Math.max(0, 60 - Math.abs(x) * 0.03);
  return Math.max(0, ridge + hills + valley - 18);
}

export function riverCentreX(z) {
  return 620 * Math.sin(z * 0.00042 + 0.6) + 180 * Math.sin(z * 0.0013);
}

const FIELD_COLOURS = [
  "#d9a441", "#b7c24a", "#7fae4c", "#e3c878", "#9cbf57",
  "#c98f3d", "#6f9e46", "#e8d28a", "#a8b84e", "#8aa653",
];

function cellHash(cx, cz) {
  let h = (cx * 374761393 + cz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function groundColour(x, z, height) {
  if (x > 1750) return "#2e7fa8";                       // the coast sea
  if (x > 1580) return "#e6d29a";                       // sand shore
  if (Math.abs(x - riverCentreX(z)) < 55) return "#3f96bd"; // river ribbon
  if (height > 330) return "#8d93a4";                   // bare ridge rock
  if (height > 210) return "#5d7d4a";                   // pine slopes
  if (height > 120) return "#7d9a52";                   // rough pasture
  const cx = Math.floor(x / 260), cz = Math.floor(z / 260);
  const pick = FIELD_COLOURS[Math.floor(cellHash(cx, cz) * FIELD_COLOURS.length)];
  return pick;
}

export function thermalLiftAt(x, z, y) {
  let lift = 0, nearest = null, nearestDist = Infinity;
  for (const t of THERMALS) {
    const dx = x - t.x, dz = z - t.z;
    const d = Math.hypot(dx, dz);
    if (d < nearestDist) { nearestDist = d; nearest = t; }
    if (d < t.r * 1.6 && y < 1500) {
      const core = Math.exp(-(d * d) / (t.r * t.r * 0.55));
      const topFade = Math.max(0, 1 - Math.max(0, y - 1050) / 450);
      lift += t.strength * core * topFade;
    }
  }
  return { lift, nearest, nearestDist };
}

export const VILLAGES = [
  { x: -520, z: 1250 }, { x: 760, z: 2400 }, { x: -880, z: 3800 },
  { x: 640, z: 5050 }, { x: -560, z: 6350 }, { x: 420, z: 7950 },
];

export const CLOUDS = Array.from({ length: 46 }, (_, i) => ({
  x: -2600 + cellHash(i, 7) * 5200,
  z: cellHash(i, 13) * 9800,
  y: 980 + cellHash(i, 29) * 420,
  s: 130 + cellHash(i, 41) * 260,
}));
