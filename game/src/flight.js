// Glider flight model: no engine, ever. Height is money, speed is change,
// and a thermal is the only bank that pays out. Energy discipline is the game.
import { THERMALS, RINGS, RUNWAY, MISSIONS, terrainHeight, thermalLiftAt } from "./world.js";

export function newFlight(shot) {
  const s = {
    x: 0, z: -350, y: 520,          // metres; y is altitude
    heading: 0,                      // radians, 0 = north
    speed: 52,                       // knots
    pitch: 0, roll: 0,               // radians, smoothed
    vario: 0, lift: 0,               // m/s
    hull: 100, score: 0, time: 0,
    gate: 0, mission: 0, toppedOut: false,
    state: "flying",                 // flying | landed | crashed
    message: "Find the gold column over the wheat — circle inside it to climb.",
    messageAt: 0, stall: 0, brake: false,
    trail: [],
  };
  if (shot === "thermal") {
    Object.assign(s, { x: -40, z: 740, y: 610, heading: 0.18, speed: 47, roll: -0.42, mission: 0, score: 120 });
  } else if (shot === "ring") {
    Object.assign(s, { x: 430, z: 3520, y: 705, heading: 0.05, speed: 58, roll: 0.18, gate: 2, mission: 3, score: 640,
      message: "Gate 3 ahead — dive a touch, thread it clean, keep the speed." });
  } else if (shot === "landing") {
    Object.assign(s, { x: 58, z: 7660, y: 310, heading: -0.06, speed: 49, roll: 0.05, pitch: -0.16, gate: 6, mission: 7, score: 1480,
      message: "Home strip ahead — brakes ready, aim for the threshold bars." });
  }
  return s;
}

export function stepFlight(s, input, dt) {
  if (s.state !== "flying") return s;
  s.time += dt;

  // Controls answer at every speed, but a slow glider answers mushily.
  const authority = Math.min(1, Math.max(0.35, s.speed / 55));
  const targetRoll = input.roll * 0.85;
  const targetPitch = input.pitch * 0.34;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.2 * authority);
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.6 * authority);
  s.brake = input.brake;

  // Banked flight turns; steeper bank turns faster and sinks harder.
  const turnRate = Math.tan(s.roll) * 9.81 / Math.max(18, s.speed * 0.514);
  s.heading += turnRate * dt * 0.62;

  // Speed trades against height: dive to gain, climb to spend.
  const polarSink = 0.72 + Math.pow(Math.max(0, s.speed - 46), 2) / 620
                  + Math.pow(Math.max(0, 40 - s.speed), 2) / 260;
  const loadSink = Math.abs(Math.sin(s.roll)) * 0.85;
  const brakeSink = s.brake ? 2.6 : 0;
  const { lift, nearest, nearestDist } = thermalLiftAt(s.x, s.z, s.y);
  s.lift = lift;
  s.nearestThermal = nearest;
  s.nearestThermalDist = nearestDist;

  s.stall = s.speed < 34 ? Math.min(1, (34 - s.speed) / 8) : 0;
  s.vario = lift - polarSink - loadSink - brakeSink - s.stall * 3.4
          - Math.sin(s.pitch) * s.speed * 0.16;
  s.speed += (-Math.sin(s.pitch) * 26 - (s.speed - 50) * 0.055
             - (s.brake ? 7 : 0) - s.stall * 4) * dt;
  s.speed = Math.max(24, Math.min(118, s.speed));

  const v = s.speed * 0.514; // knots to m/s
  s.x += Math.sin(s.heading) * v * dt;
  s.z += Math.cos(s.heading) * v * dt;
  s.y += s.vario * dt;
  s.trail.push({ x: s.x, z: s.z, y: s.y });
  if (s.trail.length > 90) s.trail.shift();

  // Mission bookkeeping.
  if (s.mission === 0 && s.y * 3.281 >= 1900) {
    s.mission = 1; s.score += 200;
    say(s, "1,900 ft — topped out. Now thread Gate 1 over the wheat.");
  }
  const gate = RINGS[s.gate];
  if (gate) {
    const d = Math.hypot(s.x - gate.x, s.z - gate.z, (s.y - gate.y) * 1.4);
    if (d < gate.r) {
      s.score += 180 + Math.round(Math.max(0, s.y - gate.y) * 0.2);
      s.gate += 1;
      s.mission = Math.min(MISSIONS.length - 1, s.gate + 1);
      say(s, gate.label + " threaded. " + (RINGS[s.gate] ? "Next: " + RINGS[s.gate].label + "." : "Final glide — set up the landing."));
    }
  }
  if (lift > 2.4 && s.vario > 1.6 && s.time - s.messageAt > 14) {
    say(s, "Strong lift in the " + nearest.name + " — keep circling, watch the vario sing.");
  }

  // Ground contact: the runway forgives, the fields do not.
  const ground = terrainHeight(s.x, s.z);
  if (s.y <= ground + 2) {
    const onStrip = Math.abs(s.x - RUNWAY.x) < RUNWAY.width
      && s.z > RUNWAY.z - RUNWAY.length / 2 && s.z < RUNWAY.z + RUNWAY.length / 2;
    const aligned = Math.abs(((s.heading + Math.PI) % (2 * Math.PI)) - Math.PI) < 0.22;
    if (onStrip && aligned && s.speed < 62 && s.vario > -3.2 && s.gate >= RINGS.length) {
      s.state = "landed";
      s.score += 400 + Math.round(s.hull * 2) + Math.max(0, 300 - Math.round(s.time));
      say(s, "Touchdown on the home strip. The valley let you borrow its air — and you gave it back gently.");
    } else if (onStrip && s.speed >= 62) {
      s.state = "crashed"; s.hull = Math.max(0, s.hull - 55);
      say(s, "Too fast — you floated, porpoised, and bent the glider. Dive-brakes exist for this.");
    } else {
      s.state = "crashed"; s.hull = Math.max(0, s.hull - 70);
      say(s, "You ran out of sky over the fields. Height is money: never spend it all at once.");
    }
    s.y = ground + 2;
  }
  return s;
}

function say(s, text) { s.message = text; s.messageAt = s.time; }

export function objectiveText(s) {
  if (s.state === "landed") return "Sortie complete — press R to fly it again cleaner";
  if (s.state === "crashed") return "Sortie over — press R and keep more height in hand";
  return MISSIONS[s.mission];
}

export { THERMALS, RINGS, RUNWAY };
