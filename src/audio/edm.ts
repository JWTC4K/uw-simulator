/**
 * Original 128 BPM 16-bar (30 s) stereo EDM loop for the SAE upper-deck DJ,
 * rendered once lazily via OfflineAudioContext, plus its proximity mix curve.
 */
export const EDM_BPM = 128;
export const EDM_BEAT = 60 / EDM_BPM; // 0.46875 s
export const EDM_BARS = 16;
export const EDM_LEN = EDM_BARS * 4 * EDM_BEAT; // 30.0 s
/** Distance (m) from the DJ booth where the music hits full volume and full bandwidth. */
export const EDM_NEAR = 14;
/** Distance (m) from the DJ booth where the music fades completely out (stays audible at the Memorial Way W, ~60 m). */
export const EDM_FAR = 105;
/** Output gain applied on the music bus at full proximity (default music=0.5 scales that bus to 0.225). */
export const EDM_GAIN = 2.5;

/** Returns proximity gain (0..1) and low-pass cutoff (Hz) so bass and muffled mids carry to the W sign. */
export function edmMix(dist: number): { gain: number; cutoff: number } {
  if (!Number.isFinite(dist) || dist >= EDM_FAR) return { gain: 0, cutoff: 320 };
  const u = Math.min(1, Math.max(0, 1 - (dist - EDM_NEAR) / (EDM_FAR - EDM_NEAR)));
  return {
    gain: Math.pow(u, 1.45),
    cutoff: 320 * Math.pow(16000 / 320, Math.pow(u, 0.95)),
  };
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// F minor festival-house progression: Fm7 -> Dbmaj7 -> Ab -> Ebadd9
const ROOTS = [41, 37, 44, 39]; // F2, Db2, Ab2, Eb2
const CHORDS = [
  [53, 56, 60, 63], // Fm7
  [49, 53, 56, 60], // Dbmaj7
  [56, 60, 63, 68], // Ab
  [51, 55, 58, 65], // Ebadd9
];

// 4-bar anthemic lead motif: [sixteenthOffsetIn4Bars, midiNote, lengthInSixteenths]
const LEAD: [number, number, number][] = [
  // Bar 0 (Fm)
  [0, 72, 3], [3, 75, 3], [6, 77, 4], [10, 75, 2], [12, 72, 2], [14, 68, 2],
  // Bar 1 (Db)
  [16, 73, 3], [19, 72, 3], [22, 68, 4], [26, 72, 2], [28, 73, 2], [30, 75, 2],
  // Bar 2 (Ab)
  [32, 72, 3], [35, 75, 3], [38, 80, 4], [42, 79, 2], [44, 75, 2], [46, 72, 2],
  // Bar 3 (Eb)
  [48, 75, 3], [51, 74, 1], [52, 75, 2], [54, 70, 4], [58, 72, 2], [60, 75, 2], [62, 70, 2],
];

// Lighter syncopated pluck for the intro/build (1 bar = 16 steps, chord-tone index)
const PLUCK_STEPS: [number, number][] = [
  [0, 0], [3, 2], [6, 3], [8, 1], [10, 2], [12, 3], [14, 2],
];

function noiseBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = seed | 0;
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    d[i] = (s >>> 0) / 2147483648 - 1;
  }
  return b;
}

/** Renders a seamless 16-bar (30 s) stereo EDM loop: groove (0-3), build (4-7), drop (8-15). */
export async function renderEdmLoop(sampleRate = 44100): Promise<AudioBuffer> {
  const sr = Math.min(48000, Math.max(22050, sampleRate));
  const ctx = new OfflineAudioContext(2, Math.round(sr * EDM_LEN), sr);
  const B = EDM_BEAT, S = B / 4, BAR = B * 4;
  const noise = noiseBuffer(ctx, 4.0, 4506);

  // Master glue compressor + gentle trim so the loop stays punchy without clipping
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -11;
  comp.knee.value = 8;
  comp.ratio.value = 4.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;
  const out = ctx.createGain();
  out.gain.value = 0.86;
  comp.connect(out);
  out.connect(ctx.destination);

  // Sidechain-ducked music bus (pumps on every kick)
  const sc = ctx.createGain();
  sc.gain.value = 1;
  sc.connect(comp);

  // Subtle stereo ping-pong echo for the lead and pluck
  const dL = ctx.createDelay(1), dR = ctx.createDelay(1);
  dL.delayTime.value = S * 3;
  dR.delayTime.value = S * 3;
  const fbL = ctx.createGain(), fbR = ctx.createGain(), dWet = ctx.createGain();
  const dFilt = ctx.createBiquadFilter();
  dFilt.type = 'lowpass'; dFilt.frequency.value = 3400;
  fbL.gain.value = 0.28; fbR.gain.value = 0.28; dWet.gain.value = 0.22;
  const pL = ctx.createStereoPanner(), pR = ctx.createStereoPanner();
  pL.pan.value = -0.55; pR.pan.value = 0.55;
  dL.connect(dFilt); dFilt.connect(fbL); fbL.connect(dR); dR.connect(fbR); fbR.connect(dL);
  dL.connect(pL); dR.connect(pR); pL.connect(dWet); pR.connect(dWet); dWet.connect(sc);

  // Shared chord filter + 3 stereo pan buses (avoids creating hundreds of panner nodes)
  const nyq = sr * 0.45;
  const chordFilt = ctx.createBiquadFilter();
  chordFilt.type = 'lowpass';
  chordFilt.Q.value = 1.4;
  chordFilt.frequency.setValueAtTime(1100, 0);
  chordFilt.frequency.exponentialRampToValueAtTime(2600, BAR * 4);
  chordFilt.frequency.exponentialRampToValueAtTime(Math.min(9500, nyq), BAR * 7.75);
  chordFilt.frequency.setValueAtTime(Math.min(12500, nyq), BAR * 8);
  chordFilt.frequency.setValueAtTime(Math.min(12500, nyq), BAR * 15.5);
  chordFilt.frequency.exponentialRampToValueAtTime(1600, EDM_LEN);
  chordFilt.connect(sc);
  const mkPan = (v: number) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(chordFilt); return p; };
  const cPanL = mkPan(-0.55), cPanC = mkPan(0), cPanR = mkPan(0.55);

  // Shared percussion filters (keeps OfflineAudioContext render fast with identical tone)
  const mkFilt = (type: BiquadFilterType, freq: number, q = 0.7) => {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = Math.min(freq, nyq); f.Q.value = q; f.connect(comp); return f;
  };
  const hatOpenF = mkFilt('highpass', 6800), hatClosedF = mkFilt('highpass', 8600);
  const clapF = mkFilt('bandpass', 1450, 0.9), clapSnapF = mkFilt('bandpass', 1900, 1.1);

  // Shared bass filter (warm, punchy, slightly saturated)
  const bassFilt = ctx.createBiquadFilter();
  bassFilt.type = 'lowpass';
  bassFilt.frequency.value = 520;
  bassFilt.Q.value = 2.2;
  bassFilt.connect(sc);

  // Kick drum + sidechain pump
  const kick = (t: number, amp = 0.92) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.048);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.19);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g); g.connect(comp);
    o.start(t); o.stop(t + 0.36);
    // Short punchy click transient
    const c = ctx.createOscillator(), cg = ctx.createGain();
    c.type = 'triangle';
    c.frequency.setValueAtTime(900, t);
    c.frequency.exponentialRampToValueAtTime(160, t + 0.018);
    cg.gain.setValueAtTime(amp * 0.22, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
    c.connect(cg); cg.connect(comp);
    c.start(t); c.stop(t + 0.025);
    // Sidechain duck on music bus
    sc.gain.setValueAtTime(0.16, t);
    sc.gain.setValueAtTime(0.18, t + 0.03);
    sc.gain.exponentialRampToValueAtTime(1.0, t + B * 0.68);
  };

  const hat = (t: number, open: boolean, amp: number) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noise;
    const dur = open ? 0.16 : 0.042;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(g); g.connect(open ? hatOpenF : hatClosedF);
    s.start(t, (t * 0.73) % 2.5, dur + 0.01);
  };

  const clap = (t: number, amp = 0.38, snappy = false) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noise;
    const dur = snappy ? 0.11 : 0.19;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(g); g.connect(snappy ? clapSnapF : clapF);
    s.start(t, (t * 1.17) % 2.5, dur + 0.01);
    // Subtle snare body
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(115, t + 0.06);
    og.gain.setValueAtTime(amp * 0.42, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og); og.connect(comp);
    o.start(t); o.stop(t + 0.1);
  };

  const crash = (t: number, amp = 0.28) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'highpass'; f.frequency.value = 4600;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    s.connect(f); f.connect(g); g.connect(comp);
    s.start(t, 0, 1.5);
  };

  const bassNote = (t: number, midi: number, dur: number, amp: number, drop: boolean) => {
    const f0 = hz(midi);
    // Clean sub sine one octave below
    const sub = ctx.createOscillator(), sg = ctx.createGain();
    sub.type = 'sine'; sub.frequency.setValueAtTime(f0 * 0.5, t);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(amp * (drop ? 0.95 : 0.7), t + 0.008);
    sg.gain.setValueAtTime(amp * (drop ? 0.85 : 0.6), t + Math.max(0.02, dur - 0.025));
    sg.gain.exponentialRampToValueAtTime(0.001, t + dur);
    sub.connect(sg); sg.connect(sc);
    sub.start(t); sub.stop(t + dur + 0.01);
    // Saw mid-bass through shared lowpass
    const saw = ctx.createOscillator(), g = ctx.createGain();
    saw.type = 'sawtooth'; saw.frequency.setValueAtTime(f0, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp * (drop ? 0.72 : 0.45), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    saw.connect(g); g.connect(bassFilt);
    saw.start(t); saw.stop(t + dur + 0.01);
  };

  const chordPad = (t: number, notes: number[], dur: number, amp: number, wide: boolean) => {
    const detunes = wide ? [-16, 0, 16] : [-8, 8];
    for (const dt of detunes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.012);
      g.gain.setValueAtTime(amp * 0.88, t + Math.max(0.03, dur - 0.04));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      g.connect(dt === 0 ? cPanC : dt < 0 ? cPanL : cPanR);
      for (const m of notes) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz(m), t);
        o.detune.value = dt;
        o.connect(g);
        o.start(t); o.stop(t + dur + 0.02);
      }
    }
  };

  const leadNote = (t: number, midi: number, dur: number, amp: number, bright: boolean) => {
    const f0 = hz(midi), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(bright ? 9200 : 3200, t);
    fl.frequency.exponentialRampToValueAtTime(bright ? 3800 : 1200, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    fl.connect(g); g.connect(sc); g.connect(dL);
    for (const [type, mult, det] of (bright
      ? [['sawtooth', 1, -12], ['sawtooth', 1, 12], ['triangle', 0.5, 0]]
      : [['sawtooth', 1, -6], ['triangle', 1, 6]]) as [OscillatorType, number, number][]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(f0 * mult, t); o.detune.value = det;
      o.connect(fl); o.start(t); o.stop(t + dur + 0.02);
    }
  };

  // Schedule all 16 bars
  for (let bar = 0; bar < EDM_BARS; bar++) {
    const bt = bar * BAR;
    const ci = bar % 4;
    const drop = bar >= 8;
    const build = bar >= 4 && bar < 8;
    const root = ROOTS[ci], chord = CHORDS[ci];

    // Drums
    if (bar === 7) {
      // Classic pre-drop snare roll + 1-beat breath before the drop on bar 8
      for (let i = 0; i < 8; i++) clap(bt + i * S, 0.20 + i * 0.022, true);
      for (let i = 0; i < 8; i++) clap(bt + 2 * B + i * (S / 2), 0.30 + i * 0.02, true);
      // Keep sidechain open during the silent beat 4
      sc.gain.setValueAtTime(0.95, bt + 3 * B);
    } else {
      for (let b = 0; b < 4; b++) {
        const t = bt + b * B;
        if (!(bar === 15 && b === 3)) kick(t, drop ? 0.96 : 0.80);
        if (b === 1 || b === 3) clap(t, drop ? 0.42 : 0.28, false);
        // Offbeat open hi-hat
        hat(t + 2 * S, true, drop ? 0.16 : 0.10);
        // 16th closed hats for drive in the drop and groove
        if (drop || bar >= 2) {
          hat(t + S, false, drop ? 0.07 : 0.045);
          hat(t + 3 * S, false, drop ? 0.085 : 0.05);
        }
      }
      if (bar === 6) {
        // 8th-note build snare roll
        for (let i = 0; i < 8; i++) clap(bt + i * (B / 2), 0.13 + i * 0.015, true);
      }
      if (bar === 15) {
        // Snappy turnaround fill into bar 0
        for (let i = 0; i < 4; i++) clap(bt + 3 * B + i * S, 0.26 + i * 0.04, true);
      }
    }
    if (bar === 8 || bar === 12) crash(bt, bar === 8 ? 0.30 : 0.22);

    // Bassline
    if (drop) {
      bassFilt.frequency.setValueAtTime(780, bt);
      for (let b = 0; b < 4; b++) {
        const t = bt + b * B;
        if (bar === 15 && b === 3) continue;
        // Driving offbeat house bass with subtle octave bounce
        bassNote(t + 2 * S, root, S * 1.85, 0.34, true);
        if (b === 1 || b === 3) bassNote(t + 3 * S, root + 12, S * 0.9, 0.16, true);
      }
    } else if (bar < 6) {
      bassFilt.frequency.setValueAtTime(420, bt);
      for (let b = 0; b < 4; b++) bassNote(bt + b * B + 2 * S, root, S * 1.7, 0.26, false);
    }

    // Supersaw chords (stop cleanly 1 beat before the drop for impact)
    const cDur = bar === 7 ? 3 * B : BAR - 0.02;
    chordPad(bt, chord, cDur, drop ? 0.044 : build ? 0.036 : 0.028, drop || build);

    // Pluck arpeggio during groove & build
    if (!drop && bar < 7) {
      for (const [st, idx] of PLUCK_STEPS) {
        leadNote(bt + st * S, chord[idx] + 12, S * 1.4, build ? 0.075 : 0.055, false);
      }
    }
  }

  // Sweeping noise + pitched riser across bars 6-7 (ending 1 beat before the drop)
  {
    const t0 = BAR * 6, dur = BAR * 1.75;
    const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    ns.buffer = noise;
    nf.type = 'bandpass'; nf.Q.value = 2.4;
    nf.frequency.setValueAtTime(500, t0);
    nf.frequency.exponentialRampToValueAtTime(7800, t0 + dur);
    ng.gain.setValueAtTime(0.001, t0);
    ng.gain.linearRampToValueAtTime(0.24, t0 + dur - 0.03);
    ng.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    ns.connect(nf); nf.connect(ng); ng.connect(comp);
    ns.start(t0, 0, dur + 0.02);

    const ro = ctx.createOscillator(), rg = ctx.createGain();
    ro.type = 'sawtooth';
    ro.frequency.setValueAtTime(hz(65), t0);
    ro.frequency.exponentialRampToValueAtTime(hz(77), t0 + dur);
    rg.gain.setValueAtTime(0.001, t0);
    rg.gain.linearRampToValueAtTime(0.075, t0 + dur - 0.03);
    rg.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    ro.connect(rg); rg.connect(chordFilt);
    ro.start(t0); ro.stop(t0 + dur + 0.02);
  }

  // Anthemic festival-house lead across the 8-bar drop (bars 8-15)
  for (const rep of [8, 12]) {
    const base = rep * BAR;
    for (const [st, midi, len] of LEAD) {
      if (rep === 12 && st >= 60) continue; // leave room for the bar-15 turnaround fill
      leadNote(base + st * S, midi, len * S * 0.92, 0.088, true);
    }
  }

  return ctx.startRendering();
}
