// Synthesized Web Audio API engine for arcade SFX and ambient synth background music

let audioCtx: AudioContext | null = null;
let bgTimer: number | null = null;
let bgStep = 0;
let bgGain: GainNode | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function unlockAudio(): void {
  getCtx();
}

function playTone(
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  delay = 0,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
    }
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  } catch {
    // Ignore audio errors
  }
}

export function playEatSfx(): void {
  playTone(540, 1120, 0.09, 'square', 0.14);
}

export function playBonusSfx(): void {
  playTone(587.33, 587.33, 0.07, 'triangle', 0.18, 0);
  playTone(783.99, 783.99, 0.07, 'triangle', 0.18, 0.06);
  playTone(1046.5, 1174.66, 0.14, 'triangle', 0.2, 0.12);
}

export function playFrostSfx(): void {
  playTone(1200, 620, 0.16, 'sine', 0.16, 0);
  playTone(1500, 920, 0.12, 'sine', 0.1, 0.05);
}

export function playShrinkSfx(): void {
  playTone(880, 440, 0.1, 'triangle', 0.16, 0);
  playTone(660, 990, 0.1, 'triangle', 0.14, 0.07);
}

export function playPortalUnlockSfx(): void {
  playTone(440, 440, 0.09, 'sine', 0.15, 0);
  playTone(554.37, 554.37, 0.09, 'sine', 0.15, 0.08);
  playTone(659.25, 659.25, 0.09, 'sine', 0.15, 0.16);
  playTone(880, 987.77, 0.22, 'sine', 0.18, 0.24);
}

export function playCountdownSfx(finalGo: boolean): void {
  if (finalGo) {
    playTone(523.25, 1046.5, 0.2, 'triangle', 0.18);
  } else {
    playTone(392, 392, 0.09, 'sine', 0.14);
  }
}

export function playUiClickSfx(): void {
  playTone(700, 900, 0.035, 'sine', 0.06);
}

export function playPauseSfx(): void {
  playTone(480, 320, 0.08, 'triangle', 0.1);
}

export function playGameOverSfx(): void {
  playTone(280, 140, 0.18, 'sawtooth', 0.12, 0);
  playTone(180, 82, 0.3, 'sawtooth', 0.12, 0.14);
}

export function playVictorySfx(): void {
  playTone(523.25, 523.25, 0.1, 'triangle', 0.16, 0);
  playTone(659.25, 659.25, 0.1, 'triangle', 0.16, 0.09);
  playTone(783.99, 783.99, 0.1, 'triangle', 0.16, 0.18);
  playTone(1046.5, 1046.5, 0.32, 'triangle', 0.2, 0.27);
}

// Gentle procedural synthwave arpeggio + bass background loop
const BASS_NOTES = [110, 110, 87.31, 87.31, 130.81, 130.81, 98, 98]; // A2 F2 C3 G2
const ARP_NOTES = [
  440, 523.25, 659.25, 523.25,
  349.23, 440, 523.25, 440,
  523.25, 659.25, 783.99, 659.25,
  392, 493.88, 587.33, 493.88,
];

export function startBackgroundMusic(): void {
  if (bgTimer !== null) return;
  const ctx = getCtx();
  if (!ctx) return;

  bgGain = ctx.createGain();
  bgGain.gain.value = 0.07;
  bgGain.connect(ctx.destination);
  bgStep = 0;

  const tick = () => {
    const activeCtx = getCtx();
    if (!activeCtx || !bgGain) return;
    if (activeCtx.state !== 'running') return;

    const now = activeCtx.currentTime;
    const arpFreq = ARP_NOTES[bgStep % ARP_NOTES.length];
    const bassFreq = BASS_NOTES[Math.floor(bgStep / 2) % BASS_NOTES.length];

    // Soft pluck arpeggio
    const arp = activeCtx.createOscillator();
    const arpEnv = activeCtx.createGain();
    arp.type = 'triangle';
    arp.frequency.setValueAtTime(arpFreq, now);
    arpEnv.gain.setValueAtTime(0.32, now);
    arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    arp.connect(arpEnv);
    arpEnv.connect(bgGain);
    arp.start(now);
    arp.stop(now + 0.2);

    // Warm bass pulse on every second beat
    if (bgStep % 2 === 0) {
      const bass = activeCtx.createOscillator();
      const bassEnv = activeCtx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassFreq, now);
      bassEnv.gain.setValueAtTime(0.55, now);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      bass.connect(bassEnv);
      bassEnv.connect(bgGain);
      bass.start(now);
      bass.stop(now + 0.38);
    }

    bgStep = (bgStep + 1) % ARP_NOTES.length;
  };

  tick();
  bgTimer = window.setInterval(tick, 220);
}

export function stopBackgroundMusic(): void {
  if (bgTimer !== null) {
    window.clearInterval(bgTimer);
    bgTimer = null;
  }
  if (bgGain) {
    try {
      bgGain.disconnect();
    } catch {
      // ignore
    }
    bgGain = null;
  }
}
