let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return ctx;
}

function beep(freq: number, durationMs: number, type: OscillatorType = 'sine', gainVal = 0.08) {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + durationMs / 1000);
  } catch {
    // Ignore audio errors on locked mobile devices
  }
}

export function playSuccess(enabled: boolean) {
  if (!enabled) return;
  beep(523.25, 110, 'triangle', 0.08);
  setTimeout(() => beep(659.25, 160, 'triangle', 0.09), 90);
}

export function playError(enabled: boolean) {
  if (!enabled) return;
  beep(220, 180, 'sawtooth', 0.06);
  setTimeout(() => beep(165, 220, 'sawtooth', 0.06), 120);
}

export function playClick(enabled: boolean) {
  if (!enabled) return;
  beep(440, 45, 'sine', 0.04);
}

/**
 * Bruit sourd de suspension lors du passage sur un dos d'âne / ralentisseur
 * (essieu avant puis essieu arrière).
 */
export function playSpeedBump(speedKmh: number) {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const intensity = Math.max(0.25, Math.min(1, speedKmh / 65));
    const thump = (delaySec: number, startFreq: number) => {
      const now = c.currentTime + delaySec;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
      gain.gain.setValueAtTime(0.14 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    };
    const axleDelay = Math.max(0.08, Math.min(0.28, 3.8 / Math.max(10, speedKmh)));
    thump(0, 95 + intensity * 35);
    thump(axleDelay, 82 + intensity * 28);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Son réaliste de démarrage moteur (démarreur qui accroche puis montée de régime)
 */
export function playIgnitionSound() {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const now = c.currentTime;
    // 3 impulsions rapides de démarreur électrique
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.14;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115 + i * 18, t);
      osc.frequency.linearRampToValueAtTime(145 + i * 22, t + 0.09);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    }
    // Le moteur s'emballe puis retombe au ralenti
    const rev = c.createOscillator();
    const filter = c.createBiquadFilter();
    const rGain = c.createGain();
    rev.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    rev.frequency.setValueAtTime(62, now + 0.42);
    rev.frequency.exponentialRampToValueAtTime(155, now + 0.65);
    rev.frequency.exponentialRampToValueAtTime(60, now + 1.05);
    rGain.gain.setValueAtTime(0.001, now + 0.42);
    rGain.gain.linearRampToValueAtTime(0.09, now + 0.56);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    rev.connect(filter);
    filter.connect(rGain);
    rGain.connect(c.destination);
    rev.start(now + 0.42);
    rev.stop(now + 1.12);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Son d'impact / collision métallique
 */
export function playCrashSound() {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const now = c.currentTime;
    // Bruit blanc filtré (tôle froissée)
    const bufferSize = c.sampleRate * 0.35;
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.1));
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(c.destination);
    noise.start(now);
    // Choc grave
    const thud = c.createOscillator();
    const tGain = c.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(110, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    tGain.gain.setValueAtTime(0.24, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thud.connect(tGain);
    tGain.connect(c.destination);
    thud.start(now);
    thud.stop(now + 0.27);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Synthétiseur de son moteur continu (accélération / décélération / ralenti)
 * sans aucun fichier audio externe.
 */
export class EngineSound {
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private started = false;

  start() {
    if (this.started) {
      const c = getCtx();
      if (c && c.state === 'suspended') void c.resume();
      return;
    }
    const c = getCtx();
    if (!c) return;
    try {
      if (c.state === 'suspended') void c.resume();

      const oscMain = c.createOscillator();
      const oscSub = c.createOscillator();
      const filter = c.createBiquadFilter();
      const masterGain = c.createGain();

      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 58;

      oscSub.type = 'triangle';
      oscSub.frequency.value = 29;

      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 2.4;

      masterGain.gain.value = 0.001;

      oscMain.connect(filter);
      oscSub.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(c.destination);

      oscMain.start();
      oscSub.start();

      this.oscMain = oscMain;
      this.oscSub = oscSub;
      this.filter = filter;
      this.masterGain = masterGain;
      this.started = true;
    } catch {
      // Ignore audio errors
    }
  }

  update(speedKmh: number, accel: boolean, brake: boolean, active: boolean) {
    if (!this.started || !this.oscMain || !this.oscSub || !this.filter || !this.masterGain) {
      return;
    }
    const c = getCtx();
    if (!c) return;

    const now = c.currentTime;
    if (!active) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }

    // Courbe de régime moteur réaliste avec passages de vitesses simulés
    const gearBand = (speedKmh % 28) / 28;
    const baseFreq = 52 + speedKmh * 1.1 + gearBand * 38 + (accel ? 18 : 0) - (brake ? 14 : 0);
    const freq = Math.max(44, Math.min(240, baseFreq));

    const targetCutoff = accel
      ? 360 + speedKmh * 5.2
      : brake
        ? 140 + speedKmh * 1.8
        : 210 + speedKmh * 2.8;

    const targetGain = accel ? 0.055 : brake ? 0.028 : 0.032;

    this.oscMain.frequency.setTargetAtTime(freq, now, 0.07);
    this.oscSub.frequency.setTargetAtTime(freq * 0.5, now, 0.07);
    this.filter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.masterGain.gain.setTargetAtTime(targetGain, now, 0.09);
  }

  stop() {
    if (!this.started) return;
    try {
      this.oscMain?.stop();
      this.oscSub?.stop();
      this.oscMain?.disconnect();
      this.oscSub?.disconnect();
      this.filter?.disconnect();
      this.masterGain?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    this.oscMain = null;
    this.oscSub = null;
    this.filter = null;
    this.masterGain = null;
    this.started = false;
  }
}
