// Part of Fallin — see /index.html and /README.md.
// ─── 2d. PROCEDURAL AUDIO ────────────────────────────────────────────────
let audioCtx = null;
let musicPlaying = false;

// Pentatonic scale notes (C minor pentatonic across octaves)
const PENTA = [130.81,155.56,174.61,207.65,233.08, // C3 Eb3 F3 G3 Bb3
               261.63,311.13,349.23,415.30,466.16, // C4 Eb4 F4 G4 Bb4
               523.25,622.25,698.46];               // C5 Eb5 F5

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  // Master gain
  const master = audioCtx.createGain();
  master.gain.value = 0.30;
  master.connect(audioCtx.destination);

  // NO continuous oscillators — everything is percussive / short-lived

  // Current root note index (shifted per level)
  let currentRoot = 0;

  // --- Rhythmic engine (128 BPM, energetic) ---
  let pulsePhase = 0;
  const PULSE_BPM = 128;
  const pulseInterval = 60 / PULSE_BPM;

  function schedulePulse() {
    if (!musicPlaying) return;
    const now = audioCtx.currentTime;
    const beat = pulsePhase % 4; // 0,1,2,3 within a bar

    // Kick on beats 0 and 2 (four-on-the-floor feel at half rate)
    if (beat === 0 || beat === 2) {
      const kickOsc = audioCtx.createOscillator();
      const kickGain = audioCtx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(160, now);
      kickOsc.frequency.exponentialRampToValueAtTime(30, now + 0.07);
      kickGain.gain.setValueAtTime(0.18, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
      kickOsc.connect(kickGain);
      kickGain.connect(master);
      kickOsc.start(now);
      kickOsc.stop(now + 0.10);
    }

    // Snappy hi-hat on every beat
    const noise = audioCtx.createBufferSource();
    const noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.025, audioCtx.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;
    noise.buffer = noiseBuf;
    const hhGain = audioCtx.createGain();
    const hhFilter = audioCtx.createBiquadFilter();
    hhFilter.type = 'highpass';
    hhFilter.frequency.value = 9000;
    const hhVol = (beat === 1 || beat === 3) ? 0.07 : 0.04; // accented off-beats
    hhGain.gain.setValueAtTime(hhVol, now);
    hhGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    noise.connect(hhFilter);
    hhFilter.connect(hhGain);
    hhGain.connect(master);
    noise.start(now);

    // Bass hit on beats 0 and 2 — short percussive thump, NOT sustained
    if (beat === 0 || beat === 2) {
      const bassOsc = audioCtx.createOscillator();
      const bassGain = audioCtx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.value = PENTA[currentRoot];
      bassGain.gain.setValueAtTime(0.12, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      bassOsc.connect(bassGain);
      bassGain.connect(master);
      bassOsc.start(now);
      bassOsc.stop(now + 0.15);
    }

    // Melodic stab every 4 beats — short chord hit
    if (pulsePhase % 4 === 0) {
      const chordNotes = [PENTA[currentRoot + 5], PENTA[currentRoot + 7 < PENTA.length ? currentRoot + 7 : currentRoot + 2]];
      chordNotes.forEach(freq => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now);
        osc.stop(now + 0.3);
      });
    }

    pulsePhase++;
    setTimeout(schedulePulse, pulseInterval * 1000);
  }

  // --- Arpeggio — velocity-reactive, short staccato notes ---
  let arpInterval = null;
  function startArp() {
    if (arpInterval) return;
    arpInterval = setInterval(() => {
      if (!musicPlaying || gamePaused) return;
      const speed = Math.sqrt(vx * vx + vz * vz);
      if (speed < CONFIG.MAX_SPEED * 0.2) return;
      if (Math.random() > 0.45) return;

      const now = audioCtx.currentTime;
      const noteIdx = 5 + Math.floor(Math.random() * 5);
      const freq = PENTA[noteIdx];

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const vol = 0.03 + (speed / CONFIG.MAX_SPEED) * 0.04;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.12);
    }, 160);
  }

  // --- Shift root on level change ---
  window._musicShiftLevel = (levelNum) => {
    currentRoot = (levelNum - 1) % 5;
  };

  // --- Orb collect sound (rising chime — sine, gentle) ---
  window._musicOrbCollect = () => {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const freq = PENTA[7 + Math.floor(Math.random() * 4)];
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 1.4, now + 0.12);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.25);
  };

  // --- Level complete fanfare ---
  window._musicLevelComplete = () => {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [0, 5, 7, 10].forEach((idx, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = PENTA[idx % PENTA.length];
      gain.gain.setValueAtTime(0, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.3);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.3);
    });
  };

  musicPlaying = true;
  schedulePulse();
  startArp();
}
