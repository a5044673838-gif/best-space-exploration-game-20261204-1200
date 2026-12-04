// Starfall Salvage: the world and its rules. Everything the game simulates
// lives here and nowhere else, so the simulation can run headless (the
// screenshot scenes step it in Node) exactly as it runs in the browser.
import {
  ANOMALY_DRAIN, BODY_COUNT, DOCK_RANGE, FUEL_MAX, HARVEST_RANGE,
  HARVEST_SECONDS, HIDDEN_COUNT, MIN_BODY_GAP, QUOTA, REFUEL_MIN,
  REFUEL_SOLS, SCAN_FUEL, SCAN_RANGE, SHIP, SOL_SECONDS, STORM_SOLS,
  WORLD,
} from './config.js';
import { int, mulberry32, pick, shuffle } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const EVENT_SCAN = 'scan';
export const EVENT_HARVEST = 'harvest';
export const EVENT_REVEAL = 'reveal';
export const EVENT_REFUEL = 'refuel';
export const EVENT_WIN = 'win';
export const EVENT_LOSE = 'lose';
export const EVENT_ALARM = 'alarm';

/** Contents a body can hold: ore is common, data reveals the map, relics pay best. */
function contentsFor(rng, kind) {
  if (kind === 'planet') return { ore: int(rng, 8, 14), data: int(rng, 0, 2), relic: int(rng, 0, 1) };
  if (kind === 'derelict') return { ore: int(rng, 4, 8), data: int(rng, 2, 5), relic: int(rng, 0, 2) };
  if (kind === 'asteroid') return { ore: int(rng, 6, 12), data: 0, relic: int(rng, 0, 1) };
  return { ore: 0, data: int(rng, 6, 10), relic: int(rng, 3, 6) }; // anomaly
}

function valueOf(contents) {
  return contents.ore + contents.data * 2 + contents.relic * 4;
}

function farEnough(x, y, placed) {
  return placed.every((b) => Math.hypot(b.x - x, b.y - y) >= MIN_BODY_GAP);
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = [{
    id: 0, kind: 'station', name: 'Haven Dock', x: 320, y: WORLD.height / 2,
    radius: 34, contents: { ore: 0, data: 0, relic: 0 }, scanned: true,
    harvested: false, hidden: false, ring: false,
  }];
  const kinds = shuffle(rng, [
    'planet', 'planet', 'planet', 'planet',
    'derelict', 'derelict', 'derelict',
    'asteroid', 'asteroid', 'asteroid',
    'anomaly', 'anomaly', 'anomaly',
  ]).slice(0, BODY_COUNT);
  const names = shuffle(rng, [
    'Kestrel-3', 'Vega Prime', 'Halcyon Deep', 'Meridian Reach', 'Orpheus Gate',
    'Callisto Drift', 'Icarus Wreck', 'Nyx Hollow', 'Solace Field', 'Tempest Eye',
    'Zephyr Belt', 'Ondine Shallows', 'Pallas Ruin',
  ]);
  const hiddenIds = new Set(
    shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]).slice(0, HIDDEN_COUNT),
  );
  for (let i = 0; i < BODY_COUNT; i += 1) {
    const kind = kinds[i];
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 200; tries += 1) {
      x = 420 + rng() * (WORLD.width - 840);
      y = 220 + rng() * (WORLD.height - 440);
      if (farEnough(x, y, bodies)) break;
    }
    const contents = contentsFor(rng, kind);
    bodies.push({
      id: i + 1,
      kind,
      name: names[i],
      x,
      y,
      radius: kind === 'planet' ? int(rng, 42, 58) : kind === 'anomaly' ? int(rng, 26, 34) : int(rng, 28, 40),
      contents,
      value: valueOf(contents),
      scanned: false,
      harvested: false,
      hidden: hiddenIds.has(i + 1),
      ring: kind === 'planet' && rng() < 0.5,
    });
  }
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 0.5 + rng() * 1.6, tw: rng() * Math.PI * 2 });
  }
  return {
    seed,
    rng,
    bodies,
    stars,
    ship: { x: 320, y: WORLD.height / 2, vx: 0, vy: 0, angle: 0, fuel: FUEL_MAX, thrusting: false },
    time: 0, // sols elapsed
    cargo: { ore: 0, data: 0, relic: 0, value: 0 },
    log: [],
    screen: SCREEN_TITLE,
    over: null, // 'win' | 'adrift' | 'storm'
    target: null, // { body } | { x, y } | null
    scanPulse: null, // { x, y, t } expanding ring, seconds since start
    harvest: null, // { body, progress } while channelling
    stats: { scans: 0, harvests: 0, distance: 0, refuels: 0 },
    alarmRaised: false,
  };
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed);
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
}

function log(world, text) {
  world.log.unshift({ sol: world.time, text });
  if (world.log.length > 40) world.log.length = 40;
}

function nearestBody(world, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const body of world.bodies) {
    if (body.hidden || body.kind === 'station') continue;
    const d = Math.hypot(body.x - world.ship.x, body.y - world.ship.y) - body.radius;
    if (d < bestD) { bestD = d; best = body; }
  }
  return best;
}

function revealHidden(world, events) {
  const hidden = world.bodies.find((b) => b.hidden);
  if (!hidden) return;
  hidden.hidden = false;
  events.push({ type: EVENT_REVEAL, text: `New signal charted: ${hidden.name} (${hidden.kind})` });
  log(world, `New signal charted: ${hidden.name}`);
}

export function scanBody(world, events) {
  const body = nearestBody(world, SCAN_RANGE);
  if (!body || body.scanned) return false;
  if (world.ship.fuel < SCAN_FUEL) return false;
  world.ship.fuel -= SCAN_FUEL;
  if (body.kind === 'anomaly') world.ship.fuel = Math.max(0, world.ship.fuel - ANOMALY_DRAIN);
  body.scanned = true;
  world.stats.scans += 1;
  world.scanPulse = { x: body.x, y: body.y, t: 0 };
  const parts = [];
  if (body.contents.ore) parts.push(`${body.contents.ore} ore`);
  if (body.contents.data) parts.push(`${body.contents.data} data`);
  if (body.contents.relic) parts.push(`${body.contents.relic} relic`);
  const found = parts.length > 0 ? parts.join(', ') : 'nothing worth taking';
  const text = `Scanned ${body.name}: ${found}`;
  events.push({ type: EVENT_SCAN, text });
  log(world, text);
  return true;
}

function finishHarvest(world, body, events) {
  body.harvested = true;
  world.stats.harvests += 1;
  world.cargo.ore += body.contents.ore;
  world.cargo.data += body.contents.data;
  world.cargo.relic += body.contents.relic;
  world.cargo.value += body.value;
  const text = `Salvaged ${body.name} (+${body.value} value)`;
  events.push({ type: EVENT_HARVEST, text });
  log(world, text);
  if (body.contents.data > 0) revealHidden(world, events);
  if (world.cargo.value >= QUOTA && world.over === null) {
    world.over = 'win';
    world.screen = SCREEN_OVER;
    events.push({ type: EVENT_WIN, text: `Quota met: ${world.cargo.value} salvage. Mission complete.` });
    log(world, `Quota met: ${world.cargo.value} salvage. Mission complete.`);
  }
}

export function dockRefuel(world, events) {
  const dock = world.bodies[0];
  const d = Math.hypot(dock.x - world.ship.x, dock.y - world.ship.y) - dock.radius;
  if (d > DOCK_RANGE || world.ship.fuel >= REFUEL_MIN) return false;
  world.ship.fuel = FUEL_MAX;
  world.time += REFUEL_SOLS;
  world.stats.refuels += 1;
  const text = 'Refuelled at Haven Dock (fuel full, -0.5 sol)';
  events.push({ type: EVENT_REFUEL, text });
  log(world, text);
  return true;
}

/**
 * Advance the world by `dt` seconds. `input` is { tx, ty, scan, harvest, dock }
 * where tx/ty is a -1..1 thrust vector (keyboard or autopilot), scan/harvest/dock
 * are edge-triggered booleans for this step. Returns the events of this step.
 */
export function stepWorld(world, dt, input) {
  const events = [];
  if (world.screen !== SCREEN_PLAY || world.over !== null) return events;
  const ship = world.ship;
  world.time += dt / SOL_SECONDS;

  // Thrust: a vector the pilot (or the autopilot) asks for, fuel permitting.
  let tx = input.tx || 0;
  let ty = input.ty || 0;
  const mag = Math.hypot(tx, ty);
  if (mag > 1) { tx /= mag; ty /= mag; }
  ship.thrusting = mag > 0.05 && ship.fuel > 0;
  if (ship.thrusting) {
    ship.vx += tx * SHIP.accel * dt;
    ship.vy += ty * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * dt);
    if (mag > 0.05) ship.angle = Math.atan2(ty, tx);
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const nx = ship.x + ship.vx * dt;
  const ny = ship.y + ship.vy * dt;
  world.stats.distance += Math.hypot(nx - ship.x, ny - ship.y);
  ship.x = Math.max(40, Math.min(WORLD.width - 40, nx));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ny));
  if (ship.x !== nx) ship.vx = 0;
  if (ship.y !== ny) ship.vy = 0;

  if (world.scanPulse) {
    world.scanPulse.t += dt;
    if (world.scanPulse.t > 1.2) world.scanPulse = null;
  }

  if (input.scan) scanBody(world, events);
  if (input.dock) dockRefuel(world, events);

  // Harvest: hold near a scanned body to channel it into the hold.
  const near = nearestBody(world, HARVEST_RANGE);
  if (input.harvest && near && near.scanned && !near.harvested) {
    if (!world.harvest || world.harvest.body !== near) world.harvest = { body: near, progress: 0 };
    world.harvest.progress += dt / HARVEST_SECONDS;
    if (world.harvest.progress >= 1) {
      finishHarvest(world, near, events);
      world.harvest = null;
    }
  } else if (world.harvest) {
    world.harvest = null;
  }

  // Low-fuel alarm, once, at 20 fuel.
  if (ship.fuel <= 20 && !world.alarmRaised) {
    world.alarmRaised = true;
    events.push({ type: EVENT_ALARM, text: 'Warning: fuel below 20' });
    log(world, 'Warning: fuel below 20');
  }
  if (ship.fuel > 25) world.alarmRaised = false;

  // Endings.
  if (world.over === null && ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 6) {
    world.over = 'adrift';
    world.screen = SCREEN_OVER;
    events.push({ type: EVENT_LOSE, text: 'Out of fuel and adrift. The Verge keeps its salvage.' });
    log(world, 'Out of fuel and adrift.');
  } else if (world.over === null && world.time >= STORM_SOLS) {
    world.over = 'storm';
    world.screen = SCREEN_OVER;
    events.push({ type: EVENT_LOSE, text: 'The solar storm arrived before the quota was met.' });
    log(world, 'The solar storm arrived.');
  }
  return events;
}

/** Steer toward a point: returns a -1..1 thrust vector with braking near arrival. */
export function steerToward(world, x, y) {
  const ship = world.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return { tx: 0, ty: 0 };
  // Desired speed falls as we close in, so the ship brakes instead of overshooting.
  const want = Math.min(SHIP.maxSpeed, 90 + dist * 0.55);
  const vx = (dx / dist) * want;
  const vy = (dy / dist) * want;
  const ax = vx - ship.vx;
  const ay = vy - ship.vy;
  const a = Math.hypot(ax, ay);
  if (a < 8) return { tx: 0, ty: 0 };
  const scale = Math.min(1, a / SHIP.accel);
  return { tx: (ax / a) * scale, ty: (ay / a) * scale };
}

export function bodyValue(body) {
  return valueOf(body.contents);
}
