// SFC 16-bit SPC700-inspired Multi-Channel Chiptune Synthesizer & External Audio Override Engine
import { AUDIO_MANIFEST } from '../data/assetManifest.ts';

export type TrackId = 'none' | 'town' | 'wasteland' | 'battle' | 'boss' | 'victory';

interface StepNote {
  lead?: number;
  harm?: number;
  bass?: number;
  drum?: 'K' | 'S' | 'H' | 'KS';
}

interface PatternTrack {
  bpm: number;
  leadWave: OscillatorType;
  harmWave: OscillatorType;
  steps: StepNote[];
  loop?: boolean;
}

// MIDI note helper
const N = (name: string): number => {
  const map: Record<string, number> = {
    C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5,
    'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11,
  };
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) return 60;
  return (Number(m[2]) + 1) * 12 + map[m[1]];
};

const midiToFreq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const TRACKS: Record<Exclude<TrackId, 'none'>, PatternTrack> = {
  // 1. 锈锚镇：温暖苍凉的废土绿洲木吉他与口琴风 16-bit 曲
  town: {
    bpm: 104,
    leadWave: 'triangle',
    harmWave: 'sine',
    steps: [
      { lead: N('E5'), harm: N('G4'), bass: N('A2'), drum: 'K' },
      { harm: N('C5') },
      { lead: N('G5'), harm: N('E5'), drum: 'H' },
      { lead: N('A5'), bass: N('E3') },
      { lead: N('G5'), harm: N('B4'), bass: N('G2'), drum: 'S' },
      { harm: N('D5') },
      { lead: N('E5'), drum: 'H' },
      { lead: N('D5'), bass: N('D3') },

      { lead: N('C5'), harm: N('A4'), bass: N('F2'), drum: 'K' },
      { harm: N('C5') },
      { lead: N('D5'), harm: N('F4'), drum: 'H' },
      { lead: N('E5'), bass: N('C3') },
      { lead: N('E5'), harm: N('G#4'), bass: N('E2'), drum: 'S' },
      { harm: N('B4') },
      { harm: N('E4'), drum: 'H' },
      { bass: N('G#2') },

      { lead: N('A5'), harm: N('C5'), bass: N('A2'), drum: 'K' },
      { harm: N('E5') },
      { lead: N('B5'), drum: 'H' },
      { lead: N('C6'), bass: N('E3') },
      { lead: N('B5'), harm: N('D5'), bass: N('G2'), drum: 'S' },
      { lead: N('G5') },
      { lead: N('E5'), drum: 'H' },
      { bass: N('B2') },

      { lead: N('F5'), harm: N('A4'), bass: N('D2'), drum: 'K' },
      { lead: N('E5') },
      { lead: N('D5'), harm: N('F4'), drum: 'H' },
      { lead: N('C5'), bass: N('A2') },
      { lead: N('B4'), harm: N('G#4'), bass: N('E2'), drum: 'S' },
      { harm: N('B4') },
      { lead: N('A4'), drum: 'H' },
      { bass: N('E3') },
    ],
  },

  // 2. 赤砂荒原：驾驶战车驰骋废土的铜管进行曲
  wasteland: {
    bpm: 126,
    leadWave: 'sawtooth',
    harmWave: 'square',
    steps: [
      { lead: N('D5'), harm: N('A4'), bass: N('D2'), drum: 'K' },
      { bass: N('D2'), drum: 'H' },
      { lead: N('D5'), bass: N('D3'), drum: 'S' },
      { lead: N('F5'), bass: N('D2'), drum: 'H' },
      { lead: N('G5'), harm: N('D5'), bass: N('G2'), drum: 'K' },
      { bass: N('G2'), drum: 'H' },
      { lead: N('A5'), harm: N('E5'), bass: N('A2'), drum: 'S' },
      { bass: N('A2'), drum: 'H' },

      { lead: N('A#5'), harm: N('F5'), bass: N('A#2'), drum: 'K' },
      { lead: N('A5'), bass: N('A#2'), drum: 'H' },
      { lead: N('G5'), harm: N('D5'), bass: N('G2'), drum: 'S' },
      { lead: N('F5'), bass: N('G2'), drum: 'H' },
      { lead: N('E5'), harm: N('C#5'), bass: N('A2'), drum: 'K' },
      { bass: N('E2'), drum: 'H' },
      { harm: N('A4'), bass: N('A2'), drum: 'S' },
      { lead: N('C#5'), bass: N('A2'), drum: 'H' },

      { lead: N('D5'), harm: N('A4'), bass: N('D2'), drum: 'K' },
      { bass: N('D2'), drum: 'H' },
      { lead: N('F5'), bass: N('D3'), drum: 'S' },
      { lead: N('A5'), bass: N('D2'), drum: 'H' },
      { lead: N('C6'), harm: N('G5'), bass: N('C3'), drum: 'K' },
      { bass: N('C3'), drum: 'H' },
      { lead: N('A#5'), harm: N('F5'), bass: N('A#2'), drum: 'S' },
      { lead: N('A5'), bass: N('A2'), drum: 'H' },

      { lead: N('G5'), harm: N('D5'), bass: N('G2'), drum: 'K' },
      { lead: N('F5'), bass: N('G2'), drum: 'H' },
      { lead: N('E5'), harm: N('C5'), bass: N('C3'), drum: 'S' },
      { lead: N('F5'), bass: N('C3'), drum: 'H' },
      { lead: N('D5'), harm: N('A4'), bass: N('D2'), drum: 'K' },
      { bass: N('A2'), drum: 'H' },
      { harm: N('F4'), bass: N('D3'), drum: 'S' },
      { bass: N('A2'), drum: 'H' },
    ],
  },

  // 3. 钢铁咆哮：SFC 热血切分贝斯通常战斗曲
  battle: {
    bpm: 154,
    leadWave: 'sawtooth',
    harmWave: 'square',
    steps: [
      { lead: N('E5'), harm: N('B4'), bass: N('E2'), drum: 'K' },
      { bass: N('E3'), drum: 'H' },
      { lead: N('G5'), bass: N('E2'), drum: 'S' },
      { lead: N('A5'), bass: N('G2'), drum: 'H' },
      { lead: N('B5'), harm: N('F#5'), bass: N('E2'), drum: 'K' },
      { bass: N('E3'), drum: 'H' },
      { lead: N('A5'), bass: N('D2'), drum: 'S' },
      { lead: N('G5'), bass: N('D3'), drum: 'H' },

      { lead: N('F#5'), harm: N('D5'), bass: N('C2'), drum: 'K' },
      { bass: N('C3'), drum: 'H' },
      { lead: N('G5'), bass: N('C2'), drum: 'S' },
      { lead: N('E5'), bass: N('D2'), drum: 'H' },
      { lead: N('B4'), harm: N('G4'), bass: N('B1'), drum: 'K' },
      { bass: N('B2'), drum: 'H' },
      { lead: N('D#5'), harm: N('B4'), bass: N('B1'), drum: 'S' },
      { bass: N('F#2'), drum: 'H' },

      { lead: N('E5'), harm: N('B4'), bass: N('E2'), drum: 'K' },
      { lead: N('F#5'), bass: N('E3'), drum: 'H' },
      { lead: N('G5'), bass: N('E2'), drum: 'S' },
      { lead: N('B5'), bass: N('G2'), drum: 'H' },
      { lead: N('C6'), harm: N('G5'), bass: N('C3'), drum: 'K' },
      { bass: N('C2'), drum: 'H' },
      { lead: N('B5'), harm: N('F#5'), bass: N('B2'), drum: 'S' },
      { lead: N('A5'), bass: N('A2'), drum: 'H' },

      { lead: N('G5'), harm: N('E5'), bass: N('G2'), drum: 'K' },
      { lead: N('F#5'), bass: N('G2'), drum: 'H' },
      { lead: N('E5'), harm: N('C5'), bass: N('A2'), drum: 'S' },
      { lead: N('D#5'), bass: N('B2'), drum: 'H' },
      { lead: N('E5'), harm: N('B4'), bass: N('E2'), drum: 'KS' },
      { bass: N('E3'), drum: 'H' },
      { harm: N('G4'), bass: N('B2'), drum: 'S' },
      { bass: N('E2'), drum: 'H' },
    ],
  },

  // 4. 通缉令：高燃赏金首专属战斗曲（致敬《おたずね者との戦い》疾走铜管风）
  boss: {
    bpm: 172,
    leadWave: 'sawtooth',
    harmWave: 'sawtooth',
    steps: [
      { lead: N('C5'), harm: N('G4'), bass: N('C2'), drum: 'KS' },
      { lead: N('D#5'), bass: N('C3'), drum: 'H' },
      { lead: N('F5'), bass: N('C2'), drum: 'S' },
      { lead: N('F#5'), harm: N('C5'), bass: N('D#2'), drum: 'K' },
      { lead: N('G5'), harm: N('D5'), bass: N('C2'), drum: 'S' },
      { bass: N('G2'), drum: 'H' },
      { lead: N('A#5'), harm: N('F5'), bass: N('A#1'), drum: 'K' },
      { lead: N('G5'), bass: N('B1'), drum: 'S' },

      { lead: N('C6'), harm: N('G5'), bass: N('C2'), drum: 'K' },
      { bass: N('C3'), drum: 'H' },
      { lead: N('A#5'), harm: N('F5'), bass: N('G#2'), drum: 'S' },
      { lead: N('G#5'), bass: N('G#2'), drum: 'K' },
      { lead: N('G5'), harm: N('D5'), bass: N('G2'), drum: 'S' },
      { lead: N('F5'), bass: N('G2'), drum: 'H' },
      { lead: N('D#5'), harm: N('C5'), bass: N('F2'), drum: 'K' },
      { lead: N('D5'), bass: N('G2'), drum: 'S' },

      { lead: N('G#5'), harm: N('D#5'), bass: N('G#1'), drum: 'K' },
      { bass: N('G#2'), drum: 'H' },
      { lead: N('G5'), bass: N('G#1'), drum: 'S' },
      { lead: N('F5'), bass: N('G#2'), drum: 'H' },
      { lead: N('A#5'), harm: N('F5'), bass: N('A#1'), drum: 'K' },
      { bass: N('A#2'), drum: 'H' },
      { lead: N('C6'), harm: N('G5'), bass: N('A#1'), drum: 'S' },
      { lead: N('D6'), bass: N('B1'), drum: 'K' },

      { lead: N('D#6'), harm: N('A#5'), bass: N('C2'), drum: 'KS' },
      { bass: N('C3'), drum: 'H' },
      { lead: N('D6'), harm: N('G#5'), bass: N('D2'), drum: 'S' },
      { lead: N('C6'), bass: N('D#2'), drum: 'K' },
      { lead: N('B5'), harm: N('G5'), bass: N('G2'), drum: 'KS' },
      { lead: N('G5'), bass: N('F2'), drum: 'H' },
      { lead: N('C6'), harm: N('G5'), bass: N('D#2'), drum: 'S' },
      { bass: N('D2'), drum: 'K' },
    ],
  },

  victory: {
    bpm: 148,
    leadWave: 'sawtooth',
    harmWave: 'square',
    loop: false,
    steps: [
      { lead: N('C5'), harm: N('E4'), bass: N('C3'), drum: 'K' },
      { lead: N('E5'), harm: N('G4'), drum: 'S' },
      { lead: N('G5'), harm: N('C5'), bass: N('E3'), drum: 'K' },
      { lead: N('C6'), harm: N('E5'), bass: N('G3'), drum: 'KS' },
      {},
      { lead: N('G#5'), harm: N('C5'), bass: N('G#2'), drum: 'K' },
      { lead: N('A#5'), harm: N('D5'), bass: N('A#2'), drum: 'S' },
      { lead: N('C6'), harm: N('E5'), bass: N('C3'), drum: 'KS' },
      {},
      {},
    ],
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private currentTrack: TrackId = 'none';
  private stepIdx = 0;
  private timer: number | null = null;
  private extAudio: HTMLAudioElement | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.26;
      this.master.connect(this.ctx.destination);

      // Generate reusable white noise buffer for 16-bit explosions/snares
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.muted ? 0 : 0.26, this.ctx.currentTime);
    }
    if (this.extAudio) {
      this.extAudio.muted = this.muted;
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playBgm(track: TrackId): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.extAudio) {
      this.extAudio.pause();
      this.extAudio = null;
    }
    if (track === 'none') return;

    const customUrl = AUDIO_MANIFEST[track];
    if (customUrl) {
      const audio = new Audio(customUrl);
      audio.loop = track !== 'victory';
      audio.volume = 0.45;
      audio.muted = this.muted;
      void audio.play().catch(() => {});
      this.extAudio = audio;
      return;
    }

    const def = TRACKS[track];
    this.stepIdx = 0;
    const stepMs = (60 / def.bpm / 2) * 1000;
    this.timer = window.setInterval(() => this.tickStep(), stepMs);
  }

  private tickStep(): void {
    if (!this.ctx || !this.master || this.muted || this.currentTrack === 'none') return;
    if (this.ctx.state !== 'running') return;
    const def = TRACKS[this.currentTrack];
    if (this.stepIdx >= def.steps.length) {
      if (def.loop === false) {
        this.playBgm('none');
        return;
      }
      this.stepIdx = 0;
    }
    const step = def.steps[this.stepIdx++];
    const now = this.ctx.currentTime;
    const dur = 60 / def.bpm / 2;

    if (step.lead !== undefined) {
      this.voice(midiToFreq(step.lead), def.leadWave, now, dur * 0.92, 0.22, 2200);
    }
    if (step.harm !== undefined) {
      this.voice(midiToFreq(step.harm), def.harmWave, now, dur * 0.85, 0.11, 1600);
    }
    if (step.bass !== undefined) {
      this.voice(midiToFreq(step.bass), 'triangle', now, dur * 0.88, 0.28, 900);
    }
    if (step.drum === 'K' || step.drum === 'KS') this.drumKick(now);
    if (step.drum === 'S' || step.drum === 'KS') this.drumSnare(now);
    if (step.drum === 'H') this.drumHat(now);
  }

  private voice(freq: number, type: OscillatorType, t: number, dur: number, vol: number, cutoff: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.45), t + dur);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(flt);
    flt.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private drumKick(t: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  private drumSnare(t: number): void {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + 0.12);
  }

  private drumHat(t: number): void {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.setValueAtTime(5200, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + 0.05);
  }

  public sfx(
    kind:
      | 'cursor'
      | 'confirm'
      | 'cancel'
      | 'mount'
      | 'cannon'
      | 'mg'
      | 'missile'
      | 'explosion'
      | 'hit'
      | 'heal'
      | 'shock'
      | 'alert'
      | 'radar'
      | 'warp'
  ): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;

    switch (kind) {
      case 'cursor':
        this.voice(780, 'square', t, 0.045, 0.12, 2600);
        break;
      case 'confirm':
        this.voice(660, 'square', t, 0.06, 0.14, 3000);
        this.voice(990, 'square', t + 0.05, 0.09, 0.14, 3200);
        break;
      case 'cancel':
        this.voice(440, 'square', t, 0.06, 0.14, 2000);
        this.voice(310, 'square', t + 0.05, 0.08, 0.14, 1800);
        break;
      case 'mount':
        this.voice(140, 'sawtooth', t, 0.12, 0.22, 900);
        this.voice(220, 'sawtooth', t + 0.09, 0.18, 0.24, 1400);
        break;
      case 'cannon': {
        this.drumKick(t);
        this.noiseBurst(t, 0.36, 520, 0.42);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(36, t + 0.32);
        g.gain.setValueAtTime(0.35, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.35);
        break;
      }
      case 'mg':
        for (let i = 0; i < 5; i++) {
          this.noiseBurst(t + i * 0.055, 0.04, 1800, 0.24);
          this.voice(260 - i * 12, 'square', t + i * 0.055, 0.035, 0.16, 1600);
        }
        break;
      case 'missile':
        for (let i = 0; i < 3; i++) {
          const st = t + i * 0.09;
          this.noiseBurst(st, 0.16, 2400, 0.18);
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(320, st);
          osc.frequency.exponentialRampToValueAtTime(880, st + 0.16);
          g.gain.setValueAtTime(0.14, st);
          g.gain.exponentialRampToValueAtTime(0.001, st + 0.17);
          osc.connect(g);
          g.connect(this.master);
          osc.start(st);
          osc.stop(st + 0.18);
        }
        break;
      case 'explosion':
        this.noiseBurst(t, 0.52, 380, 0.48);
        this.drumKick(t);
        this.noiseBurst(t + 0.12, 0.38, 260, 0.34);
        break;
      case 'hit':
        this.noiseBurst(t, 0.12, 1100, 0.28);
        this.voice(180, 'sawtooth', t, 0.09, 0.22, 1000);
        break;
      case 'heal':
        this.voice(523, 'triangle', t, 0.09, 0.18, 2800);
        this.voice(659, 'triangle', t + 0.08, 0.09, 0.18, 2800);
        this.voice(784, 'triangle', t + 0.16, 0.18, 0.2, 3200);
        break;
      case 'shock':
        for (let i = 0; i < 6; i++) {
          this.voice(i % 2 === 0 ? 920 : 480, 'sawtooth', t + i * 0.06, 0.05, 0.25, 3600);
        }
        this.noiseBurst(t + 0.1, 0.32, 2200, 0.3);
        break;
      case 'alert':
        for (let i = 0; i < 3; i++) {
          this.voice(880, 'sawtooth', t + i * 0.14, 0.1, 0.24, 2800);
          this.voice(622, 'sawtooth', t + i * 0.14 + 0.07, 0.07, 0.22, 2400);
        }
        break;
      case 'radar':
        this.voice(1046, 'sine', t, 0.14, 0.22, 3400);
        this.voice(1568, 'sine', t + 0.18, 0.22, 0.18, 3600);
        break;
      case 'warp':
        for (let i = 0; i < 6; i++) {
          this.voice(330 + i * 140, 'triangle', t + i * 0.055, 0.08, 0.2, 3200);
        }
        break;
    }
  }

  private noiseBurst(t: number, dur: number, freq: number, vol: number): void {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(freq * 2.2, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.4), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}

export const sound = new SoundEngine();
