/* music.js — tiny procedural romantic piano loop built with WebAudio. No audio files needed.
   Starts on the "enter" click (browser gesture rule) and can be turned off / on at any time. */
(function (root) {
  'use strict';

  var BPM = 66, BEAT = 60 / BPM, BAR = BEAT * 4;
  var PROG = [
    { bass: 41, pad: [53, 57, 60, 64], arp: [53, 60, 64, 69, 72, 69, 64, 60] }, // Fmaj7
    { bass: 40, pad: [52, 55, 60, 64], arp: [52, 55, 60, 64, 67, 72, 67, 64] }, // C/E
    { bass: 38, pad: [50, 53, 57, 60], arp: [50, 57, 60, 62, 65, 69, 65, 62] }, // Dm7
    { bass: 34, pad: [46, 50, 53, 57], arp: [46, 53, 57, 62, 65, 62, 57, 53] }, // Bbmaj7
    { bass: 45, pad: [53, 57, 60, 65], arp: [57, 60, 65, 69, 72, 69, 65, 60] }, // F/A
    { bass: 43, pad: [55, 58, 62, 65], arp: [55, 62, 65, 70, 74, 70, 65, 62] }, // Gm7
    { bass: 34, pad: [46, 50, 53, 57], arp: [46, 53, 57, 60, 65, 62, 57, 53] }, // Bbmaj7
    { bass: 36, pad: [48, 53, 55, 60], arp: [48, 55, 60, 65, 67, 65, 60, 55] }, // Csus4 -> F
  ];
  // gentle bell melody on top: [beatInBar, midi]
  var MELODY = [
    [[1.5, 76], [3.0, 72]],
    [[1.0, 76], [2.5, 79]],
    [[1.0, 77], [2.0, 74], [3.0, 72]],
    [[1.5, 74], [3.0, 70]],
    [[1.0, 72], [2.5, 77]],
    [[1.0, 74], [2.0, 70], [3.0, 74]],
    [[1.5, 77], [3.0, 74]],
    [[1.0, 76], [2.0, 79], [3.0, 76]],
  ];
  var PENTA = [0, 2, 4, 7, 9];

  var A = null, enabled = true, entered = false, timer = null;

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function makeImpulse(ctx, seconds, decay) {
    var rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    var buf = ctx.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function ensure() {
    if (A) return A;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    var ctx = new AC();
    var master = ctx.createGain(); master.gain.value = 0.9;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 20; comp.ratio.value = 3;
    comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(comp); comp.connect(ctx.destination);

    var bus = ctx.createGain(); bus.gain.value = 0; bus.connect(master);
    var dry = ctx.createGain(); dry.gain.value = 0.82; dry.connect(bus);
    var conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 2.9, 2.4);
    var wet = ctx.createGain(); wet.gain.value = 0.42; conv.connect(wet); wet.connect(bus);
    A = { ctx: ctx, master: master, bus: bus, dry: dry, conv: conv,
          bar: 0, nextTime: 0, startAt: 0 };
    return A;
  }

  function send(node, pan) {
    var p = A.ctx.createStereoPanner ? A.ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; node.connect(p); node.connect(A.dry); node.connect(A.conv); p.connect(A.dry); p.connect(A.conv); }
    else { node.connect(A.dry); node.connect(A.conv); }
  }

  // soft felt-piano pluck
  function piano(t, freq, vel, pan, dur) {
    var ctx = A.ctx;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2.002;
    var g2 = ctx.createGain(); g2.gain.value = 0.14;
    var o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = freq * 0.5;
    var g3 = ctx.createGain(); g3.gain.value = 0.12;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    o1.connect(env); o2.connect(g2); g2.connect(env); o3.connect(g3); g3.connect(env);
    env.connect(lp);
    var out = ctx.createGain(); out.gain.value = 1; lp.connect(out);
    o1.start(t); o2.start(t); o3.start(t);
    o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); o3.stop(t + dur + 0.1);
    var p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) {
      p.pan.value = pan || 0;
      out.connect(p); p.connect(A.dry); p.connect(A.conv);
    } else { out.connect(A.dry); out.connect(A.conv); }
  }

  // warm string-like pad
  function pad(t, freq, vel, pan, dur) {
    var ctx = A.ctx;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 1.25);
    env.gain.setValueAtTime(vel, t + Math.max(1.3, dur - 1.4));
    env.gain.linearRampToValueAtTime(0.0001, t + dur + 1.5);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 0.4;
    var o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 1.006;
    var o3 = ctx.createOscillator(); o3.type = 'sawtooth'; o3.frequency.value = freq * 0.997;
    var g3 = ctx.createGain(); g3.gain.value = 0.10;
    o1.connect(env); o2.connect(env); o3.connect(g3); g3.connect(env);
    env.connect(lp);
    var out = ctx.createGain(); out.gain.value = 0.9; lp.connect(out);
    var end = t + dur + 1.7;
    o1.start(t); o2.start(t); o3.start(t); o1.stop(end); o2.stop(end); o3.stop(end);
    var p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; out.connect(p); p.connect(A.dry); p.connect(A.conv); }
    else { out.connect(A.dry); out.connect(A.conv); }
  }

  function bass(t, freq, vel, dur) {
    var ctx = A.ctx;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2;
    var g2 = ctx.createGain(); g2.gain.value = 0.12;
    o.connect(env); o2.connect(g2); g2.connect(env); env.connect(A.dry);
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }

  // glassy bell for the melody and UI chimes
  function bell(t, freq, vel, pan, dur) {
    var ctx = A.ctx;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.0;
    var g2 = ctx.createGain(); g2.gain.value = 0.18;
    o1.connect(env); o2.connect(g2); g2.connect(env);
    var out = ctx.createGain(); env.connect(out);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    var p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; out.connect(p); p.connect(A.dry); p.connect(A.conv); }
    else { out.connect(A.dry); out.connect(A.conv); }
  }

  function scheduleBar(i, t) {
    var bar = PROG[i];
    for (var k = 0; k < bar.pad.length; k++) pad(t, midi(bar.pad[k]), 0.042, (k - 1.5) * 0.28, BAR * 0.96);
    bass(t, midi(bar.bass), 0.15, BAR * 0.94);
    for (var s = 0; s < 8; s++) {
      var when = Math.max(0, t + s * BEAT * 0.5 + (Math.random() - 0.5) * 0.012);
      var vel = s === 0 ? 0.19 : 0.12 + Math.random() * 0.035;
      piano(when, midi(bar.arp[s]), vel, (s % 2 ? 0.26 : -0.22), 1.95);
    }
    var mel = MELODY[i];
    for (var m = 0; m < mel.length; m++) {
      bell(Math.max(0, t + mel[m][0] * BEAT + (Math.random() - 0.5) * 0.02), midi(mel[m][1]), 0.072, (Math.random() - 0.5) * 0.4, 2.7);
    }
  }

  function tick() {
    if (!A) return;
    var ctx = A.ctx;
    if (ctx.state !== 'running') return;
    if (A.nextTime < ctx.currentTime + 0.02) A.nextTime = ctx.currentTime + 0.12; // tab was hidden / clock just started
    var ahead = ctx.currentTime + 0.9, guard = 0;
    while (A.nextTime < ahead && guard++ < 8) {
      scheduleBar(A.bar, A.nextTime);
      A.nextTime += BAR;
      A.bar = (A.bar + 1) % PROG.length;
    }
  }

  function startScheduler() {
    if (timer) return;
    if (A.nextTime < A.ctx.currentTime + 0.03) A.nextTime = A.ctx.currentTime + 0.14;
    tick();
    timer = setInterval(tick, 180);
  }
  function stopScheduler() { if (timer) { clearInterval(timer); timer = null; } }

  function fadeBus(target, secs) {
    var t = A.ctx.currentTime;
    A.bus.gain.cancelScheduledValues(t);
    A.bus.gain.setValueAtTime(Math.max(0.0001, A.bus.gain.value), t);
    A.bus.gain.linearRampToValueAtTime(target, t + secs);
  }

  function chime(kindOrIndex) {
    if (!enabled || !entered || !A || A.ctx.state !== 'running') return;
    var t = A.ctx.currentTime + 0.02;
    if (kindOrIndex === 'replay') {
      bell(t, midi(79), 0.07, -0.15, 1.3); bell(t + 0.09, midi(72), 0.06, 0.15, 1.6);
    } else {
      var base = typeof kindOrIndex === 'number' ? kindOrIndex % PENTA.length : 0;
      for (var k = 0; k < 3; k++) {
        bell(t + k * 0.075, midi(76 + PENTA[(base + k * 2) % PENTA.length] + 12 * Math.floor((base + k * 2) / PENTA.length)), 0.055, (k - 1) * 0.25, 1.5);
      }
    }
  }

  var api = {
    enter: function () {
      entered = true;
      if (!enabled) { ensure(); return; }
      var a = ensure();
      if (!a) return;
      if (a.ctx.state === 'suspended') a.ctx.resume();
      fadeBus(0.55, 1.4);
      startScheduler();
    },
    setEnabled: function (on) {
      enabled = !!on;
      if (!A) { if (enabled && entered) { ensure(); api.enter(); } return; }
      if (enabled && entered) {
        if (A.ctx.state === 'suspended') A.ctx.resume();
        fadeBus(0.55, 0.45);
        startScheduler();
      } else {
        fadeBus(0.0001, 0.22);
        stopScheduler();
      }
    },
    isEnabled: function () { return enabled; },
    chime: chime,
  };
  root.FlowerMusic = api;
})(typeof window !== 'undefined' ? window : this);
