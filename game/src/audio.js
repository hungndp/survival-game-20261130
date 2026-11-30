// Emberfall Vale — tiny synthesized sounds. No audio files: every effect is
// a WebAudio oscillator, so the game ships zero network requests.
export function makeSfx() {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type, vol, slideTo) => {
    const ac = ensure();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  };
  const noise = (dur, vol) => {
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = vol || 0.1;
    src.connect(g).connect(ac.destination);
    src.start();
  };
  return {
    unlock() { ensure(); },
    chop() { noise(0.09, 0.16); tone(180, 0.08, 'triangle', 0.10, 90); },
    hit() { noise(0.12, 0.2); tone(220, 0.12, 'square', 0.08, 70); },
    bite() { tone(140, 0.2, 'sawtooth', 0.12, 60); noise(0.1, 0.12); },
    craft() { tone(520, 0.12, 'sine', 0.1); setTimeout(() => tone(780, 0.16, 'sine', 0.1), 90); },
    eat() { tone(440, 0.1, 'sine', 0.1, 660); },
    pickup() { tone(660, 0.08, 'sine', 0.08, 990); },
    wolfDown() { tone(330, 0.3, 'sine', 0.12, 990); },
    dawn() { tone(392, 0.4, 'sine', 0.1); setTimeout(() => tone(523, 0.5, 'sine', 0.1), 200); },
    night() { tone(196, 0.5, 'sine', 0.1, 98); },
    howl() { tone(620, 0.9, 'sine', 0.07, 880); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.12), i * 160)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.1), i * 180)); },
  };
}
