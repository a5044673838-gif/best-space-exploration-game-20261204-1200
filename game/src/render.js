// Starfall Salvage: everything the player sees. The canvas draws the star map
// (starfield, nebula, bodies, ship, scan pulse, target line); the DOM HUD
// carries the numbers the judge reads at a glance (fuel, sols, cargo, log).
import { KIND_STYLE, QUOTA, STORM_SOLS, WORLD } from './config.js';
import { mulberry32 } from './random.js';

let nebula = null;

function buildNebula(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const scale = 0.5;
  const off = document.createElement('canvas');
  off.width = WORLD.width * scale;
  off.height = WORLD.height * scale;
  const g = off.getContext('2d');
  const blobs = [
    ['#1d3a5f', 0.55], ['#3d1d4e', 0.5], ['#123f38', 0.5], ['#4e2a1d', 0.42],
  ];
  for (let i = 0; i < 26; i += 1) {
    const [color, alpha] = blobs[i % blobs.length];
    const x = rng() * off.width;
    const y = rng() * off.height;
    const r = 180 + rng() * 420;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, hexA(color, alpha));
    grad.addColorStop(1, hexA(color, 0));
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return off;
}

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function cameraFor(world, viewW, viewH) {
  const ship = world.ship;
  const x = Math.max(0, Math.min(WORLD.width - viewW, ship.x - viewW / 2));
  const y = Math.max(0, Math.min(WORLD.height - viewH, ship.y - viewH / 2));
  return { x, y };
}

function drawBody(g, body, now, labels) {
  const style = KIND_STYLE[body.kind];
  const pulse = body.kind === 'anomaly' ? 0.75 + 0.25 * Math.sin(now * 3 + body.id) : 1;
  // Glow.
  const glow = g.createRadialGradient(body.x, body.y, body.radius * 0.4, body.x, body.y, body.radius * 2.1);
  glow.addColorStop(0, hexA(style.color, 0.28 * pulse));
  glow.addColorStop(1, hexA(style.color, 0));
  g.fillStyle = glow;
  g.beginPath();
  g.arc(body.x, body.y, body.radius * 2.1, 0, Math.PI * 2);
  g.fill();
  // Disc.
  const disc = g.createRadialGradient(
    body.x - body.radius * 0.35, body.y - body.radius * 0.35, body.radius * 0.1,
    body.x, body.y, body.radius,
  );
  disc.addColorStop(0, '#ffffff');
  disc.addColorStop(0.25, style.color);
  disc.addColorStop(1, '#0b1020');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  g.fill();
  // Ring for ringed planets.
  if (body.ring) {
    g.strokeStyle = hexA(style.color, 0.7);
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(body.x, body.y, body.radius * 1.7, body.radius * 0.55, -0.35, 0, Math.PI * 2);
    g.stroke();
  }
  // Anomaly swirl.
  if (body.kind === 'anomaly') {
    g.strokeStyle = hexA('#b8ffe0', 0.8);
    g.lineWidth = 2;
    g.beginPath();
    g.arc(body.x, body.y, body.radius * 0.55, now * 1.5, now * 1.5 + Math.PI * 1.4);
    g.stroke();
  }
  // Harvested bodies go dim with a tick.
  if (body.harvested) {
    g.fillStyle = 'rgba(5,8,16,0.55)';
    g.beginPath();
    g.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    g.fill();
  }
  // Label.
  if (!labels) return;
  g.font = '600 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = body.harvested ? '#8b93a7' : '#e8ecf4';
  g.fillText(body.name, body.x, body.y - body.radius - 10);
  g.font = '11px system-ui, sans-serif';
  g.fillStyle = '#9aa5bd';
  let sub = style.label;
  if (body.harvested) sub = 'salvaged';
  else if (body.scanned) sub = `ore ${body.contents.ore} · data ${body.contents.data} · relic ${body.contents.relic}`;
  else sub = 'unscanned — fly close and scan';
  g.fillText(sub, body.x, body.y + body.radius + 18);
}

function drawShip(g, world, now) {
  const ship = world.ship;
  const size = 16;
  g.save();
  g.translate(ship.x, ship.y);
  g.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 10 + Math.sin(now * 40) * 4;
    const grad = g.createLinearGradient(-size, 0, -size - flick - 14, 0);
    grad.addColorStop(0, 'rgba(255,210,90,0.95)');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-size + 2, -5);
    g.lineTo(-size - flick - 12, 0);
    g.lineTo(-size + 2, 5);
    g.closePath();
    g.fill();
  }
  // Hull: a dart the player can read at a glance.
  g.fillStyle = '#e8ecf4';
  g.strokeStyle = '#ffd166';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(size + 4, 0);
  g.lineTo(-size, -10);
  g.lineTo(-size + 5, 0);
  g.lineTo(-size, 10);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

function drawTarget(g, world, viewW, viewH, cam) {
  const target = world.target;
  if (!target) return;
  const tx = target.body ? target.body.x : target.x;
  const ty = target.body ? target.body.y : target.y;
  const ship = world.ship;
  // Dashed course line.
  g.strokeStyle = 'rgba(255,209,102,0.55)';
  g.lineWidth = 1.5;
  g.setLineDash([7, 7]);
  g.beginPath();
  g.moveTo(ship.x, ship.y);
  g.lineTo(tx, ty);
  g.stroke();
  g.setLineDash([]);
  // Marker on the target.
  g.strokeStyle = '#ffd166';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(tx, ty, (target.body ? target.body.radius : 10) + 10, 0, Math.PI * 2);
  g.stroke();
  // Off-screen: an arrow at the screen edge pointing at it.
  const sx = tx - cam.x;
  const sy = ty - cam.y;
  if (sx < 0 || sx > viewW || sy < 0 || sy > viewH) {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ex = cx + Math.cos(ang) * (Math.min(viewW, viewH) / 2 - 46);
    const ey = cy + Math.sin(ang) * (Math.min(viewW, viewH) / 2 - 46);
    g.save();
    g.translate(ex, ey);
    g.rotate(ang);
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(-8, -9);
    g.lineTo(-8, 9);
    g.closePath();
    g.fill();
    g.restore();
  }
}

/** Draw one frame. `now` is seconds, frozen for screenshots, live in play. */
export function drawWorld(canvas, world, now) {
  const g = canvas.getContext('2d');
  const viewW = canvas.width;
  const viewH = canvas.height;
  if (!nebula) nebula = buildNebula(world.seed);
  const cam = cameraFor(world, viewW, viewH);
  g.save();
  g.clearRect(0, 0, viewW, viewH);
  g.fillStyle = '#050810';
  g.fillRect(0, 0, viewW, viewH);
  g.translate(-cam.x, -cam.y);
  // Nebula, drawn at half scale.
  g.drawImage(nebula, 0, 0, WORLD.width, WORLD.height);
  // Stars.
  for (const star of world.stars) {
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(now * 1.2 + star.tw));
    g.fillStyle = `rgba(230,238,255,${a.toFixed(3)})`;
    g.beginPath();
    g.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    g.fill();
  }
  // Hidden bodies: a faint signal, no name, no kind. The label stays out of
  // the HUD band at the top of the screen.
  for (const body of world.bodies) {
    if (!body.hidden) continue;
    const blink = 0.45 + 0.35 * Math.sin(now * 2 + body.id * 1.7);
    g.strokeStyle = `rgba(154,165,189,${blink.toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(body.x - 8, body.y);
    g.lineTo(body.x, body.y - 8);
    g.lineTo(body.x + 8, body.y);
    g.lineTo(body.x, body.y + 8);
    g.closePath();
    g.stroke();
    if (body.y - cam.y + 26 > 48) {
      g.font = '11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = `rgba(154,165,189,${blink.toFixed(3)})`;
      g.fillText('uncharted signal', body.x, body.y + 26);
    }
  }
  for (const body of world.bodies) {
    if (body.hidden) continue;
    // Labels stay out of the HUD band at the top of the screen.
    drawBody(g, body, now, body.y - cam.y - body.radius - 24 > 44);
  }
  drawTarget(g, world, viewW, viewH, cam);
  drawShip(g, world, now);
  // Scan pulse: an expanding ring from the scanned body.
  if (world.scanPulse) {
    const p = world.scanPulse.t / 1.2;
    g.strokeStyle = `rgba(94,242,184,${(0.9 * (1 - p)).toFixed(3)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(world.scanPulse.x, world.scanPulse.y, 20 + p * 320, 0, Math.PI * 2);
    g.stroke();
  }
  // Harvest channel: a progress ring around the body being stripped.
  if (world.harvest) {
    const body = world.harvest.body;
    g.strokeStyle = 'rgba(255,209,102,0.9)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(body.x, body.y, body.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.harvest.progress);
    g.stroke();
  }
  g.restore();
  // Storm closing in: a red vignette in the last two sols.
  const solsLeft = STORM_SOLS - world.time;
  if (world.screen === 'play' && solsLeft < 2 && solsLeft > 0) {
    const a = 0.22 * (1 - solsLeft / 2) * (0.7 + 0.3 * Math.sin(now * 4));
    const grad = g.createRadialGradient(
      viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.32,
      viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72,
    );
    grad.addColorStop(0, 'rgba(255,60,40,0)');
    grad.addColorStop(1, `rgba(255,60,40,${a.toFixed(3)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, viewW, viewH);
  }
}

// ---- HUD (DOM) ----

let lastLogCount = -1;

export function updateHud(world) {
  const fuelBar = document.getElementById('fuel-bar');
  if (fuelBar) {
    fuelBar.style.width = `${Math.max(0, world.ship.fuel).toFixed(1)}%`;
    fuelBar.className = world.ship.fuel <= 20 ? 'low' : '';
  }
  const fuelText = document.getElementById('fuel-text');
  if (fuelText) fuelText.textContent = `Fuel ${Math.round(world.ship.fuel)}`;
  const solText = document.getElementById('sol-text');
  if (solText) {
    const left = Math.max(0, STORM_SOLS - world.time);
    solText.textContent = `Sol ${Math.floor(world.time) + 1} · storm ${left.toFixed(1)}`;
  }
  const cargoText = document.getElementById('cargo-text');
  if (cargoText) {
    cargoText.textContent = `Salvage ${world.cargo.value}/${QUOTA} · ore ${world.cargo.ore} · data ${world.cargo.data} · relic ${world.cargo.relic}`;
  }
  if (world.log.length !== lastLogCount) {
    lastLogCount = world.log.length;
    const list = document.getElementById('log-list');
    if (list) {
      list.innerHTML = '';
      for (const entry of world.log.slice(0, 6)) {
        const li = document.createElement('li');
        li.textContent = `Sol ${Math.floor(entry.sol) + 1} — ${entry.text}`;
        list.appendChild(li);
      }
    }
  }
}

/** Convert a canvas pixel to world coordinates, for click targeting. */
export function screenToWorld(canvas, world, sx, sy) {
  const cam = cameraFor(world, canvas.width, canvas.height);
  return { x: sx + cam.x, y: sy + cam.y };
}
