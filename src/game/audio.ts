import type { WeaponId } from './types';

class ProceduralBallisticAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playGunshot(weaponId: WeaponId, suppressed = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    const profile = {
      m4: { punchFreq: 165, punchDecay: 0.09, crackFreq: 2100, tailTime: 0.22, gain: 0.44 },
      ak74: { punchFreq: 135, punchDecay: 0.12, crackFreq: 1750, tailTime: 0.27, gain: 0.48 },
      m11a1: { punchFreq: 215, punchDecay: 0.055, crackFreq: 2500, tailTime: 0.13, gain: 0.34 },
      kar98k: { punchFreq: 105, punchDecay: 0.18, crackFreq: 1450, tailTime: 0.38, gain: 0.58 },
      glock17: { punchFreq: 195, punchDecay: 0.07, crackFreq: 2250, tailTime: 0.16, gain: 0.38 },
      m870: { punchFreq: 86, punchDecay: 0.21, crackFreq: 1200, tailTime: 0.36, gain: 0.62 },
      stg44: { punchFreq: 142, punchDecay: 0.115, crackFreq: 1820, tailTime: 0.26, gain: 0.47 },
      uzi: { punchFreq: 185, punchDecay: 0.068, crackFreq: 2150, tailTime: 0.15, gain: 0.37 },
      tommy: { punchFreq: 150, punchDecay: 0.085, crackFreq: 1680, tailTime: 0.19, gain: 0.43 },
      m9: { punchFreq: 202, punchDecay: 0.066, crackFreq: 2300, tailTime: 0.15, gain: 0.36 },
      p90: { punchFreq: 208, punchDecay: 0.058, crackFreq: 2450, tailTime: 0.14, gain: 0.36 },
    }[weaponId];

    const gainScale = suppressed ? 0.42 : 1.0;
    const crackHz = suppressed ? profile.crackFreq * 0.45 : profile.crackFreq;
    const tailSec = suppressed ? profile.tailTime * 0.55 : profile.tailTime;

    // 1. Low-end ballistic thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = suppressed ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(profile.punchFreq * (suppressed ? 1.15 : 1.4), now);
    osc.frequency.exponentialRampToValueAtTime(34, now + profile.punchDecay);
    oscGain.gain.setValueAtTime(profile.gain * gainScale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + profile.punchDecay + 0.02);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + profile.punchDecay + 0.03);

    // 2. High-pressure muzzle crack + range tail (choked into crisp hiss when suppressed)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = suppressed ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(crackHz, now);
    filter.frequency.exponentialRampToValueAtTime(suppressed ? 240 : 320, now + tailSec);
    filter.Q.value = suppressed ? 1.2 : 0.75;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(profile.gain * (suppressed ? 0.55 : 1.15), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + tailSec);

    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + tailSec + 0.02);
  }

  public playDryFire(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playMechanicalClick(pitch = 920, duration = 0.045, gain = 0.14): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + duration);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playMagOut(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    this.playMechanicalClick(680, 0.04, 0.16);
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  public playMagIn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.075);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
    this.playMechanicalClick(1080, 0.035, 0.15);
  }

  public playBoltPull(): void {
    this.playMechanicalClick(840, 0.055, 0.15);
  }

  public playBoltRelease(): void {
    this.playMechanicalClick(1180, 0.045, 0.2);
  }

  public playClipLoad(): void {
    this.playMechanicalClick(1550, 0.035, 0.14);
  }

  public playBoltCycle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    setTimeout(() => this.playMechanicalClick(780, 0.04), 80);
    setTimeout(() => this.playMechanicalClick(620, 0.055), 220);
    setTimeout(() => this.playMechanicalClick(680, 0.055), 460);
    setTimeout(() => this.playMechanicalClick(920, 0.045), 640);
  }

  public playSteelPing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const freq of [1680, 2410]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  public playShellTink(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400 + Math.random() * 800, now);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playSlide(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.42);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.46);
  }

  public playLandingThump(intensity = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
    g.gain.setValueAtTime(0.14 * Math.min(1.4, intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRemoteGunshot(weaponId: WeaponId, distance: number, suppressed = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const atten = Math.max(0.03, Math.min(0.65, 6.5 / Math.max(4, distance)));
    const supMult = suppressed ? 0.36 : 1.0;
    const gainTotal = atten * supMult;
    if (gainTotal < 0.025) return;

    const now = ctx.currentTime;
    const baseFreq =
      weaponId === 'kar98k' || weaponId === 'm870'
        ? 1150
        : weaponId === 'm11a1' || weaponId === 'p90'
          ? 1950
          : 1550;
    const distLowpass = Math.max(480, 3200 - distance * 36);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(baseFreq, distLowpass), now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.16);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainTotal * 0.52, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playHitMarker(headshot = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 2150 : 1450, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 920 : 620, now + 0.048);
    g.gain.setValueAtTime(headshot ? 0.24 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.056);

    if (headshot) {
      const crunch = ctx.createOscillator();
      const cg = ctx.createGain();
      crunch.type = 'square';
      crunch.frequency.setValueAtTime(2800, now + 0.012);
      crunch.frequency.exponentialRampToValueAtTime(1100, now + 0.065);
      cg.gain.setValueAtTime(0.11, now + 0.012);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      crunch.connect(cg).connect(ctx.destination);
      crunch.start(now + 0.012);
      crunch.stop(now + 0.075);
    }
  }

  public playKillConfirm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [offset, freq] of [
      [0, 880],
      [0.055, 1320],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      g.gain.setValueAtTime(0.16, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    }
  }

  public playDamageTaken(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPinPullThrow(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Metallic safety ring pull
    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1950, now);
    ring.frequency.exponentialRampToValueAtTime(2800, now + 0.045);
    rg.gain.setValueAtTime(0.11, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    ring.connect(rg).connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.065);

    // Arm swing whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now + 0.03);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.14);
    filter.Q.value = 1.1;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now + 0.03);
    ng.gain.linearRampToValueAtTime(0.16, now + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    noise.connect(filter).connect(ng).connect(ctx.destination);
    noise.start(now + 0.03);
    noise.stop(now + 0.21);
  }

  public playGrenadeBounce(distance: number, speed = 4): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const atten = Math.max(0.04, Math.min(1, 5.5 / Math.max(3.5, distance)));
    const velScale = Math.min(1, Math.max(0.25, speed / 8));
    const gain = 0.16 * atten * velScale;
    if (gain < 0.015) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720 + Math.random() * 180, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playExplosion(distance: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const atten = Math.max(0.08, Math.min(1.0, 14 / Math.max(5, distance)));
    const now = ctx.currentTime;

    // Deep sub-bass concussion
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.52);
    subG.gain.setValueAtTime(0.7 * atten, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sub.connect(subG).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.68);

    // Lowpass shockwave blast tail
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.72);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.75 * atten, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    noise.connect(filter).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.8);
  }

  public playSmokePop(distance: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const atten = Math.max(0.06, Math.min(1.0, 10 / Math.max(4, distance)));
    const now = ctx.currentTime;

    // Primer pop
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(360, now);
    pop.frequency.exponentialRampToValueAtTime(85, now + 0.08);
    pg.gain.setValueAtTime(0.28 * atten, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    pop.connect(pg).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.11);

    // Pressurized aerosol gas hiss
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 1.45);
    filter.Q.value = 0.65;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.26 * atten, now + 0.09);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    noise.connect(filter).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 1.6);
  }

  public playFlashbang(distance: number, flashIntensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const atten = Math.max(0.08, Math.min(1.0, 13 / Math.max(4, distance)));
    const now = ctx.currentTime;

    // Sharp magnesium bang
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.7 * atten, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    crack.connect(filter).connect(cg).connect(ctx.destination);
    crack.start(now);
    crack.stop(now + 0.26);

    // High-pitched tinnitus ring proportional to flash blindness
    if (flashIntensity > 0.22) {
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(3850, now);
      ring.frequency.exponentialRampToValueAtTime(3550, now + 2.2);
      const ringVol = Math.min(0.18, 0.16 * flashIntensity);
      rg.gain.setValueAtTime(0.001, now);
      rg.gain.linearRampToValueAtTime(ringVol, now + 0.05);
      rg.gain.exponentialRampToValueAtTime(0.0008, now + 2.3);
      ring.connect(rg).connect(ctx.destination);
      ring.start(now);
      ring.stop(now + 2.35);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const ballisticAudio = new ProceduralBallisticAudio();
