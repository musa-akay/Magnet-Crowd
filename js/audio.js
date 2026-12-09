// Magnet Crowd sound: every effect is synthesised with the Web Audio API, so the game needs no
// sound files and still runs from file://. Loaded as a classic <script>; exposes window.MagnetAudio.
// Browsers only allow audio after a user gesture, so the context is created/resumed on the first
// pointer or key press.
(function () {
  const KEY = 'magnetCrowd.sound';
  let enabled = localStorage.getItem(KEY) !== '0';
  let ctx = null, master = null, sfx = null, noiseBuf = null, hum = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? 1 : 0;
    // A gentle compressor keeps bursts (many pickups at once, shattering walls) from clipping.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = 0.6; sfx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  // iOS Safari mutes Web Audio when the ringer switch is on silent, unless the page also plays an
  // <audio> element (or declares a "playback" audio session). Do both, from inside a gesture.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  let keepAlive = null;
  function silentLoop() {
    if (keepAlive) return;
    try {
      const n = 8000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
      b.fill(128, 44);
      keepAlive = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
      keepAlive.loop = true; keepAlive.volume = 0.01; keepAlive.setAttribute('playsinline', '');
      keepAlive.play().catch(() => { keepAlive = null; });
    } catch { keepAlive = null; }
  }
  function unlock() {
    if (!ensure()) return;
    silentLoop();
    if (ctx.state !== 'running') ctx.resume().then(applyMusic, () => {}); else applyMusic();
    // A silent one-sample buffer inside the gesture finishes the unlock on older iOS versions.
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch {}
  }
  // iOS only counts touchend / click as an unlocking gesture (not touchstart / pointerdown), and the
  // context can fall back to "suspended" or "interrupted" later, so keep retrying on every gesture.
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend().catch(() => {}); keepAlive?.pause(); } else { ctx.resume().catch(() => {}); keepAlive?.play().catch(() => {}); }
  });

  const ready = () => enabled && ctx && ctx.state === 'running';
  // Some events fire many times in one frame (sweeping through a cluster); keep one voice per window.
  const lastAt = {};
  function gate(name, ms) {
    const now = performance.now();
    if (now - (lastAt[name] || 0) < ms) return false;
    lastAt[name] = now; return true;
  }

  // One enveloped oscillator. o: type, dur, vol, attack, to (glide target), when, filter, dest.
  function tone(freq, o = {}) {
    const t = o.at ?? ctx.currentTime + (o.when || 0), a = o.attack ?? 0.004, dur = o.dur ?? 0.15, v = o.vol ?? 0.3;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + a + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    osc.connect(g);
    let out = g;
    if (o.filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filter; g.connect(f); out = f; }
    if (o.detune) osc.detune.value = o.detune;
    out.connect(o.dest || sfx);
    osc.start(t); osc.stop(t + a + dur + 0.05);
  }
  // Filtered noise burst. o: dur, vol, type (biquad), freq, to (filter sweep target), q, when.
  function noise(o = {}) {
    const t = o.at ?? ctx.currentTime + (o.when || 0), dur = o.dur ?? 0.2, v = o.vol ?? 0.3;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.type || 'lowpass'; f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.freq ?? 1200, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || sfx);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // Major pentatonic steps: a combo climbs the scale.
  const PENTA = [0, 2, 4, 7, 9];
  const note = (base, step) => base * Math.pow(2, (PENTA[step % 5] + 12 * Math.floor(step / 5)) / 12);

  // ---------- music ----------
  // A soft lo-fi loop: eight bars of seventh chords (Am7 Dm7 G7 Cmaj7 | Fmaj7 Em7 Dm7 G7) on a warm
  // electric piano, a round sine bass, a gentle swung beat and a few pentatonic melody notes, all
  // through a short reverb. The menus get the slow, beatless version; play adds the beat, and the
  // last ten seconds speed it up. Pausing muffles it. A step sequencer schedules notes ahead of time.
  const MKEY = 'magnetCrowd.music';
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const CHORDS = [[57, 60, 64, 67], [57, 62, 65, 69], [55, 59, 62, 65], [60, 64, 67, 71], [57, 60, 65, 69], [55, 59, 64, 67], [57, 62, 65, 69], [55, 59, 62, 65]];
  const ROOTS = [45, 50, 43, 48, 41, 52, 50, 43];
  const SCALE = [69, 72, 74, 76, 79, 81];
  const MEL = [[[2, 2], [6, 1], [10, 3]], [[0, 3], [8, 2], [12, 1]], [[2, 1], [6, 0], [10, 1]], [[0, 2], [6, 3], [12, 4]],
    [[2, 3], [8, 2], [11, 1]], [[0, 1], [6, 2], [10, 3]], [[2, 2], [6, 0], [12, 1]], [[0, 1], [4, 2], [8, 0]]];
  const MUS_GAIN = { off: 0, menu: 0.9, game: 0.85, pause: 0.35 };
  const mus = { on: localStorage.getItem(MKEY) !== '0', mode: 'off', style: 'menu', intensity: 0, bus: null, filt: null, timer: 0, next: 0, step: 0 };
  const bpm = () => mus.style === 'menu' ? 68 : 82 * (1 + 0.12 * mus.intensity);

  function reverbImpulse() {
    const len = Math.floor(ctx.sampleRate * 1.9), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return buf;
  }
  function applyMusic() {
    if (!ctx) return;
    if (!mus.bus) {
      mus.bus = ctx.createGain(); mus.bus.gain.value = 0;
      mus.filt = ctx.createBiquadFilter(); mus.filt.type = 'lowpass'; mus.filt.frequency.value = 6500;
      const verb = ctx.createConvolver(); verb.buffer = reverbImpulse();
      const send = ctx.createGain(); send.gain.value = 0.32;
      mus.dry = ctx.createGain(); mus.dry.gain.value = 1;
      mus.bus.connect(mus.dry); mus.dry.connect(mus.filt);
      mus.bus.connect(send); send.connect(verb); verb.connect(mus.filt);
      mus.filt.connect(master);
    }
    const t = ctx.currentTime;
    mus.bus.gain.setTargetAtTime(mus.on ? MUS_GAIN[mus.mode] : 0, t, mus.mode === 'off' ? 0.12 : 0.4);
    mus.filt.frequency.setTargetAtTime(mus.mode === 'pause' ? 600 : 6500, t, 0.15);
    if (!mus.timer) { mus.next = t + 0.1; mus.timer = setInterval(schedule, 25); }
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    if (mus.next < ctx.currentTime) mus.next = ctx.currentTime + 0.05; // after a suspend, do not catch up
    while (mus.next < ctx.currentTime + 0.2) {
      const sd = 60 / bpm() / 4;
      if (enabled && mus.on && mus.mode !== 'off') playStep(mus.step, mus.next, sd);
      mus.next += sd; mus.step = (mus.step + 1) % 128;
    }
  }
  // Electric-piano voice: a sine carrier whose brightness (FM) fades quickly, like a struck tine.
  function keys(n, t, dur, vol) {
    const f = midi(n), car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    car.type = 'sine'; car.frequency.value = f; mod.type = 'sine'; mod.frequency.value = f;
    mg.gain.setValueAtTime(f * 0.9, t); mg.gain.exponentialRampToValueAtTime(f * 0.04, t + 0.35);
    mod.connect(mg); mg.connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    car.connect(g); g.connect(lp); lp.connect(mus.bus);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }
  const chord = (notes, t, dur, vol) => notes.forEach((n, i) => keys(n, t + i * 0.014, dur, vol));
  function playStep(s, t, sd) {
    const bar = s >> 4, i = s & 15, dest = mus.bus, menu = mus.style === 'menu';
    if (i % 2 === 1) t += sd * 0.2; // swing the off-beat sixteenths
    const ch = CHORDS[bar], root = ROOTS[bar];
    // bass + chords
    if (i === 0) {
      tone(midi(root), { at: t, type: 'sine', attack: 0.02, dur: sd * (menu ? 15 : 9), vol: menu ? 0.2 : 0.3, dest });
      chord(ch, t, sd * (menu ? 15 : 10), menu ? 0.05 : 0.06);
    }
    if (!menu && i === 10) { tone(midi(root), { at: t, type: 'sine', dur: sd * 4, vol: 0.22, dest }); chord(ch.slice(1), t, sd * 3.5, 0.04); }
    // melody
    for (const [st, k] of MEL[bar]) if (st === i) {
      const n = SCALE[k];
      keys(n, t, menu ? 1.6 : 0.9, menu ? 0.045 : 0.05);
      if (menu) keys(n + 12, t + 0.02, 0.8, 0.012);
    }
    if (menu) return;
    const hot = mus.intensity > 0;
    // soft beat
    if (i === 0 || i === 10 || (hot && i === 8)) tone(125, { at: t, type: 'sine', to: 44, dur: 0.2, vol: 0.4, dest });
    if (i === 4 || i === 12) {
      noise({ at: t, type: 'bandpass', freq: 1400, q: 0.7, dur: 0.16, vol: 0.09, dest });
      tone(190, { at: t, type: 'triangle', to: 130, dur: 0.07, vol: 0.05, dest });
    }
    if (i % 2 === 0 || hot) noise({ at: t, type: 'highpass', freq: 8500, dur: 0.035, vol: i % 4 === 2 ? 0.035 : 0.02, dest });
  }

  const S = {
    // A piece snaps onto the magnet; the pitch climbs with the combo.
    pickup(combo = 1) {
      if (!ready() || !gate('pickup', 28)) return;
      const f = note(523.25, Math.min(Math.max(0, combo - 1), 14));
      tone(f, { type: 'triangle', dur: 0.09, vol: 0.22 });
      tone(f * 2, { type: 'sine', dur: 0.05, vol: 0.08 });
    },
    // Touched the wrong colour: a low buzz and a thud.
    wrong() {
      if (!ready()) return;
      tone(150, { type: 'square', to: 70, dur: 0.26, vol: 0.2, filter: 900 });
      tone(95, { type: 'sawtooth', to: 60, dur: 0.22, vol: 0.12, filter: 600, when: 0.04 });
      noise({ dur: 0.12, vol: 0.25, freq: 500 });
    },
    // Magnet bumping into a wall it cannot break.
    bump(strength = 1) {
      if (!ready() || !gate('bump', 180)) return;
      tone(110, { type: 'sine', to: 55, dur: 0.12, vol: 0.18 * strength });
      noise({ dur: 0.07, vol: 0.12 * strength, freq: 700 });
    },
    // Pieces leave the magnet for a bin.
    whoosh(count = 1) {
      if (!ready() || !gate('whoosh', 250)) return;
      noise({ type: 'bandpass', freq: 380, to: 2400, q: 1.4, dur: 0.32, attack: 0.08, vol: Math.min(0.32, 0.12 + count * 0.01) });
    },
    // A piece lands in its bin.
    clink(count = 0) {
      if (!ready() || !gate('clink', 45)) return;
      const f = 1300 + (count % 8) * 70 + Math.random() * 90;
      tone(f, { type: 'sine', dur: 0.07, vol: 0.12 });
      tone(f * 2.71, { type: 'sine', dur: 0.04, vol: 0.04 });
    },
    // A colour wave is finished.
    wave() {
      if (!ready()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.18, vol: 0.2, when: i * 0.075 }));
    },
    // A gate unlocked.
    gate() {
      if (!ready()) return;
      tone(220, { type: 'square', dur: 0.12, vol: 0.12, filter: 1400, when: 0.32 });
      tone(440, { type: 'square', dur: 0.22, vol: 0.12, filter: 1800, when: 0.44 });
    },
    // A wall or gate breaks apart.
    shatter() {
      if (!ready() || !gate('shatter', 120)) return;
      noise({ freq: 3000, to: 250, dur: 0.5, vol: 0.4 });
      noise({ type: 'bandpass', freq: 1800, q: 3, dur: 0.18, vol: 0.2, when: 0.03 });
      tone(90, { type: 'sine', to: 38, dur: 0.35, vol: 0.35 });
    },
    // The level begins.
    start() {
      if (!ready()) return;
      tone(260, { type: 'triangle', to: 780, dur: 0.28, vol: 0.18 });
      tone(1046.5, { type: 'sine', dur: 0.25, vol: 0.12, when: 0.26 });
    },
    // A clock tick in the last ten seconds.
    tick(sec) {
      if (!ready()) return;
      const urgent = sec <= 3;
      tone(urgent ? 1320 : 990, { type: 'square', dur: 0.04, vol: urgent ? 0.1 : 0.06, filter: 3000 });
    },
    // Level cleared: a short fanfare, then one chime per star as each star appears on the report.
    win(stars = 1, delay = 0) {
      if (!ready()) return;
      [[523.25, 0], [659.25, 0.1], [783.99, 0.2], [1046.5, 0.32]].forEach(([f, w], i) =>
        tone(f, { type: 'triangle', dur: i === 3 ? 0.5 : 0.14, vol: 0.22, when: w }));
      tone(261.63, { type: 'sine', dur: 0.6, vol: 0.14, when: 0.32 });
      for (let i = 0; i < stars; i++) {
        const f = [1046.5, 1318.5, 1568][i], w = delay + 0.25 + i * 0.22;
        tone(f, { type: 'sine', dur: 0.4, vol: 0.18, when: w });
        tone(f * 2, { type: 'sine', dur: 0.2, vol: 0.06, when: w });
      }
    },
    // Time ran out.
    lose() {
      if (!ready()) return;
      [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, { type: 'sawtooth', dur: i === 3 ? 0.6 : 0.2, vol: 0.14, filter: 1200, when: i * 0.18 }));
      tone(130.81, { type: 'sine', to: 65, dur: 0.9, vol: 0.2, when: 0.54 });
    },
    // Interface button.
    click() {
      if (!ready() || !gate('click', 40)) return;
      tone(420, { type: 'sine', to: 240, dur: 0.06, vol: 0.18 });
      noise({ type: 'highpass', freq: 2500, dur: 0.025, vol: 0.06 });
    },
    // Continuous magnet hum while playing: louder and brighter the faster the magnet moves and the
    // more it carries. Called every frame; values are only pushed to the audio graph ~20 times a second.
    hum(on, speed = 0, load = 0) {
      return; // disabled: the movement hum sounded like a toy car engine
      if (!ctx || ctx.state !== 'running') return;
      if (!hum && !on) return;
      if (!gate('hum', 50)) return;
      if (!hum) {
        const g = ctx.createGain(); g.gain.value = 0;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 250; lp.Q.value = 5;
        const trem = ctx.createGain(); trem.gain.value = 0.8;
        const lfo = ctx.createOscillator(), lfoAmt = ctx.createGain();
        lfo.frequency.value = 6; lfoAmt.gain.value = 0.2; lfo.connect(lfoAmt); lfoAmt.connect(trem.gain);
        const oscs = [['sawtooth', 55, 1], ['sawtooth', 55.5, 1], ['sine', 110, 0.8]].map(([type, f, v]) => {
          const o = ctx.createOscillator(), og = ctx.createGain();
          o.type = type; o.frequency.value = f; og.gain.value = v;
          o.connect(og); og.connect(lp); o.start();
          return o;
        });
        lp.connect(trem); trem.connect(g); g.connect(master); lfo.start();
        hum = { g, lp, oscs };
      }
      const t = ctx.currentTime, s = Math.min(1, speed), l = Math.min(1, load / 60);
      hum.g.gain.setTargetAtTime(on ? 0.035 + 0.06 * s + 0.02 * l : 0, t, on ? 0.08 : 0.12);
      hum.lp.frequency.setTargetAtTime(220 + 650 * s + 300 * l, t, 0.08);
      const base = 55 * (1 + 0.22 * s);
      hum.oscs[0].frequency.setTargetAtTime(base, t, 0.1);
      hum.oscs[1].frequency.setTargetAtTime(base * 1.01, t, 0.1);
      hum.oscs[2].frequency.setTargetAtTime(base * 2, t, 0.1);
    },
    // mode: 'menu', 'game', 'pause' or 'off'. Switching between the calm and the play arrangement
    // starts the loop from its first bar.
    music(mode) {
      const style = mode === 'menu' ? 'menu' : mode === 'off' ? mus.style : 'game';
      if (style !== mus.style) { mus.style = style; mus.step = 0; if (ctx) mus.next = ctx.currentTime + 0.08; }
      if (mode === 'game' && mus.mode === 'off') mus.step = 0;
      mus.mode = mode;
      applyMusic();
    },
    musicIntensity(x) { mus.intensity = x; },
    isMusicOn: () => mus.on,
    toggleMusic() {
      mus.on = !mus.on;
      try { localStorage.setItem(MKEY, mus.on ? '1' : '0'); } catch {}
      applyMusic();
      return mus.on;
    },
    isEnabled: () => enabled,
    setEnabled(on) {
      enabled = !!on;
      try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch {}
      if (ensure()) master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.03);
      return enabled;
    },
    toggle() { return S.setEnabled(!enabled); },
  };
  window.MagnetAudio = S;
})();
