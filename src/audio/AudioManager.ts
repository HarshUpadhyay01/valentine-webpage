export type Mood = 'stage' | 'magic' | 'hill' | 'promise' | 'finale';

const pitch = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Four-chord loops, as MIDI notes. Original and generated, so there is nothing to license. */
const score: Record<Mood, { chords: number[][]; beat: number; piano: number; pad: number }> = {
  stage: { chords: [[45, 52, 60, 64], [41, 53, 57, 64], [48, 52, 55, 62], [43, 50, 59, 62]], beat: 0.95, piano: 0.5, pad: 0.6 },
  magic: { chords: [[41, 53, 60, 67], [43, 55, 62, 67], [45, 57, 64, 71], [48, 55, 64, 74]], beat: 0.55, piano: 0.7, pad: 0.8 },
  hill: { chords: [[48, 55, 64, 71], [43, 55, 62, 71], [45, 57, 64, 72], [41, 53, 60, 69]], beat: 0.6, piano: 0.85, pad: 0.8 },
  promise: { chords: [[48, 55, 64, 67], [52, 55, 62, 71], [41, 57, 60, 69], [43, 55, 62, 65]], beat: 0.85, piano: 0.8, pad: 0.75 },
  finale: { chords: [[41, 53, 60, 69], [43, 55, 62, 71], [48, 55, 64, 72], [48, 55, 64, 76]], beat: 0.7, piano: 0.9, pad: 0.9 },
};

/** Synthesises all music, ambience and effects with the Web Audio API. */
export class AudioManager {
  private context?: AudioContext;
  private master!: GainNode;
  private music!: GainNode;
  private ambience!: GainNode;
  private room!: ConvolverNode;
  private noise!: AudioBuffer;
  private mood: Mood = 'stage';
  private step = 0;
  private nextNote = 0;
  private nextBird = 0;
  private muted = false;
  private volume = 0.8;

  /** Must be called from a user gesture. */
  async unlock(): Promise<void> {
    if (!this.context) this.build();
    await this.context!.resume();
  }

  private build(): void {
    const context = (this.context = new AudioContext());
    this.master = context.createGain();
    this.master.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    this.master.connect(limiter).connect(context.destination);

    const seconds = 3;
    this.noise = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const impulse = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
    const white = this.noise.getChannelData(0);
    for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
    }
    this.room = context.createConvolver();
    this.room.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.35;
    this.room.connect(wet).connect(this.master);

    this.music = context.createGain();
    this.music.connect(this.master);
    this.music.connect(this.room);

    // Wind: filtered noise whose brightness drifts slowly.
    this.ambience = context.createGain();
    this.ambience.gain.value = 0;
    const wind = context.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const drift = context.createOscillator();
    drift.frequency.value = 0.09;
    const depth = context.createGain();
    depth.gain.value = 190;
    drift.connect(depth).connect(filter.frequency);
    wind.connect(filter).connect(this.ambience).connect(this.master);
    wind.start();
    drift.start();

    this.nextNote = context.currentTime + 0.2;
    this.applyVolume();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private readonly onVisibility = (): void => {
    void (document.hidden ? this.context?.suspend() : this.context?.resume());
  };

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  setVolume(volume: number): void {
    this.volume = volume;
    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.context) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * 0.8, this.context.currentTime, 0.15);
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.step = 0;
    if (!this.context) return;
    const now = this.context.currentTime;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(1, now, 0.4);
    const outdoors = mood === 'stage' || mood === 'magic' ? 0 : 0.16;
    this.ambience.gain.setTargetAtTime(outdoors, now, 1.2);
    this.nextBird = now + 2;
  }

  /** Lets the music fade away and leaves the wind and birds. */
  fadeMusic(seconds: number): void {
    if (this.context) this.music.gain.setTargetAtTime(0, this.context.currentTime, seconds / 4);
  }

  /** Called from the render loop. Schedules notes slightly ahead of time. */
  update(): void {
    const { context } = this;
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    if (this.nextNote < now) this.nextNote = now + 0.05;
    while (this.nextNote < now + 0.25) {
      const { chords, beat, piano, pad } = score[this.mood];
      const chord = chords[Math.floor(this.step / 8) % chords.length]!;
      const inBar = this.step % 8;
      if (inBar === 0) {
        for (const note of chord) this.pad(note, this.nextNote, beat * 8.6, 0.028 * pad);
        this.pluck(chord[0]!, this.nextNote, 0.13 * piano);
      } else if (inBar !== 5) {
        const note = chord[[0, 1, 2, 3, 2, 1, 3, 2][inBar]!]! + 12;
        this.pluck(note, this.nextNote + Math.random() * 0.02, (0.07 + Math.random() * 0.03) * piano);
      }
      this.step++;
      this.nextNote += beat;
    }
    if (this.mood !== 'stage' && this.mood !== 'magic' && now > this.nextBird) {
      this.bird(now);
      this.nextBird = now + 3 + Math.random() * 6;
    }
  }

  private tone(
    type: OscillatorType, from: number, start: number, length: number, gain: number,
    options: { to?: number; attack?: number; output?: AudioNode } = {},
  ): void {
    const context = this.context!;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    if (options.to) oscillator.frequency.exponentialRampToValueAtTime(options.to, start + length);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + (options.attack ?? 0.008));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(envelope).connect(options.output ?? this.music);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  private pluck(note: number, start: number, gain: number): void {
    const base = pitch(note);
    this.tone('triangle', base, start, 2.6, gain);
    this.tone('sine', base * 2.002, start, 1.5, gain * 0.35);
    this.tone('sine', base * 3.01, start, 0.7, gain * 0.12);
  }

  private pad(note: number, start: number, length: number, gain: number): void {
    for (const detune of [0.9975, 1.0025]) {
      this.tone('triangle', pitch(note) * detune, start, length, gain, { attack: length * 0.4 });
    }
  }

  private bird(now: number): void {
    const base = 2300 + Math.random() * 1300;
    for (let i = 0; i < 2 + Math.random() * 4; i++) {
      this.tone('sine', base * (1 + Math.random() * 0.2), now + i * 0.13, 0.09, 0.012, {
        to: base * (0.8 + Math.random() * 0.6), output: this.room,
      });
    }
  }

  private hiss(length: number, from: number, to: number, gain: number, attack: number): void {
    const context = this.context!;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + length);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + length);
    source.connect(filter).connect(envelope);
    envelope.connect(this.master);
    envelope.connect(this.room);
    source.start(now, Math.random());
    source.stop(now + length);
  }

  private effect(play: (now: number) => void): void {
    if (this.context?.state === 'running') play(this.context.currentTime);
  }

  /** A tiny wordless voice, one soft note per couple of letters. Bub's is higher. */
  babble(who: 'uppu' | 'bub', letter: string): void {
    if (!/[a-z]/i.test(letter)) return;
    this.effect((now) => {
      const base = who === 'bub' ? 560 : 330;
      const note = base * 2 ** ((((letter.toLowerCase().charCodeAt(0) * 7) % 9) - 4) / 12);
      this.tone('triangle', note, now, 0.11, 0.05, { to: note * 1.12, attack: 0.02 });
      this.tone('sine', note * 2, now, 0.08, 0.014, { to: note * 2.2, attack: 0.02 });
    });
  }

  press = (): void => this.effect((now) => this.tone('sine', 620, now, 0.12, 0.035, { to: 780 }));

  footstep(surface: 'stage' | 'hill'): void {
    this.effect(() => (surface === 'hill' ? this.hiss(0.16, 2400, 900, 0.05, 0.03) : this.hiss(0.12, 300, 130, 0.12, 0.012)));
  }

  shimmer(): void {
    this.effect((now) => {
      [84, 88, 91, 95, 96, 100, 103].forEach((note, i) => this.tone('sine', pitch(note), now + i * 0.09, 1.6, 0.032));
    });
  }

  swell(): void {
    this.effect((now) => {
      this.hiss(4.5, 180, 1500, 0.06, 3);
      for (const note of [41, 48, 60, 67]) this.tone('triangle', pitch(note), now, 5.5, 0.05, { attack: 3 });
    });
  }

  creak(): void {
    this.effect((now) => {
      this.tone('sine', 190, now, 0.09, 0.14, { to: 90 });
      for (let i = 0; i < 9; i++) {
        this.tone('sawtooth', 150 + i * 9 + Math.random() * 30, now + 0.25 + i * 0.13, 0.1, 0.009, { output: this.room });
      }
    });
  }

  whoosh(): void {
    this.effect(() => this.hiss(2.4, 260, 3200, 0.2, 1.1));
  }

  dispose(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.context?.close();
  }
}
