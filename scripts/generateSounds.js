// scripts/generateSounds.js
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'sounds');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SAMPLE_RATE = 22050;

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT_DIR, filename), buffer);
}

// 1. Water pour: band-passed flowing noise + rising glass glug bubbles
function makeWaterPour(duration = 1.1) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  let lp = 0;
  let hp = 0;
  let prev = 0;
  let phase = 0;
  let bubbleFreq = 420;
  let bubbleAmp = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const white = Math.random() * 2 - 1;
    // Soft band-pass approximation for liquid flow
    lp += 0.14 * (white - lp);
    hp = 0.92 * (hp + lp - prev);
    prev = lp;

    // Periodic bubble chirp ("bloop-glug")
    if (Math.random() < 0.00055) {
      bubbleFreq = 340 + Math.random() * 320 + t * 220;
      bubbleAmp = 0.25 + Math.random() * 0.2;
    }
    bubbleFreq *= 1.00045;
    bubbleAmp *= 0.9975;
    phase += (2 * Math.PI * bubbleFreq) / SAMPLE_RATE;

    const fadeIn = Math.min(1, t / 0.06);
    const fadeOut = Math.min(1, (duration - t) / 0.1);
    const env = fadeIn * fadeOut;

    out[i] = env * (hp * 0.65 + Math.sin(phase) * bubbleAmp);
  }
  return out;
}

// 2. Ball drop / clink: glass marble tap
function makeBallDrop() {
  const duration = 0.16;
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 28);
    const tone =
      0.65 * Math.sin(2 * Math.PI * 690 * t) +
      0.35 * Math.sin(2 * Math.PI * 1385 * t) +
      0.15 * (Math.random() * 2 - 1) * Math.exp(-t * 140);
    out[i] = env * tone * 0.7;
  }
  return out;
}

// 3. Soft tube lift pop
function makeLiftPop() {
  const duration = 0.08;
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const f = 320 + (t / duration) * 260;
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    out[i] = Math.sin(phase) * Math.exp(-t * 36) * 0.45;
  }
  return out;
}

// 4. Tube completed chime (ascending triad)
function makeCompleteChime() {
  const notes = [523.25, 659.25, 783.99];
  const duration = 0.55;
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  notes.forEach((freq, idx) => {
    const start = Math.floor(idx * 0.085 * SAMPLE_RATE);
    for (let i = start; i < n; i++) {
      const t = (i - start) / SAMPLE_RATE;
      out[i] += Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 7.5) * 0.28;
    }
  });
  return out;
}

// 5. Level win fanfare
function makeWinFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const duration = 0.9;
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  notes.forEach((freq, idx) => {
    const start = Math.floor(idx * 0.11 * SAMPLE_RATE);
    for (let i = start; i < n; i++) {
      const t = (i - start) / SAMPLE_RATE;
      out[i] +=
        (0.75 * Math.sin(2 * Math.PI * freq * t) +
          0.25 * Math.sin(4 * Math.PI * freq * t)) *
        Math.exp(-t * 4.5) *
        0.24;
    }
  });
  return out;
}

writeWav('water_pour.wav', makeWaterPour());
writeWav('ball_drop.wav', makeBallDrop());
writeWav('tube_lift.wav', makeLiftPop());
writeWav('tube_complete.wav', makeCompleteChime());
writeWav('level_win.wav', makeWinFanfare());
console.log('Generated 5 audio assets in assets/sounds/');