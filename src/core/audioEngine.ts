import type { DspEffectsState, Track } from './types';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const DEFAULT_DSP_STATE: DspEffectsState = {
  bassGain: 0,
  midGain: 0,
  highGain: 0,
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  filterFrequency: 18500,
  decay: 0.42,
  waveform: 'sawtooth',
  pan: 0,
  pitch: 1.0,
  reverse: false,
  randomMod: 0,
  dissonance: 0,
  echoMix: 18,
  echoTime: 0.28,
  reverbMix: 22,
  chorusMix: 12,
  compressorThreshold: -18,
  compressorRatio: 4,
  dolbyAtmos: false,
  spatialX: 0,
  spatialY: 0.2,
  spatialZ: -0.6,
  spatialAutoOrbit: false,
  volumeNormalization: true,
  spotlight: 'none',
};

export interface AudioMeterFrame {
  vuLeft: number; // 0..1
  vuRight: number; // 0..1
  peakLeft: number; // 0..1
  peakRight: number; // 0..1
  energyBass: number; // 0..1
  energyMid: number; // 0..1
  energyHigh: number; // 0..1
  spectrum: Uint8Array;
  waveformL: Uint8Array;
  waveformR: Uint8Array;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Full Web Audio API DSP workstation engine:
 * - Synthesizes rich multi-stem arrangements offline for all catalog tracks (Bass, Keys, Lead, Drums)
 * - Plays user-uploaded local audio files via decoded AudioBuffer (including real Reverse playback)
 * - Routes everything through 3-band Parameter Bank EQ, 10-band Graphic EQ, Filter, Echo, Reverb,
 *   Chorus, Compressor, Stereo Balance (Shuttle), Dolby Atmos HRTF 3D Panner, and dual L/R Analyzers.
 */
export class ElovibeAudioEngine {
  private ctx: AudioContext | null = null;
  private initialized = false;

  // Routing nodes
  private stemBassGain: GainNode | null = null;
  private stemKeysGain: GainNode | null = null;
  private stemLeadGain: GainNode | null = null;
  private stemDrumsGain: GainNode | null = null;
  private inputBus: GainNode | null = null;

  private lowShelf: BiquadFilterNode | null = null;
  private midPeak: BiquadFilterNode | null = null;
  private highShelf: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private mainFilter: BiquadFilterNode | null = null;

  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;

  private reverbNode: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;

  private chorusDelay: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusLfoGain: GainNode | null = null;
  private chorusWet: GainNode | null = null;

  private compressor: DynamicsCompressorNode | null = null;
  private stereoPanner: StereoPannerNode | null = null;
  private spatialPanner: PannerNode | null = null;
  private masterGain: GainNode | null = null;

  private splitter: ChannelSplitterNode | null = null;
  private analyserMaster: AnalyserNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private captureDest: MediaStreamAudioDestinationNode | null = null;

  // Buffer playback for uploaded local files
  private decodedBuffer: AudioBuffer | null = null;
  private reversedBuffer: AudioBuffer | null = null;
  private bufferSource: AudioBufferSourceNode | null = null;

  // Sequencer state for offline procedural synth tracks
  private currentTrack: Track | null = null;
  private dsp: DspEffectsState = { ...DEFAULT_DSP_STATE };
  private volume = 0.78;
  private isPlaying = false;
  private currentTime = 0;
  private stepIndex = 0;
  private schedulerTimer: number | null = null;
  private lastTickMs = 0;
  private orbitPhase = 0;

  // Reusable analyzer buffers
  private spectrumBuf = new Uint8Array(128);
  private waveBufL = new Uint8Array(128);
  private waveBufR = new Uint8Array(128);
  private peakL = 0;
  private peakR = 0;

  public onTimeUpdate?: (time: number) => void;
  public onTrackEnd?: () => void;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx) {
      this.buildGraph(this.ctx);
      this.initialized = true;
      this.applyDsp(this.dsp);
      this.setVolume(this.volume);
    }
    return this.ctx;
  }

  private createImpulseResponse(ctx: AudioContext, duration = 2.1, decay = 2.6): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  private buildGraph(ctx: AudioContext): void {
    this.stemBassGain = ctx.createGain();
    this.stemKeysGain = ctx.createGain();
    this.stemLeadGain = ctx.createGain();
    this.stemDrumsGain = ctx.createGain();
    this.inputBus = ctx.createGain();

    this.stemBassGain.connect(this.inputBus);
    this.stemKeysGain.connect(this.inputBus);
    this.stemLeadGain.connect(this.inputBus);
    this.stemDrumsGain.connect(this.inputBus);

    // 3-Band Parameter Bank EQ
    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 95;

    this.midPeak = ctx.createBiquadFilter();
    this.midPeak.type = 'peaking';
    this.midPeak.frequency.value = 1100;
    this.midPeak.Q.value = 1.0;

    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = 'highshelf';
    this.highShelf.frequency.value = 6500;

    // 10-band Graphic EQ
    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      return f;
    });

    // Main frequency filter
    this.mainFilter = ctx.createBiquadFilter();
    this.mainFilter.type = 'lowpass';
    this.mainFilter.frequency.value = 18500;
    this.mainFilter.Q.value = 1.1;

    // Echo send
    this.delayNode = ctx.createDelay(1.5);
    this.delayNode.delayTime.value = 0.28;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.34;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.18;
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);

    // Reverb send
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this.createImpulseResponse(ctx);
    this.reverbWet = ctx.createGain();
    this.reverbWet.gain.value = 0.22;

    // Chorus send
    this.chorusDelay = ctx.createDelay(0.1);
    this.chorusDelay.delayTime.value = 0.022;
    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.type = 'sine';
    this.chorusLfo.frequency.value = 1.4;
    this.chorusLfoGain = ctx.createGain();
    this.chorusLfoGain.gain.value = 0.006;
    this.chorusLfo.connect(this.chorusLfoGain);
    this.chorusLfoGain.connect(this.chorusDelay.delayTime);
    this.chorusLfo.start();
    this.chorusWet = ctx.createGain();
    this.chorusWet.gain.value = 0.12;

    // Dynamics Compressor
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.ratio.value = 4;

    // Stereo Shuttle Balance + Spatial HRTF (Dolby Atmos)
    this.stereoPanner = ctx.createStereoPanner();
    this.spatialPanner = ctx.createPanner();
    this.spatialPanner.panningModel = 'HRTF';
    this.spatialPanner.distanceModel = 'inverse';

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.volume;

    // Analyzers
    this.analyserMaster = ctx.createAnalyser();
    this.analyserMaster.fftSize = 256;
    this.analyserMaster.smoothingTimeConstant = 0.8;

    this.splitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserL.fftSize = 256;
    this.analyserL.smoothingTimeConstant = 0.78;
    this.analyserR = ctx.createAnalyser();
    this.analyserR.fftSize = 256;
    this.analyserR.smoothingTimeConstant = 0.78;

    this.spectrumBuf = new Uint8Array(this.analyserMaster.frequencyBinCount);
    this.waveBufL = new Uint8Array(this.analyserL.fftSize);
    this.waveBufR = new Uint8Array(this.analyserR.fftSize);

    // Connect linear chain
    let cursor: AudioNode = this.inputBus;
    cursor.connect(this.lowShelf);
    cursor = this.lowShelf;
    cursor.connect(this.midPeak);
    cursor = this.midPeak;
    cursor.connect(this.highShelf);
    cursor = this.highShelf;

    for (const eq of this.eqFilters) {
      cursor.connect(eq);
      cursor = eq;
    }

    cursor.connect(this.mainFilter);

    // Parallel FX sends + dry path into compressor
    this.mainFilter.connect(this.compressor);

    this.mainFilter.connect(this.delayNode);
    this.delayNode.connect(this.delayWet);
    this.delayWet.connect(this.compressor);

    this.mainFilter.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbWet);
    this.reverbWet.connect(this.compressor);

    this.mainFilter.connect(this.chorusDelay);
    this.chorusDelay.connect(this.chorusWet);
    this.chorusWet.connect(this.compressor);

    this.compressor.connect(this.stereoPanner);
    this.stereoPanner.connect(this.spatialPanner);
    this.spatialPanner.connect(this.masterGain);

    this.masterGain.connect(this.analyserMaster);
    this.masterGain.connect(this.splitter);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);

    this.masterGain.connect(ctx.destination);

    if (typeof ctx.createMediaStreamDestination === 'function') {
      this.captureDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.captureDest);
    }
  }

  public getCaptureStream(): MediaStream | null {
    this.ensureContext();
    return this.captureDest ? this.captureDest.stream : null;
  }

  public async loadTrack(track: Track, autoPlay = false): Promise<void> {
    this.stopBufferSource();
    this.currentTrack = track;
    this.currentTime = 0;
    this.stepIndex = 0;
    this.decodedBuffer = null;
    this.reversedBuffer = null;

    if (track.audioUrl) {
      const ctx = this.ensureContext();
      if (ctx) {
        try {
          const resp = await fetch(track.audioUrl);
          const arr = await resp.arrayBuffer();
          this.decodedBuffer = await ctx.decodeAudioData(arr);
          this.reversedBuffer = this.createReversedBuffer(ctx, this.decodedBuffer);
        } catch {
          // Fall back cleanly to procedural arrangement if decoding fails
          this.decodedBuffer = null;
        }
      }
    }

    if (autoPlay) {
      this.play();
    } else {
      this.onTimeUpdate?.(0);
    }
  }

  private createReversedBuffer(ctx: AudioContext, src: AudioBuffer): AudioBuffer {
    const rev = ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
    for (let ch = 0; ch < src.numberOfChannels; ch++) {
      const input = src.getChannelData(ch);
      const output = rev.getChannelData(ch);
      for (let i = 0, len = input.length; i < len; i++) {
        output[i] = input[len - 1 - i];
      }
    }
    return rev;
  }

  private stopBufferSource(): void {
    if (this.bufferSource) {
      try {
        this.bufferSource.stop();
        this.bufferSource.disconnect();
      } catch {
        // ignore
      }
      this.bufferSource = null;
    }
  }

  private startBufferPlayback(offsetSec: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;
    const buf = this.dsp.reverse ? this.reversedBuffer : this.decodedBuffer;
    if (!buf) return;

    this.stopBufferSource();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = this.dsp.pitch;
    src.connect(this.inputBus);
    const safeOffset = Math.max(0, Math.min(buf.duration - 0.05, offsetSec));
    src.start(0, safeOffset);
    this.bufferSource = src;
  }

  public play(): void {
    this.ensureContext();
    if (!this.currentTrack) return;
    this.isPlaying = true;
    this.lastTickMs = performance.now();

    if (this.decodedBuffer) {
      this.startBufferPlayback(this.currentTime);
    }

    if (this.schedulerTimer === null) {
      this.schedulerTimer = window.setInterval(() => this.tick(), 80);
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.stopBufferSource();
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public seek(seconds: number): void {
    if (!this.currentTrack) return;
    const dur = this.decodedBuffer ? this.decodedBuffer.duration : this.currentTrack.duration;
    this.currentTime = Math.max(0, Math.min(dur, seconds));
    this.stepIndex = Math.floor(this.currentTime * (this.currentTrack.bpm / 60) * 2);
    if (this.isPlaying && this.decodedBuffer) {
      this.startBufferPlayback(this.currentTime);
    }
    this.onTimeUpdate?.(this.currentTime);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      const normFactor = this.dsp.volumeNormalization ? 0.85 : 1.0;
      this.masterGain.gain.setTargetAtTime(this.volume * normFactor, this.ctx.currentTime, 0.02);
    }
  }

  public applyDsp(next: DspEffectsState): void {
    const prevReverse = this.dsp.reverse;
    this.dsp = { ...next, eqBands: [...next.eqBands] };
    if (!this.ctx || !this.initialized) return;

    const now = this.ctx.currentTime;
    this.lowShelf?.gain.setTargetAtTime(next.bassGain, now, 0.03);
    this.midPeak?.gain.setTargetAtTime(next.midGain, now, 0.03);
    this.highShelf?.gain.setTargetAtTime(next.highGain, now, 0.03);

    next.eqBands.forEach((gain, idx) => {
      this.eqFilters[idx]?.gain.setTargetAtTime(gain, now, 0.03);
    });

    this.mainFilter?.frequency.setTargetAtTime(Math.max(120, Math.min(20000, next.filterFrequency)), now, 0.03);

    if (this.delayNode && this.delayWet && this.delayFeedback) {
      this.delayNode.delayTime.setTargetAtTime(next.echoTime, now, 0.04);
      this.delayWet.gain.setTargetAtTime((next.echoMix / 100) * 0.65, now, 0.03);
      this.delayFeedback.gain.setTargetAtTime(Math.min(0.75, 0.2 + (next.echoMix / 100) * 0.45), now, 0.03);
    }

    if (this.reverbWet) {
      this.reverbWet.gain.setTargetAtTime((next.reverbMix / 100) * 0.72, now, 0.04);
    }

    if (this.chorusWet) {
      this.chorusWet.gain.setTargetAtTime((next.chorusMix / 100) * 0.5, now, 0.04);
    }

    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(next.compressorThreshold, now, 0.04);
      this.compressor.ratio.setTargetAtTime(next.compressorRatio, now, 0.04);
    }

    if (this.stereoPanner) {
      this.stereoPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, next.pan)), now, 0.02);
    }

    if (this.spatialPanner) {
      const sx = next.dolbyAtmos ? next.spatialX * 4 : 0;
      const sy = next.dolbyAtmos ? next.spatialY * 3 : 0;
      const sz = next.dolbyAtmos ? next.spatialZ * 4 : -0.5;
      this.spatialPanner.positionX.setTargetAtTime(sx, now, 0.05);
      this.spatialPanner.positionY.setTargetAtTime(sy, now, 0.05);
      this.spatialPanner.positionZ.setTargetAtTime(sz, now, 0.05);
    }

    // Instrument Spotlight stem gains
    const dim = 0.28;
    const boost = 1.35;
    if (this.stemBassGain && this.stemKeysGain && this.stemLeadGain && this.stemDrumsGain) {
      this.stemBassGain.gain.setTargetAtTime(next.spotlight === 'none' ? 1 : next.spotlight === 'bass' ? boost : dim, now, 0.05);
      this.stemKeysGain.gain.setTargetAtTime(next.spotlight === 'none' ? 1 : next.spotlight === 'keys' ? boost : dim, now, 0.05);
      this.stemLeadGain.gain.setTargetAtTime(next.spotlight === 'none' ? 1 : next.spotlight === 'vocals' ? boost : dim, now, 0.05);
      this.stemDrumsGain.gain.setTargetAtTime(next.spotlight === 'none' ? 1 : next.spotlight === 'percussion' ? boost : dim, now, 0.05);
    }

    if (this.bufferSource) {
      this.bufferSource.playbackRate.setTargetAtTime(next.pitch, now, 0.03);
      if (prevReverse !== next.reverse && this.isPlaying && this.decodedBuffer) {
        this.startBufferPlayback(this.currentTime);
      }
    }

    this.setVolume(this.volume);
  }

  private tick(): void {
    if (!this.isPlaying || !this.currentTrack) return;

    const nowMs = performance.now();
    const dt = Math.min(0.25, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;

    const dur = this.decodedBuffer ? this.decodedBuffer.duration : this.currentTrack.duration;
    this.currentTime += dt * this.dsp.pitch;

    if (this.dsp.dolbyAtmos && this.dsp.spatialAutoOrbit && this.spatialPanner && this.ctx) {
      this.orbitPhase += dt * 0.85;
      this.spatialPanner.positionX.setTargetAtTime(Math.cos(this.orbitPhase) * 3.5, this.ctx.currentTime, 0.06);
      this.spatialPanner.positionZ.setTargetAtTime(Math.sin(this.orbitPhase) * 3.5, this.ctx.currentTime, 0.06);
    }

    if (this.currentTime >= dur) {
      this.currentTime = 0;
      this.stepIndex = 0;
      this.onTrackEnd?.();
      return;
    }

    this.onTimeUpdate?.(this.currentTime);

    // If playing procedural offline track (no uploaded file buffer), trigger synth step on beat
    if (!this.decodedBuffer && this.ctx) {
      const eighthDur = 60 / (this.currentTrack.bpm * Math.max(0.5, this.dsp.pitch)) / 2;
      const targetStep = Math.floor(this.currentTime / eighthDur);
      if (targetStep !== this.stepIndex) {
        this.stepIndex = targetStep;
        this.triggerSynthStep(this.currentTrack, this.stepIndex);
      }
    }
  }

  private triggerSynthStep(track: Track, step: number): void {
    if (!this.ctx || !this.stemBassGain || !this.stemKeysGain || !this.stemLeadGain || !this.stemDrumsGain) return;
    const now = this.ctx.currentTime;
    const arr = track.arrangement;
    const idx = this.dsp.reverse ? (32 - (step % 32)) % 32 : step;
    const decaySec = Math.max(0.08, this.dsp.decay * 0.72);
    const pitchSemis = Math.log2(Math.max(0.5, this.dsp.pitch)) * 12;
    const randomOffset =
      this.dsp.randomMod > 0 && Math.random() * 100 < this.dsp.randomMod
        ? arr.scale[Math.floor(Math.random() * arr.scale.length)]
        : 0;
    const dissonanceCents = this.dsp.dissonance * 3.2;

    // 1. Bass stem (on every 2nd step or pattern hit)
    const bassNote = arr.bassPattern[idx % arr.bassPattern.length];
    if (idx % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.dsp.waveform === 'square' ? 'square' : 'triangle';
      osc.frequency.value = midiToFreq(arr.rootMidi - 12 + bassNote + pitchSemis);
      osc.detune.value = dissonanceCents * 0.4;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * 0.9);
      osc.connect(gain);
      gain.connect(this.stemBassGain);
      osc.start(now);
      osc.stop(now + decaySec);
    }

    // 2. Keys / Chord Pad stem (every 8 eighth-notes = 1 bar)
    if (idx % 8 === 0) {
      const chord = arr.chords[Math.floor(idx / 8) % arr.chords.length];
      for (const interval of chord) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = arr.padWave;
        osc.frequency.value = midiToFreq(arr.rootMidi + interval + pitchSemis);
        osc.detune.value = (Math.random() - 0.5) * (10 + dissonanceCents);
        const padDur = Math.max(0.6, decaySec * 2.8);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.085, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + padDur);
        osc.connect(gain);
        gain.connect(this.stemKeysGain);
        osc.start(now);
        osc.stop(now + padDur + 0.05);
      }
    }

    // 3. Lead / Vocal Formant melody stem
    if (idx % 2 === 0 || (idx % 4 === 3 && track.energy > 60)) {
      const melNote = arr.melodyPattern[idx % arr.melodyPattern.length] + randomOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.dsp.waveform || arr.leadWave;
      osc.frequency.value = midiToFreq(arr.rootMidi + melNote + pitchSemis);
      osc.detune.value = dissonanceCents;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * 0.85);
      osc.connect(gain);
      gain.connect(this.stemLeadGain);
      osc.start(now);
      osc.stop(now + decaySec);
    }

    // 4. Percussion stem
    if (arr.drumStyle !== 'none') {
      const beatInBar = idx % 8;
      const playKick =
        (arr.drumStyle === 'four-floor' && beatInBar % 2 === 0) ||
        (arr.drumStyle === 'driving' && (beatInBar === 0 || beatInBar === 3 || beatInBar === 4)) ||
        (arr.drumStyle === 'breakbeat' && (beatInBar === 0 || beatInBar === 5)) ||
        (arr.drumStyle === 'hiphop' && (beatInBar === 0 || beatInBar === 3)) ||
        (arr.drumStyle === 'polyrhythm' && (beatInBar === 0 || beatInBar === 3 || beatInBar === 6)) ||
        (arr.drumStyle === 'soft-brush' && beatInBar === 0);

      if (playKick) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(145, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kGain);
        kGain.connect(this.stemDrumsGain);
        kick.start(now);
        kick.stop(now + 0.16);
      }

      const playHat =
        arr.drumStyle === 'soft-brush'
          ? beatInBar % 2 === 1
          : beatInBar % 2 === 1 || (arr.drumStyle === 'breakbeat' && beatInBar === 6);
      if (playHat) {
        const hat = this.ctx.createOscillator();
        const hFilter = this.ctx.createBiquadFilter();
        const hGain = this.ctx.createGain();
        hat.type = 'square';
        hat.frequency.value = 3400 + (idx % 3) * 420;
        hFilter.type = 'highpass';
        hFilter.frequency.value = 5000;
        hGain.gain.setValueAtTime(0.045, now);
        hGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
        hat.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(this.stemDrumsGain);
        hat.start(now);
        hat.stop(now + 0.05);
      }
    }
  }

  public playEarcon(type: 'confirm' | 'skip' | 'save' | 'mood'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freqs =
      type === 'confirm'
        ? [520, 780]
        : type === 'skip'
        ? [440, 660]
        : type === 'save'
        ? [587, 880]
        : [392, 523];
    osc.frequency.setValueAtTime(freqs[0], now);
    osc.frequency.setValueAtTime(freqs[1], now + 0.065);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public getMeterFrame(): AudioMeterFrame {
    if (this.analyserMaster && this.analyserL && this.analyserR && this.isPlaying) {
      this.analyserMaster.getByteFrequencyData(this.spectrumBuf);
      this.analyserL.getByteTimeDomainData(this.waveBufL);
      this.analyserR.getByteTimeDomainData(this.waveBufR);

      let sumL = 0;
      let sumR = 0;
      for (let i = 0; i < this.waveBufL.length; i++) {
        const nl = (this.waveBufL[i] - 128) / 128;
        const nr = (this.waveBufR[i] - 128) / 128;
        sumL += nl * nl;
        sumR += nr * nr;
      }
      const rmsL = Math.min(1, Math.sqrt(sumL / this.waveBufL.length) * 2.8);
      const rmsR = Math.min(1, Math.sqrt(sumR / this.waveBufR.length) * 2.8);
      this.peakL = Math.max(rmsL, this.peakL * 0.94);
      this.peakR = Math.max(rmsR, this.peakR * 0.94);

      let bass = 0;
      let mid = 0;
      let high = 0;
      for (let i = 0; i < 12; i++) bass += this.spectrumBuf[i];
      for (let i = 12; i < 48; i++) mid += this.spectrumBuf[i];
      for (let i = 48; i < this.spectrumBuf.length; i++) high += this.spectrumBuf[i];

      return {
        vuLeft: rmsL,
        vuRight: rmsR,
        peakLeft: this.peakL,
        peakRight: this.peakR,
        energyBass: bass / (12 * 255),
        energyMid: mid / (36 * 255),
        energyHigh: high / ((this.spectrumBuf.length - 48) * 255),
        spectrum: this.spectrumBuf,
        waveformL: this.waveBufL,
        waveformR: this.waveBufR,
      };
    }

    // Idle gentle ambient baseline so scopes stay crisp & alive even when paused
    const t = performance.now() * 0.0012;
    for (let i = 0; i < this.spectrumBuf.length; i++) {
      this.spectrumBuf[i] = Math.max(4, Math.floor((Math.sin(t + i * 0.14) * 0.5 + 0.5) * 18));
    }
    for (let i = 0; i < this.waveBufL.length; i++) {
      this.waveBufL[i] = 128 + Math.floor(Math.sin(t * 2 + i * 0.15) * 4);
      this.waveBufR[i] = 128 + Math.floor(Math.cos(t * 2 + i * 0.15) * 4);
    }
    this.peakL *= 0.92;
    this.peakR *= 0.92;

    return {
      vuLeft: 0.02,
      vuRight: 0.02,
      peakLeft: this.peakL,
      peakRight: this.peakR,
      energyBass: 0.06,
      energyMid: 0.05,
      energyHigh: 0.04,
      spectrum: this.spectrumBuf,
      waveformL: this.waveBufL,
      waveformR: this.waveBufR,
    };
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.initialized = false;
    }
  }
}
