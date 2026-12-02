type Cue = 'press' | 'tick' | 'correct' | 'incorrect';
const muteKey = 'time-illusion.sound-muted';

/** Short, synthesized cues. The audio graph is created only on a user gesture. */
export class SoundFX {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private noiseBuffer?: AudioBuffer;
  muted = false;

  constructor() {
    try { this.muted = window.localStorage.getItem(muteKey) === '1'; } catch { /* optional storage */ }
  }

  toggle() {
    this.muted = !this.muted;
    if (this.bus && this.ctx) this.bus.gain.setValueAtTime(this.muted ? 0 : 0.6, this.ctx.currentTime);
    try { window.localStorage.setItem(muteKey, this.muted ? '1' : '0'); } catch { /* optional storage */ }
    if (!this.muted) this.press();
    return this.muted;
  }

  press() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        this.ctx = new Audio();
        this.bus = this.ctx.createGain();
        this.bus.gain.value = 0.6;
        this.bus.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'running') this.play('press');
      else void this.ctx.resume().then(() => this.play('press')).catch(() => {});
    } catch { /* audio must never interrupt the game */ }
  }

  play(cue: Cue) {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (cue === 'press') {
      this.noise(t, .038, 1150, .10);
      this.tone(t, .04, 178, 102, .085, 'triangle');
    } else if (cue === 'tick') {
      this.noise(t, .025, 2200, .13);
      this.tone(t, .022, 420, 230, .045, 'triangle');
    } else if (cue === 'correct') {
      this.tone(t, .155, 659.25, 659.25, .11, 'sine');
      this.tone(t + .07, .195, 987.77, 987.77, .10, 'sine');
    } else {
      this.tone(t, .16, 113, 42, .2, 'triangle');
      this.noise(t + .01, .115, 330, .17);
    }
  }

  private envelope(start: number, duration: number, level: number) {
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + .004);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    gain.connect(this.bus!);
    return gain;
  }

  private tone(start: number, duration: number, from: number, to: number, level: number, type: OscillatorType) {
    const osc = this.ctx!.createOscillator(), gain = this.envelope(start, duration, level);
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(gain);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    osc.start(start); osc.stop(start + duration);
  }

  private noise(start: number, duration: number, frequency: number, level: number) {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .16), ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      // Separate from the game's RNG, so synthesized noise can't change card draws.
      let random = 17387;
      for (let i = 0; i < data.length; i++) {
        random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
        data[i] = (random >>> 0) / 2147483648 - 1;
      }
    }
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const gain = this.envelope(start, duration, level);
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = .85;
    source.connect(filter); filter.connect(gain);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(start); source.stop(start + duration);
  }
}
