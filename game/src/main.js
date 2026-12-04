// Starfall Salvage: boot, the frame loop, screens, and the click-to-navigate
// controls. The simulation itself lives in world.js; this file only wires it
// to the page and to the player's hands.
import { QUOTA, STORM_SOLS } from './config.js';
import { attachInput, createInput, readFrame } from './input.js';
import { drawWorld, screenToWorld, updateHud } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, resetWorld, stepWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import {
  playAlarm, playHarvest, playLose, playReveal, playScan, playWin, unlockAudio,
} from './audio.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const world = createWorld(seed);
const input = createInput();
attachInput(input, canvas);

const overlayTitle = document.getElementById('overlay-title');
const overlayOver = document.getElementById('overlay-over');
const overTitle = document.getElementById('over-title');
const overText = document.getElementById('over-text');
const overStats = document.getElementById('over-stats');

function resize() {
  // Draw in CSS pixels: the camera, the click mapping and the screenshots
  // all work in the same units, so a frame is the same on every display.
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
window.addEventListener('resize', resize);
resize();

function showScreen(screen) {
  overlayTitle.hidden = screen !== SCREEN_TITLE;
  overlayOver.hidden = screen !== SCREEN_OVER;
  if (screen === SCREEN_OVER) {
    const won = world.over === 'win';
    overTitle.textContent = won ? 'Mission complete' : world.over === 'storm' ? 'The storm arrived' : 'Adrift';
    overText.textContent = won
      ? `Quota met: ${world.cargo.value} salvage hauled before the storm. The Verge is yours.`
      : world.over === 'storm'
        ? `The solar storm arrived on sol ${Math.floor(world.time) + 1} with ${world.cargo.value} of ${QUOTA} salvage in the hold.`
        : `Out of fuel with ${world.cargo.value} of ${QUOTA} salvage in the hold. The Verge keeps its wrecks.`;
    overStats.textContent = `Scans ${world.stats.scans} · salvages ${world.stats.harvests} · refuels ${world.stats.refuels} · ${Math.round(world.stats.distance)} px flown · ore ${world.cargo.ore} · data ${world.cargo.data} · relic ${world.cargo.relic}`;
  }
}

function playEventSounds(events) {
  for (const event of events) {
    if (event.type === 'scan') playScan();
    else if (event.type === 'harvest') playHarvest();
    else if (event.type === 'reveal') playReveal();
    else if (event.type === 'alarm') playAlarm();
    else if (event.type === 'win') playWin();
    else if (event.type === 'lose') playLose();
  }
}

function pickTarget(frame) {
  const p = screenToWorld(canvas, world, frame.mouseX, frame.mouseY);
  let best = null;
  let bestD = 60;
  for (const body of world.bodies) {
    if (body.hidden) continue;
    const d = Math.hypot(body.x - p.x, body.y - p.y);
    if (d < body.radius + bestD) { bestD = d; best = body; }
  }
  world.target = best ? { body: best } : { x: p.x, y: p.y };
}

let paused = false;
let last = performance.now();
let acc = 0;

function frame(now) {
  const frameInput = readFrame(input);
  unlockAudio();
  if (frameInput.pause && world.screen === SCREEN_PLAY) paused = !paused;
  if (frameInput.restart) {
    resetWorld(world, seed);
    world.screen = SCREEN_TITLE;
    paused = false;
    showScreen(SCREEN_TITLE);
  }
  if (world.screen === SCREEN_TITLE && frameInput.start) {
    world.screen = SCREEN_PLAY;
    showScreen(SCREEN_PLAY);
  }
  if (world.screen === SCREEN_PLAY && !paused) {
    if (frameInput.clicked) pickTarget(frameInput);
    acc += Math.min(0.1, (now - last) / 1000);
    while (acc >= STEP) {
      const events = stepWorld(world, STEP, {
        tx: frameInput.tx, ty: frameInput.ty,
        scan: frameInput.scan, harvest: frameInput.harvest, dock: frameInput.dock,
      });
      playEventSounds(events);
      acc -= STEP;
      if (world.screen !== SCREEN_PLAY) break;
    }
  }
  last = now;
  drawWorld(canvas, world, now / 1000);
  updateHud(world);
  if (world.screen === SCREEN_OVER) showScreen(SCREEN_OVER);
  requestAnimationFrame(frame);
}

window.addEventListener('error', (event) => {
  const el = document.getElementById('err');
  if (el) el.textContent = `JS error: ${event.message}`;
});

if (shot) {
  // A staged screenshot: one deterministic frame, no loop, no input. Draw it
  // now, and again on the next frame and on any resize: headless captures
  // can resize the window after the module runs, and resizing a canvas
  // clears it, so a single draw is not enough to guarantee the frame.
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  showScreen(staged.screen);
  const drawShot = () => {
    drawWorld(canvas, world, 3.0);
    updateHud(world);
  };
  drawShot();
  window.addEventListener('resize', drawShot);
  requestAnimationFrame(drawShot);
  window.__shot = shot;
} else {
  showScreen(SCREEN_TITLE);
  updateHud(world);
  requestAnimationFrame(frame);
}
