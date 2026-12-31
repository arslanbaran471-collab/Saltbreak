import { PowerUpKind, WorldId } from './types';

/** Pure helper: safely bounds any volume input to [0, 1]. */
export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Procedural Web Audio synthesizer for Saltbreak.
 * Separates Sound Effects (`sfxBus`) and Background Music / Ambience (`musicBus`)
 * so players can adjust each channel independently in the pause menu.
 * Uses cached noise & impulse buffers (zero per-shot buffer allocations).
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.65;
  private ambientWaveTimer = 2.6;
  private ambientCallTimer = 7.5;
  private musicStepTimer = 0.25;
  private musicStep = 0;
  private lastWaveCrashAt = -10;
  private lastHitAt = -10;
  private lastEnemyShotAt = -10;
  private lastPreviewAt = -10;
  private lastPredatorAt = -10;

  isMuted(): boolean {
    return this.muted;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = clampVolume(volume);
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = clampVolume(volume);
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.03);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.94, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -13;
        comp.knee.value = 18;
        comp.ratio.value = 4.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        const master = this.ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.94;

        // Isolated SFX and Music buses feeding the master compressor
        const sfxBus = this.ctx.createGain();
        sfxBus.gain.value = this.sfxVolume;

        const musicBus = this.ctx.createGain();
        musicBus.gain.value = this.musicVolume;

        // Lightweight coastal early-reflection stereo reverb bus for SFX
        const reverb = this.ctx.createConvolver();
        reverb.buffer = this.createImpulseBuffer(this.ctx, 0.48, 2.6);
        const reverbSend = this.ctx.createGain();
        reverbSend.gain.value = 0.22;

        sfxBus.connect(comp);
        reverbSend.connect(reverb);
        reverb.connect(sfxBus);
        musicBus.connect(comp);
        comp.connect(master);
        master.connect(this.ctx.destination);

        this.compressor = comp;
        this.masterGain = master;
        this.sfxBus = sfxBus;
        this.musicBus = musicBus;
        this.reverbNode = reverb;
        this.reverbSend = reverbSend;
        this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.4);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getOutput(): AudioNode | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.sfxBus ?? this.compressor ?? this.ctx.destination;
  }

  private getMusicOutput(): AudioNode | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running' || this.musicVolume <= 0.001) {
      return null;
    }
    return this.musicBus ?? this.compressor ?? this.ctx.destination;
  }

  private connectNode(node: AudioNode, pan = 0, wet = 0.16, channel: 'sfx' | 'music' = 'sfx'): void {
    const out = channel === 'music' ? this.getMusicOutput() : this.getOutput();
    if (!out || !this.ctx) return;

    const clampedPan = Math.max(-0.85, Math.min(0.85, pan));
    let target: AudioNode = node;

    if (Math.abs(clampedPan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      node.connect(panner);
      target = panner;
    }

    target.connect(out);
    if (channel === 'sfx' && wet > 0 && this.reverbSend && this.reverbNode) {
      const send = this.ctx.createGain();
      send.gain.value = Math.min(0.85, wet);
      target.connect(send);
      send.connect(this.reverbSend);
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-ish noise for rich cannon powder, splinters, and rolling surf
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.94 * b0 + white * 0.15;
      b1 = 0.72 * b1 + white * 0.28;
      b2 = 0.45 * b2 + white * 0.45;
      data[i] = Math.max(-1, Math.min(1, white * 0.42 + b0 * 0.92 + b1 * 0.45 + b2 * 0.25));
    }
    return buffer;
  }

  private createImpulseBuffer(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (i < 90 ? i / 90 : 1);
        const white = Math.random() * 2 - 1;
        // Soft low-passed coastal air reflection
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env * 0.72;
      }
    }
    return buffer;
  }

  private pitchJitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    options?: {
      attack?: number;
      pan?: number;
      wet?: number;
      filterFreq?: number;
      filterQ?: number;
      channel?: 'sfx' | 'music';
    }
  ): void {
    const channel = options?.channel ?? 'sfx';
    const out = channel === 'music' ? this.getMusicOutput() : this.getOutput();
    if (!this.ctx || !out) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), startTime + duration);
    }

    const gain = this.ctx.createGain();
    const attack = options?.attack ?? 0.005;
    gain.gain.setValueAtTime(0.0008, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    let tail: AudioNode = osc;
    if (options?.filterFreq) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = options.filterFreq;
      filter.Q.value = options.filterQ ?? 0.8;
      osc.connect(filter);
      tail = filter;
    }

    tail.connect(gain);
    this.connectNode(gain, options?.pan ?? 0, options?.wet ?? 0.14, channel);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    peakGain: number,
    attack = 0.008,
    pan = 0,
    wet = 0.15,
    channel: 'sfx' | 'music' = 'sfx'
  ): void {
    const out = channel === 'music' ? this.getMusicOutput() : this.getOutput();
    if (!out || !this.ctx || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.05);
    const offset = Math.random() * maxOffset;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    if (endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0008, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectNode(gain, pan, wet, channel);
    src.start(startTime, offset, duration + 0.02);
  }

  /** Subtle crisp preview ping when adjusting the SFX volume slider in the pause menu */
  playSfxPreview(): void {
    const out = this.getOutput();
    if (!out || !this.ctx || this.sfxVolume <= 0.001) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPreviewAt < 0.09) return;
    this.lastPreviewAt = now;
    this.playTone('triangle', 660, 880, now, 0.09, 0.08, { attack: 0.004, wet: 0.22 });
  }

  /** Called once per tick for world-themed background music + ambient surf/calls (musicBus) */
  tickAmbience(dt: number, worldOrSwamp: WorldId | boolean, isPlaying: boolean, bossActive = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running' || this.musicVolume <= 0.001) return;

    const worldId: WorldId =
      typeof worldOrSwamp === 'boolean' ? (worldOrSwamp ? 'swamp' : 'cove') : worldOrSwamp;
    const isSwamp = worldId === 'swamp';
    const isArctic = worldId === 'arctic';

    // Procedural background music pulse (runs gently in title, play, and pause so sliders give live feedback)
    this.musicStepTimer -= dt;
    if (this.musicStepTimer <= 0) {
      this.playMusicBeat(worldId, isPlaying, bossActive);
      const baseStep = isArctic ? 0.52 : isSwamp ? 0.48 : 0.42;
      this.musicStepTimer = bossActive ? baseStep * 0.86 : baseStep;
    }

    this.ambientWaveTimer -= dt;
    if (this.ambientWaveTimer <= 0) {
      const intensity = isPlaying ? 0.28 + Math.random() * 0.16 : 0.2 + Math.random() * 0.1;
      this.playWaveCrash(intensity, isSwamp, (Math.random() - 0.5) * 0.7, 'music');
      this.ambientWaveTimer = isPlaying ? 5.6 + Math.random() * 3.6 : 6.6 + Math.random() * 4.0;
    }

    this.ambientCallTimer -= dt;
    if (this.ambientCallTimer <= 0) {
      const pan = (Math.random() - 0.5) * 1.1;
      if (isSwamp) {
        this.playSwampCroak(pan);
        this.ambientCallTimer = 7.0 + Math.random() * 5.8;
      } else if (!isArctic) {
        this.playHarborGull(pan);
        this.ambientCallTimer = 9.0 + Math.random() * 7.5;
      } else {
        this.playArcticWind(pan);
        this.ambientCallTimer = 6.8 + Math.random() * 4.5;
      }
    }
  }

  /** Multi-layered procedural nautical / bayou / polar soundtrack routed to musicBus */
  private playMusicBeat(worldId: WorldId, isPlaying: boolean, bossActive = false): void {
    const out = this.getMusicOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep % 16;
    this.musicStep = (this.musicStep + 1) % 16;
    const level = isPlaying ? (bossActive ? 1.15 : 1.0) : 0.72;

    // Subtle driving war-drum pulse during Boss & Mini-Boss encounters
    if (bossActive && isPlaying && step % 2 === 0) {
      const kick = step % 4 === 0;
      this.playTone('sine', kick ? 102 : 76, kick ? 38 : 42, now, 0.16, (kick ? 0.088 : 0.045), {
        attack: 0.004,
        channel: 'music',
      });
    }

    if (worldId === 'cove') {
      // Sunlit D-major nautical marimba, harmony pluck, warm bass, and crisp rope-click percussion
      const melody = [293.66, 0, 369.99, 440, 587.33, 0, 440, 369.99, 329.63, 0, 440, 493.88, 587.33, 0, 493.88, 369.99];
      const harmony = [0, 0, 220, 0, 293.66, 0, 220, 0, 246.94, 0, 220, 0, 293.66, 0, 246.94, 0];
      const bass = [146.83, 0, 0, 0, 146.83, 0, 0, 0, 164.81, 0, 0, 0, 110.0, 0, 0, 0];
      const m = melody[step];
      const h = harmony[step];
      const b = bass[step];
      if (m > 0) {
        this.playTone('triangle', m, m * 0.996, now, 0.3, 0.044 * level, {
          attack: 0.008,
          pan: step % 4 < 2 ? -0.2 : 0.2,
          filterFreq: 1750,
          wet: 0.26,
          channel: 'music',
        });
      }
      if (h > 0) {
        this.playTone('sine', h, h, now, 0.22, 0.022 * level, {
          attack: 0.01,
          pan: step % 4 < 2 ? 0.28 : -0.28,
          wet: 0.32,
          channel: 'music',
        });
      }
      if (b > 0) {
        this.playTone('sine', b, b * 0.99, now, 0.58, 0.062 * level, {
          attack: 0.018,
          channel: 'music',
        });
      }
      if (isPlaying && step % 4 === 2) {
        this.playNoiseBurst(now, 0.04, 'bandpass', 2400, 1200, 1.8, 0.016 * level, 0.003, 0.1, 0.08, 'music');
      }
    } else if (worldId === 'swamp') {
      // Moody E-minor bayou pluck, resonant drone, and eerie shaker pulse
      const melody = [164.81, 0, 196.0, 246.94, 0, 220.0, 196.0, 0, 146.83, 0, 196.0, 220.0, 246.94, 0, 196.0, 0];
      const bass = [82.41, 0, 0, 0, 82.41, 0, 0, 0, 73.42, 0, 0, 0, 98.0, 0, 0, 0];
      const m = melody[step];
      const b = bass[step];
      if (m > 0) {
        this.playTone('triangle', m, m * 0.988, now, 0.38, 0.044 * level, {
          attack: 0.012,
          pan: step % 2 === 0 ? -0.24 : 0.24,
          filterFreq: 960,
          wet: 0.34,
          channel: 'music',
        });
        this.playTone('sine', m * 2, m * 1.99, now + 0.02, 0.24, 0.012 * level, {
          attack: 0.01,
          pan: step % 2 === 0 ? 0.22 : -0.22,
          wet: 0.42,
          channel: 'music',
        });
      }
      if (b > 0) {
        this.playTone('sine', b, b * 0.982, now, 0.78, 0.068 * level, {
          attack: 0.035,
          channel: 'music',
        });
      }
      if (isPlaying && step % 2 === 1) {
        this.playNoiseBurst(now, 0.055, 'highpass', 3200, 1800, 1.4, 0.012 * level, 0.004, -0.15, 0.14, 'music');
      }
    } else {
      // Crystalline A-minor polar celesta, harmonic aurora bell echo, and glacial chord pad
      const melody = [440, 0, 523.25, 0, 659.25, 0, 587.33, 523.25, 392.0, 0, 523.25, 0, 659.25, 0, 783.99, 0];
      const bass = [110.0, 0, 0, 0, 0, 0, 0, 0, 130.81, 0, 0, 0, 0, 0, 0, 0];
      const padFifth = [164.81, 0, 0, 0, 0, 0, 0, 0, 196.0, 0, 0, 0, 0, 0, 0, 0];
      const m = melody[step];
      const b = bass[step];
      const pf = padFifth[step];
      if (m > 0) {
        this.playTone('sine', m, m, now, 0.72, 0.038 * level, {
          attack: 0.018,
          pan: step % 4 < 2 ? -0.3 : 0.3,
          wet: 0.5,
          channel: 'music',
        });
        this.playTone('triangle', m * 2, m * 1.998, now + 0.03, 0.42, 0.014 * level, {
          attack: 0.015,
          pan: step % 4 < 2 ? 0.32 : -0.32,
          wet: 0.56,
          channel: 'music',
        });
      }
      if (b > 0) {
        this.playTone('triangle', b, b, now, 1.8, 0.052 * level, {
          attack: 0.16,
          filterFreq: 440,
          wet: 0.48,
          channel: 'music',
        });
      }
      if (pf > 0) {
        this.playTone('sine', pf, pf * 1.002, now + 0.05, 1.6, 0.026 * level, {
          attack: 0.22,
          wet: 0.55,
          channel: 'music',
        });
      }
    }
  }

  private playArcticWind(pan = 0): void {
    const out = this.getMusicOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, 2.2, 'bandpass', 520, 1180, 2.2, 0.032, 0.65, pan, 0.52, 'music');
    this.playTone('sine', this.pitchJitter(880, 0.08), this.pitchJitter(932, 0.08), now + 0.4, 1.1, 0.008, {
      attack: 0.35,
      pan: -pan * 0.6,
      wet: 0.6,
      channel: 'music',
    });
  }

  private playHarborGull(pan = 0): void {
    const out = this.getMusicOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const base = this.pitchJitter(1760, 0.08);
    // Soft distant coastal gull cry (two gentle falling whistles)
    this.playTone('sine', base * 0.88, base * 1.18, now, 0.12, 0.014, { attack: 0.03, pan, channel: 'music' });
    this.playTone('sine', base * 1.18, base * 0.72, now + 0.11, 0.22, 0.012, { attack: 0.02, pan, channel: 'music' });
    if (Math.random() < 0.65) {
      this.playTone('sine', base * 0.84, base * 1.08, now + 0.36, 0.1, 0.011, { attack: 0.025, pan, channel: 'music' });
      this.playTone('sine', base * 1.08, base * 0.68, now + 0.45, 0.2, 0.009, { attack: 0.02, pan, channel: 'music' });
    }
  }

  private playSwampCroak(pan = 0): void {
    const out = this.getMusicOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const base = this.pitchJitter(98, 0.1);
    // Low resonant bayou bullfrog ribbit
    this.playTone('sawtooth', base, base * 0.74, now, 0.14, 0.024, {
      attack: 0.02,
      pan,
      filterFreq: 320,
      filterQ: 2.8,
      channel: 'music',
    });
    this.playTone('sawtooth', base * 0.94, base * 0.68, now + 0.19, 0.18, 0.02, {
      attack: 0.025,
      pan,
      filterFreq: 280,
      filterQ: 2.8,
      channel: 'music',
    });
  }

  /** Rich rolling surf / breakwater wave crash (adapts tone for Pirate Cove vs Bayou Swamp) */
  playWaveCrash(intensity = 0.6, isSwamp = false, pan = 0, channel: 'sfx' | 'music' = 'sfx'): void {
    const out = channel === 'music' ? this.getMusicOutput() : this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWaveCrashAt < 1.1) return;
    this.lastWaveCrashAt = now;

    const clamped = Math.max(0.15, Math.min(1, intensity));
    const attack = isSwamp ? 0.4 : 0.26;
    const total = isSwamp ? 1.9 : 1.6;

    // Deep rolling swell body
    this.playNoiseBurst(
      now,
      total,
      'lowpass',
      isSwamp ? 170 : 230,
      isSwamp ? 460 : 650,
      0.75,
      0.088 * clamped,
      attack,
      pan,
      0.34,
      channel
    );

    // Airy foaming crest hiss peaking just after impact
    this.playNoiseBurst(
      now + attack * 0.52,
      total * 0.8,
      'bandpass',
      isSwamp ? 680 : 1580,
      isSwamp ? 260 : 410,
      0.9,
      (isSwamp ? 0.044 : 0.076) * clamped,
      0.16,
      pan * 0.7,
      0.42,
      channel
    );
  }

  /** Crisp ship's brass bell + rushing bow-wake when launching into a run */
  playStartBell(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const f = idx === 0 ? 783.99 : 1046.5;
      this.playTone('sine', f, f * 0.996, now + offset, 0.55, 0.095, { attack: 0.004, wet: 0.48 });
      this.playTone('triangle', f * 2.0, f * 1.99, now + offset, 0.28, 0.036, { attack: 0.003, wet: 0.42 });
    });
    this.playNoiseBurst(now + 0.06, 0.42, 'bandpass', 420, 1180, 1.1, 0.065, 0.06, 0, 0.28);
  }

  /** Subtle carved-wood / brass click for UI toggles & world selection */
  playMenuFoley(page: boolean): void {
    this.unlock();
    if (!this.ctx || !this.getOutput()) return;
    const now = this.ctx.currentTime;
    if (page) {
      this.playNoiseBurst(now, .19, 'bandpass', 800, 5200, .85, .085, .035, -.26);
      this.playNoiseBurst(now+.09, .16, 'highpass', 4300, 1100, .65, .047, .025, .26);
    } else {
      for (const offset of [0,.088]) {
        const f = offset ? 345 : 255;
        this.playTone('sine', f, f*.52, now+offset, .13, .11, {wet:.15});
        this.playNoiseBurst(now+offset, .063, 'bandpass', 1900, 390, 1, .09, .002, .15);
      }
    }
  }

  playUiClick(accent = false): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('triangle', accent ? 660 : 520, accent ? 880 : 390, now, 0.065, 0.06, {
      attack: 0.003,
      wet: 0.16,
    });
    this.playNoiseBurst(now, 0.03, 'bandpass', 1200, 620, 2.0, 0.04, 0.002, 0, 0.08);
  }

  /** Layered naval cannon blast: sub-punch + breech snap + black-powder roar + brass ring */
  playShot(multi = false, pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Layer 1: Deep punchy sub kick & barrel thump
    const baseFreq = this.pitchJitter(multi ? 172 : 196, 0.06);
    this.playTone('sine', baseFreq, multi ? 34 : 42, now, multi ? 0.2 : 0.155, multi ? 0.21 : 0.165, {
      attack: 0.002,
      pan,
      wet: 0.18,
    });
    this.playTone('triangle', baseFreq * 1.65, 68, now, 0.08, multi ? 0.095 : 0.072, {
      attack: 0.002,
      pan,
      wet: 0.14,
    });

    // Layer 2: Crisp gunpowder crack + airy muzzle tail + sharp transient snap
    this.playNoiseBurst(
      now,
      multi ? 0.17 : 0.125,
      'bandpass',
      this.pitchJitter(multi ? 1120 : 1340, 0.1),
      210,
      1.05,
      multi ? 0.155 : 0.115,
      0.002,
      pan,
      0.28
    );
    this.playNoiseBurst(
      now,
      0.032,
      'highpass',
      2600,
      1400,
      1.2,
      multi ? 0.082 : 0.058,
      0.001,
      pan,
      0.16
    );

    // Layer 3: Fiery brass harmonic ring on Triple-Shot cannons
    if (multi) {
      const f = this.pitchJitter(523.25, 0.04);
      this.playTone('sine', f, f * 0.5, now, 0.13, 0.052, { attack: 0.002, pan, wet: 0.32 });
      this.playTone('triangle', f * 1.5, f * 0.75, now + 0.01, 0.1, 0.032, { attack: 0.003, pan, wet: 0.28 });
    }
  }

  /** Rich wood-plank crunch & iron armor knock on ship hits (throttled to stay crisp) */
  playHit(heavy = false, pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!heavy && now - this.lastHitAt < 0.032) return;
    this.lastHitAt = now;

    // Warm wood hull thud
    this.playTone('triangle', this.pitchJitter(heavy ? 185 : 275, 0.09), heavy ? 42 : 70, now, heavy ? 0.19 : 0.095, heavy ? 0.175 : 0.088, {
      attack: 0.002,
      pan,
      wet: heavy ? 0.28 : 0.14,
      filterFreq: heavy ? 680 : 1180,
    });

    // Wood splinter / iron snap transient
    this.playNoiseBurst(
      now,
      heavy ? 0.16 : 0.072,
      'bandpass',
      this.pitchJitter(heavy ? 940 : 1560, 0.14),
      heavy ? 160 : 380,
      1.65,
      heavy ? 0.135 : 0.072,
      0.002,
      pan,
      0.18
    );

    if (heavy) {
      // Metallic armor plate clang + brief debris crack
      this.playTone('sine', this.pitchJitter(460, 0.08), 185, now + 0.006, 0.16, 0.055, {
        attack: 0.003,
        pan,
        wet: 0.32,
      });
      this.playTone('triangle', this.pitchJitter(920, 0.07), 540, now + 0.004, 0.1, 0.03, {
        attack: 0.002,
        pan,
        wet: 0.34,
      });
    }
  }

  /** Snappy sail wind-crack + rushing bow-wake surge + droplet shimmer on Dash */
  playDash(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 175, 52, now, 0.13, 0.13, { attack: 0.004, wet: 0.14 });
    this.playNoiseBurst(now, 0.27, 'bandpass', 420, 1850, 1.2, 0.175, 0.01, 0, 0.28);
    this.playNoiseBurst(now + 0.04, 0.24, 'highpass', 1400, 520, 0.85, 0.075, 0.018, 0, 0.34);
    this.playTone('triangle', 680, 980, now + 0.02, 0.12, 0.025, { attack: 0.008, wet: 0.34 });
  }

  /** Escalating warm marimba/bell chime when collecting golden salvage beacons */
  playBeacon(combo: number): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];

    this.playTone('sine', freq, freq, now, 0.26, 0.095, { attack: 0.004, wet: 0.34 });
    this.playTone('triangle', freq * 1.25, freq * 1.25, now + 0.055, 0.28, 0.082, { attack: 0.004, wet: 0.36 });
    this.playTone('sine', freq * 2.5, freq * 2.5, now + 0.06, 0.18, 0.024, { attack: 0.004, wet: 0.4 });
  }

  playRepair(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone('sine', n, n, now + i * 0.052, 0.28, 0.078, { attack: 0.005, wet: 0.36 });
      this.playTone('triangle', n * 2, n * 2, now + i * 0.052 + 0.01, 0.15, 0.022, { attack: 0.005, wet: 0.4 });
    });
  }

  /** Crisp wooden crate crack + distinct harmonic power-up chime per upgrade kind */
  playPowerUp(kind: PowerUpKind = 'multishot'): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Layer 1: Woody crate pop/splinter snap
    this.playNoiseBurst(now, 0.08, 'bandpass', 680, 260, 1.7, 0.11, 0.003, 0, 0.16);
    this.playTone('triangle', 260, 110, now, 0.06, 0.065, { attack: 0.002 });

    // Layer 2: Tailored shimmer arpeggio matching the crate icon
    if (kind === 'shield') {
      const notes = [659.25, 987.77, 1318.51];
      notes.forEach((f, i) => {
        this.playTone('sine', f, f, now + 0.02 + i * 0.06, 0.42, 0.092, {
          attack: 0.006,
          pan: (i - 1) * 0.22,
          wet: 0.45,
        });
      });
      this.playTone('triangle', 1975.53, 1975.53, now + 0.14, 0.38, 0.036, { attack: 0.008, wet: 0.5 });
    } else if (kind === 'speed') {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((f, i) => {
        this.playTone('triangle', f, f * 1.01, now + 0.02 + i * 0.044, 0.24, 0.078, {
          attack: 0.004,
          pan: (i - 1.5) * 0.18,
          wet: 0.34,
        });
      });
      this.playNoiseBurst(now + 0.02, 0.32, 'bandpass', 540, 2400, 1.7, 0.092, 0.04, 0, 0.34);
    } else {
      // Energetic fiery Triple-Shot brass chime
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.playTone(i === notes.length - 1 ? 'triangle' : 'sine', f, f, now + 0.02 + i * 0.05, 0.32, 0.098, {
          attack: 0.004,
          pan: (i - 1.5) * 0.16,
          wet: 0.36,
        });
      });
    }
  }

  /** Resonant crystalline bell deflection when active Shield blocks damage */
  playShieldBlock(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 987.77, 610, now, 0.22, 0.105, { attack: 0.003, pan, wet: 0.42 });
    this.playTone('triangle', 1480, 920, now, 0.2, 0.052, { attack: 0.003, pan, wet: 0.42 });
    this.playNoiseBurst(now, 0.09, 'highpass', 2200, 900, 1.1, 0.042, 0.004, pan, 0.3);
  }

  /** Rising mortar whistle charge with airy tube puff */
  playTelegraphMortar(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 330, 680, now, 0.26, 0.048, { attack: 0.025, pan, wet: 0.3 });
    this.playTone('triangle', 660, 1180, now + 0.04, 0.2, 0.018, { attack: 0.025, pan, wet: 0.3 });
    this.playNoiseBurst(now, 0.12, 'bandpass', 420, 960, 1.6, 0.032, 0.02, pan, 0.2);
  }

  /** Menacing creaking prow & warning horn swell before a rammer charges */
  playTelegraphRammer(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 196, 415, now, 0.32, 0.044, {
      attack: 0.035,
      pan,
      wet: 0.28,
      filterFreq: 860,
      filterQ: 1.5,
    });
    this.playTone('triangle', 294, 587, now + 0.03, 0.26, 0.026, { attack: 0.04, pan, wet: 0.28 });
  }

  /** Heavy stone breakwater slam + splash when rammer or boss crashes into the wall */
  playWallSlam(pan = 0, heavy = false): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', heavy ? 112 : 138, 34, now, heavy ? 0.34 : 0.22, heavy ? 0.21 : 0.15, {
      attack: 0.004,
      pan,
      wet: 0.28,
    });
    this.playNoiseBurst(now, heavy ? 0.26 : 0.18, 'lowpass', 760, 160, 0.9, heavy ? 0.14 : 0.1, 0.004, pan, 0.26);
    this.playNoiseBurst(now + 0.04, 0.28, 'bandpass', 1480, 480, 0.9, heavy ? 0.08 : 0.055, 0.025, pan, 0.35);
  }

  /** Heavy layered cannonball impact / sinking hull boom with crackling debris & splash cascade */
  playSplashExplosion(heavy = false, pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 0.64 : 0.38;

    // Layer 1: Deep boom sub-drop
    this.playTone('sine', this.pitchJitter(heavy ? 124 : 150, 0.07), heavy ? 26 : 36, now, dur, heavy ? 0.25 : 0.17, {
      attack: 0.004,
      pan,
      wet: 0.3,
    });
    this.playTone('triangle', this.pitchJitter(heavy ? 185 : 220, 0.09), 44, now, dur * 0.65, heavy ? 0.1 : 0.07, {
      attack: 0.004,
      pan,
      wet: 0.24,
    });

    // Layer 2: Explosive timber/powder roar
    this.playNoiseBurst(
      now,
      heavy ? 0.46 : 0.26,
      'lowpass',
      heavy ? 1480 : 1160,
      175,
      0.85,
      heavy ? 0.185 : 0.135,
      0.005,
      pan,
      0.32
    );

    // Layer 3: Delayed arcing water splash cascade
    this.playNoiseBurst(
      now + 0.055,
      heavy ? 0.58 : 0.34,
      'bandpass',
      1680,
      430,
      0.85,
      heavy ? 0.115 : 0.075,
      0.035,
      pan,
      0.38
    );

    if (heavy) {
      // Secondary splinter crackle burst
      this.playNoiseBurst(now + 0.07, 0.18, 'bandpass', 2100, 680, 1.8, 0.07, 0.008, pan, 0.24);
    }
  }

  /** Heavy timber impact + hull groan + brief stagger when player takes damage */
  playPlayerHurt(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 168, 44, now, 0.34, 0.145, {
      attack: 0.004,
      wet: 0.22,
      filterFreq: 540,
    });
    this.playTone('sine', 110, 38, now, 0.28, 0.14, { attack: 0.004, wet: 0.18 });
    this.playNoiseBurst(now, 0.19, 'lowpass', 720, 140, 1.0, 0.13, 0.004, 0, 0.2);
    this.playTone('sine', 540, 320, now + 0.02, 0.18, 0.035, { attack: 0.01, wet: 0.35 });
  }

  /** Triumphant nautical brass-and-bell fanfare on wave clear */
  playWaveClear(wasBoss = false): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = wasBoss
      ? [261.63, 329.63, 392.0, 523.25, 659.25, 783.99]
      : [392.0, 493.88, 587.33, 783.99];
    chord.forEach((f, idx) => {
      const start = now + idx * (wasBoss ? 0.07 : 0.075);
      this.playTone('triangle', f, f, start, wasBoss ? 0.68 : 0.48, wasBoss ? 0.092 : 0.082, {
        attack: 0.01,
        pan: (idx - (chord.length - 1) / 2) * 0.14,
        wet: 0.44,
      });
      this.playTone('sine', f * 2, f * 2, start + 0.015, wasBoss ? 0.46 : 0.3, 0.028, {
        attack: 0.012,
        wet: 0.48,
      });
    });
  }

  /** Thunderous hull smash + iron clang + soaring reward chime */
  playSmash(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 240, 56, now, 0.2, 0.135, {
      attack: 0.004,
      pan,
      wet: 0.22,
      filterFreq: 760,
    });
    this.playNoiseBurst(now, 0.16, 'bandpass', 1020, 240, 1.25, 0.125, 0.004, pan, 0.24);
    this.playTone('triangle', 659.25, 1046.5, now, 0.22, 0.092, { attack: 0.006, pan, wet: 0.38 });
    this.playTone('sine', 1318.51, 1567.98, now + 0.04, 0.22, 0.036, { attack: 0.006, pan, wet: 0.42 });
  }

  playComboMilestone(combo: number): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const base = combo >= 8 ? 783.99 : combo >= 6 ? 659.25 : 523.25;
    [base, base * 1.25, base * 1.5, base * 2].forEach((f, idx) => {
      this.playTone('sine', f, f, now + idx * 0.042, 0.28, 0.072, {
        attack: 0.004,
        pan: (idx - 1.5) * 0.16,
        wet: 0.42,
      });
    });
  }

  /** Visceral crocodile jaw snap: wet chomp + sharp bone click + murky splash */
  // Creature cues use the existing SFX bus, including its mute, pan and reverb.
  playSquidCall(pan = 0, world: WorldId = 'cove'): void {
    if (!this.ctx || !this.getOutput()) return;
    const t = this.ctx.currentTime;
    const pitch = this.pitchJitter(world==='arctic' ? 260 : world==='swamp' ? 83 : 125, .06);
    if (world === 'swamp') {
      for (let i=0; i<4; i++) this.playNoiseBurst(t+i*.098,.12,'bandpass',370,1150,4,.11,.012,pan);
    } else if (world === 'arctic') {
      for (const f of [1480,2310]) this.playTone('sine',f,f*.88,t,.48,.038,{wet:.44,pan});
    } else {
      this.playTone('sine',88,43,t,.46,.12,{attack:.025,pan});
    }
    this.playNoiseBurst(t, 0.64, 'bandpass', 260, 1250, 2.1, 0.17, 0.09, pan, 0.32);
    this.playTone('triangle', pitch, pitch * 2.35, t, 0.57, 0.105, { attack: 0.12, pan, wet: 0.32 });
    this.playTone('sine', pitch * 2.1, pitch * 0.6, t + 0.34, 0.42, 0.11, { attack: 0.045, pan });
    for (let i = 0; i < 3; i++) {
      this.playNoiseBurst(t + 0.56 + i * 0.09, 0.09, 'bandpass', 1580, 510, 3, 0.12, 0.003, pan);
    }
  }

  playInkJet(pan = 0): void {
    if (!this.ctx || !this.getOutput()) return;
    const t = this.ctx.currentTime;
    this.playTone('sine', 210, 48, t, 0.22, 0.17, { pan });
    this.playNoiseBurst(t, 0.33, 'lowpass', 3600, 180, 0.8, 0.19, 0.004, pan);
    for (let i = 0; i < 4; i++) {
      const pitch = this.pitchJitter(570, 0.32);
      this.playTone('sine', pitch, pitch * 2, t + 0.025 * i, 0.068, 0.05, { pan });
    }
  }

  playPredatorWarning(world: WorldId, pan = 0): void {
    if (!this.ctx || !this.getOutput()) return;
    const t = this.ctx.currentTime;
    if (t - this.lastPredatorAt < 0.18) return;
    this.lastPredatorAt = t;
    if (world === 'swamp') {
      this.playNoiseBurst(t, 0.2, 'bandpass', 1900, 4900, 3, 0.15, 0.035, pan);
    } else if (world === 'arctic') {
      this.playTone('sine', 540, 1680, t, 0.16, 0.072, { attack: 0.03, pan, wet: 0.24 });
    } else {
      this.playNoiseBurst(t, 0.21, 'bandpass', 170, 810, 1.3, 0.19, 0.06, pan);
      this.playTone('triangle', 105, 55, t, 0.19, 0.095, { pan });
    }
  }

  playBoarding(pan = 0): void {
    if (!this.ctx || !this.getOutput()) return;
    const t = this.ctx.currentTime;
    this.playNoiseBurst(t, 0.26, 'bandpass', 850, 3250, 0.65, 0.15, 0.016, pan);
    this.playTone('sine', 350, 870, t + 0.05, 0.14, 0.09, { pan });
    this.playTone('sine', 525, 1350, t + 0.14, 0.11, 0.055, { pan });
  }

  playMooring(pan = 0): void {
    if (!this.ctx || !this.getOutput()) return;
    const t = this.ctx.currentTime;
    for (const delay of [0, 0.115]) {
      this.playNoiseBurst(t + delay, 0.09, 'bandpass', 850, 320, 2.4, 0.2, 0.002, pan);
      this.playTone('triangle', 165 - delay * 300, 75, t + delay, 0.13, 0.115, { pan });
    }
  }

  playBite(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 320, 68, now, 0.12, 0.15, {
      attack: 0.003,
      wet: 0.2,
      filterFreq: 940,
    });
    this.playTone('triangle', 920, 190, now + 0.015, 0.06, 0.11, { attack: 0.002, wet: 0.16 });
    this.playNoiseBurst(now, 0.11, 'bandpass', 1100, 320, 1.5, 0.12, 0.003, 0, 0.22);
    this.playNoiseBurst(now + 0.03, 0.18, 'lowpass', 620, 180, 1.0, 0.085, 0.015, 0, 0.28);
  }

  /** Massive reverberant brass foghorn / leviathan bellow */
  playBossHorn(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Detuned dual-brass chorus + deep sub-octave rumble + crystalline horn edge
    const freqs = [65.41, 73.42, 98.0, 99.2, 146.83];
    freqs.forEach((freq, idx) => {
      this.playTone('sawtooth', freq * 1.03, freq * 0.9, now, 1.15, idx === 0 ? 0.082 : 0.056, {
        attack: 0.1,
        pan: (idx % 2 === 0 ? -1 : 1) * 0.22,
        wet: 0.62,
        filterFreq: idx === 0 ? 170 : 420,
        filterQ: 1.5,
      });
    });
    this.playNoiseBurst(now + 0.02, 0.92, 'lowpass', 480, 140, 0.9, 0.082, 0.14, 0, 0.5);
    this.playTone('sine', 293.66, 220, now + 0.08, 0.72, 0.036, { attack: 0.08, wet: 0.58 });
  }

  /** Somber sinking bell toll & low timber creak on defeat */
  playDefeat(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [261.63, 220.0, 174.61];
    notes.forEach((f, idx) => {
      this.playTone('triangle', f, f * 0.97, now + idx * 0.18, 0.56, 0.105, {
        attack: 0.015,
        wet: 0.48,
      });
      this.playTone('sine', f * 0.5, f * 0.48, now + idx * 0.18, 0.52, 0.06, {
        attack: 0.02,
        wet: 0.42,
      });
    });
    this.playNoiseBurst(now + 0.1, 0.9, 'lowpass', 380, 110, 0.8, 0.075, 0.14, 0, 0.4);
  }

  /** Distinct enemy cannon blast (Cove) or wet venomous spit pop (Bayou Swamp) */
  playEnemyShot(isSwamp = false, pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyShotAt < 0.045) return;
    this.lastEnemyShotAt = now;

    if (isSwamp) {
      const startFreq = this.pitchJitter(340, 0.09);
      this.playTone('sine', startFreq, 88, now, 0.14, 0.09, { attack: 0.004, pan, wet: 0.22 });
      this.playTone('triangle', startFreq * 1.6, 170, now + 0.01, 0.09, 0.032, { attack: 0.004, pan, wet: 0.2 });
      this.playNoiseBurst(now, 0.1, 'bandpass', this.pitchJitter(1240, 0.1), 360, 1.9, 0.058, 0.005, pan, 0.2);
    } else {
      const startFreq = this.pitchJitter(150, 0.08);
      this.playTone('sine', startFreq, 40, now, 0.16, 0.11, { attack: 0.004, pan, wet: 0.22 });
      this.playTone('triangle', startFreq * 1.35, 68, now, 0.08, 0.045, { attack: 0.003, pan, wet: 0.16 });
      this.playNoiseBurst(now, 0.12, 'bandpass', this.pitchJitter(680, 0.1), 175, 1.0, 0.082, 0.004, pan, 0.24);
    }
  }

  /** Heavy staggered 3-cannon broadside volley for Bruisers */
  playBroadside(isSwamp = false, pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.048, 0.096].forEach((offset, i) => {
      const p = Math.max(-0.85, Math.min(0.85, pan + (i - 1) * 0.14));
      if (isSwamp) {
        this.playTone('sine', this.pitchJitter(275, 0.07), 62, now + offset, 0.19, 0.105, {
          attack: 0.004,
          pan: p,
          wet: 0.28,
        });
        this.playNoiseBurst(now + offset, 0.14, 'bandpass', 980, 260, 1.4, 0.072, 0.005, p, 0.26);
      } else {
        this.playTone('sine', this.pitchJitter(128, 0.06), 34, now + offset, 0.22, 0.135, {
          attack: 0.004,
          pan: p,
          wet: 0.3,
        });
        this.playNoiseBurst(now + offset, 0.16, 'lowpass', 980, 180, 0.9, 0.105, 0.004, p, 0.3);
      }
    });
  }

  /** Light ascending crystalline spark chime when chaining consecutive eliminations */
  playComboFlare(combo: number): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, combo - 2))];
    this.playTone('sine', freq, freq * 1.18, now, 0.16, 0.056, { attack: 0.004, wet: 0.36 });
    this.playTone('triangle', freq * 2, freq * 2.1, now + 0.015, 0.12, 0.018, { attack: 0.004, wet: 0.4 });
  }

  /** Aggressive snap-lunge bow thump + water hiss for raiders and crocodiles */
  playLunge(pan = 0, world: WorldId = 'cove'): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (world === 'swamp') {
      this.playNoiseBurst(now+.07,.085,'lowpass',2800,310,.9,.14,.002,pan);
      this.playTone('triangle',165,49,now+.075,.15,.105,{pan});
    } else if (world === 'arctic') {
      this.playNoiseBurst(now,.29,'highpass',1500,4800,.72,.06,.04,pan,.32);
      this.playTone('sine',890,360,now,.24,.05,{pan,wet:.24});
    } else {
      this.playNoiseBurst(now,.065,'bandpass',1800,430,1.4,.08,.002,pan);
    }
    this.playTone('triangle', 200, 74, now, 0.11, 0.082, { attack: 0.004, pan, wet: 0.18 });
    this.playNoiseBurst(now, 0.18, 'bandpass', 540, 1650, 1.65, 0.098, 0.009, pan, 0.24);
  }

  /** Sizzling gunpowder fuse crackle + urgent double warning tick before bomber blast */
  playFuseTick(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Sizzling spark fuse
    this.playNoiseBurst(now, 0.36, 'highpass', 2400, 4200, 1.1, 0.05, 0.02, pan, 0.18);
    // Double brass danger ping
    [0, 0.16].forEach((offset, idx) => {
      const f = idx === 0 ? 1046.5 : 1318.51;
      this.playTone('triangle', f, f * 1.08, now + offset, 0.095, 0.062, {
        attack: 0.003,
        pan,
        wet: 0.28,
      });
    });
  }

  /** Crisp exhilarating harmonic chime + breeze whoosh when Wake Dashing cleanly through a shot */
  playPerfectDodge(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, 0.12, 'bandpass', 1800, 3800, 2.0, 0.075, 0.004, 0, 0.28);
    this.playTone('sine', 659.25, 987.77, now, 0.16, 0.085, { attack: 0.003, wet: 0.36 });
    this.playTone('triangle', 1318.51, 1567.98, now + 0.03, 0.18, 0.052, { attack: 0.003, wet: 0.42 });
  }

  /** Bright brass ship's bell ding when Harbor Broadside gauge hits 100% */
  playBroadsideReady(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone('triangle', freq, freq, now + i * 0.04, 0.42, i === 2 ? 0.095 : 0.068, {
        attack: 0.003,
        pan: (i - 1) * 0.18,
        wet: 0.45,
      });
    });
  }

  /** Thunderous 360-degree Harbor Broadside shockwave barrage */
  playBroadsideBlast(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Deep sub-bass naval boom
    this.playTone('sine', 120, 28, now, 0.48, 0.24, { attack: 0.004, wet: 0.4 });
    this.playTone('sawtooth', 92, 34, now, 0.34, 0.1, { attack: 0.006, filterFreq: 260, wet: 0.35 });
    // Rolling ring of cannon fire panning across stereo field
    [-0.7, -0.3, 0, 0.3, 0.7].forEach((pan, i) => {
      const t = now + i * 0.026;
      this.playTone('triangle', this.pitchJitter(190, 0.08), 44, t, 0.18, 0.095, {
        attack: 0.003,
        pan,
        wet: 0.3,
      });
      this.playNoiseBurst(t, 0.24, 'lowpass', 1280, 200, 0.9, 0.11, 0.004, pan, 0.32);
    });
    // High golden pressure ring shimmer
    this.playNoiseBurst(now, 0.32, 'highpass', 1900, 4200, 1.0, 0.072, 0.01, 0, 0.4);
  }

  /** Empowered Sunfire crit cannon snap */
  playCritShot(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 260, 72, now, 0.14, 0.11, { attack: 0.003, filterFreq: 1450, wet: 0.22 });
    this.playTone('triangle', 880, 1320, now, 0.09, 0.068, { attack: 0.002, wet: 0.3 });
    this.playNoiseBurst(now, 0.1, 'bandpass', 1600, 480, 1.4, 0.09, 0.003, 0, 0.22);
  }

  /** Warm nautical harp-like chord when selecting a Captain's Blessing */
  playBlessingPick(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99, 987.77].forEach((freq, i) => {
      this.playTone('triangle', freq, freq, now + i * 0.045, 0.48, 0.075, {
        attack: 0.005,
        pan: (i - 2) * 0.18,
        wet: 0.46,
      });
    });
  }

  /** Crystalline frost shatter cannon shot for Antarctic Drift enemies */
  playArcticShot(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastEnemyShotAt < 0.042) return;
    this.lastEnemyShotAt = now;
    const f = this.pitchJitter(860, 0.09);
    this.playTone('triangle', f, f * 0.38, now, 0.15, 0.086, { attack: 0.002, pan, wet: 0.4 });
    this.playTone('sine', f * 2.05, f * 1.35, now, 0.11, 0.044, { attack: 0.002, pan, wet: 0.44 });
    this.playNoiseBurst(now, 0.11, 'highpass', 2400, 4200, 1.3, 0.066, 0.003, pan, 0.34);
  }

  /** Dramatic shimmering ice-nova burst for King Nanook polar bear boss attacks */
  playIceNova(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 135, 36, now, 0.38, 0.22, { attack: 0.005, pan, wet: 0.45 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      this.playTone('triangle', freq, freq * 1.08, now + i * 0.018, 0.32, 0.052, {
        attack: 0.003,
        pan: pan + (i - 2) * 0.15,
        wet: 0.56,
      });
    });
    this.playNoiseBurst(now, 0.42, 'highpass', 1800, 5200, 1.1, 0.12, 0.008, pan, 0.48);
  }

  /** Massive splintering barrel explosion for Pirate Cove Powder Kegs */
  playKegBoom(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 142, 26, now, 0.56, 0.26, { attack: 0.003, pan, wet: 0.38 });
    this.playTone('sawtooth', 98, 32, now, 0.36, 0.11, {
      attack: 0.004,
      pan,
      filterFreq: 380,
      wet: 0.28,
    });
    this.playNoiseBurst(now, 0.44, 'lowpass', 1650, 175, 0.85, 0.2, 0.003, pan, 0.34);
    this.playNoiseBurst(now + 0.06, 0.24, 'bandpass', 2200, 620, 1.6, 0.085, 0.008, pan, 0.26);
  }

  /** Juicy bubbling marsh burst when a Bayou Venom Pod pops */
  playVenomPop(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 220, 540, now, 0.14, 0.12, { attack: 0.006, pan, wet: 0.28 });
    this.playTone('sine', 420, 140, now + 0.06, 0.24, 0.1, { attack: 0.008, pan, wet: 0.32 });
    this.playNoiseBurst(now + 0.02, 0.28, 'bandpass', 960, 320, 1.4, 0.085, 0.015, pan, 0.3);
  }

  /** Crystalline crack & chime when shattering an Arctic Frost Crystal */
  playFreezeShatter(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
      this.playTone('triangle', f, f * 0.94, now + i * 0.016, 0.28, 0.06, {
        attack: 0.002,
        pan: pan + (i - 1.5) * 0.14,
        wet: 0.52,
      });
    });
    this.playNoiseBurst(now, 0.26, 'highpass', 2600, 5600, 1.2, 0.11, 0.003, pan, 0.42);
  }

  /** Crisp iron ping when a Ricochet Shot bounces off a wall or hull */
  playRicochet(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const f = this.pitchJitter(1180, 0.1);
    this.playTone('sine', f, f * 1.42, now, 0.09, 0.055, { attack: 0.002, pan, wet: 0.24 });
    this.playTone('triangle', f * 0.5, f * 0.78, now, 0.06, 0.03, { attack: 0.002, pan, wet: 0.18 });
  }

  /** Soft heavy plop when dropping a Storm Wake depth mine */
  playMineDeploy(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sine', 240, 88, now, 0.11, 0.072, { attack: 0.004, pan, wet: 0.2 });
    this.playNoiseBurst(now + 0.02, 0.09, 'bandpass', 720, 320, 1.5, 0.04, 0.008, pan, 0.18);
  }

  /** Golden brass triad fanfare when unlocking a Captain's Log medal */
  playMedalUnlock(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone('triangle', f, f, now + i * 0.065, 0.42, 0.078, {
        attack: 0.005,
        pan: (i - 1.5) * 0.16,
        wet: 0.48,
      });
    });
  }

  /** Cascading coin spill jingle when sinking the Golden Loot Skiff */
  playTreasureSink(pan = 0): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [783.99, 987.77, 1174.66, 1318.51, 1567.98].forEach((f, i) => {
      this.playTone('sine', f, f * 1.01, now + i * 0.048, 0.26, 0.072, {
        attack: 0.003,
        pan: pan + (i - 2) * 0.12,
        wet: 0.4,
      });
    });
  }

  /** Dramatic horn + ascending dissonance when a Boss enters Phase 2 */
  playBossPhase2(): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone('sawtooth', 82.41, 110.0, now, 0.72, 0.11, {
      attack: 0.04,
      filterFreq: 380,
      wet: 0.48,
    });
    this.playTone('sawtooth', 123.47, 164.81, now + 0.06, 0.65, 0.08, {
      attack: 0.05,
      filterFreq: 520,
      wet: 0.48,
    });
    this.playNoiseBurst(now, 0.5, 'bandpass', 420, 1250, 1.1, 0.09, 0.04, 0, 0.4);
  }
}
