const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

// Dreamy Ghibli / lo-fi chill progression: Fmaj9 -> Em7 -> Dm9 -> Cmaj9
const CHILL_CHORDS: ReadonlyArray<ReadonlyArray<number>> = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [164.81, 196.0, 246.94, 293.66, 392.0], // Em7(add11)
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
];

// Gentle melody scale steps per 8-step bar (index into chord tones * octave multiplier, or -1 for rest)
const CHILL_MELODY_STEPS: ReadonlyArray<{ chordIdx: number; oct: number } | null> = [
  { chordIdx: 0, oct: 2 },
  null,
  { chordIdx: 2, oct: 2 },
  { chordIdx: 3, oct: 2 },
  null,
  { chordIdx: 4, oct: 2 },
  { chordIdx: 2, oct: 2 },
  null,
];

export interface KartAudioParams {
  active: boolean;
  rpm: number; // 0..1
  speed: number;
  throttle: boolean;
  boost: boolean;
  tireSlip: number; // 0..1
  curbRumble: number; // 0..1
  submerged?: boolean;
  sciFiMode?: boolean;
  downhillBonus?: number; // 0..1
}

export class SerenityAudio {
  private ctx: AudioContext | null = null;
  private windBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private shimmerGain: GainNode | null = null;
  // Quiet Chill Ambient Music Bus
  private musicMasterGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicPadOscs: OscillatorNode[] = [];
  private musicPadGain: GainNode | null = null;
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private musicActive = false;
  private musicSciFi = false;
  // Continuous PC Racing Car Audio Graph
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOscHarm: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private rumbleOsc: OscillatorNode | null = null;
  private rumbleGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft pink-ish filtered wind buffer
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
      this.windBuffer = buffer;

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.85;

      const windGain = ctx.createGain();
      windGain.gain.value = 0;

      noise.connect(filter);
      filter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();

      // Subtle warm harmonic pad drone (two detuned gentle sine waves)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.value = 130.81; // C3
      osc2.frequency.value = 196.0; // G3

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0;
      osc1.connect(droneGain);
      osc2.connect(droneGain);
      droneGain.connect(ctx.destination);
      osc1.start();
      osc2.start();

      // Glassy overtone shimmer for water skimming & Sakura thermals
      const shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = 'sine';
      shimmerOsc.frequency.value = 523.25; // C5
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0;
      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(ctx.destination);
      shimmerOsc.start();

      this.windFilter = filter;
      this.windGain = windGain;
      this.droneGain = droneGain;
      this.shimmerGain = shimmerGain;

      // Quiet Chill Ambient Music Bus (warm Rhodes-like plucks + lush airy pad)
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 2200;
      musicFilter.Q.value = 0.65;

      const musicMasterGain = ctx.createGain();
      musicMasterGain.gain.value = 0;

      const musicPadGain = ctx.createGain();
      musicPadGain.gain.value = 0.24;

      const padOscs: OscillatorNode[] = [];
      const initChord = CHILL_CHORDS[0];
      for (let i = 0; i < 3; i++) {
        const pOsc = ctx.createOscillator();
        pOsc.type = i === 0 ? 'sine' : 'triangle';
        pOsc.frequency.value = initChord[i];
        pOsc.detune.value = (i - 1) * 4.5;
        const voiceGain = ctx.createGain();
        voiceGain.gain.value = i === 0 ? 0.55 : 0.28;
        pOsc.connect(voiceGain);
        voiceGain.connect(musicPadGain);
        pOsc.start();
        padOscs.push(pOsc);
      }

      musicPadGain.connect(musicFilter);
      musicFilter.connect(musicMasterGain);
      musicMasterGain.connect(ctx.destination);

      this.musicFilter = musicFilter;
      this.musicMasterGain = musicMasterGain;
      this.musicPadGain = musicPadGain;
      this.musicPadOscs = padOscs;

      // Gentle ~66 BPM chill lo-fi / Ghibli Rhodes arpeggio scheduler
      this.musicStep = 0;
      if (this.musicTimerId !== null) {
        window.clearInterval(this.musicTimerId);
      }
      this.musicTimerId = window.setInterval(() => {
        this.tickChillMusic();
      }, 460);

      // Multi-harmonic Sport GT Car Engine Synth (fundamental + sub-octave growl + 1.5x inline-6 rasp)
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const engineOscMain = ctx.createOscillator();
      engineOscMain.type = 'sawtooth';
      engineOscMain.frequency.value = 64;

      const engineOscSub = ctx.createOscillator();
      engineOscSub.type = 'triangle';
      engineOscSub.frequency.value = 32;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.85;

      const engineOscHarm = ctx.createOscillator();
      engineOscHarm.type = 'sawtooth';
      engineOscHarm.frequency.value = 96;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.34;

      engineOscMain.connect(engineFilter);
      engineOscSub.connect(subGain);
      subGain.connect(engineFilter);
      engineOscHarm.connect(harmGain);
      harmGain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOscMain.start();
      engineOscSub.start();
      engineOscHarm.start();

      // Turbocharger spool whine oscillator
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1100;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(ctx.destination);
      turboOsc.start();

      // Filtered asphalt tire screech loop
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = buffer;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1650;
      screechFilter.Q.value = 5.2;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(ctx.destination);
      screechSrc.start();

      // Low-frequency curb rumble oscillator
      const rumbleOsc = ctx.createOscillator();
      rumbleOsc.type = 'sawtooth';
      rumbleOsc.frequency.value = 54;
      const rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = 'lowpass';
      rumbleLp.frequency.value = 140;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0;
      rumbleOsc.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(ctx.destination);
      rumbleOsc.start();

      this.engineOscMain = engineOscMain;
      this.engineOscSub = engineOscSub;
      this.engineOscHarm = engineOscHarm;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;
      this.rumbleOsc = rumbleOsc;
      this.rumbleGain = rumbleGain;
      this.unlocked = true;
    } catch {
      // AudioContext unavailable in headless/restricted contexts; fail silently
    }
  }

  private tickChillMusic(): void {
    if (!this.ctx || !this.musicFilter || !this.musicMasterGain || this.muted) return;
    if (this.ctx.state !== 'running') return;
    if (!this.musicActive) return;

    const now = this.ctx.currentTime;
    const barIdx = Math.floor(this.musicStep / 8) % CHILL_CHORDS.length;
    const stepInBar = this.musicStep % 8;
    const chord = CHILL_CHORDS[barIdx];

    // Smoothly glide the warm ambient pad to the current chord on beat 0
    if (stepInBar === 0 && this.musicPadOscs.length >= 3) {
      const octShift = this.musicSciFi ? 1.0 : 1.0;
      this.musicPadOscs[0].frequency.setTargetAtTime(chord[0] * octShift, now, 0.35);
      this.musicPadOscs[1].frequency.setTargetAtTime(chord[1] * octShift, now, 0.35);
      this.musicPadOscs[2].frequency.setTargetAtTime(chord[2] * octShift, now, 0.35);
    }

    // Soft electric-piano / harp note on melody beats
    const pattern = CHILL_MELODY_STEPS[stepInBar];
    if (pattern) {
      // Slight gentle melodic variation on alternate cycles so it feels organic & calm
      const cycle = Math.floor(this.musicStep / 32) % 2;
      const idx = (pattern.chordIdx + (cycle === 1 && stepInBar === 5 ? 1 : 0)) % chord.length;
      const freq = chord[idx] * (pattern.oct * (this.musicSciFi && stepInBar === 5 ? 1.0 : 1.0));
      this.triggerChillBellNote(freq, now + 0.02, 0.28, this.musicSciFi);
    }

    // Very soft low bass warmth on beat 0 and beat 4
    if (stepInBar === 0 || stepInBar === 4) {
      const bassFreq = stepInBar === 0 ? chord[0] * 0.5 : chord[1] * 0.5;
      this.triggerChillBassNote(bassFreq, now + 0.02, stepInBar === 0 ? 0.32 : 0.2);
    }

    this.musicStep = (this.musicStep + 1) % 64;
  }

  private triggerChillBellNote(
    freq: number,
    startTime: number,
    amp: number,
    crystalline: boolean,
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = crystalline ? 'sine' : 'triangle';
    overtone.frequency.setValueAtTime(freq * (crystalline ? 3.0 : 2.0), startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.15);

    overGain.gain.setValueAtTime(0.0001, startTime);
    overGain.gain.linearRampToValueAtTime(amp * (crystalline ? 0.16 : 0.12), startTime + 0.03);
    overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.85);

    osc.connect(gain);
    overtone.connect(overGain);
    gain.connect(this.musicFilter);
    overGain.connect(this.musicFilter);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + 2.25);
    overtone.stop(startTime + 0.95);
  }

  private triggerChillBassNote(freq: number, startTime: number, amp: number): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.85);
    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(startTime);
    osc.stop(startTime + 1.95);
  }

  public updateMusicMood(active: boolean, submerged: boolean, sciFiMode: boolean): void {
    this.musicActive = active;
    this.musicSciFi = sciFiMode;
    if (!this.ctx || !this.musicMasterGain || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.musicMasterGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    // Keep music deliberately quiet, warm, and relaxing (~0.052 during play, softer on pause/title)
    const targetGain = active ? 0.052 : 0.022;
    const targetCutoff = submerged ? 420 : sciFiMode ? 2750 : 2100;
    this.musicMasterGain.gain.setTargetAtTime(targetGain, now, 0.32);
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.24);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.windGain || !this.droneGain || !this.shimmerGain) return;
    const now = this.ctx.currentTime;
    if (muted) {
      this.windGain.gain.setTargetAtTime(0, now, 0.08);
      this.droneGain.gain.setTargetAtTime(0, now, 0.08);
      this.shimmerGain.gain.setTargetAtTime(0, now, 0.08);
      this.musicMasterGain?.gain.setTargetAtTime(0, now, 0.08);
      this.engineGain?.gain.setTargetAtTime(0, now, 0.06);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rumbleGain?.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateFlightSound(
    speed: number,
    windStreamFactor: number,
    active: boolean,
    skimIntensity = 0,
    carveIntensity = 0,
    thermalFactor = 0,
    swimFactor = 0,
  ): void {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.droneGain || !this.shimmerGain) return;
    const now = this.ctx.currentTime;
    if (!Number.isFinite(speed)) speed = 0;
    if (!Number.isFinite(windStreamFactor)) windStreamFactor = 0;
    if (!Number.isFinite(skimIntensity)) skimIntensity = 0;
    if (!Number.isFinite(carveIntensity)) carveIntensity = 0;
    if (!Number.isFinite(thermalFactor)) thermalFactor = 0;
    if (!Number.isFinite(swimFactor)) swimFactor = 0;

    if (!active || this.muted) {
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.droneGain.gain.setTargetAtTime(0, now, 0.15);
      this.shimmerGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const normSpeed = Math.max(0, Math.min(1, (speed - 10) / 22));
    const airWindGain =
      0.036 + normSpeed * 0.072 + windStreamFactor * 0.042 + carveIntensity * 0.022;
    const airFreq =
      250 + normSpeed * 500 + windStreamFactor * 240 + carveIntensity * 140;

    // When underwater/swimming, warm muffled current replaces crisp wind hiss
    const swim = Math.max(0, Math.min(1, swimFactor));
    const targetWindGain = airWindGain * (1 - swim * 0.38) + swim * 0.02;
    const targetFreq = airFreq * (1 - swim) + (165 + normSpeed * 120) * swim;
    const targetDrone = 0.012 + carveIntensity * 0.008 + thermalFactor * 0.01 + swim * 0.008;
    const targetShimmer =
      skimIntensity * 0.015 + thermalFactor * 0.011 + windStreamFactor * 0.009 + swim * 0.007;

    this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.1);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.1);
    this.droneGain.gain.setTargetAtTime(targetDrone, now, 0.25);
    this.shimmerGain.gain.setTargetAtTime(targetShimmer, now, 0.22);
  }

  public updateKartSound(params: KartAudioParams | null): void {
    if (
      !this.ctx ||
      !this.engineOscMain ||
      !this.engineOscSub ||
      !this.engineOscHarm ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.turboOsc ||
      !this.turboGain ||
      !this.screechFilter ||
      !this.screechGain ||
      !this.rumbleOsc ||
      !this.rumbleGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!params || !params.active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const rpm = Math.max(0.12, Math.min(1, params.rpm));
    const speedNorm = Math.max(0, Math.min(1, Math.abs(params.speed) / 36));
    const subMult = params.submerged ? 0.52 : 1.0;
    const downhill = Math.max(0, Math.min(1, params.downhillBonus ?? 0));
    const sciFi = Boolean(params.sciFiMode);

    // Classic GT inline-6 growl vs Sci-Fi sleek futuristic magnetic plasma-turbine resonance
    const fundamental = sciFi
      ? 72 + rpm * 215 + speedNorm * 45 + (params.boost ? 34 : 0) + downhill * 28
      : 46 + rpm * 172 + (params.boost ? 24 : 0) + downhill * 18;

    this.engineOscMain.type = sciFi ? 'triangle' : 'sawtooth';
    this.engineOscHarm.type = sciFi ? 'sine' : 'sawtooth';
    this.engineOscMain.frequency.setTargetAtTime(fundamental, now, 0.035);
    this.engineOscSub.frequency.setTargetAtTime(fundamental * 0.5, now, 0.035);
    this.engineOscHarm.frequency.setTargetAtTime(
      fundamental * (sciFi ? 2.004 : 1.503),
      now,
      0.035,
    );

    const loadFactor = params.throttle || params.boost || downhill > 0.2 ? 1.0 : 0.45;
    const cutoff =
      (sciFi ? 380 + rpm * 1680 * loadFactor : 240 + rpm * 1450 * loadFactor) +
      (params.boost ? 480 : 0) +
      downhill * 360;
    this.engineFilter.frequency.setTargetAtTime(cutoff * subMult, now, 0.05);

    const targetEngGain =
      (sciFi
        ? 0.018 + rpm * 0.025 + (params.throttle ? 0.012 : 0) + (params.boost ? 0.014 : 0)
        : 0.02 + rpm * 0.03 + (params.throttle ? 0.015 : 0) + (params.boost ? 0.016 : 0)) *
      (params.submerged ? 0.72 : 1.0);
    this.engineGain.gain.setTargetAtTime(targetEngGain, now, 0.05);

    // Turbocharger / Sci-Fi Plasma Turbine whine under high RPM, boost, or downhill overdrive
    const turboFreq = sciFi
      ? 680 + speedNorm * 1180 + rpm * 440 + (params.boost ? 480 : 0) + downhill * 320
      : 920 + rpm * 1350 + (params.boost ? 520 : 0) + downhill * 240;
    const targetTurboGain = params.boost
      ? 0.019
      : downhill > 0.25
        ? 0.008 + downhill * 0.012
        : sciFi && speedNorm > 0.15
          ? 0.006 + speedNorm * 0.012
          : params.throttle && rpm > 0.55
            ? (rpm - 0.55) * 0.018
            : 0;
    this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.055);
    this.turboGain.gain.setTargetAtTime(targetTurboGain * subMult, now, 0.07);

    // Smooth progressive asphalt drift tire hiss scaled gently by real lateral slip
    const slip = Math.max(0, Math.min(1, params.tireSlip));
    const targetScreechGain =
      !params.submerged && slip > 0.2 ? Math.pow((slip - 0.2) / 0.8, 1.35) * 0.068 : 0;
    this.screechFilter.frequency.setTargetAtTime(1180 + speedNorm * 620 + slip * 340, now, 0.06);
    this.screechGain.gain.setTargetAtTime(targetScreechGain, now, 0.065);

    // Tactile curb rumble strip buzz
    const rumble = Math.max(0, Math.min(1, params.curbRumble));
    this.rumbleOsc.frequency.setTargetAtTime(42 + speedNorm * 38, now, 0.04);
    this.rumbleGain.gain.setTargetAtTime(rumble * 0.045, now, 0.04);
  }

  public playWaterTransform(enteringWater: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Sleek Sci-Fi hydraulic servo sweep (folds wheels / sweeps wings cleanly)
    const servoOsc = this.ctx.createOscillator();
    const servoFilter = this.ctx.createBiquadFilter();
    const servoGain = this.ctx.createGain();
    servoOsc.type = 'sawtooth';
    servoFilter.type = 'bandpass';
    servoFilter.Q.value = 3.2;

    if (enteringWater) {
      servoOsc.frequency.setValueAtTime(520, now);
      servoOsc.frequency.exponentialRampToValueAtTime(165, now + 0.34);
      servoFilter.frequency.setValueAtTime(1450, now);
      servoFilter.frequency.exponentialRampToValueAtTime(340, now + 0.36);
    } else {
      servoOsc.frequency.setValueAtTime(185, now);
      servoOsc.frequency.exponentialRampToValueAtTime(640, now + 0.32);
      servoFilter.frequency.setValueAtTime(420, now);
      servoFilter.frequency.exponentialRampToValueAtTime(1850, now + 0.34);
    }

    servoGain.gain.setValueAtTime(0.0001, now);
    servoGain.gain.linearRampToValueAtTime(0.065, now + 0.04);
    servoGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    servoOsc.connect(servoFilter);
    servoFilter.connect(servoGain);
    servoGain.connect(this.ctx.destination);
    servoOsc.start(now);
    servoOsc.stop(now + 0.4);

    // 2. Crisp mechanical lock-in harmonic triad
    const lockNotes = enteringWater
      ? [392.0, 587.33, 783.99] // Deep aqua lock-in
      : [523.25, 659.25, 1046.5]; // Bright aero deploy
    lockNotes.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + 0.14 + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });

    // 3. Soft pressurized hydro-whoosh burst
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(enteringWater ? 880 : 320, now);
      f.frequency.exponentialRampToValueAtTime(enteringWater ? 210 : 1240, now + 0.38);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      src.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.45);
    }
  }

  public playGoldenChaosRoll(isPositive: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Shimmering golden sparkle glissando
    const sparkle = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    sparkle.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });

    // Outcome resolution sting: uplifting golden major9 fanfare vs playful cheeky wobble
    const resolveAt = now + 0.22;
    if (isPositive) {
      [587.33, 880.0, 1108.73, 1479.98].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, resolveAt + idx * 0.03);
        g.gain.setValueAtTime(0.0001, resolveAt + idx * 0.03);
        g.gain.linearRampToValueAtTime(0.055, resolveAt + idx * 0.03 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, resolveAt + idx * 0.03 + 1.15);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(resolveAt + idx * 0.03);
        osc.stop(resolveAt + idx * 0.03 + 1.2);
      });
    } else {
      // Playful mischievous downward glide + brassy quirk (fun, never harsh)
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, resolveAt);
      osc.frequency.exponentialRampToValueAtTime(349.23, resolveAt + 0.16);
      osc.frequency.exponentialRampToValueAtTime(415.3, resolveAt + 0.28);
      osc.frequency.exponentialRampToValueAtTime(293.66, resolveAt + 0.52);
      g.gain.setValueAtTime(0.0001, resolveAt);
      g.gain.linearRampToValueAtTime(0.075, resolveAt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, resolveAt + 0.62);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(resolveAt);
      osc.stop(resolveAt + 0.65);
    }
  }

  public playModifierPickup(modifierType: string): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (modifierType === 'moon-bounce') {
      // Dreamy buoyant sky-launch boing + starry chime
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.26);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
      this.playBreezeRingChime(4);
      return;
    }

    if (modifierType === 'hydro-jet') {
      this.playHydroVaultSplash();
      this.playBreezeRingChime(3);
      return;
    }

    if (modifierType === 'magnet-grip') {
      // Sleek magnetic rail lock pulse
      [330, 660, 990].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.035);
        g.gain.setValueAtTime(0.0001, now + i * 0.035);
        g.gain.linearRampToValueAtTime(0.045, now + i * 0.035 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.035 + 0.65);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.035);
        osc.stop(now + i * 0.035 + 0.7);
      });
      return;
    }

    if (modifierType === 'drift-blaze') {
      // Warm blazing power fifth + exhaust crackle
      this.playGearShiftPop(true);
      [440, 659.25, 880].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        g.gain.setValueAtTime(0.0001, now + i * 0.03);
        g.gain.linearRampToValueAtTime(0.05, now + i * 0.03 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.03 + 0.55);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.6);
      });
      return;
    }

    if (modifierType === 'chrono-pulse') {
      // Crystalline clockwork shimmer
      [783.99, 1046.5, 1318.51, 1567.98].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        g.gain.setValueAtTime(0.0001, now + i * 0.05);
        g.gain.linearRampToValueAtTime(0.045, now + i * 0.05 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.85);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.9);
      });
      return;
    }

    // Default Green Nitro Boost: punchy upward chime + burst
    this.playBreezeRingChime(2);
    this.playGearShiftPop(true);
  }

  public playSciFiToggle(enabled: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    if (enabled) {
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.24);
    } else {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);

    const chord = enabled ? [523.25, 783.99, 1046.5] : [392.0, 293.66];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + 0.08 + i * 0.04);
      cg.gain.setValueAtTime(0.0001, now + 0.08 + i * 0.04);
      cg.gain.linearRampToValueAtTime(0.04, now + 0.08 + i * 0.04 + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.08 + i * 0.04 + 0.45);
      o.connect(cg);
      cg.connect(this.ctx.destination);
      o.start(now + 0.08 + i * 0.04);
      o.stop(now + 0.08 + i * 0.04 + 0.5);
    });
  }

  public playDownhillRush(): void {
    if (!this.ctx || !this.windBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(280, now);
    f.frequency.exponentialRampToValueAtTime(980, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.52);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.25);
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.032, now + 0.04);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playUiClick(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.04);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playGearShiftPop(isBoost = false): void {
    if (!this.ctx || !this.windBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp exhaust backfire crackle
    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBoost ? 780 : 420, now);
    bp.frequency.exponentialRampToValueAtTime(140, now + (isBoost ? 0.22 : 0.12));
    bp.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isBoost ? 0.14 : 0.085, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isBoost ? 0.24 : 0.13));

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.26);

    // Subtle low-end exhaust thump
    const popOsc = this.ctx.createOscillator();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(isBoost ? 145 : 115, now);
    popOsc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    const popGain = this.ctx.createGain();
    popGain.gain.setValueAtTime(0.0001, now);
    popGain.gain.linearRampToValueAtTime(isBoost ? 0.075 : 0.045, now + 0.01);
    popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    popOsc.connect(popGain);
    popGain.connect(this.ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.14);
  }

  public playSuspensionThud(intensity: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.18, Math.min(1.4, intensity));
    const amp = Math.min(0.145, clamped * 0.11);

    // 1. Deep weighted chassis/tire touchdown punch
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 + clamped * 22, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // 2. Pneumatic spring-damper hiss & gravel settle
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 + clamped * 240, now);
      bp.frequency.exponentialRampToValueAtTime(180, now + 0.15);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(amp * 0.55, now + 0.014);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  public playCollisionThud(intensity = 0.7): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const lvl = Math.max(0.25, Math.min(1.25, intensity));

    // 1. Low body impact punch
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(145 + lvl * 35, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.0001, now);
    subG.gain.linearRampToValueAtTime(0.11 * lvl, now + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    sub.connect(subG);
    subG.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.22);

    // 2. Woody/stone crunch burst
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(860 + lvl * 340, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      bp.Q.value = 1.6;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.095 * lvl, now + 0.01);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(bp);
      bp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  public playWheelieWipeout(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Heavy metallic/chassis scrape + thud
    this.playCollisionThud(1.1);

    // 2. Descending tumble whine
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(390, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.34);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now);
    lp.frequency.exponentialRampToValueAtTime(260, now + 0.34);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);

    // 3. Gravel skid hiss
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1650, now + 0.04);
      hp.frequency.exponentialRampToValueAtTime(520, now + 0.42);
      hp.Q.value = 1.2;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now + 0.04);
      wg.gain.linearRampToValueAtTime(0.075, now + 0.08);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      src.connect(hp);
      hp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now + 0.04);
      src.stop(now + 0.46);
    }
  }

  public playGroundJumpLaunch(intensity = 0.7): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const lvl = Math.max(0.3, Math.min(1.2, intensity));
    // Subtle suspension unload + rushing crest air lift
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, now);
      bp.frequency.exponentialRampToValueAtTime(1180, now + 0.22);
      bp.Q.value = 1.8;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.052 * lvl, now + 0.03);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      src.connect(bp);
      bp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.27);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042 * lvl, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playWingBeatWhoosh(): void {
    if (!this.ctx || !this.windBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.55);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.6);
  }

  public playGateChime(gateIndex: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const baseFreq = PENTATONIC_FREQS[gateIndex % PENTATONIC_FREQS.length];
    const freqs = [baseFreq, baseFreq * 1.5];

    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.07 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 1.6);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 1.7);
    });
  }

  public playCompletionChord(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.11 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 2.6);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 2.7);
    });
  }

  public playHarmonicChime(chainCount: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, chainCount - 1) % PENTATONIC_FREQS.length;
    const base = PENTATONIC_FREQS[idx];
    [base, base * 1.5].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);

      gain.gain.setValueAtTime(0.0001, now + i * 0.045);
      gain.gain.linearRampToValueAtTime(0.045, now + i * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.95);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 1.0);
    });
  }

  public playSpiralWhoosh(): void {
    if (!this.ctx || !this.windBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.24);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.56);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.6);
  }

  public playHydroVaultSplash(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(650, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.48);
    }

    [659.25, 880, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.0001, now + i * 0.04);
      gain.gain.linearRampToValueAtTime(0.04, now + i * 0.04 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.75);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.8);
    });
  }

  public playWaterPlunge(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.42);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.5);
    }

    [392.0, 293.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.045, now + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.5);
    });
  }

  public playSwimDash(): void {
    if (!this.ctx || !this.windBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(175, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.44);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.5);
  }

  public playBreezeRingChime(chainCount: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const base = PENTATONIC_FREQS[Math.max(0, chainCount) % PENTATONIC_FREQS.length];
    [base, base * 1.25, base * 2.0].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.0001, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(0.055, now + i * 0.05 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 1.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 1.2);
    });
  }

  public playHoverJump(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(1650, now + 0.18);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.06, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.24);
    }
  }

  public playHoverLanding(rating: 'crash' | 'rough' | 'ok' | 'perfect', streak = 0): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (rating === 'perfect') {
      const boostPitch = 1 + Math.min(streak, 6) * 0.05;
      const notes = [523.25 * boostPitch, 659.25 * boostPitch, 783.99 * boostPitch, 1046.5 * boostPitch];
      notes.forEach((freq, i) => {
        if (!this.ctx) return;
        const t = now + i * 0.036;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 3 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.062, t + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    } else if (rating === 'ok') {
      [392.0, 523.25].forEach((freq, i) => {
        if (!this.ctx) return;
        const t = now + i * 0.04;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.045, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } else if (rating === 'rough') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.16);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    } else {
      // Crash wipeout thud
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.34);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  }

  public playInkColorSwitch(roadType: 'speed' | 'aerial' | 'control'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const pair =
      roadType === 'speed'
        ? [587.33, 880.0] // Crisp cyan velocity chime
        : roadType === 'aerial'
          ? [659.25, 987.77] // Bright gold aerial sparkle
          : [440.0, 659.25]; // Grounded emerald control tone
    pair.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.032;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playInkToggle(painting: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(painting ? 340 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(painting ? 620 : 270, now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playInductiveChargePulse(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playAerialObstacleBump(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.18);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playPickupGood(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Sparkling three-note rare gem chime
    [587.33, 880, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + i * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(i === 2 ? 0.044 : 0.058, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.31);
    });
  }

  public playSkyFuelRefill(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.26);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.072, now + 0.028);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playPickupLegendary(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep golden impact bloom + shimmering pentatonic fanfare
    const bloom = this.ctx.createOscillator();
    const bloomG = this.ctx.createGain();
    bloom.type = 'sine';
    bloom.frequency.setValueAtTime(196, now);
    bloom.frequency.exponentialRampToValueAtTime(98, now + 0.36);
    bloomG.gain.setValueAtTime(0.0001, now);
    bloomG.gain.linearRampToValueAtTime(0.085, now + 0.02);
    bloomG.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    bloom.connect(bloomG);
    bloomG.connect(this.ctx.destination);
    bloom.start(now);
    bloom.stop(now + 0.45);

    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.068, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.64);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  }

  public playPickupBad(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.26);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.062, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playShieldAbsorb(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playVaultSealFound(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      g.gain.setValueAtTime(0.0001, now + i * 0.075);
      g.gain.linearRampToValueAtTime(0.072, now + i * 0.075 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.72);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.76);
    });
  }

  public playFlowTierUp(tier: 1 | 2 | 3 | 4): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Ascending pentatonic chord that brightens and rises with each Flow tier
    const tierChords: Record<1 | 2 | 3 | 4, readonly number[]> = {
      1: [392.0, 523.25],
      2: [440.0, 587.33, 783.99],
      3: [523.25, 659.25, 880.0],
      4: [587.33, 783.99, 1046.5, 1318.5],
    };
    const notes = tierChords[tier];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = tier >= 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.048);
      g.gain.setValueAtTime(0.0001, now + idx * 0.048);
      g.gain.linearRampToValueAtTime(0.056 + tier * 0.006, now + idx * 0.048 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.048 + 0.48);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.048);
      osc.stop(now + idx * 0.048 + 0.52);
    });

    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 + tier * 180, now);
      bp.frequency.exponentialRampToValueAtTime(1100 + tier * 240, now + 0.24);
      bp.Q.value = 1.6;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.04 + tier * 0.008, now + 0.05);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      src.connect(bp);
      bp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.34);
    }
  }

  public playFlowReset(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.22);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  // -------------------------------------------------------------------------
  // Skyline Courier — Task 8 Stylized Procedural SFX Suite
  // -------------------------------------------------------------------------
  public playNearMissWhoosh(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Doppler bandpass air slipstream zip
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1480, now);
      bp.frequency.exponentialRampToValueAtTime(290, now + 0.24);
      bp.Q.value = 2.4;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.088, now + 0.035);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
      src.connect(bp);
      bp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.29);
    }
    // Crisp high slipstream confirmation ping
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.14);
    g.gain.setValueAtTime(0.0001, now + 0.02);
    g.gain.linearRampToValueAtTime(0.052, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.24);
  }

  public playWheelieBounce(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Pneumatic spring pop
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Bright clean-clear chime
    const chime = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(659.25, now + 0.03);
    cg.gain.setValueAtTime(0.0001, now + 0.03);
    cg.gain.linearRampToValueAtTime(0.045, now + 0.045);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    chime.connect(cg);
    cg.connect(this.ctx.destination);
    chime.start(now + 0.03);
    chime.stop(now + 0.26);
  }

  public playEmpStall(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Stuttering electric power-down zap (non-lethal cautionary buzz)
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.34);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.34);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.015);
    g.gain.setValueAtTime(0.012, now + 0.08);
    g.gain.linearRampToValueAtTime(0.048, now + 0.11);
    g.gain.setValueAtTime(0.01, now + 0.19);
    g.gain.linearRampToValueAtTime(0.036, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playGlitchInvert(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Dual crossing-pitch sci-fi phase warble
    const pairs: readonly [number, number][] = [
      [620, 235],
      [255, 690],
    ];
    pairs.forEach(([startHz, endHz]) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.28);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.046, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);
    });
  }

  public playIceSkid(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.055, now + 0.04);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      src.connect(hp);
      hp.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.36);
    }
    [1318.5, 1760].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.0001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.036, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  public playLowGActivate(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Dreamy rising airy harp arpeggio
    const notes = [523.25, 659.25, 783.99, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.0001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.054, now + i * 0.055 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.56);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.6);
    });
  }

  public playParcelDropCelebration(isFinal: boolean, isSRank: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Warm sunlit marimba/bell fanfare
    const notes = isFinal
      ? isSRank
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5]
      : [440, 587.33, 880];

    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + i * (isFinal ? 0.068 : 0.055);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i >= notes.length - 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(isSRank ? 0.074 : 0.062, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, start + (isFinal ? 0.68 : 0.42));
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + (isFinal ? 0.72 : 0.46));
    });
  }

  public playParcelThrow(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Snappy upward swoosh + crisp pop release
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.24);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 2.0;
      f.frequency.setValueAtTime(520, now);
      f.frequency.exponentialRampToValueAtTime(1650, now + 0.2);
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now);
      wg.gain.linearRampToValueAtTime(0.065, now + 0.03);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      src.connect(f);
      f.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  public playOrigamiMorph(rating: 'perfect' | 'great' | 'clean' | 'auto'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const isPerfect = rating === 'perfect';
    const isAuto = rating === 'auto';
    const masterScale = isPerfect ? 1.16 : isAuto ? 0.56 : rating === 'great' ? 0.98 : 0.86;

    // 1. Phase 1 (0.00 -> 0.14s): Crisp sequential cardstock fold creases (tactile paper noise bursts!)
    const foldTimes = isAuto ? [0.012, 0.08] : [0.008, 0.044, 0.084, 0.122];
    foldTimes.forEach((offset, idx) => {
      if (!this.ctx) return;
      const t = now + offset;
      // Dry paper-crease transient burst (filtered noise simulating sharp folded cardstock)
      if (this.windBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.windBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.Q.value = 2.6;
        hp.frequency.setValueAtTime(1900 + idx * 650, t);
        hp.frequency.exponentialRampToValueAtTime(4200 + idx * 550, t + 0.032);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(0.095 * masterScale, t + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
        src.connect(hp);
        hp.connect(ng);
        ng.connect(this.ctx.destination);
        src.start(t, (idx * 0.17) % 0.6);
        src.stop(t + 0.045);
      }

      // Subtle dry paper-snap pop
      const pop = this.ctx.createOscillator();
      const popG = this.ctx.createGain();
      pop.type = 'triangle';
      const f0 = 360 + idx * 145;
      pop.frequency.setValueAtTime(f0, t);
      pop.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + 0.022);
      popG.gain.setValueAtTime(0.0001, t);
      popG.gain.linearRampToValueAtTime(0.046 * masterScale, t + 0.0025);
      popG.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      pop.connect(popG);
      popG.connect(this.ctx.destination);
      pop.start(t);
      pop.stop(t + 0.03);
    });

    // 2. Exact Fold-Lock Apex (t + 0.145s): Crisp Japanese Hyoshigi wood-clack + hollow taiko paper-drum thump!
    const apexTime = now + 0.145;

    // Warm resonant hollow taiko / cardstock drum thump
    const drum = this.ctx.createOscillator();
    const drumG = this.ctx.createGain();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(isPerfect ? 168 : 142, apexTime);
    drum.frequency.exponentialRampToValueAtTime(52, apexTime + 0.19);
    drumG.gain.setValueAtTime(0.0001, apexTime);
    drumG.gain.linearRampToValueAtTime(0.135 * masterScale, apexTime + 0.008);
    drumG.gain.exponentialRampToValueAtTime(0.0001, apexTime + 0.22);
    drum.connect(drumG);
    drumG.connect(this.ctx.destination);
    drum.start(apexTime);
    drum.stop(apexTime + 0.24);

    // Crisp dry Hyoshigi wooden clack harmonics (instant tactile craft punctuation!)
    const clackFreqs = isPerfect ? [1480, 2360, 3520] : [1320, 2140];
    clackFreqs.forEach((cf, idx) => {
      if (!this.ctx) return;
      const cOsc = this.ctx.createOscillator();
      const cG = this.ctx.createGain();
      cOsc.type = 'triangle';
      cOsc.frequency.setValueAtTime(cf, apexTime);
      cOsc.frequency.exponentialRampToValueAtTime(cf * 0.94, apexTime + 0.055);
      cG.gain.setValueAtTime(0.0001, apexTime);
      cG.gain.linearRampToValueAtTime((0.064 / (idx + 1)) * masterScale, apexTime + 0.002);
      cG.gain.exponentialRampToValueAtTime(0.0001, apexTime + (isPerfect ? 0.085 : 0.055));
      cOsc.connect(cG);
      cG.connect(this.ctx.destination);
      cOsc.start(apexTime);
      cOsc.stop(apexTime + 0.095);
    });

    // 3. Pop-Up Book Fan-Unfold Rustle & Fluttering Crane Wings (t + 0.15s -> 0.52s)
    if (this.windBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.windBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.9;
      f.frequency.setValueAtTime(1250, apexTime);
      f.frequency.exponentialRampToValueAtTime(isPerfect ? 3800 : 2800, apexTime + 0.18);
      f.frequency.exponentialRampToValueAtTime(1600, apexTime + 0.42);
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, apexTime);
      wg.gain.linearRampToValueAtTime(0.115 * masterScale, apexTime + 0.025);
      wg.gain.exponentialRampToValueAtTime(0.0001, apexTime + 0.44);
      src.connect(f);
      f.connect(wg);
      wg.connect(this.ctx.destination);
      src.start(apexTime);
      src.stop(apexTime + 0.46);
    }

    // 4. Delicate Japanese Yo-Scale Koto Pluck Flourish (crisp plucked string decay!)
    const chord = isPerfect
      ? [587.33, 659.25, 880.0, 987.77, 1174.66, 1567.98]
      : rating === 'great'
        ? [587.33, 659.25, 880.0, 1174.66]
        : rating === 'clean'
          ? [587.33, 880.0, 1174.66]
          : [587.33, 880.0];
    chord.forEach((freq, i) => {
      if (!this.ctx) return;
      const start = apexTime + 0.018 + i * (isPerfect ? 0.028 : 0.036);
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(freq * 4.5, start);
      filt.frequency.exponentialRampToValueAtTime(freq * 1.15, start + 0.24);
      g.gain.setValueAtTime(0.0001, start);
      const peakGain = (isPerfect ? 0.056 : isAuto ? 0.024 : 0.042) * (1 - i * 0.07);
      const decay = isPerfect ? 0.62 : isAuto ? 0.28 : 0.44;
      g.gain.linearRampToValueAtTime(peakGain, start + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + decay + 0.04);
    });
  }

  public playSkillPointChime(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [783.99, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.032, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.musicPadOscs = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
