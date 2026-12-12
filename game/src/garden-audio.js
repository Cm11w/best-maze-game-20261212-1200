// garden-audio.js — every sound is synthesized with WebAudio: leaf-rustle steps,
// seed chimes, an angry bee buzz, the gate chord, win and lose jingles, and soft
// birdsong drifting over the garden. Nothing loads, nothing plays before the
// first interaction, and M (or the ♪ button) mutes the lot.

export class GardenAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.nextBirdAt = 0;
  }

  unlock() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
      this.nextBirdAt = this.context.currentTime + 2;
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(frequency, seconds, options = {}) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + (options.delay || 0);
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = options.type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (options.slideTo) {
      oscillator.frequency.exponentialRampToValueAtTime(options.slideTo, start + seconds);
    }
    gain.gain.setValueAtTime(options.volume || 0.16, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  rustle(seconds, volume, filterFrequency) {
    if (!this.context || this.muted) return;
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }

  playEvent(eventName) {
    if (!this.context || this.muted) return;
    switch (eventName) {
      case 'step':
        this.rustle(0.07, 0.05, 900 + Math.random() * 500);
        break;
      case 'seed':
        this.tone(880, 0.16, { volume: 0.18 });
        this.tone(1318, 0.22, { delay: 0.08, volume: 0.18 });
        this.tone(1760, 0.3, { delay: 0.16, volume: 0.14 });
        break;
      case 'shears':
        this.tone(660, 0.12, { type: 'triangle', volume: 0.16 });
        this.tone(990, 0.18, { delay: 0.09, type: 'triangle', volume: 0.16 });
        break;
      case 'snip':
        this.rustle(0.09, 0.22, 2600);
        this.tone(220, 0.1, { type: 'square', volume: 0.05, slideTo: 140 });
        break;
      case 'sting':
        this.tone(196, 0.45, { type: 'sawtooth', volume: 0.16, slideTo: 98 });
        this.tone(208, 0.45, { type: 'sawtooth', volume: 0.1, slideTo: 104 });
        break;
      case 'gate-open':
        [523, 659, 784, 1046].forEach((note, index) =>
          this.tone(note, 0.5, { delay: index * 0.11, type: 'triangle', volume: 0.2 }));
        break;
      case 'denied':
        this.tone(185, 0.16, { type: 'square', volume: 0.08 });
        this.tone(165, 0.2, { delay: 0.12, type: 'square', volume: 0.08 });
        break;
      case 'click-walk':
        this.tone(740, 0.08, { volume: 0.07 });
        break;
      case 'win':
        [523, 659, 784, 1046, 784, 1046, 1318].forEach((note, index) =>
          this.tone(note, 0.42, { delay: index * 0.14, type: 'triangle', volume: 0.2 }));
        break;
      case 'lose':
        [392, 370, 349, 311].forEach((note, index) =>
          this.tone(note, 0.5, { delay: index * 0.22, type: 'triangle', volume: 0.18 }));
        break;
      default:
        break;
    }
  }

  // Soft birdsong while a run is live; called once per frame from the main loop.
  updateAmbience(isPlaying) {
    if (!this.context || this.muted || !isPlaying) return;
    const now = this.context.currentTime;
    if (now < this.nextBirdAt) return;
    this.nextBirdAt = now + 3.5 + Math.random() * 5;
    const base = 2400 + Math.random() * 900;
    const chirps = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < chirps; i++) {
      this.tone(base + Math.random() * 500, 0.11, {
        delay: i * 0.16, volume: 0.035, slideTo: base * 1.25,
      });
    }
  }
}
