// Original, instrumental ambient patterns synthesized locally; no third-party recording or stream.
export type AmbientTrack = 'garden' | 'rain' | 'night';
const patterns: Record<AmbientTrack, { chords: number[][]; step: number; wave: OscillatorType }> = {
  garden: {
    chords: [
      [48, 52, 55, 59],
      [45, 48, 52, 55],
      [41, 45, 48, 52],
      [43, 47, 50, 55],
    ],
    step: 0.72,
    wave: 'sine',
  },
  rain: {
    chords: [
      [50, 53, 57, 60],
      [46, 50, 53, 57],
      [48, 52, 55, 59],
      [45, 48, 52, 55],
    ],
    step: 0.9,
    wave: 'sine',
  },
  night: {
    chords: [
      [45, 48, 52, 55],
      [41, 45, 48, 52],
      [48, 52, 55, 59],
      [43, 47, 50, 53],
    ],
    step: 0.6,
    wave: 'triangle',
  },
};
export class AmbientAudio {
  private context: AudioContext;
  private master: GainNode;
  private reverb: ConvolverNode;
  private voices = new Set<AudioScheduledSourceNode>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private generation = 0;
  private beat = 0;
  private next = 0;
  private track: AmbientTrack = 'garden';
  constructor() {
    this.context = new AudioContext();
    const ctx = this.context;
    this.master = ctx.createGain();
    this.master.gain.value = 0.35 * 0.65;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.ratio.value = 3;
    limiter.knee.value = 18;
    this.master.connect(limiter);
    limiter.connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 2), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3) * 0.3;
    }
    this.reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    this.reverb.connect(wet);
    wet.connect(this.master);
  }
  volume(value: number) {
    this.master.gain.setTargetAtTime(
      Math.max(0, Math.min(1, value)) * 0.65,
      this.context.currentTime,
      0.08,
    );
  }
  private note(midi: number, time: number, duration: number, level: number) {
    const ctx = this.context,
      envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(level, time + 0.045);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    envelope.connect(this.master);
    envelope.connect(this.reverb);
    let pending = 2;
    for (const [harmonic, weight] of [
      [1, 1],
      [2, 0.12],
    ]) {
      const voice = ctx.createOscillator(),
        gain = ctx.createGain();
      voice.type = patterns[this.track].wave;
      voice.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * harmonic;
      gain.gain.value = weight;
      voice.connect(gain);
      gain.connect(envelope);
      this.voices.add(voice);
      voice.onended = () => {
        this.voices.delete(voice);
        voice.disconnect();
        gain.disconnect();
        if (--pending === 0) envelope.disconnect();
      };
      voice.start(time);
      voice.stop(time + duration + 0.02);
    }
  }
  private rain() {
    const ctx = this.context,
      buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02;
      samples[i] = last * 3;
    }
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    gain.gain.value = 0.12;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    this.voices.add(noise);
    noise.onended = () => {
      this.voices.delete(noise);
      noise.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    noise.start();
  }
  private schedule() {
    const ctx = this.context,
      p = patterns[this.track];
    while (this.next < ctx.currentTime + 0.4) {
      const chord = p.chords[Math.floor(this.beat / 16) % p.chords.length],
        arp = [0, 2, 1, 3, 2, 1, 0, 2][this.beat % 8];
      if (this.beat % 8 === 0)
        chord.slice(0, 3).forEach((m, i) => this.note(m - 12, this.next + i * 0.025, 5.5, 0.045));
      this.note(chord[arp] + 12, this.next, 2.8, this.track === 'night' ? 0.045 : 0.075);
      this.beat++;
      this.next += p.step;
    }
  }
  async play(track: AmbientTrack) {
    this.pause(false);
    const generation = this.generation;
    this.track = track;
    this.beat = 0;
    await this.context.resume();
    if (generation !== this.generation) return;
    if (this.context.state !== 'running')
      throw new Error('Hãy bấm phát nhạc để cho phép âm thanh.');
    this.next = this.context.currentTime + 0.08;
    if (track === 'rain') this.rain();
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 180);
  }
  pause(suspend = true) {
    this.generation++;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const voice of this.voices) {
      try {
        voice.stop();
      } catch {}
    }
    this.voices.clear();
    if (suspend && this.context.state === 'running') void this.context.suspend().catch(() => {});
  }
  async close() {
    this.pause();
    await this.context.close();
  }
}
