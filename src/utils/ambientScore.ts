export type ScoreMoodId =
  | "ai-literacy"
  | "pedagogy"
  | "epistemic"
  | "systems"
  | "framing"
  | "custom"
  | "baskervilles"
  | "wonderland"
  | "timemachine"
  | "tomsawyer"
  | "prophet"
  | "siddhartha"
  | "classic";

interface MoodPreset {
  rootHz: number;
  ratios: number[]; // Scale degrees as frequency multipliers
  tempoMs: number;
  waveform: OscillatorType;
  padWaveform: OscillatorType;
  filterHz: number;
  sequence: number[]; // Indices into `ratios`
}

const MOOD_PRESETS: Record<ScoreMoodId, MoodPreset> = {
  "ai-literacy": {
    // Calm F major / Lydian archival study
    rootHz: 174.61,
    ratios: [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8, 2],
    tempoMs: 1950,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 920,
    sequence: [0, 4, 2, 5, 3, 4, 6, 4],
  },
  pedagogy: {
    // Warm G major chamber pastoral
    rootHz: 196.0,
    ratios: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2],
    tempoMs: 2100,
    waveform: "sine",
    padWaveform: "triangle",
    filterHz: 860,
    sequence: [0, 2, 4, 5, 4, 2, 3, 1],
  },
  epistemic: {
    // Contemplative D Dorian inquiry
    rootHz: 146.83,
    ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5, 2],
    tempoMs: 2250,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 780,
    sequence: [0, 4, 2, 3, 6, 4, 5, 2],
  },
  systems: {
    // Flowing C major pentatonic harmonics
    rootHz: 130.81,
    ratios: [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2],
    tempoMs: 1850,
    waveform: "sine",
    padWaveform: "sine",
    filterHz: 980,
    sequence: [0, 3, 4, 5, 3, 2, 4, 1],
  },
  framing: {
    // Crisp A minor / E open-horizon chamber motif
    rootHz: 164.81,
    ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5, 2],
    tempoMs: 2050,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 840,
    sequence: [0, 3, 4, 6, 4, 2, 3, 1],
  },
  custom: {
    // Gentle Eb major library ambience
    rootHz: 155.56,
    ratios: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2],
    tempoMs: 2200,
    waveform: "sine",
    padWaveform: "sine",
    filterHz: 820,
    sequence: [0, 4, 5, 2, 4, 3, 1, 2],
  },
  baskervilles: {
    // Moody D minor Victorian Baker Street & Dartmoor chamber strings
    rootHz: 146.83,
    ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5, 2],
    tempoMs: 2350,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 690,
    sequence: [0, 2, 4, 5, 4, 2, 1, 0],
  },
  wonderland: {
    // Whimsical F Lydian celesta / music-box waltz for Wonderland
    rootHz: 174.61,
    ratios: [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8, 2],
    tempoMs: 1700,
    waveform: "sine",
    padWaveform: "triangle",
    filterHz: 1120,
    sequence: [0, 4, 6, 4, 3, 5, 2, 4],
  },
  timemachine: {
    // Contemplative E Dorian / brass clockwork resonance for The Time Machine
    rootHz: 164.81,
    ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5, 2],
    tempoMs: 2150,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 760,
    sequence: [0, 4, 3, 2, 5, 4, 1, 0],
  },
  tomsawyer: {
    // Warm G major / Mixolydian Mississippi porch-swing pluck
    rootHz: 196.0,
    ratios: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 9 / 5, 2],
    tempoMs: 1650,
    waveform: "triangle",
    padWaveform: "sine",
    filterHz: 1020,
    sequence: [0, 2, 4, 5, 4, 2, 0, 3],
  },
  prophet: {
    // Luminous D Dorian / Levantine contemplative piano & harmonic drone for The Prophet
    rootHz: 146.83,
    ratios: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5, 2],
    tempoMs: 2550,
    waveform: "sine",
    padWaveform: "sine",
    filterHz: 740,
    sequence: [0, 4, 2, 5, 3, 4, 1, 0],
  },
  siddhartha: {
    // Serene C# / D raga-inspired pentatonic tanpura drone & flowing river resonance
    rootHz: 138.59,
    ratios: [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2],
    tempoMs: 2650,
    waveform: "sine",
    padWaveform: "sine",
    filterHz: 710,
    sequence: [0, 3, 2, 4, 5, 3, 1, 0],
  },
  classic: {
    // Warm D major salon accompaniment
    rootHz: 146.83,
    ratios: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2],
    tempoMs: 2000,
    waveform: "sine",
    padWaveform: "triangle",
    filterHz: 880,
    sequence: [0, 2, 4, 5, 2, 4, 6, 4],
  },
};

export function resolveScoreMoodForBookId(bookId: string): ScoreMoodId {
  const id = (bookId || "").toLowerCase();
  if (id.includes("baskervilles") || id.includes("hound")) return "baskervilles";
  if (id.includes("alice") || id.includes("wonderland")) return "wonderland";
  if (id.includes("time_machine") || id.includes("time-machine")) return "timemachine";
  if (id.includes("tom_sawyer") || id.includes("tom-sawyer")) return "tomsawyer";
  if (id.includes("prophet") || id.includes("gibran")) return "prophet";
  if (id.includes("siddhartha") || id.includes("hesse") || id.includes("gutenberg-2500")) return "siddhartha";
  if (id.includes("ai-literacy")) return "ai-literacy";
  if (id.includes("pedagogical")) return "pedagogy";
  if (id.includes("epistemic")) return "epistemic";
  if (id.includes("systems")) return "systems";
  if (id.includes("framing") || id.includes("questioning")) return "framing";
  if (id.includes("custom")) return "custom";
  return "classic";
}

class AmbientChamberScore {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private noteTimer: number | null = null;
  private activeMood: ScoreMoodId | null = null;
  private stepIdx = 0;
  private volume = 0.2;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 880;
        this.filter.Q.value = 0.7;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0001;

        this.filter.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  public start(mood: ScoreMoodId, userVolume: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.filter) return;

    this.volume = Math.max(0, Math.min(1, userVolume)) * 0.14;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    if (this.playing && this.activeMood === mood) {
      this.setVolume(userVolume);
      return;
    }

    this.stopNodesOnly();
    this.activeMood = mood;
    this.stepIdx = 0;
    this.playing = true;

    const preset = MOOD_PRESETS[mood] || MOOD_PRESETS.classic;
    this.filter.frequency.setTargetAtTime(preset.filterHz, ctx.currentTime, 0.25);
    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume), ctx.currentTime, 0.45);

    // Subtle harmonic chamber drone pad
    try {
      const padA = ctx.createOscillator();
      const padB = ctx.createOscillator();
      const padGain = ctx.createGain();

      padA.type = preset.padWaveform;
      padB.type = "sine";
      padA.frequency.value = preset.rootHz;
      padB.frequency.value = preset.rootHz * 1.498; // Soft fifth

      padGain.gain.value = 0.26;
      padA.connect(padGain);
      padB.connect(padGain);
      padGain.connect(this.filter);

      padA.start();
      padB.start();
      this.padOscA = padA;
      this.padOscB = padB;
    } catch {
      // Ignore Web Audio creation errors in restricted environments
    }

    const playPluck = () => {
      if (!this.playing || !this.ctx || !this.filter) return;
      const now = this.ctx.currentTime;
      const deg = preset.sequence[this.stepIdx % preset.sequence.length];
      this.stepIdx += 1;
      const ratio = preset.ratios[deg] || 1;
      const freq = preset.rootHz * 2 * ratio;

      try {
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        osc.type = preset.waveform;
        osc.frequency.setValueAtTime(freq, now);

        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.exponentialRampToValueAtTime(0.32, now + 0.08);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + preset.tempoMs / 1000 * 1.35);

        osc.connect(noteGain);
        noteGain.connect(this.filter);
        osc.start(now);
        osc.stop(now + preset.tempoMs / 1000 * 1.5);
      } catch {
        // Ignore transient scheduling errors
      }
    };

    playPluck();
    this.noteTimer = window.setInterval(playPluck, preset.tempoMs);
  }

  public setVolume(userVolume: number): void {
    this.volume = Math.max(0, Math.min(1, userVolume)) * 0.14;
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing ? Math.max(0.0001, this.volume) : 0.0001;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  private stopNodesOnly(): void {
    if (this.noteTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.noteTimer);
      this.noteTimer = null;
    }
    try {
      this.padOscA?.stop();
      this.padOscA?.disconnect();
    } catch {}
    try {
      this.padOscB?.stop();
      this.padOscB?.disconnect();
    } catch {}
    this.padOscA = null;
    this.padOscB = null;
  }

  public stop(): void {
    this.playing = false;
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      } catch {}
    }
    this.stopNodesOnly();
  }
}

export const ambientChamberScore = new AmbientChamberScore();
