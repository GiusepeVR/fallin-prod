// ─── PROCEDURAL AUDIO ENGINE ─────────────────────────────────────────────────
// Percussive Web Audio music that scales with level intensity:
//   base:      kick + hat + bass thump + chord stab (all levels)
//   level 5+:  faster tempo, off-beat bass line, open hats, second melody voice

// C minor pentatonic across octaves
const PENTA = [130.81,155.56,174.61,207.65,233.08,
               261.63,311.13,349.23,415.30,466.16,
               523.25,622.25,698.46];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.playing = false;
    this.currentRoot = 0;
    this.bpm = 128;
    this.intensity = 0.6;      // 0..2, from difficultyForLevel
    this.pulsePhase = 0;
    // Game supplies these so the arpeggio can react to ball speed
    this.getSpeedRatio = () => 0; // 0..1
    this.isPaused = () => true;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.30;
    this.master.connect(this.ctx.destination);
    this.playing = true;
    this._schedulePulse();
    this._startArp();
  }

  setLevel(levelNum, intensity) {
    this.currentRoot = (levelNum - 1) % 5;
    this.intensity = intensity;
    this.bpm = 128 + Math.round(Math.min(Math.max(intensity - 1, 0) * 16, 24));
  }

  _tone({ type = 'triangle', freq, vol, dur, when = 0, glideTo = null, dest = null }) {
    const now = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (glideTo) osc.frequency.linearRampToValueAtTime(glideTo, now + dur * 0.5);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(dest || this.master);
    osc.start(now);
    osc.stop(now + dur);
  }

  _noiseHit({ vol, dur, hp = 9000 }) {
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(now);
  }

  _schedulePulse() {
    if (!this.playing) return;
    const now = this.ctx.currentTime;
    const beat = this.pulsePhase % 8; // eighth-note grid, 8 per bar
    const onBeat = beat % 2 === 0;   // quarter notes
    const hot = this.intensity >= 1; // level 5+ layers

    // Kick on beats 0 and 4
    if (beat === 0 || beat === 4) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.07);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
      osc.connect(gain); gain.connect(this.master);
      osc.start(now); osc.stop(now + 0.10);
    }

    // Hi-hats: closed on quarters; level 5+ adds eighth-note ticks and an open hat
    if (onBeat) {
      this._noiseHit({ vol: (beat === 2 || beat === 6) ? 0.07 : 0.04, dur: 0.025 });
    } else if (hot) {
      this._noiseHit({ vol: 0.025, dur: 0.02 });
      if (beat === 7) this._noiseHit({ vol: 0.05, dur: 0.12, hp: 7000 }); // open hat pickup
    }

    // Bass: thump on 0/4; level 5+ adds a syncopated off-beat bass line
    if (beat === 0 || beat === 4) {
      this._tone({ type: 'sine', freq: PENTA[this.currentRoot], vol: 0.12, dur: 0.15 });
    } else if (hot && (beat === 3 || beat === 6)) {
      const step = beat === 3 ? this.currentRoot + 2 : this.currentRoot;
      this._tone({ type: 'square', freq: PENTA[step] / 2, vol: 0.05, dur: 0.10 });
    }

    // Melodic stab once per bar; level 5+ answers with a second voice mid-bar
    if (beat === 0 && this.pulsePhase % 16 === 0) {
      const chord = [PENTA[this.currentRoot + 5],
                     PENTA[this.currentRoot + 7 < PENTA.length ? this.currentRoot + 7 : this.currentRoot + 2]];
      chord.forEach(freq => this._tone({ freq, vol: 0.04, dur: 0.3 }));
    }
    if (hot && beat === 4 && this.pulsePhase % 16 === 12) {
      this._tone({ type: 'sawtooth', freq: PENTA[this.currentRoot + 7] || PENTA[this.currentRoot + 2],
                   vol: 0.025, dur: 0.25 });
    }

    this.pulsePhase++;
    const eighth = 60 / this.bpm / 2;
    setTimeout(() => this._schedulePulse(), eighth * 1000);
  }

  _startArp() {
    setInterval(() => {
      if (!this.playing || this.isPaused()) return;
      const ratio = this.getSpeedRatio();
      if (ratio < 0.2) return;
      if (Math.random() > 0.45) return;
      const freq = PENTA[5 + Math.floor(Math.random() * 5)];
      this._tone({ freq, vol: 0.03 + ratio * 0.04, dur: 0.12 });
    }, 160);
  }

  // ── One-shot SFX ──
  orbCollect() {
    if (!this.ctx) return;
    const freq = PENTA[7 + Math.floor(Math.random() * 4)];
    this._tone({ type: 'sine', freq, glideTo: freq * 1.4, vol: 0.1, dur: 0.25 });
  }

  levelComplete() {
    if (!this.ctx) return;
    [0, 5, 7, 10].forEach((idx, i) => {
      this._tone({ freq: PENTA[idx % PENTA.length], vol: 0.08, dur: 0.3, when: i * 0.12 });
    });
  }

  wallHit(intensity) {
    if (!this.ctx) return;
    this._tone({ freq: 80 + intensity * 60, vol: intensity * 0.08, dur: 0.08,
                 dest: this.ctx.destination });
  }

  enemyHit() {
    if (!this.ctx) return;
    // Falling dissonant buzz
    this._tone({ type: 'sawtooth', freq: 220, glideTo: 55, vol: 0.12, dur: 0.4 });
    this._tone({ type: 'square', freq: 233, glideTo: 58, vol: 0.08, dur: 0.4 });
  }
}
