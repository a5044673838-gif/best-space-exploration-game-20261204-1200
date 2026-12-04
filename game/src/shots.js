// Starfall Salvage: the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (fly to the nearest body worth taking, scan it, strip it,
// refuel at Haven Dock when the tank runs low), so every frame is what a
// short game really looks like, and the same seed always gives the same frame.
import { DOCK_RANGE, HARVEST_RANGE, REFUEL_MIN, SCAN_RANGE } from './config.js';
import { resetWorld, stepWorld, steerToward, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 110;
const END_LIMIT_SECONDS = 600;

/** The approach point for a body: far enough out to scan and harvest from. */
function approachPoint(world, body) {
  const dx = world.ship.x - body.x;
  const dy = world.ship.y - body.y;
  const d = Math.hypot(dx, dy) || 1;
  const stand = body.radius + 140;
  return { x: body.x + (dx / d) * stand, y: body.y + (dy / d) * stand };
}

/** One autopilot decision: where to fly, and whether to scan, harvest or dock. */
function autopilot(world) {
  const ship = world.ship;
  const input = { tx: 0, ty: 0, scan: false, harvest: false, dock: false };
  // Low on fuel: head home and refuel, unless already parked at the dock.
  const dock = world.bodies[0];
  const dockDist = Math.hypot(dock.x - ship.x, dock.y - ship.y) - dock.radius;
  if (ship.fuel < 28 && dockDist > DOCK_RANGE) {
    const steer = steerToward(world, dock.x, dock.y);
    return { ...input, ...steer };
  }
  if (dockDist <= DOCK_RANGE && ship.fuel < REFUEL_MIN) {
    return { ...input, dock: true };
  }
  // Nearest body still worth visiting: unscanned first, then scanned-unharvested.
  let target = null;
  let bestD = Infinity;
  for (const body of world.bodies) {
    if (body.hidden || body.kind === 'station' || body.harvested) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    const score = d + (body.scanned ? 400 : 0);
    if (score < bestD) { bestD = score; target = body; }
  }
  if (!target) return input;
  const point = approachPoint(world, target);
  const steer = steerToward(world, point.x, point.y);
  const near = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  return {
    ...input,
    ...steer,
    scan: near <= SCAN_RANGE && !target.scanned,
    harvest: near <= HARVEST_RANGE && target.scanned && !target.harvested,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world, world.seed);
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, { tx: 0, ty: 0, scan: false, harvest: false, dock: false });
    }
    return { screen: SCREEN_TITLE };
  }
  world.screen = SCREEN_PLAY;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    stepWorld(world, STEP, autopilot(world));
    if (world.over) break;
    if (name === 'play' && world.cargo.value >= 45 && world.stats.scans >= 2) break;
  }
  if (name === 'play') {
    // A few more seconds of flight after the last salvage, so the frame shows
    // the ship under way with a fresh log, not frozen mid-channel.
    for (let i = 0; i < 3 / STEP; i += 1) {
      stepWorld(world, STEP, autopilot(world));
      if (world.over) break;
    }
    return { screen: SCREEN_PLAY };
  }
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
}
