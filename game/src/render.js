// LUMEN DRIFT — render.js
// One job: everything the eye sees. Starfield, star, planets, station,
// asteroids, the SS Lumen, thrust flame, the HUD (resources, fuel gauge,
// discovery log, minimap, objective), and the title / dock / victory /
// game-over screens. All drawing is canvas 2D, no images, no network.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, STAR, STATION, KIND_COLORS, UPGRADES, PRICES } from './config.js';
import { objectiveText, logRecent } from './log.js';
import { surveyedCount, beaconFound, scanRange, fuelMax, hullMax } from './world.js';

export function makeCamera(game) {
  const scale = 1;
  const cx = Math.max(0, Math.min(WORLD_W - VIEW_W, game.ship.x - VIEW_W / 2));
  const cy = Math.max(0, Math.min(WORLD_H - VIEW_H, game.ship.y - VIEW_H / 2));
  return { x: cx, y: cy, scale };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(6, 14, 26, 0.82)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 255, 212, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0.005) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(h, w * f), h, h / 2);
    ctx.fill();
  }
}

function drawStarfield(ctx, cam, game) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Two soft nebula washes, fixed in world space.
  const neb = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - cam.x, y - cam.y, 0, x - cam.x, y - cam.y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - cam.x - r, y - cam.y - r, r * 2, r * 2);
  };
  neb(900, 500, 700, 'rgba(64, 40, 140, 0.20)');
  neb(2700, 1800, 800, 'rgba(20, 90, 110, 0.18)');
  neb(1800, 1200, 500, 'rgba(150, 80, 20, 0.10)');
  for (const s of game.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(game.time * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#e8f2ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, cam, game) {
  const sx = STAR.x - cam.x;
  const sy = STAR.y - cam.y;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 260);
  const flaring = game.flareActive;
  glow.addColorStop(0, flaring ? 'rgba(255, 240, 160, 0.95)' : 'rgba(255, 214, 110, 0.9)');
  glow.addColorStop(0.35, 'rgba(255, 150, 50, 0.35)');
  glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 260, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.r, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#fff3c0';
  ctx.beginPath();
  ctx.arc(sx - 18, sy - 14, STAR.r * 0.62, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#0b1020';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CINDER STAR', sx, sy + STAR.r + 20);
}

function drawSystem(ctx, cam, game, s) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  const colors = KIND_COLORS[s.kind];
  // Orbit ring.
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, s.r + 16, 0, 6.283);
  ctx.stroke();
  // Planet body with a light-side gradient and a dark limb.
  const g = ctx.createRadialGradient(sx - s.r * 0.35, sy - s.r * 0.35, s.r * 0.1, sx, sy, s.r);
  g.addColorStop(0, colors[2]);
  g.addColorStop(0.55, colors[0]);
  g.addColorStop(1, colors[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, s.r, 0, 6.283);
  ctx.fill();
  // Surface marks: a few deterministic blotches per planet.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const n = 3 + (s.id % 3);
  for (let i = 0; i < n; i++) {
    const a = (i * 2.4 + s.id) % 6.283;
    const d = s.r * 0.45;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7, s.r * 0.22, 0, 6.283);
    ctx.fill();
  }
  if (s.kind === 'gas') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, s.r * 1.25, s.r * 0.28, -0.25, 0, 6.283);
    ctx.stroke();
  }
  if (s.kind === 'beacon') {
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.2);
    ctx.strokeStyle = `rgba(125,255,212,${0.35 + 0.5 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r + 12 + pulse * 10, 0, 6.283);
    ctx.stroke();
  }
  // Surveyed tick or a pulsing "?" for the unknown.
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  if (s.surveyed) {
    ctx.fillStyle = '#7dffd4';
    ctx.fillText('✓ ' + s.name.toUpperCase(), sx, sy - s.r - 26);
  } else {
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('? ' + s.name.toUpperCase(), sx, sy - s.r - 26);
  }
  // Scan-range ring while this system is the scan target.
  if (game.scanTarget === s) {
    ctx.strokeStyle = 'rgba(125, 255, 212, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, s.r + 30, 0, 6.283);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, cam, game) {
  const sx = STATION.x - cam.x;
  const sy = STATION.y - cam.y;
  ctx.strokeStyle = '#7dffd4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, STATION.r, 0, 6.283);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125,255,212,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, STATION.r + 12, 0, 6.283);
  ctx.stroke();
  ctx.fillStyle = '#0e2a22';
  ctx.beginPath();
  ctx.arc(sx, sy, STATION.r - 8, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HAVEN RING', sx, sy - STATION.r - 16);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '11px monospace';
  ctx.fillText('DOCK · TRADE · UPGRADE', sx, sy + STATION.r + 28);
}

function drawAsteroids(ctx, cam, game) {
  for (const a of game.asteroids) {
    const sx = a.x - cam.x;
    const sy = a.y - cam.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#8a7f74';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * 6.283;
      const rad = a.r * (0.78 + 0.22 * Math.sin(a.seed * 9 + i * 2.1));
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.3, 0, 6.283);
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, cam, game) {
  const ship = game.ship;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 26 + Math.sin(game.time * 31) * 8;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    grad.addColorStop(0, 'rgba(255, 210, 62, 0.95)');
    grad.addColorStop(1, 'rgba(255, 90, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // SS Lumen: a dart hull with twin wings and a cyan cockpit.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f9dff';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-2, -4);
  ctx.lineTo(-2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(-12, -13, 5, 4);
  ctx.fillRect(-12, 9, 5, 4);
  ctx.restore();
  // Ship label + low-fuel / low-hull warnings under the ship.
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SS LUMEN', sx, sy + 30);
  if (ship.fuel < 20) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('LOW FUEL — dock or distress (R)', sx, sy + 48);
  }
}

function drawHud(ctx, game) {
  const ship = game.ship;
  const surveyed = surveyedCount(game);
  // Top bar: title, resources, credits, mission clock.
  panel(ctx, 12, 10, 1256, 54, 'rgba(6, 14, 26, 0.85)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('LUMEN DRIFT', 26, 33);
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '12px monospace';
  ctx.fillText('SURVEY OF THE CINDER BELT', 26, 52);
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`He3 ${game.res.he3}`, 330, 33);
  ctx.fillStyle = '#ff9d5c';
  ctx.fillText(`Ferrite ${game.res.ferrite}`, 450, 33);
  ctx.fillStyle = '#b78cff';
  ctx.fillText(`Relic ${game.res.relic}`, 590, 33);
  ctx.fillStyle = '#7dffd4';
  ctx.fillText(`Credits ${game.credits} cr`, 700, 33);
  const sol = Math.floor(game.clockSeconds / 60) + 1;
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText(`SOL ${sol}  ·  ${Math.floor(game.clockSeconds)}s`, 880, 33);
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText(`SURVEY ${surveyed}/12`, 1080, 33);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#9fb8d8';
  ctx.fillText(objectiveText(surveyed, 12, beaconFound(game)), 330, 52);

  // Left: discovery log.
  panel(ctx, 12, 76, 330, 208);
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 26, 98);
  ctx.font = '12px monospace';
  const lines = logRecent(game.log, 7);
  lines.forEach((e, i) => {
    const mark = e.kind === 'scan' ? '◆' : e.kind === 'coin' ? '$' : e.kind === 'warn' ? '!' : '·';
    ctx.fillStyle = e.kind === 'warn' ? '#ff8a6a' : e.kind === 'scan' ? '#7dffd4' : '#cfe0f5';
    ctx.fillText(`${mark} ${e.text}`, 26, 120 + i * 22, 302);
  });
  if (lines.length === 0) {
    ctx.fillStyle = '#9fb8d8';
    ctx.fillText('No discoveries yet — fly to a planet and scan (E).', 26, 120, 302);
  }

  // Bottom-left: fuel + hull gauges.
  panel(ctx, 12, 640, 330, 68);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`FUEL ${Math.ceil(ship.fuel)} / ${Math.ceil(fuelMax(game))}`, 26, 662);
  bar(ctx, 26, 670, 300, 12, ship.fuel / fuelMax(game), ship.fuel < 20 ? '#ff5a3c' : '#ffd23e');
  ctx.fillText(`HULL ${Math.ceil(ship.hull)} / ${Math.ceil(hullMax(game))}`, 26, 700);
  bar(ctx, 26, 690, 300, 12, ship.hull / hullMax(game), ship.hull < 30 ? '#ff5a3c' : '#4fbf5a');

  // Scan progress, centred, only while scanning.
  if (game.scanTarget || game.scanProgress > 0) {
    const target = game.scanTarget;
    panel(ctx, 440, 640, 400, 68);
    ctx.fillStyle = '#7dffd4';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(target ? `SCANNING ${target.name.toUpperCase()} — hold E` : 'SCAN PAUSED — hold E near a planet', 456, 662);
    bar(ctx, 456, 670, 368, 12, game.scanProgress / 100, '#7dffd4');
    ctx.fillStyle = '#9fb8d8';
    ctx.font = '11px monospace';
    ctx.fillText(target ? `Range ${Math.round(scanRange(game))} · ${target.kind} world` : 'Move closer to resume.', 456, 700);
  }
  if (game.scanDoneFlash > 0) {
    ctx.fillStyle = 'rgba(125,255,212,0.9)';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DISCOVERY LOGGED ◆', VIEW_W / 2, 130);
  }

  // Flare warning banner.
  const cycle = game.flareT % 78;
  if (cycle < 6 && game.screen === 'play') {
    ctx.fillStyle = 'rgba(255,90,60,0.9)';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE INCOMING — CLEAR THE STAR ⚠', VIEW_W / 2, 92);
  }
  if (game.ship.fuel <= 0 && !game.docked) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STRANDED — press R for a distress call (costs 10 He3, once per run)', VIEW_W / 2, 116);
  }

  // Minimap, bottom-right, with the whole belt at a glance.
  const mw = 220;
  const mh = 146;
  const mx = VIEW_W - mw - 12;
  const my = VIEW_H - mh - 12;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CINDER BELT — MINIMAP', mx + 10, my + 16);
  const kx = (mw - 20) / WORLD_W;
  const ky = (mh - 30) / WORLD_H;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(mx + 10 + STAR.x * kx, my + 22 + STAR.y * ky, 4, 0, 6.283);
  ctx.fill();
  for (const s of game.systems) {
    ctx.fillStyle = s.surveyed ? '#7dffd4' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(mx + 10 + s.x * kx, my + 22 + s.y * ky, s.surveyed ? 3.5 : 2.5, 0, 6.283);
    ctx.fill();
  }
  ctx.strokeStyle = '#7dffd4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(mx + 10 + STATION.x * kx, my + 22 + STATION.y * ky, 5, 0, 6.283);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + 10 + game.ship.x * kx, my + 22 + game.ship.y * ky, 3, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '10px monospace';
  ctx.fillText('white=you gold=new green=done', mx + 10, my + mh - 6);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(2, 6, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title panel sits on the right half, so the ship (camera-centred at
  // 640,360) and the discovery log stay visible on the cover shot.
  const cx = 960;
  panel(ctx, 700, 120, 520, 430, 'rgba(6, 16, 30, 0.94)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('LUMEN DRIFT', cx, 200);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('SURVEY OF THE CINDER BELT', cx, 232);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '15px monospace';
  ctx.fillText('12 systems · 3 resources · 5 upgrades', cx, 268);
  ctx.fillText('1 Ancient Beacon', cx, 290);
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '14px monospace';
  ctx.fillText('Fly the SS Lumen. Scan every world. Sell the cargo.', cx, 324);
  ctx.fillText('Fuel is a decision: every burn costs, the belt is wide.', cx, 348);
  ctx.fillText('Survey all 12 systems and find the Beacon to win.', cx, 372);
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('WASD / ARROWS thrust · MOUSE hold-to-fly', cx, 412);
  ctx.fillText('SPACE brake · E scan / dock', cx, 436);
  ctx.fillText('1-5 upgrade · F fuel · Q sell · R distress', cx, 460);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('— PRESS ENTER TO LAUNCH —', cx, 500);
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '12px monospace';
  ctx.fillText('Ship, planets, resources, discovery log.', cx, 528);
}

function drawDock(ctx, game) {
  ctx.fillStyle = 'rgba(2, 6, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 330, 90, 620, 520, 'rgba(6, 16, 30, 0.95)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('HAVEN RING — DOCKED', 360, 132);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '14px monospace';
  ctx.fillText(`Credits: ${game.credits} cr   ·   Cargo: He3 ${game.res.he3} · Ferrite ${game.res.ferrite} · Relic ${game.res.relic}`, 360, 162);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('Q — SELL ALL CARGO', 360, 192);
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText(`F — REFUEL 25 for 10 cr   ·   G — REFINE 25 fuel from 5 He3`, 360, 214);
  ctx.fillStyle = '#7dffd4';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('UPGRADES (press 1–5, cost rises per level)', 360, 248);
  ctx.font = '13px monospace';
  UPGRADES.forEach((u, i) => {
    const owned = game.upgrades[u.id];
    const cost = u.cost * (owned + 1);
    ctx.fillStyle = owned >= u.max ? '#4fbf5a' : '#e8f2ff';
    ctx.fillText(`${u.key}  ${u.name}  —  lvl ${owned}/${u.max}  ·  ${owned >= u.max ? 'MAXED' : cost + ' cr'}`, 360, 278 + i * 26);
    ctx.fillStyle = '#9fb8d8';
    ctx.font = '12px monospace';
    ctx.fillText(`     ${u.desc}`, 360, 296 + i * 26);
    ctx.font = '13px monospace';
  });
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '13px monospace';
  ctx.fillText('Prices: He3 4 cr · Ferrite 6 cr · Relic 25 cr', 360, 440);
  ctx.fillText('Surveyed systems pay best when sold far from home — go further.', 360, 464);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('E or ESC — UNDOCK AND FLY', 360, 500);
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '12px monospace';
  ctx.fillText('Docked ships are safe from flares and asteroids — the crew patches +4 hull/s.', 360, 528);
}

function drawEnd(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(4, 24, 16, 0.78)' : 'rgba(24, 4, 6, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 330, 110, 620, 480, 'rgba(6, 16, 30, 0.95)');
  const st = game.endStats || { surveyed: 0, total: 12, sols: 1, seconds: 0, he3: 0, ferrite: 0, relic: 0, credits: 0, score: 0 };
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dffd4' : '#ff8a6a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION LOST', VIEW_W / 2, 180);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(won ? 'THE ANCIENT BEACON ANSWERS' : 'THE LUMEN DRIFTS DARK', VIEW_W / 2, 212);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '15px monospace';
  ctx.fillText(game.endReason || '', VIEW_W / 2, 248);
  const rows = [
    `Systems surveyed: ${st.surveyed} / ${st.total}`,
    `Mission time: ${st.sols} sol${st.sols === 1 ? '' : 's'} (${st.seconds}s)`,
    `Cargo banked: He3 ${st.he3} · Ferrite ${st.ferrite} · Relic ${st.relic}`,
    `Credits: ${st.credits} cr`,
    `FINAL SCORE: ${st.score}`,
  ];
  rows.forEach((r, i) => {
    ctx.fillStyle = i === rows.length - 1 ? '#7dffd4' : '#e8f2ff';
    ctx.font = i === rows.length - 1 ? 'bold 20px monospace' : '15px monospace';
    ctx.fillText(r, VIEW_W / 2, 292 + i * 34);
  });
  ctx.fillStyle = '#9fb8d8';
  ctx.font = '13px monospace';
  ctx.fillText('12 systems · 3 resources · 5 upgrades · 1 Ancient Beacon', VIEW_W / 2, 490);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 530);
}

// The single entry point main.js calls every frame.
export function drawGame(ctx, game) {
  const cam = makeCamera(game);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawStarfield(ctx, cam, game);
  drawStar(ctx, cam, game);
  for (const s of game.systems) drawSystem(ctx, cam, game, s);
  drawStation(ctx, cam, game);
  drawAsteroids(ctx, cam, game);
  drawShip(ctx, cam, game);
  if (game.screen === 'play' || game.screen === 'dock') drawHud(ctx, game);
  if (game.screen === 'title') { drawHud(ctx, game); drawTitle(ctx, game); }
  if (game.screen === 'dock') drawDock(ctx, game);
  if (game.screen === 'victory') { drawHud(ctx, game); drawEnd(ctx, game, true); }
  if (game.screen === 'gameover') { drawHud(ctx, game); drawEnd(ctx, game, false); }
}
