// LUMEN DRIFT — audio.js
// One job: all sound, synthesized with WebAudio — no audio files, no
// network. Thrust hum, scan ping, discovery chime, coin clink, alarm.
// Everything is guarded: no gesture yet means no AudioContext yet.

export function createAudio() {
  return { ctx: null, master: null, muted: false, hum: null, humGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.22;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

// Unlock audio on the first real gesture (click or key).
export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

// A short tone: frequency, seconds, shape, and how loud.
export function tone(audio, freq, seconds, type, volume, slideTo) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume || 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  } catch {
    // Sound never blocks the game.
  }
}

export function playScanPing(audio) {
  tone(audio, 880, 0.18, 'sine', 0.16, 1320);
}

export function playDiscovery(audio) {
  tone(audio, 523, 0.22, 'sine', 0.2);
  setTimeout(() => tone(audio, 784, 0.3, 'sine', 0.2), 110);
  setTimeout(() => tone(audio, 1046, 0.4, 'sine', 0.18), 230);
}

export function playCoin(audio) {
  tone(audio, 988, 0.1, 'triangle', 0.16);
  setTimeout(() => tone(audio, 1318, 0.16, 'triangle', 0.14), 80);
}

export function playAlarm(audio) {
  tone(audio, 220, 0.25, 'square', 0.1, 180);
  setTimeout(() => tone(audio, 220, 0.25, 'square', 0.1, 180), 300);
}

// Victory fanfare: a rising four-note line for the beacon moment.
export function playVictory(audio) {
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => setTimeout(() => tone(audio, f, 0.35, 'sine', 0.2), i * 160));
}

export function playThud(audio) {
  tone(audio, 120, 0.18, 'sawtooth', 0.16, 60);
}

// A looping low hum while thrusting; call every frame, it self-manages.
export function setThrustHum(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    if (on && !audio.hum) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start();
      audio.hum = osc;
      audio.humGain = gain;
    } else if (!on && audio.hum) {
      const osc = audio.hum;
      const gain = audio.humGain;
      gain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.08);
      setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 120);
      audio.hum = null;
      audio.humGain = null;
    }
  } catch {
    audio.hum = null;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.22;
  if (audio.muted) setThrustHum(audio, false);
  return audio.muted;
}
