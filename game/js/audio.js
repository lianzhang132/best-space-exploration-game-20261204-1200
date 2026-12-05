// Vesper Reach — sound. A tiny WebAudio synth: no audio files, no network,
// just oscillators shaped into scan ticks, discovery chimes and alarms.

let ctx = null;
let muted = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Play one blip: a sine/triangle tone that slides from `from` to `to` Hz. */
function blip({ from = 440, to = null, dur = 0.12, type = 'sine', gain = 0.12, when = 0 }) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Named game sounds. Callers pass one of: tick, discover, salvage, jump, hit, alarm, win. */
export function playSound(name) {
  switch (name) {
    case 'tick':      // scan progress tick
      blip({ from: 880, to: 990, dur: 0.05, gain: 0.05 });
      break;
    case 'discover':  // world charted / discovery lands
      blip({ from: 523, dur: 0.14, gain: 0.12 });
      blip({ from: 659, dur: 0.14, gain: 0.12, when: 0.09 });
      blip({ from: 784, dur: 0.22, gain: 0.14, when: 0.18 });
      break;
    case 'salvage':   // derelict salvaged
      blip({ from: 392, to: 523, dur: 0.16, type: 'triangle', gain: 0.12 });
      blip({ from: 523, to: 659, dur: 0.18, type: 'triangle', gain: 0.1, when: 0.1 });
      break;
    case 'jump':      // wormhole transit
      blip({ from: 220, to: 1760, dur: 0.5, type: 'sawtooth', gain: 0.06 });
      break;
    case 'hit':       // asteroid strike
      blip({ from: 160, to: 60, dur: 0.22, type: 'square', gain: 0.14 });
      break;
    case 'alarm':     // low fuel / low time warning
      blip({ from: 660, dur: 0.09, type: 'square', gain: 0.07 });
      blip({ from: 660, dur: 0.09, type: 'square', gain: 0.07, when: 0.14 });
      break;
    case 'win':       // sector charted
      [523, 659, 784, 1047].forEach((f, i) => blip({ from: f, dur: 0.25, gain: 0.12, when: i * 0.12 }));
      break;
    default:
      break;
  }
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}
