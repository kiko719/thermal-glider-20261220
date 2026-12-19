// Instruments, lit like a real panel at dusk: altimeter, airspeed, variometer,
// compass tape, thermal-lift meter, energy and hull — plus mission and score.
import { RINGS } from "./world.js";
import { objectiveText } from "./flight.js";

export function drawHud(ctx, s) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  drawTopBar(ctx, s, W);
  drawCompass(ctx, s, W);
  drawPanel(ctx, s, W, H);
  drawObjectiveArrow(ctx, s, W, H);
  if (s.state !== "flying") drawEndCard(ctx, s, W, H);
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(10,20,36,0.72)";
  ctx.strokeStyle = "rgba(255,214,140,0.55)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function drawTopBar(ctx, s, W) {
  panel(ctx, W / 2 - 430, 14, 860, 64);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98c";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("THERMAL", W / 2 - 330, 42);
  ctx.fillStyle = "rgba(255,240,210,0.75)";
  ctx.font = "italic 13px Georgia, serif";
  ctx.fillText("ride the rising air", W / 2 - 330, 64);
  ctx.fillStyle = "#fff3da";
  ctx.font = "600 19px Georgia, serif";
  ctx.fillText(objectiveText(s), W / 2 + 60, 42);
  ctx.fillStyle = s.lift > 1.2 ? "#ffe08a" : "rgba(255,240,210,0.8)";
  ctx.font = "15px Georgia, serif";
  const liftText = s.lift > 0.4
    ? `In lift: ${s.lift.toFixed(1)} m/s rising air`
    : s.nearestThermal
      ? `Nearest thermal: ${s.nearestThermal.name}, ${Math.round(s.nearestThermalDist)} m`
      : "";
  ctx.fillText(liftText, W / 2 + 60, 66);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd98c"; ctx.font = "700 21px Georgia, serif";
  ctx.fillText(String(s.score), W / 2 + 405, 42);
  ctx.fillStyle = "rgba(255,240,210,0.75)"; ctx.font = "13px Georgia, serif";
  ctx.fillText(`score · gates ${s.gate}/${RINGS.length} · ${fmtTime(s.time)}`, W / 2 + 405, 64);
  ctx.textAlign = "left";
}

function fmtTime(t) {
  const m = Math.floor(t / 60), sec = Math.floor(t % 60);
  return m + ":" + String(sec).padStart(2, "0");
}

function drawCompass(ctx, s, W) {
  const w = 380, x = W / 2 - w / 2, y = 88;
  panel(ctx, x, y, w, 34, 10);
  const headingDeg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 3, w - 8, 28, 8); ctx.clip();
  ctx.textAlign = "center"; ctx.font = "600 15px Georgia, serif";
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((headingDeg + d) / 15) * 15;
    const px = W / 2 + (deg - headingDeg) * 3.1;
    const label = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW", 360: "N" }[((deg % 360) + 360) % 360]
      || String(((deg % 360) + 360) % 360);
    ctx.fillStyle = label === "N" ? "#ffd98c" : "rgba(255,243,218,0.9)";
    ctx.fillText(label, px, y + 23);
  }
  ctx.restore();
  ctx.fillStyle = "#ffc44d";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, y + 2); ctx.lineTo(W / 2 + 7, y + 2); ctx.lineTo(W / 2, y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3da"; ctx.font = "700 14px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, "0")}°`, x + w + 14, y + 23);
}

function gauge(ctx, cx, cy, r, label, value, unit, frac, colour) {
  ctx.save();
  ctx.shadowColor = "rgba(255,190,90,0.55)"; ctx.shadowBlur = 16;
  ctx.fillStyle = "#101c2e";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,214,140,0.8)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = "rgba(255,240,210,0.65)"; ctx.lineWidth = i % 5 ? 1.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16)); ctx.stroke();
  ctx.fillStyle = "#ffd98c";
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3da"; ctx.font = "700 19px Georgia, serif";
  ctx.fillText(value, cx, cy + r * 0.52);
  ctx.fillStyle = "rgba(255,240,210,0.72)"; ctx.font = "11px Georgia, serif";
  ctx.fillText(label + " " + unit, cx, cy + r * 0.52 + 15);
}

function drawPanel(ctx, s, W, H) {
  const pw = 690, ph = 132, x = W / 2 - pw / 2, y = H - ph - 14;
  panel(ctx, x, y, pw, ph, 18);
  const altFt = Math.round(s.y * 3.281);
  gauge(ctx, x + 82, y + 66, 54, "ALTITUDE", altFt.toLocaleString("en-US"), "ft", s.y / 1400, "#ffd98c");
  gauge(ctx, x + 212, y + 66, 54, "AIRSPEED", String(Math.round(s.speed)), "kt", s.speed / 120, s.stall > 0 ? "#ff6a55" : "#9fe0ff");
  gauge(ctx, x + 342, y + 66, 54, "VARIO", (s.vario >= 0 ? "+" : "") + s.vario.toFixed(1), "m/s", (s.vario + 5) / 11, s.vario > 0.3 ? "#8fe388" : "#ffb08a");
  // Thermal lift + energy + hull bars.
  const bx = x + 430;
  bar(ctx, bx, y + 30, 220, "THERMAL LIFT", Math.min(1, s.lift / 6), "#ffc44d", s.lift.toFixed(1) + " m/s");
  const energy = Math.min(1, (s.y / 1200) * 0.65 + (s.speed / 110) * 0.35);
  bar(ctx, bx, y + 66, 220, "ENERGY (height + speed)", energy, "#9fe0ff", Math.round(energy * 100) + "%");
  bar(ctx, bx, y + 102, 220, "HULL", s.hull / 100, s.hull > 45 ? "#8fe388" : "#ff6a55", Math.round(s.hull) + "%");
  if (s.brake) {
    ctx.fillStyle = "#ffd98c"; ctx.font = "700 13px Georgia, serif"; ctx.textAlign = "left";
    ctx.fillText("DIVE-BRAKES OUT", bx, y + 20);
  }
  // Pilot message line above the panel.
  if (s.message) {
    ctx.textAlign = "center";
    ctx.font = "italic 600 17px Georgia, serif";
    const w = ctx.measureText(s.message).width + 36;
    panel(ctx, W / 2 - w / 2, y - 46, w, 34, 10);
    ctx.fillStyle = "#fff3da";
    ctx.fillText(s.message, W / 2, y - 24);
  }
}

function bar(ctx, x, y, w, label, frac, colour, value) {
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,240,210,0.78)"; ctx.font = "11px Georgia, serif";
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), 11, 5); ctx.fill();
  ctx.fillStyle = "#fff3da"; ctx.font = "600 12px Georgia, serif"; ctx.textAlign = "right";
  ctx.fillText(value, x + w, y - 5);
}

function drawObjectiveArrow(ctx, s, W, H) {
  if (s.state !== "flying") return;
  const target = RINGS[s.gate] || { x: 0, z: 8300, y: 0, label: "Home Strip" };
  const bearing = Math.atan2(target.x - s.x, target.z - s.z);
  let rel = bearing - s.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const d = Math.round(Math.hypot(target.x - s.x, target.z - s.z));
  const cx = W - 92, cy = 168;
  panel(ctx, cx - 62, cy - 58, 124, 116, 14);
  ctx.save(); ctx.translate(cx, cy - 8); ctx.rotate(rel);
  ctx.fillStyle = "#ffc44d";
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(13, 16); ctx.lineTo(0, 6); ctx.lineTo(-13, 16);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3da"; ctx.font = "600 13px Georgia, serif";
  ctx.fillText(target.label.replace(/^Gate \d+ · /, ""), cx, cy + 34);
  ctx.fillStyle = "rgba(255,240,210,0.75)"; ctx.font = "12px Georgia, serif";
  ctx.fillText(d.toLocaleString("en-US") + " m", cx, cy + 50);
  void H;
}

function drawEndCard(ctx, s, W, H) {
  panel(ctx, W / 2 - 330, H / 2 - 120, 660, 220, 20);
  ctx.textAlign = "center";
  ctx.fillStyle = s.state === "landed" ? "#8fe388" : "#ffb08a";
  ctx.font = "700 40px Georgia, serif";
  ctx.fillText(s.state === "landed" ? "LANDED — SORTIE COMPLETE" : "DOWN IN THE FIELDS", W / 2, H / 2 - 58);
  ctx.fillStyle = "#fff3da"; ctx.font = "18px Georgia, serif";
  wrap(ctx, s.message, W / 2, H / 2 - 18, 580, 25);
  ctx.fillStyle = "#ffd98c"; ctx.font = "700 24px Georgia, serif";
  ctx.fillText(`Score ${s.score} · Gates ${s.gate}/${RINGS.length} · Hull ${Math.round(s.hull)}% · ${fmtTime(s.time)}`, W / 2, H / 2 + 62);
  ctx.fillStyle = "rgba(255,240,210,0.8)"; ctx.font = "16px Georgia, serif";
  ctx.fillText("Press R to fly again — cleaner, higher, braver", W / 2, H / 2 + 92);
}

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(" "); let line = "", yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { ctx.fillText(line, x, yy); yy += lh; line = ""; }
    line += w + " ";
  }
  ctx.fillText(line.trim(), x, yy);
}
