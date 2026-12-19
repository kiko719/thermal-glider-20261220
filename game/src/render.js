// Chase-view renderer: late-afternoon valley, patchwork fields, a river,
// ridge lines, the sea on the right, gold thermal columns full of circling
// birds, glowing gates, the home strip — and your glider, banked, in frame.
import { THERMALS, RINGS, RUNWAY, VILLAGES, CLOUDS, terrainHeight, groundColour } from "./world.js";

let W = 1280, H = 720;

export function renderScene(ctx, s, t) {
  W = ctx.canvas.width; H = ctx.canvas.height;
  drawSky(ctx, s, t);
  drawTerrain(ctx, s);
  drawRunway(ctx, s);
  drawVillages(ctx, s);
  const items = [];
  for (const th of THERMALS) items.push({ d: dist(s, th.x, th.z), draw: () => drawThermal(ctx, s, th, t) });
  RINGS.forEach((r, i) => items.push({ d: dist(s, r.x, r.z), draw: () => drawRing(ctx, s, r, i, t) }));
  for (const c of CLOUDS) items.push({ d: dist(s, c.x, c.z), draw: () => drawCloud(ctx, s, c) });
  items.sort((a, b) => b.d - a.d).forEach((i) => i.draw());
  drawTrail(ctx, s);
  drawGlider(ctx, s, t);
  if (s.stall > 0.15) drawStallBuffet(ctx, s, t);
}

function dist(s, x, z) { return Math.hypot(x - s.x, z - s.z); }

// World -> camera: rotate by heading, project. Returns null behind camera.
export function project(s, x, y, z) {
  const dx = x - s.x, dz = z - s.z;
  const sin = Math.sin(-s.heading), cos = Math.cos(-s.heading);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz < 24) return null;
  const f = H * 0.92;
  const horizon = H * 0.44 + Math.sin(s.pitch) * H * 0.35;
  return {
    x: W / 2 + (rx * f) / rz - s.roll * 26,
    y: horizon - ((y - s.y) * f) / rz,
    scale: f / rz, depth: rz,
  };
}

function drawSky(ctx, s, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, "#274b7a"); g.addColorStop(0.45, "#6f9fc4");
  g.addColorStop(0.78, "#f2c98a"); g.addColorStop(1, "#f7ddae");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Low sun, ahead-left, with a warm halo.
  const sunX = W * 0.30 - Math.sin(s.heading) * 180, sunY = H * 0.30;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  halo.addColorStop(0, "rgba(255,236,180,0.95)");
  halo.addColorStop(0.18, "rgba(255,205,120,0.55)");
  halo.addColorStop(1, "rgba(255,190,100,0)");
  ctx.fillStyle = halo; ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // Distant ridge silhouettes.
  for (const [base, amp, col] of [[0.455, 46, "rgba(84,104,140,0.55)"], [0.475, 30, "rgba(64,88,110,0.65)"]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H * base);
    for (let x = 0; x <= W; x += 32) {
      const y = H * base - Math.abs(Math.sin(x * 0.006 + amp)) * amp - Math.sin(x * 0.017 + s.heading * 3) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.52); ctx.lineTo(0, H * 0.52); ctx.closePath(); ctx.fill();
  }
  void t;
}

function drawTerrain(ctx, s) {
  const rows = [];
  for (let i = 0; i <= 30; i++) rows.push(60 * Math.pow(1.16, i)); // to ~5.2 km
  const cols = [];
  for (let i = -18; i <= 18; i++) cols.push(i * 190);
  const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
  const grid = rows.map((rz) => cols.map((rx) => {
    const wx = s.x + rx * cos + rz * sin;
    const wz = s.z - rx * sin + rz * cos;
    const h = terrainHeight(wx, wz);
    return { wx, wz, h, p: project(s, wx, h, wz) };
  }));
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const mx = (a.wx + d.wx) / 2, mz = (a.wz + d.wz) / 2, mh = (a.h + d.h) / 2;
      ctx.fillStyle = shade(groundColour(mx, mz, mh), rows[r]);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function shade(hex, depth) {
  const f = Math.max(0, Math.min(0.55, depth / 9000)); // haze with distance
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (v, to) => Math.round(v + (to - v) * f);
  return `rgb(${mix(r, 246)},${mix(g, 214)},${mix(b, 168)})`;
}

function poly(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
}

function drawRunway(ctx, s) {
  const hw = RUNWAY.width, hl = RUNWAY.length / 2;
  const corners = [
    project(s, RUNWAY.x - hw, 4, RUNWAY.z - hl), project(s, RUNWAY.x + hw, 4, RUNWAY.z - hl),
    project(s, RUNWAY.x + hw, 4, RUNWAY.z + hl), project(s, RUNWAY.x - hw, 4, RUNWAY.z + hl),
  ];
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, "#3c4148");
  // Threshold bars, centreline dashes, edge lights.
  for (let i = 0; i < 6; i++) {
    const x0 = RUNWAY.x - hw + 6 + i * (RUNWAY.width * 2 - 12) / 6;
    const a = project(s, x0, 5, RUNWAY.z - hl + 26), b = project(s, x0 + 5, 5, RUNWAY.z - hl + 26);
    const c = project(s, x0 + 5, 5, RUNWAY.z - hl + 92), d = project(s, x0, 5, RUNWAY.z - hl + 92);
    if (a && b && c && d) poly(ctx, [a, b, c, d], "#f4f1e6");
  }
  for (let z = -hl + 150; z < hl - 60; z += 110) {
    const a = project(s, RUNWAY.x - 2.4, 5, RUNWAY.z + z), b = project(s, RUNWAY.x + 2.4, 5, RUNWAY.z + z);
    const c = project(s, RUNWAY.x + 2.4, 5, RUNWAY.z + z + 58), d = project(s, RUNWAY.x - 2.4, 5, RUNWAY.z + z + 58);
    if (a && b && c && d) poly(ctx, [a, b, c, d], "#f8e9b8");
  }
  for (let z = -hl; z <= hl; z += 90) {
    for (const side of [-1, 1]) {
      const p = project(s, RUNWAY.x + side * (hw + 7), 7, RUNWAY.z + z);
      if (!p) continue;
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 2.2), 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = project(s, RUNWAY.x, 60, RUNWAY.z - hl);
  if (label && label.depth < 3200) {
    ctx.fillStyle = "rgba(255,240,200,0.92)";
    ctx.font = `600 ${Math.min(30, Math.max(13, label.scale * 26))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("HOME STRIP", label.x, label.y);
  }
}

function drawVillages(ctx, s) {
  for (const v of VILLAGES) {
    for (let i = 0; i < 14; i++) {
      const hx = v.x + ((i * 67) % 260) - 130, hz = v.z + ((i * 113) % 260) - 130;
      const base = project(s, hx, terrainHeight(hx, hz), hz);
      const top = project(s, hx, terrainHeight(hx, hz) + 17, hz);
      if (!base || !top || base.depth > 3600) continue;
      const w = Math.max(2, base.scale * 15);
      ctx.fillStyle = i % 3 ? "#e8dcc4" : "#d9c8a8";
      ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
      ctx.fillStyle = i % 2 ? "#a8503c" : "#8c4a34";
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, top.y); ctx.lineTo(base.x, top.y - w * 0.42);
      ctx.lineTo(base.x + w * 0.62, top.y); ctx.closePath(); ctx.fill();
    }
  }
}

function drawThermal(ctx, s, th, t) {
  const base = project(s, th.x, 0, th.z);
  if (!base || base.depth > 6500) return;
  const top = project(s, th.x, 1250, th.z);
  if (!top) return;
  const wBase = th.r * base.scale, wTop = th.r * 0.72 * top.scale;
  const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
  grad.addColorStop(0, "rgba(255,214,110,0.05)");
  grad.addColorStop(0.55, "rgba(255,196,84,0.20)");
  grad.addColorStop(1, "rgba(255,170,60,0.34)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - wBase, base.y); ctx.lineTo(top.x - wTop, top.y);
  ctx.lineTo(top.x + wTop, top.y); ctx.lineTo(base.x + wBase, base.y);
  ctx.closePath(); ctx.fill();
  // Spiral of rising motes.
  for (let i = 0; i < 42; i++) {
    const frac = (i / 42 + t * 0.045) % 1;
    const ang = i * 2.4 + t * 1.15 + frac * 7;
    const rr = th.r * (0.25 + 0.62 * frac);
    const p = project(s, th.x + Math.cos(ang) * rr, 40 + frac * 1180, th.z + Math.sin(ang) * rr);
    if (!p) continue;
    ctx.fillStyle = `rgba(255,226,150,${0.25 + frac * 0.6})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 4.5), 0, Math.PI * 2); ctx.fill();
  }
  // Birds circling in the lift — the oldest thermal marker there is.
  for (let i = 0; i < 5; i++) {
    const ang = t * 0.55 + i * 1.26;
    const bx = th.x + Math.cos(ang) * th.r * 0.55;
    const bz = th.z + Math.sin(ang) * th.r * 0.55;
    const p = project(s, bx, 760 + i * 55 + Math.sin(t + i) * 14, bz);
    if (!p) continue;
    const wing = Math.max(3, p.scale * 17), flap = Math.sin(t * 7 + i * 2) * wing * 0.35;
    ctx.strokeStyle = "rgba(38,34,40,0.88)"; ctx.lineWidth = Math.max(1.4, p.scale * 2.4);
    ctx.beginPath();
    ctx.moveTo(p.x - wing, p.y - flap); ctx.quadraticCurveTo(p.x - wing * 0.3, p.y + wing * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + wing * 0.3, p.y + wing * 0.22, p.x + wing, p.y - flap);
    ctx.stroke();
  }
  if (base.depth < 3400) {
    ctx.fillStyle = "rgba(255,232,175,0.95)";
    ctx.font = `600 ${Math.min(26, Math.max(12, base.scale * 24))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("▲ " + th.name, top.x, top.y - 12);
  }
}

function drawRing(ctx, s, ring, index, t) {
  const c = project(s, ring.x, ring.y, ring.z);
  if (!c || c.depth > 6500) return;
  const done = index < s.gate, next = index === s.gate;
  const rx = ring.r * c.scale, ry = ring.r * 0.92 * c.scale;
  const pulse = next ? 1 + Math.sin(t * 3.2) * 0.045 : 1;
  ctx.save();
  ctx.shadowColor = next ? "rgba(255,190,70,0.95)" : "rgba(120,220,255,0.6)";
  ctx.shadowBlur = next ? 26 : 10;
  ctx.strokeStyle = done ? "rgba(140,230,160,0.45)" : next ? "#ffc44d" : "rgba(150,225,255,0.85)";
  ctx.lineWidth = Math.max(2.5, c.scale * 7);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(1.2, c.scale * 2.4);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.94 * pulse, ry * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (c.depth < 3600) {
    ctx.fillStyle = next ? "#ffe6ae" : "rgba(220,242,255,0.9)";
    ctx.font = `600 ${Math.min(30, Math.max(12, c.scale * 25))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText((done ? "✓ " : "") + ring.label, c.x, c.y - ry - 14);
  }
}

function drawCloud(ctx, s, c) {
  const p = project(s, c.x, c.y, c.z);
  if (!p || p.depth > 7000 || p.depth < 1100) return;
  const w = c.s * p.scale;
  ctx.fillStyle = "rgba(255,248,238,0.66)";
  for (const [ox, oy, r] of [[-0.42, 0.08, 0.34], [-0.12, -0.10, 0.46], [0.24, -0.04, 0.40], [0.52, 0.10, 0.28]]) {
    ctx.beginPath();
    ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(240,205,170,0.5)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.13, w * 0.62, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
}

function drawTrail(ctx, s) {
  if (s.trail.length < 3) return;
  ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 2.4;
  ctx.beginPath();
  let started = false;
  for (const p of s.trail) {
    const q = project(s, p.x, p.y, p.z);
    if (!q) continue;
    if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
}

function drawGlider(ctx, s, t) {
  const cx = W / 2, cy = H * 0.60 + Math.sin(s.pitch) * 60 + Math.sin(t * 1.7) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll * 0.92);
  const span = Math.min(560, W * 0.44);
  // Long elegant wings with dihedral and upturned tips.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, 0, side * span / 2, 0);
    grad.addColorStop(0, "#f6f1e4"); grad.addColorStop(0.75, "#e9e2d0"); grad.addColorStop(1, "#d8543e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 16, -6);
    ctx.quadraticCurveTo(side * span * 0.34, -34, side * span / 2, -58);
    ctx.lineTo(side * span / 2, -40);
    ctx.quadraticCurveTo(side * span * 0.34, -8, side * 20, 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,70,50,0.35)"; ctx.lineWidth = 1.6; ctx.stroke();
    // Aileron line + registration stripe.
    ctx.strokeStyle = "rgba(120,90,60,0.4)";
    ctx.beginPath();
    ctx.moveTo(side * span * 0.30, -20); ctx.quadraticCurveTo(side * span * 0.42, -34, side * span * 0.485, -48);
    ctx.stroke();
    // Nav light: red left, green right, blinking strobe.
    ctx.fillStyle = side < 0 ? "#ff4b3e" : "#38e07a";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * span / 2, -50, 5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Fuselage, tail boom, T-tail.
  const body = ctx.createLinearGradient(-24, 0, 24, 0);
  body.addColorStop(0, "#cfc6b2"); body.addColorStop(0.5, "#fdfaf0"); body.addColorStop(1, "#c9bfa9");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -92);
  ctx.quadraticCurveTo(30, -52, 25, 6);
  ctx.quadraticCurveTo(20, 78, 7, 128);
  ctx.lineTo(-7, 128);
  ctx.quadraticCurveTo(-20, 78, -24, 6);
  ctx.quadraticCurveTo(-30, -52, 0, -92);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,70,50,0.4)"; ctx.stroke();
  ctx.fillStyle = "#d8543e";
  ctx.beginPath(); ctx.moveTo(-72, 122); ctx.lineTo(72, 122); ctx.lineTo(58, 140); ctx.lineTo(-58, 140); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b8432f";
  ctx.beginPath(); ctx.moveTo(-4, 84); ctx.lineTo(4, 84); ctx.lineTo(9, 130); ctx.lineTo(-9, 130); ctx.closePath(); ctx.fill();
  // Canopy with pilot silhouette and sun glint.
  const canopy = ctx.createLinearGradient(-18, -92, 18, -28);
  canopy.addColorStop(0, "#9fd4e8"); canopy.addColorStop(0.5, "#2c5d80"); canopy.addColorStop(1, "#173a55");
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(0, -42, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(20,26,36,0.85)";
  ctx.beginPath(); ctx.arc(0, -50, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-7, -60, 4.5, 11, 0.35, 0, Math.PI * 2); ctx.fill();
  // Name on the tail boom.
  ctx.fillStyle = "#7a4a2c";
  ctx.font = "700 13px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("T H E R M A L", 0, 66);
  ctx.restore();
}

function drawStallBuffet(ctx, s, t) {
  ctx.fillStyle = `rgba(255,70,50,${0.10 + s.stall * 0.14})`;
  ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, H - 10, W, 10);
  ctx.fillStyle = "#ffd9d2";
  ctx.font = "700 26px Georgia, serif"; ctx.textAlign = "center";
  if (Math.sin(t * 9) > -0.2) ctx.fillText("STALL — nose down, regain speed", W / 2, H * 0.30);
}
