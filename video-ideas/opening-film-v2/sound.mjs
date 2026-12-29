import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates an original, restrained 48kHz stereo sound design bed (assets/sound-design.wav)
 * matching the 65-second V2 Council Opening Film emotional arc.
 * Zero external samples, zero synthetic TTS — purely original acoustic-style synthesis.
 */
const SR = 48000;
const DURATION = 65.0;
const N = Math.floor(SR * DURATION);
const L = new Float32Array(N);
const R = new Float32Array(N);

function addClick(tSec, amp = 0.08, pan = 0, bright = 1800) {
  const start = Math.floor(tSec * SR);
  const len = Math.floor(0.022 * SR);
  const gL = amp * (0.5 - pan * 0.35);
  const gR = amp * (0.5 + pan * 0.35);
  for (let i = 0; i < len && start + i < N; i++) {
    const dt = i / SR;
    const env = Math.exp(-dt * 260);
    const s = (Math.sin(2 * Math.PI * bright * dt) * 0.6 + Math.sin(2 * Math.PI * (bright * 0.42) * dt) * 0.4) * env;
    L[start + i] += s * gL;
    R[start + i] += s * gR;
  }
}

function addWarmTone(tSec, durSec, freq, amp = 0.07, pan = 0, attack = 0.06) {
  const start = Math.floor(tSec * SR);
  const len = Math.floor(durSec * SR);
  const gL = amp * (0.5 - pan * 0.3);
  const gR = amp * (0.5 + pan * 0.3);
  for (let i = 0; i < len && start + i < N; i++) {
    const dt = i / SR;
    const att = Math.min(1, dt / attack);
    const rel = Math.exp(-Math.max(0, dt - attack) * (3.2 / Math.max(0.4, durSec)));
    const env = att * rel;
    const s = (
      Math.sin(2 * Math.PI * freq * dt) * 0.72 +
      Math.sin(2 * Math.PI * freq * 2 * dt) * 0.18 +
      Math.sin(2 * Math.PI * freq * 3 * dt) * 0.06
    ) * env;
    L[start + i] += s * gL;
    R[start + i] += s * gR;
  }
}

function addPad(tSec, durSec, freqs, amp = 0.035) {
  const start = Math.floor(tSec * SR);
  const len = Math.floor(durSec * SR);
  for (let i = 0; i < len && start + i < N; i++) {
    const dt = i / SR;
    const u = dt / durSec;
    const env = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - u) * 3) * Math.PI * 0.5);
    let sumL = 0, sumR = 0;
    for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
      const f = freqs[fIdx];
      sumL += Math.sin(2 * Math.PI * f * dt);
      sumR += Math.sin(2 * Math.PI * (f * 1.0015) * dt);
    }
    const scale = (amp * env) / freqs.length;
    L[start + i] += sumL * scale;
    R[start + i] += sumR * scale;
  }
}

// 1. 00–08.2s: Overlapping typing & subtle window clicks building in rhythm
let seed = 1337;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
for (let t = 0.25; t < 8.15; ) {
  const intensity = t / 8.15;
  addClick(t, 0.05 + intensity * 0.06, (rand() - 0.5) * 0.8, 1200 + rand() * 1400);
  t += 0.26 - intensity * 0.16 + rand() * 0.06;
}

// 2. 08.2–09.6s: ABRUPT COMPLETE SILENCE (zero audio written!)

// 3. 09.8–12.4s: Restrained warm tonal arrival as Council rosettes emerge
addPad(9.8, 3.2, [196.0, 293.66, 392.0], 0.045);

// 4. 12–20s: One invocation (soft press at 13.7s, 3 staggered answer chimes, convergence triad at 17.5s)
addClick(13.7, 0.09, 0, 900);
addWarmTone(13.75, 1.4, 293.66, 0.05, 0, 0.04);
addWarmTone(15.2, 1.2, 392.0, 0.06, -0.35, 0.02); // Codex
addWarmTone(16.0, 1.2, 440.0, 0.06, 0.0, 0.02);   // Claude
addWarmTone(16.8, 1.2, 523.25, 0.06, 0.35, 0.02); // Gemini
addPad(17.4, 2.8, [261.63, 329.63, 392.0], 0.05); // Convergence C-major

// 5. 20–34s: Breadth of Council (4 crisp scenario shifts @ 20, 23.5, 27, 30.5)
const scenarioNotes = [329.63, 349.23, 392.0, 440.0];
scenarioNotes.forEach((f, idx) => {
  const t0 = 20.1 + idx * 3.5;
  addClick(t0, 0.045, 0, 1400);
  addWarmTone(t0 + 1.2, 1.8, f, 0.055, 0, 0.04);
});

// 6. 34–43s: Unexpected Discovery (prevailing chord settles at 35.4s, then near-silence + single delicate high note at 37.8s)
addPad(35.2, 2.4, [261.63, 329.63, 392.0], 0.045);
// Quiet moment — single delicate crystalline tone as Gemini's purple filament branches
addWarmTone(37.7, 4.4, 659.25, 0.048, 0.25, 0.14);
addWarmTone(38.1, 4.0, 493.88, 0.028, 0.25, 0.2);

// 7. 43–50s: From thinking to doing (Ask -> Work -> Check ✕ -> Work -> Check ✓ -> Done ✓)
addClick(43.2, 0.05, 0, 1300);
addClick(44.5, 0.05, 0, 1500);
addWarmTone(45.7, 0.65, 233.08, 0.06, 0, 0.015); // Subtle low tension on Check ✕
addClick(47.1, 0.05, 0, 1500);
addWarmTone(48.0, 1.0, 392.0, 0.055, 0, 0.02);   // Check ✓
addPad(48.6, 1.6, [261.63, 392.0, 523.25], 0.05); // Done ✓

// 8. 50–56s: Possibilities montage (9 rhythmic crisp soft ticks)
for (let k = 0; k < 9; k++) {
  const tk = 50.0 + k * 0.65;
  addClick(tk, 0.055, (k % 2 === 0 ? -0.2 : 0.2), 1400 + k * 70);
}

// 9. 56–60s: Viewer's turn — quiet stillness (only 1 ultra-soft pulse at 56.2s)
addWarmTone(56.1, 1.8, 261.63, 0.025, 0, 0.15);

// 10. 60–65s: Original 3-voice-to-unison sonic signature for Council logo
addWarmTone(60.4, 4.2, 261.63, 0.05, -0.4, 0.12); // C4
addWarmTone(60.7, 3.9, 329.63, 0.05, 0.0, 0.12);  // E4
addWarmTone(61.0, 3.6, 392.0, 0.05, 0.4, 0.12);   // G4
addPad(61.6, 3.4, [130.81, 261.63, 392.0, 523.25], 0.06);

// Encode 16-bit PCM Stereo WAV
const outDir = path.join(import.meta.dirname, 'assets');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'sound-design.wav');
const dataBytes = N * 4;
const buf = Buffer.alloc(44 + dataBytes);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataBytes, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); // PCM
buf.writeUInt16LE(2, 22); // Stereo
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataBytes, 40);

for (let i = 0; i < N; i++) {
  const sL = Math.max(-0.95, Math.min(0.95, L[i]));
  const sR = Math.max(-0.95, Math.min(0.95, R[i]));
  buf.writeInt16LE(Math.round(sL * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(sR * 32767), 44 + i * 4 + 2);
}

fs.writeFileSync(outPath, buf);
console.log(`Generated original sound design: ${outPath} (${(buf.length / (1024 * 1024)).toFixed(2)} MB)`);
