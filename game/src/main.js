// THERMAL entry point: input (keyboard + mouse), fixed-step loop, restart.
// Screenshot poses (?shot=thermal|ring|landing) place the glider mid-sortie
// so the cover shots are real renders of this same code, mid-flight.
import { newFlight, stepFlight } from "./flight.js";
import { renderScene } from "./render.js";
import { drawHud } from "./hud.js";
import { startAudio, updateAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const shot = new URLSearchParams(location.search).get("shot");
let state = newFlight(shot);
const keys = new Set();
let mouse = null;

function resize() {
  canvas.width = Math.min(1600, window.innerWidth);
  canvas.height = Math.min(1000, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();
if (shot) {
  canvas.width = 1280; canvas.height = 720;
  document.getElementById("help").style.display = "none";
}

window.addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  startAudio();
  if (e.key.toLowerCase() === "r") state = newFlight(shot);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointermove", (e) => { mouse = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerdown", startAudio);

function readInput() {
  let roll = 0, pitch = 0;
  if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) roll += 1;
  if (keys.has("arrowup") || keys.has("w")) pitch += 1;    // pull: climb, spend speed
  if (keys.has("arrowdown") || keys.has("s")) pitch -= 1;  // push: dive, gain speed
  if (mouse && roll === 0 && pitch === 0) {
    roll = Math.max(-1, Math.min(1, (mouse.x / window.innerWidth - 0.5) * 2.4));
    pitch = Math.max(-1, Math.min(1, (0.5 - mouse.y / window.innerHeight) * 2.0));
    if (Math.abs(roll) < 0.08) roll = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }
  return { roll, pitch, brake: keys.has("shift") || keys.has(" ") };
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += dt;
  const input = shot && keys.size === 0 && !mouse
    ? { roll: state.roll / 0.85, pitch: state.pitch / 0.34, brake: false }
    : readInput();
  while (acc >= 1 / 60) { stepFlight(state, input, 1 / 60); acc -= 1 / 60; }
  renderScene(ctx, state, now / 1000);
  drawHud(ctx, state);
  updateAudio(state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
