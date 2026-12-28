/** Original sound palette: lacquered wood, bronze coins and a four-string dulcimer.
 *  No assets, network, timer loop or storage. Do not construct audio until opt-in.
 */
(function (host) {
  'use strict';
  var Audio = host.AudioContext || host.webkitAudioContext;
  var doc = host.document;
  var ctx = null, dust = null, enabled = false, waking = false;
  var voices = new Set(), recent = Object.create(null);
  var floor = 0.0001, maxVoices = 12;
  var quiet = function () { return doc && doc.hidden; };

  function stop() {
    // Disconnect as well as stop: an interrupted audio clock can defer stop().
    for (var v of voices) {
      try { v.sound.stop(); } catch (_) {}
      v.free();
    }
    recent = Object.create(null);
  }

  function noise() {
    if (dust) return dust;
    dust = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.08), ctx.sampleRate);
    var src = dust.getChannelData(0), seed = 77431, last = 0;
    for (var i = 0; i < src.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var sample = seed / 2147483648 - 1;
      last = sample * 0.55 + last * 0.45;
      src[i] = last;
    }
    return dust;
  }

  function note(start, freq, seconds, amplitude, wave, end) {
    if (voices.size >= maxVoices) return;
    var s, g, n = {free: function () {
      if (!voices.delete(n)) return;
      s.onended = null;
      try { s.disconnect(); } catch (_) {}
      try { g.disconnect(); } catch (_) {}
    }};
    if (freq) {
      s = ctx.createOscillator();
      s.type = wave || 'sine';
      s.frequency.setValueAtTime(freq, start);
      if (end) s.frequency.exponentialRampToValueAtTime(end, start + seconds * 0.9);
    } else {
      s = ctx.createBufferSource();
      s.buffer = noise();
    }
    g = ctx.createGain();
    g.gain.setValueAtTime(floor, start);
    g.gain.linearRampToValueAtTime(Math.min(0.078, amplitude), start + (freq ? 0.004 : 0.0015));
    g.gain.exponentialRampToValueAtTime(floor, start + seconds);
    s.connect(g);
    g.connect(ctx.destination);
    n.sound = s;
    n.until = start + seconds + 0.008;
    voices.add(n);
    s.onended = n.free;
    s.start(start);
    s.stop(n.until);
  }

  function play(id) {
    if (!enabled || !ctx || ctx.state !== 'running' || quiet()) return false;
    try {
      var t = ctx.currentTime;
      for (var v of voices) if (v.until <= t) v.free();
      var combat = id === 'hit' || id === 'block' || id === 'heal' || id === 'poison';
      var tag = combat ? 'fight' : id;
      if (t - recent[tag] < (combat ? 0.095 : 0.047)) return false;
      if (id === 'win' || id === 'loss' || id === 'complete' || id === 'battle') stop();
      if (voices.size > maxVoices - 3) return false;
      function pluck(pitch, offset, length, gain) {
        note(t + offset, pitch, length, gain, 'triangle');
        note(t + offset, pitch * 2.007, length * 0.44, gain * 0.27);
      }
      function wood(offset, scale) {
        note(t + offset, 258 * scale, 0.10, 0.062, 'sine', 118 * scale);
        note(t + offset, 0, 0.036, 0.052);
      }
      switch (id) {
        case 'tap': pluck(587, 0, 0.09, 0.027); break;
        case 'buy': wood(0, 1.2); pluck(880, 0.021, 0.18, 0.041); pluck(1175, 0.068, 0.23, 0.036); break;
        case 'sell': pluck(988, 0, 0.12, 0.035); pluck(659, 0.063, 0.17, 0.037); break;
        case 'place': wood(0, 1); note(t + 0.016, 494, 0.1, 0.022); break;
        case 'rotate': wood(0, 1.6); wood(0.041, 1.8); break;
        case 'reject': note(t, 174, 0.17, 0.055, 'triangle', 108); break;
        case 'reroll': wood(0, 1.32); wood(0.04, 1.54); wood(0.087, 1.17); break;
        case 'synergy': wood(0, 1.1); pluck(587, 0.03, 0.20, 0.042);
          pluck(880, 0.09, 0.24, 0.038); pluck(1175, 0.148, 0.32, 0.032); break;
        case 'battle': wood(0, 0.84); pluck(220, 0.05, 0.31, 0.062); pluck(294, 0.14, 0.44, 0.058); break;
        case 'hit': note(t, 146, 0.12, 0.060, 'triangle', 58); note(t, 0, 0.05, 0.044); break;
        case 'block': note(t, 740, 0.19, 0.033); note(t, 1173, 0.13, 0.024); note(t, 0, 0.04, 0.041); break;
        case 'heal': note(t, 440, 0.22, 0.039, 'sine', 659); note(t + 0.061, 880, 0.24, 0.018); break;
        case 'poison': note(t, 370, 0.16, 0.03, 'sine', 170); note(t, 0, 0.065, 0.033); break;
        case 'loss': pluck(330, 0, 0.32, 0.048); pluck(277, 0.13, 0.39, 0.047);
          pluck(220, 0.29, 0.54, 0.052); break;
        case 'win':
        case 'complete':
          pluck(440, 0, 0.33, 0.044); pluck(587, 0.08, 0.37, 0.048);
          pluck(740, 0.165, 0.39, 0.039); pluck(880, 0.245, 0.48, 0.042);
          if (id === 'complete') { pluck(294, 0.39, 0.67, 0.052); pluck(1175, 0.39, 0.72, 0.035); }
          break;
        default: return false;
      }
      recent[tag] = t;
      return true;
    } catch (_) {
      // Unsupported Web Audio or a closed device must never interrupt a run.
      stop();
      return false;
    }
  }

  function wake() {
    if (!enabled || !ctx || waking || quiet() || ctx.state === 'running') return;
    if (ctx.state === 'closed' || typeof ctx.resume !== 'function') return;
    try {
      waking = true;
      function done() { waking = false; }
      Promise.resolve(ctx.resume()).then(done, done);
    } catch (_) { waking = false; }
  }

  function setEnabled(next) {
    if (!next) { enabled = false; stop(); return false; }
    if (!Audio || quiet()) return false;
    try {
      if (!ctx || ctx.state === 'closed') {
        stop();
        ctx = new Audio();
        dust = null;
        waking = false;
      }
      enabled = true;
      wake();
      play('tap');
      return true;
    } catch (_) { enabled = false; stop(); return false; }
  }

  if (doc && doc.addEventListener) {
    doc.addEventListener('visibilitychange', function () { if (quiet()) stop(); });
    // Safari may suspend the context after a phone call; no replay of stale effects.
    doc.addEventListener('pointerdown', wake, true);
    doc.addEventListener('keydown', wake, true);
  }
  if (host.addEventListener) host.addEventListener('pagehide', stop);
  host.PackAudio = Object.freeze({
    get enabled() { return enabled; },
    get available() { return typeof Audio === 'function'; },
    toggle: function () { return setEnabled(!enabled); },
    setEnabled: setEnabled, play: play, stop: stop
  });
})(typeof window !== 'undefined' ? window : globalThis);
