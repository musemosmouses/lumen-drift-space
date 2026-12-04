// LUMEN DRIFT — main.js
// One job: boot the game and run the loop. Wires input, world, render
// and audio together, owns the screen-state transitions (title / play /
// dock / victory / gameover), and applies ?shot= staging for screenshots.
// Fixed-step simulation (1/60 s) so the game plays the same everywhere.

import { VIEW_W, VIEW_H, SEED_DEFAULT } from './config.js';
import { createGame, updateGame, nearestSystem, nearStation, buyUpgrade, sellAll, refuel, distressCall, endRun } from './world.js';
import { createInput, wasPressed, endFrame, readControls } from './input.js';
import { drawGame, makeCamera } from './render.js';
import { createAudio, unlockAudio, playScanPing, playDiscovery, playCoin, playAlarm, playThud, playVictory, setThrustHum, toggleMute } from './audio.js';
import { applyShot, shotFromUrl } from './shots.js';
import { logAdd } from './log.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const statusEl = document.getElementById('status');
function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

const seed = SEED_DEFAULT;
let game = createGame(seed);
const input = createInput(canvas);
const audio = createAudio();

// Automation handle for play-testing (local scorer + autopilot): the
// live game object, read-only for tests. The game itself never reads it.
window.__lumenGame = game;

const shotName = shotFromUrl();
let staged = null;
if (shotName) {
  staged = applyShot(game, shotName);
  announce(`Lumen Drift staged screenshot: ${staged}`);
}

// Freeze staged shots: render the same frame forever so a screenshot
// catches exactly the staged state, never a drifting ship.
const frozen = staged !== null;

function screenToWorld(cam) {
  const rect = canvas.getBoundingClientRect();
  input.scaleX = canvas.width / Math.max(1, rect.width);
  input.scaleY = canvas.height / Math.max(1, rect.height);
  return cam;
}

function startRun() {
  const fresh = createGame(seed);
  game.screen = fresh.screen;
  Object.assign(game, fresh);
  window.__lumenGame = game;
  if (staged) applyShot(game, staged);
  announce('SS Lumen launched. Survey the Cinder Belt.');
}

function handlePresses() {
  const cam = makeCamera(game);
  if (wasPressed(input, 'Enter')) {
    unlockAudio(audio);
    if (game.screen === 'title' || game.screen === 'victory' || game.screen === 'gameover') {
      startRun();
      game.screen = 'play';
      playCoin(audio);
    }
  }
  if (wasPressed(input, 'm') || wasPressed(input, 'M')) {
    const muted = toggleMute(audio);
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (game.screen !== 'play' && game.screen !== 'dock') return;
  if (wasPressed(input, 'e') || wasPressed(input, 'E')) {
    if (nearStation(game) && !game.docked && game.screen === 'play') {
      game.docked = true;
      game.screen = 'dock';
      playCoin(audio);
      announce('Docked at Haven Ring.');
    } else if (game.screen === 'dock') {
      game.docked = false;
      game.screen = 'play';
      announce('Undocked. Fly safe.');
    }
  }
  if (wasPressed(input, 'Escape') && game.screen === 'dock') {
    game.docked = false;
    game.screen = 'play';
  }
  if (game.screen === 'dock') {
    for (const key of ['1', '2', '3', '4', '5']) {
      if (wasPressed(input, key)) {
        const msg = buyUpgrade(game, key);
        if (msg) { logAdd(game.log, 'info', msg); playCoin(audio); }
      }
    }
    if (wasPressed(input, 'q') || wasPressed(input, 'Q')) {
      const earned = sellAll(game);
      if (earned > 0) playCoin(audio);
      else logAdd(game.log, 'info', 'Cargo hold is empty — nothing to sell.');
    }
    if (wasPressed(input, 'f') || wasPressed(input, 'F')) {
      const msg = refuel(game, false);
      logAdd(game.log, 'info', msg);
      playCoin(audio);
    }
    if (wasPressed(input, 'g') || wasPressed(input, 'G')) {
      const msg = refuel(game, true);
      logAdd(game.log, 'info', msg);
      playCoin(audio);
    }
  }
  if (wasPressed(input, 'r') || wasPressed(input, 'R')) {
    if (game.ship.fuel <= 0 && !game.docked) {
      const msg = distressCall(game);
      logAdd(game.log, 'warn', msg);
      playAlarm(audio);
    }
  }
}

let lastNow = 0;
let accumulator = 0;
const STEP = 1 / 60;
// Sound throttles: the scan ping and the flare alarm are one-shots on a
// timer, never one oscillator per frame.
let lastPingAt = 0;
let lastAlarmAt = 0;
let flareWasActive = false;

function tick(now) {
  requestAnimationFrame(tick);
  if (frozen) {
    drawGame(ctx, game);
    endFrame(input);
    return;
  }
  if (!lastNow) lastNow = now;
  let dt = (now - lastNow) / 1000;
  lastNow = now;
  if (dt > 0.1) dt = 0.1;
  // Edge presses run ONCE per frame, before the fixed steps: running
  // them inside the step loop would toggle dock/buy several times.
  handlePresses();
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    const cam = makeCamera(game);
    const controls = readControls(input, screenToWorld(cam));
    const wasScanning = game.scanTarget !== null && controls.scan;
    const hullBefore = game.ship.hull;
    const surveyedBefore = game.systems.filter((s) => s.surveyed).length;
    const screenBefore = game.screen;
    updateGame(game, controls, STEP);
    if (game.screen === 'victory' && screenBefore !== 'victory') playVictory(audio);
    if (game.systems.filter((s) => s.surveyed).length > surveyedBefore) playDiscovery(audio);
    else if (wasScanning && game.scanTarget && game.time - lastPingAt > 0.45) {
      lastPingAt = game.time;
      playScanPing(audio);
    }
    if (game.ship.hull < hullBefore - 0.5) playThud(audio);
    if (game.flareActive && !flareWasActive && game.time - lastAlarmAt > 1) {
      lastAlarmAt = game.time;
      playAlarm(audio);
    }
    flareWasActive = game.flareActive;
    setThrustHum(audio, game.ship.thrusting && game.screen === 'play');
    accumulator -= STEP;
    steps++;
  }
  if (steps >= 5) accumulator = 0;
  drawGame(ctx, game);
  endFrame(input);
}

announce('Lumen Drift loaded. Press Enter to launch.');
requestAnimationFrame(tick);
