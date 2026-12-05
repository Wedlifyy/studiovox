/* StudioVox UI */
'use strict';
(function () {
const $ = (id) => document.getElementById(id);
const { dbToLin, linToDb, clamp } = SV;

/* ------------------------------------------------------------------ sound design data */
const BASE = { mono: true, nr: 30, gate: 25, hpf: 80, bass: 3, bassFreq: 110, warmth: 1, mud: 3, presence: 3, presFreq: 3600, crisp: 7.5, air: 3,
  deess: 30, compThr: -24, compRatio: 3, compAtk: 6, compRel: 140, sat: 10, room: 0, roomSize: 30, target: -12, ceiling: -1 };

const PRESETS = [
  { id: 'studio', e: '🎙️', n: 'Studio Mic', d: 'Rich, warm, crystal clear. Top condenser sound.', s: { bass: 3.5, warmth: 1.5, mud: 3, presence: 3, air: 4, deess: 35, compThr: -22, compRatio: 3, sat: 12 } },
  { id: 'podcast', e: '🎧', n: 'Podcast Pro', d: 'Close, even and easy to listen to.', s: { hpf: 90, bass: 2.5, warmth: 1, mud: 4, presence: 4, air: 2.5, deess: 40, compThr: -26, compRatio: 4, sat: 8, gate: 35, target: -16 } },
  { id: 'radio', e: '📻', n: 'Radio Deep', d: 'Big FM bass voice with punch.', s: { hpf: 70, bassFreq: 100, bass: 7, warmth: 2.5, mud: 4, presence: 4, air: 2, deess: 45, compThr: -28, compRatio: 5, compAtk: 4, sat: 25 } },
  { id: 'reels', e: '⚡', n: 'Reels Punch', d: 'Loud and in-your-face for short videos.', s: { hpf: 90, bass: 4, mud: 3.5, presence: 5, air: 4, deess: 40, compThr: -28, compRatio: 5, compAtk: 3, sat: 18, target: -10.5 } },
  { id: 'crisp', e: '💎', n: 'Crisp YouTube', d: 'Bright and sharp. Every word cuts through.', s: { bass: 2, warmth: 0, mud: 4, presence: 5.5, air: 6, deess: 45, compThr: -24, compRatio: 3.5, sat: 10 } },
  { id: 'kannada', e: '🗣️', n: 'Voiceover Bassy', d: 'Bassy “top mic” narration for reels.', s: { hpf: 70, bassFreq: 110, bass: 4.5, warmth: 0, mud: 2.5, presence: 2.5, presFreq: 3800, air: -1, deess: 30, compThr: -20, compRatio: 3.2, compAtk: 6, compRel: 120, sat: 8, target: -12 } },
  { id: 'narrator', e: '🎬', n: 'Documentary', d: 'Calm, deep storyteller in a nice room.', s: { hpf: 75, bass: 4, warmth: 2, mud: 3, presence: 2.5, air: 2.5, deess: 35, compThr: -22, compRatio: 2.5, compAtk: 12, compRel: 200, sat: 10, room: 8, roomSize: 25, target: -14 } },
  { id: 'vlog', e: '🌤️', n: 'Vlog Outdoor', d: 'Kills wind, traffic and crowd noise.', s: { nr: 70, gate: 40, hpf: 120, bass: 2, mud: 3, presence: 4.5, air: 2, deess: 35, compThr: -24, compRatio: 3.5 } },
  { id: 'phone', e: '📱', n: 'Phone Rescue', d: 'Fixes thin, noisy phone recordings.', s: { nr: 65, gate: 35, hpf: 100, bass: 5, warmth: 2, mud: 5, presence: 3.5, air: 5, deess: 30, compThr: -26, compRatio: 4, sat: 15 } },
  { id: 'sing', e: '🎵', n: 'Singing Vocal', d: 'Polished vocal with studio reverb for BGM.', s: { nr: 20, gate: 10, hpf: 90, bass: 2, warmth: 1.5, mud: 3, presence: 3.5, air: 5, deess: 40, compThr: -24, compRatio: 3, sat: 15, room: 22, roomSize: 55 } },
  { id: 'asmr', e: '🌙', n: 'ASMR Soft', d: 'Soft, intimate, detailed and quiet.', s: { nr: 40, gate: 15, hpf: 60, bass: 3, warmth: 2.5, mud: 1, presence: 1, air: 5, deess: 20, compThr: -30, compRatio: 2, sat: 5, room: 5, target: -18 } },
  { id: 'natural', e: '🍃', n: 'Natural', d: 'Light touch: just cleaner and balanced.', s: { nr: 20, gate: 15, hpf: 75, bass: 1, warmth: 0.5, mud: 2, presence: 1.5, air: 1.5, deess: 25, compThr: -18, compRatio: 2, sat: 0, target: -14 } },
];
const FLAVORS = [
  { id: 'warm', e: '☕', n: 'Warm', d: { warmth: 2, air: -1.5, presence: -1, crisp: -2, sat: 10 } },
  { id: 'bass', e: '🔊', n: 'Bass', d: { bass: 3.5, mud: 1 }, set: { bassFreq: 100 } },
  { id: 'deep', e: '🌊', n: 'Deep', d: { bass: 5, warmth: 1, presence: -0.5, sat: 8 }, set: { bassFreq: 85 } },
  { id: 'sharp', e: '🔪', n: 'Sharp', d: { presence: 3, crisp: 2, air: 3, warmth: -1.5, bass: -1, deess: 10 } },
  { id: 'bright', e: '✨', n: 'Bright', d: { air: 4, presence: 1, crisp: 1 } },
  { id: 'punchy', e: '🥊', n: 'Punchy', d: { compThr: -4, compRatio: 1.5, sat: 10, target: 1 } },
  { id: 'smooth', e: '🧈', n: 'Smooth', d: { deess: 25, presence: -1.5, crisp: -2, air: -1, compAtk: 8 } },
  { id: 'clean', e: '🧽', n: 'Extra clean', d: { nr: 25, gate: 20 } },
  { id: 'loud', e: '📢', n: 'Loud speaker', d: { target: 3, presence: 1.5, air: 1, compThr: -4, compRatio: 1, hpf: 15, bass: -1.5 } },
];
// controls: id, label, min, max, step, unit, group, simple?, help
const CTL = [
  { id: 'nr', l: 'Noise removal', min: 0, max: 100, st: 1, u: '%', g: 'Clean', simple: 1, h: 'Removes fan, AC, traffic and hiss behind your voice.' },
  { id: 'gate', l: 'Room & breath cleanup', min: 0, max: 100, st: 1, u: '%', g: 'Clean', simple: 1, h: 'Quiets echo, breaths and room sound between words.' },
  { id: 'hpf', l: 'Rumble cut', min: 20, max: 200, st: 1, u: 'Hz', g: 'Clean', h: 'Cuts wind, desk bumps and low hum.' },
  { id: 'bass', l: 'Bass', min: -6, max: 12, st: 0.5, u: 'dB', g: 'Tone', simple: 1, h: 'Makes the voice fuller and deeper.' },
  { id: 'bassFreq', l: 'Bass focus', min: 60, max: 200, st: 1, u: 'Hz', g: 'Tone', h: 'Lower = deeper rumble, higher = punchier chest.' },
  { id: 'warmth', l: 'Warmth', min: -6, max: 8, st: 0.5, u: 'dB', g: 'Tone', h: 'Body around 230 Hz. More = cosy, less = lean.' },
  { id: 'mud', l: 'Mud cut', min: 0, max: 10, st: 0.5, u: 'dB', g: 'Tone', h: 'Removes the boxy “inside a room” sound.' },
  { id: 'presence', l: 'Clarity', min: -6, max: 10, st: 0.5, u: 'dB', g: 'Tone', simple: 1, h: 'Makes every word clear and up-front.' },
  { id: 'presFreq', l: 'Clarity focus', min: 2000, max: 6000, st: 50, u: 'Hz', g: 'Tone', h: 'Where the clarity boost sits.' },
  { id: 'crisp', l: 'Crisp', min: -6, max: 12, st: 0.5, u: 'dB', g: 'Tone', simple: 1, h: 'The 5–8 kHz bite that makes every word sharp and crisp.' },
  { id: 'air', l: 'Sparkle (air)', min: -6, max: 10, st: 0.5, u: 'dB', g: 'Tone', simple: 1, h: 'The expensive-mic shine on top.' },
  { id: 'deess', l: 'Smooth “S” sounds', min: 0, max: 100, st: 1, u: '%', g: 'Dynamics', simple: 1, h: 'Tames sharp S, SH and T sounds (de-esser).' },
  { id: 'punch', l: 'Punch', min: 0, max: 100, st: 1, u: '%', g: 'Dynamics', simple: 1, macro: 1, h: 'Evens out loud and soft words. More = radio style.' },
  { id: 'compThr', l: 'Compressor threshold', min: -50, max: 0, st: 0.5, u: 'dB', g: 'Dynamics', h: 'Lower = more compression.' },
  { id: 'compRatio', l: 'Compressor ratio', min: 1, max: 12, st: 0.1, u: ':1', g: 'Dynamics', h: 'How hard loud parts are pushed down.' },
  { id: 'compAtk', l: 'Attack', min: 0.5, max: 60, st: 0.5, u: 'ms', g: 'Dynamics', h: 'Slower attack keeps word starts punchy.' },
  { id: 'compRel', l: 'Release', min: 20, max: 600, st: 5, u: 'ms', g: 'Dynamics', h: 'How fast the compressor lets go.' },
  { id: 'sat', l: 'Analog warmth (tube)', min: 0, max: 100, st: 1, u: '%', g: 'Color & space', simple: 1, h: 'Gentle tube saturation for a rich, expensive tone.' },
  { id: 'room', l: 'Studio room', min: 0, max: 100, st: 1, u: '%', g: 'Color & space', h: 'Adds a natural room or vocal reverb.' },
  { id: 'roomSize', l: 'Room size', min: 0, max: 100, st: 1, u: '%', g: 'Color & space', h: 'Small booth → big hall.' },
  { id: 'mono', l: 'Center the voice (mono)', toggle: 1, g: 'Color & space', h: 'Puts the voice in the middle. Best for speech.' },
  { id: 'target', l: '🔊 Volume', min: -24, max: -8, st: 0.5, u: 'LUFS', g: 'Output', top: 1, h: 'Drag right = louder on phone speakers. −12 Reels · −14 YouTube · −16 podcast.' },
  { id: 'ceiling', l: 'Peak ceiling', min: -3, max: -0.1, st: 0.1, u: 'dBTP', g: 'Output', h: 'Max peak level. −1 is safe for all apps.' },
];
const CTLMAP = Object.fromEntries(CTL.map((c) => [c.id, c]));
const CLEAN_KEYS = ['nr', 'gate', 'mono'];
const punchOf = (s) => clamp(((-s.compThr - 10) / 0.3 + ((s.compRatio - 1.5) / 0.06)) / 2, 0, 100);
const applyPunch = (o, p) => { o.compThr = Math.round((-10 - p * 0.3) * 2) / 2; o.compRatio = Math.round((1.5 + p * 0.06) * 10) / 10; };

/* ------------------------------------------------------------------ state */
const S = {
  ctx: null, orig: null, origMono: null, name: '', sr: 48000,
  clean: null, dnKey: '', dn: null, analysis: null, autoPreset: null,
  preset: 'auto', flavors: new Set(), over: {}, mode: 'simple', custom: loadCustom(),
  chain: null, info: null, playing: false, startAt: 0, offset: 0, srcA: null, srcB: null, ab: 'B',
  inLufs: -70, out: null, procPeaks: null, origPeaks: null, masterId: 0, cleanId: 0, busy: 0,
  strength: loadStrength(), eff: null,
  mastered: null, masterFresh: false, srcM: null, ver: 0, cleanPending: false,
};
let settings = { ...BASE };
S.eff = SV.withStrength(settings, S.strength);
// settings = what the sliders show; S.eff = what is actually processed (settings scaled by Strength)
function setSettings(s) { settings = s; S.eff = SV.withStrength(s, S.strength); }
function loadStrength() { try { const v = localStorage.getItem('studiovox.strength'); return v == null ? SV.STRENGTH_PRESET : clamp(+v, 0, 100); } catch { return SV.STRENGTH_PRESET; } }
function saveStrength() { try { localStorage.setItem('studiovox.strength', String(S.strength)); } catch {} }

function loadCustom() { try { return JSON.parse(localStorage.getItem('studiovox.presets') || '[]'); } catch { return []; } }
function saveCustom() { try { localStorage.setItem('studiovox.presets', JSON.stringify(S.custom)); } catch {} }
function presetById(id) {
  if (id === 'auto') return S.autoPreset || PRESETS[0];
  return PRESETS.find((p) => p.id === id) || S.custom.find((p) => p.id === id) || PRESETS[0];
}
function resolve() {
  const p = presetById(S.preset), s = { ...BASE, ...p.s };
  for (const f of FLAVORS) if (S.flavors.has(f.id)) {
    for (const [k, v] of Object.entries(f.d)) s[k] += v;
    if (f.set) Object.assign(s, f.set);
  }
  Object.assign(s, S.over);
  for (const c of CTL) if (!c.toggle && !c.macro && s[c.id] != null) s[c.id] = clamp(s[c.id], c.min, c.max);
  return s;
}

/* ------------------------------------------------------------------ ui helpers */
let toastT;
function toast(msg, err) { const t = $('toast'); t.textContent = msg; t.className = 'toast on' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), err ? 6000 : 3500); }
function busy(on, txt, p) {
  S.busy = Math.max(0, S.busy + (on ? 1 : -1));
  $('busy').classList.toggle('on', S.busy > 0); if (txt) $('busyTxt').textContent = txt;
  $('prog').style.width = p != null && S.busy > 0 ? (p * 100).toFixed(1) + '%' : '0';
}
function setProg(txt, p) { if (S.busy <= 0) return; if (txt) $('busyTxt').textContent = txt; $('prog').style.width = (clamp(p, 0, 1) * 100).toFixed(1) + '%'; }
const fmtT = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); };
function fmtV(c, v) {
  if (c.u === 'dB') return (v > 0 ? '+' : '') + (+v).toFixed(1) + ' dB';
  if (c.u === 'Hz') return v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + ' kHz' : Math.round(v) + ' Hz';
  if (c.u === '%') return Math.round(v) + '%';
  if (c.u === 'ms') return (+v).toFixed(v < 10 ? 1 : 0) + ' ms';
  if (c.u === ':1') return (+v).toFixed(1) + ':1';
  if (c.id === 'target') return (v >= -10.5 ? 'Very loud' : v >= -13 ? 'Loud' : v >= -15 ? 'Normal' : v >= -18 ? 'Soft' : 'Quiet') + ' · ' + (+v).toFixed(1) + ' LUFS';
  return (+v).toFixed(1) + ' ' + c.u;
}
function sizeCanvas(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return { w, h, d };
}

/* ------------------------------------------------------------------ panel rendering */
function renderPresets() {
  const box = $('presets'); box.innerHTML = '';
  const list = [];
  if (S.autoPreset) list.push(S.autoPreset);
  list.push(...PRESETS, ...S.custom);
  for (const p of list) {
    const b = document.createElement('button');
    b.className = 'preset' + (S.preset === p.id ? ' on' : '');
    b.innerHTML = `<div class="e">${p.e}</div><div class="n"></div><div class="s"></div>` + (p.mine ? '<span class="x" title="Delete">×</span>' : '');
    b.querySelector('.n').textContent = p.n; b.querySelector('.s').textContent = p.d;
    b.onclick = (ev) => {
      if (ev.target.classList.contains('x')) { S.custom = S.custom.filter((q) => q.id !== p.id); saveCustom(); if (S.preset === p.id) S.preset = 'auto'; renderPresets(); return; }
      S.preset = p.id; S.over = {}; renderPresets(); onChange(true);
    };
    box.appendChild(b);
  }
}
function renderFlavors() {
  const box = $('flavors'); box.innerHTML = '';
  for (const f of FLAVORS) {
    const b = document.createElement('button');
    b.className = 'chip' + (S.flavors.has(f.id) ? ' on' : ''); b.textContent = f.e + ' ' + f.n;
    b.onclick = () => {
      if (S.flavors.has(f.id)) S.flavors.delete(f.id); else S.flavors.add(f.id);
      for (const k of [...Object.keys(f.d), ...Object.keys(f.set || {})]) delete S.over[k];
      renderFlavors(); onChange(true);
    };
    box.appendChild(b);
  }
}
function ctlEl(c) {
  const d = document.createElement('div'); d.className = 'ctl'; d.dataset.id = c.id;
  if (c.toggle) {
    d.innerHTML = `<label class="tog" style="justify-content:space-between;width:100%"><span style="font-weight:600;color:var(--tx);font-size:13.5px"></span><input type="checkbox"><span class="sw"></span></label><div class="hint"></div>`;
    d.querySelector('span').textContent = c.l; d.querySelector('.hint').textContent = c.h;
    const i = d.querySelector('input'); i.onchange = () => { S.over[c.id] = i.checked; onChange(); };
    return d;
  }
  d.innerHTML = `<div class="ctl-top"><label></label><output></output></div><input type="range"><div class="hint"></div>`;
  d.querySelector('label').textContent = c.l; d.querySelector('.hint').textContent = c.h;
  const i = d.querySelector('input'); i.min = c.min; i.max = c.max; i.step = c.st;
  i.oninput = () => {
    const v = +i.value;
    if (c.macro) { applyPunch(S.over, v); } else S.over[c.id] = v;
    paintCtl(d, c, v); onChange();
  };
  i.ondblclick = () => { if (c.macro) { delete S.over.compThr; delete S.over.compRatio; } else delete S.over[c.id]; onChange(true); };
  return d;
}
function paintCtl(d, c, v) {
  const i = d.querySelector('input');
  if (c.toggle) { i.checked = !!v; return; }
  i.value = v; i.style.setProperty('--p', ((v - c.min) / (c.max - c.min)) * 100 + '%');
  d.querySelector('output').textContent = c.macro ? Math.round(v) + '%' : fmtV(c, v);
  const ch = c.macro ? 'compThr' in S.over || 'compRatio' in S.over : c.id in S.over;
  d.classList.toggle('changed', ch);
}
function renderControls() {
  const box = $('controls'); box.innerHTML = '';
  $('eqBox').classList.toggle('hidden', S.mode !== 'pro');
  $('ctlHead').textContent = S.mode === 'pro' ? 'All controls' : 'Fine tune';
  // Volume lives in the Strength box at the top, in both modes
  const vb = $('volCtl'); vb.innerHTML = ''; for (const c of CTL.filter((c) => c.top)) vb.appendChild(ctlEl(c));
  if (S.mode === 'simple') {
    for (const c of CTL.filter((c) => c.simple)) box.appendChild(ctlEl(c));
  } else {
    const groups = [...new Set(CTL.filter((c) => !c.macro && !c.top).map((c) => c.g))];
    groups.forEach((g, gi) => {
      const det = document.createElement('details'); det.className = 'grp'; det.open = gi < 2;
      det.innerHTML = `<summary>${g}</summary><div class="in"></div>`;
      for (const c of CTL.filter((c) => c.g === g && !c.macro && !c.top)) det.querySelector('.in').appendChild(ctlEl(c));
      box.appendChild(det);
    });
  }
  syncControls();
}
function syncControls() {
  for (const d of document.querySelectorAll('.ctl[data-id]')) {
    const c = CTLMAP[d.dataset.id];
    paintCtl(d, c, c.macro ? punchOf(settings) : settings[c.id]);
  }
  paintStrength();
  drawEQ();
}
/* ------------------------------------------------------------------ Strength (0 original · 70 preset · 100 max) */
function strengthWord(v) {
  return v <= 0 ? 'Your original sound (only the volume changes)' : v < 35 ? 'Light touch, close to your original'
    : v < SV.STRENGTH_PRESET ? 'Softer than the preset' : v === SV.STRENGTH_PRESET ? 'The preset as designed'
    : v < 90 ? 'Stronger: more crisp, more punch' : 'Maximum: extra crisp, sharp and full';
}
function paintStrength() {
  const i = $('strength'), v = S.strength;
  i.value = v; i.style.setProperty('--p', v + '%');
  $('strOut').textContent = Math.round(v) + '%';
  $('strHint').textContent = strengthWord(v);
  $('strCtl').classList.toggle('changed', v !== SV.STRENGTH_PRESET);
}
function setStrength(v) {
  S.strength = clamp(Math.round(+v), 0, 100); saveStrength(); paintStrength(); onChange();
}

/* ------------------------------------------------------------------ settings change pipeline */
let masterT, cleanT;
function onChange() {
  const prev = S.eff; setSettings(resolve());
  syncControls();
  const cleanChanged = CLEAN_KEYS.some((k) => prev[k] !== S.eff[k]);
  if (!S.orig) return;
  S.ver++; S.masterFresh = false; useMastered(false);
  if (cleanChanged) { S.cleanPending = true; clearTimeout(cleanT); cleanT = setTimeout(rebuildClean, 450); }
  updateLive();
  clearTimeout(masterT); masterT = setTimeout(runMaster, 550);
}
let liveSeq = 0;
async function updateLive() {
  if (!S.chain) return;
  const my = ++liveSeq, s = S.eff;
  const info = await SV.chainInfo(S.ctx.sampleRate, s);
  if (my !== liveSeq) return;
  S.info = info; S.chain.update(s, info);
  if (S.nodes) { const dt = (info.latency + (S.limLat || 0)) / S.ctx.sampleRate; S.nodes.dA.delayTime.value = dt; S.nodes.dM.delayTime.value = dt; }
}
/* The Studio side plays the exact mastered audio (same as the download) whenever it is up to date;
   while a slider moves it crossfades to the live chain for instant feedback. */
function useMastered(on, at) {
  if (!S.nodes) return; const t = Math.max(S.ctx.currentTime, at || 0);
  S.nodes.gM.gain.setTargetAtTime(on ? 1 : 0, t, 0.025); S.nodes.gLive.gain.setTargetAtTime(on ? 0 : 1, t, 0.025);
}
function stopMastered() { if (S.srcM) { S.srcM.onended = null; try { S.srcM.stop(); } catch {} S.srcM.disconnect(); S.srcM = null; } }
function startMastered(at) {
  stopMastered();
  if (!S.playing || !S.mastered || !S.masterFresh) return false;
  const loop = $('loop').checked, d = S.orig.duration;
  let off = at - S.startAt; if (loop) off = ((off % d) + d) % d;
  if (off < 0 || off >= S.mastered.duration - 0.01) return false;
  const n = S.ctx.createBufferSource(); n.buffer = S.mastered; n.loop = loop; if (loop) { n.loopStart = 0; n.loopEnd = Math.min(d, S.mastered.duration); }
  n.connect(S.nodes.dM); n.start(at, off); S.srcM = n; return true;
}

/* ------------------------------------------------------------------ audio setup */
function ensureCtx() {
  if (S.ctx) return S.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  S.ctx = new AC({ latencyHint: 'interactive' });
  return S.ctx;
}
async function buildLive() {
  const ctx = S.ctx;
  if (S.chain) { try { S.chain.N.output.disconnect(); } catch {} }
  S.chain = SV.buildChain(ctx, S.eff, true);
  if (!S.nodes) {
    const N = (S.nodes = {});
    N.live = ctx.createGain(); N.lim = ctx.createDynamicsCompressor();
    // attack 0: the compressor's own 6 ms look-ahead catches peaks, so loud settings play back clean
    N.lim.threshold.value = -1.5; N.lim.knee.value = 0; N.lim.ratio.value = 20; N.lim.attack.value = 0; N.lim.release.value = 0.08;
    N.limMk = ctx.createGain(); N.gB = ctx.createGain(); N.gA = ctx.createGain(); N.gA.gain.value = 0;
    N.gLive = ctx.createGain(); N.dM = ctx.createDelay(1); N.gM = ctx.createGain(); N.gM.gain.value = 0; N.dM.connect(N.gM); N.gM.connect(N.gB);
    N.dA = ctx.createDelay(1); N.dA.connect(N.gA);   // keeps the original in sync with the processed path
    N.master = ctx.createGain(); N.an = ctx.createAnalyser(); N.an.fftSize = 4096; N.an.smoothingTimeConstant = 0.8;
    // safety soft-clip at the very end (only touches anything above -0.7 dBFS): scale by 1/2 so overs up to +6 dB fit the curve
    N.sPre = ctx.createGain(); N.sPre.gain.value = 0.5; N.safe = ctx.createWaveShaper(); N.safe.oversample = 'none';
    N.sPost = ctx.createGain(); N.sPost.gain.value = 2;
    const n = 8193, cv = new Float32Array(n), knee = 0.92, room = 0.995 - knee;
    for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 2 - 1) * 2, m = Math.abs(a); cv[i] = (m <= knee ? a : Math.sign(a) * (knee + room * Math.tanh((m - knee) / room))) / 2; }
    N.safe.curve = cv;
    N.live.connect(N.lim); N.lim.connect(N.limMk); N.limMk.connect(N.gLive); N.gLive.connect(N.gB); N.gB.connect(N.master); N.gA.connect(N.master);
    N.master.connect(N.sPre); N.sPre.connect(N.safe); N.safe.connect(N.sPost); N.sPost.connect(N.an); N.an.connect(ctx.destination);
    const li = await SV.dcnInfo(ctx.sampleRate, -1.5, 0, 20); N.limMk.gain.value = 1 / li.makeup; S.limLat = li.latency;
  }
  S.chain.N.output.connect(S.nodes.live);
  await updateLive();
}

/* ------------------------------------------------------------------ loading */
async function loadBlob(blob, name) {
  try {
    ensureCtx(); stop(true);
    busy(true, 'Reading audio…');
    const ab = await blob.arrayBuffer();
    let buf;
    try { buf = await S.ctx.decodeAudioData(ab.slice(0)); }
    catch (e) { throw new Error('This file could not be read. Try MP3, WAV, M4A or an MP4 video.'); }
    if (buf.duration < 0.5) throw new Error('This recording is too short.');
    if (buf.duration > 60 * 30) toast('Long file: processing can take a while.', false);
    S.orig = buf; S.name = name || 'voice'; S.sr = buf.sampleRate;
    S.origMono = SV.toMono(buf); S.dnKey = ''; S.offset = 0; S.out = null; S.procPeaks = null; S.mastered = null; S.masterFresh = false; S.cleanPending = true;
    $('empty').classList.add('hidden'); $('work').classList.remove('hidden'); $('exportbar').classList.remove('hidden');
    $('fname').textContent = S.name;
    $('fmeta').textContent = `${fmtT(buf.duration)} · ${(buf.sampleRate / 1000).toFixed(1)} kHz · ${buf.numberOfChannels === 1 ? 'mono' : 'stereo'}`;
    busy(true, 'Listening to your voice…'); await new Promise((r) => setTimeout(r, 30));
    S.analysis = SV.analyze(S.origMono, S.sr);
    S.autoPreset = makeAuto(S.analysis); S.preset = 'auto'; S.flavors.clear(); S.over = {};
    setSettings(resolve());
    renderPresets(); renderFlavors(); renderControls(); showNotes();
    $('sIn').innerHTML = `${S.analysis.lufs.toFixed(1)}<small>LUFS</small>`; $('sInD').textContent = describeLoud(S.analysis.lufs);
    $('sNz').textContent = S.analysis.snr > 40 ? 'Low' : S.analysis.snr > 25 ? 'Some' : 'High';
    $('sNzD').textContent = `${S.analysis.noiseDb.toFixed(0)} dB floor`;
    S.origPeaks = null; drawWave(); setAB('B', true);
    busy(false); busy(false);
    await buildLive();
    await rebuildClean();
  } catch (e) {
    console.error(e); busy(false); S.busy = 0; $('busy').classList.remove('on');
    toast(e.message || String(e), true);
  }
}
const describeLoud = (l) => (l < -26 ? 'very quiet' : l < -19 ? 'quiet' : l < -12 ? 'good level' : 'loud');

function makeAuto(a) {
  const s = { ...PRESETS[0].s }, notes = [];
  if (a.snr < 15) { s.nr = 78; s.gate = 40; notes.push('Heavy background noise → strong cleanup'); }
  else if (a.snr < 22) { s.nr = 62; s.gate = 35; notes.push('Background noise → removing it'); }
  else if (a.snr < 30) { s.nr = 45; s.gate = 30; notes.push('Light noise → gentle cleanup'); }
  else if (a.snr < 40) { s.nr = 28; s.gate = 22; }
  else { s.nr = 15; s.gate = 15; notes.push('Clean recording → light touch'); }
  if (a.low < -12) { s.bass = 6; s.hpf = 70; notes.push('Thin sound → adding bass body'); }
  else if (a.low < -6) { s.bass = 4.5; notes.push('A bit thin → more bass'); }
  else if (a.low > 3) { s.bass = 1.5; s.hpf = 100; notes.push('Boomy → tightening the low end'); }
  if (a.lowmid > 2) { s.mud = 5; notes.push('Boxy room tone → cutting mud'); }
  if (a.pres < -14) { s.presence = 5.5; notes.push('Muffled → adding clarity'); }
  else if (a.pres < -10) s.presence = 4;
  if (a.air < -32) { s.air = 6; notes.push('Dull top end → adding sparkle'); }
  else if (a.air < -26) s.air = 4.5;
  if (a.sib > -12) { s.deess = 55; notes.push('Harsh “S” sounds → smoothing'); }
  else if (a.sib > -16) s.deess = 42;
  if (a.lufs < -22) notes.push('Quiet recording → making it loud');
  if (!notes.length) notes.push('Balanced voice → studio polish');
  return { id: 'auto', e: '✨', n: 'Auto', d: 'Tuned for this recording.', s, notes };
}
function showNotes() {
  const box = $('notes'); box.innerHTML = '';
  if (S.preset !== 'auto' || !S.autoPreset) return;
  for (const n of S.autoPreset.notes) { const d = document.createElement('div'); d.className = 'note'; d.textContent = '✓ ' + n; box.appendChild(d); }
}

/* ------------------------------------------------------------------ processing */
async function rebuildClean() {
  if (!S.orig) return;
  const my = ++S.cleanId, s = S.eff, sr = S.sr, key = s.nr + '|' + s.mono;
  busy(true, 'Removing background noise…', 0);
  try {
    if (S.dnKey !== key) {
      const src = s.mono || S.orig.numberOfChannels === 1 ? [S.origMono] : [...Array(S.orig.numberOfChannels)].map((_, c) => S.orig.getChannelData(c));
      const out = [];
      for (let c = 0; c < src.length; c++) {
        out.push(await SV.denoise(src[c], sr, s.nr, (p) => { if (my === S.cleanId) setProg('Removing background noise… ' + Math.round(((c + p) / src.length) * 100) + '%', (c + p) / src.length); }));
        if (my !== S.cleanId) return;
      }
      S.dn = out; S.dnKey = key;
    }
    const gated = S.dn.map((c) => SV.expander(c, sr, s.gate));
    const L = SV.lufs(gated, sr), g = dbToLin(clamp(-20 - L, -30, 40));
    const buf = S.ctx.createBuffer(gated.length, gated[0].length, sr);
    gated.forEach((c, i) => { const d = buf.getChannelData(i); for (let j = 0; j < c.length; j++) d[j] = c[j] * g; });
    if (my !== S.cleanId) return;
    const was = S.playing, pos = position();
    S.clean = buf; S.cleanPending = false;
    if (was) { stop(true); S.offset = pos; play(); }
    clearTimeout(masterT); runMaster();
  } catch (e) { console.error(e); toast('Processing error: ' + e.message, true); }
  finally { busy(false); }
}
async function runMaster() {
  if (!S.clean) return;
  const my = ++S.masterId, s = { ...S.eff }, nch = +$('chans').value, ver = S.ver, cleanBuf = S.clean;
  busy(true, 'Mastering…');
  try {
    const r = await SV.renderChain(S.clean, s, S.ctx.sampleRate, nch);
    if (my !== S.masterId) return;
    const pre = SV.lufs(r.chs, r.rate);
    S.nodes.live.gain.setTargetAtTime(dbToLin(clamp(s.target - pre, -30, 40)), S.ctx.currentTime, 0.08);
    const m = SV.master(r.chs, r.rate, s.target, s.ceiling);
    if (my !== S.masterId) return;
    S.out = m;
    const inCh = nch === 2 && S.orig.numberOfChannels === 1 ? [S.origMono, S.origMono] : nch === 1 ? [S.origMono] : [S.orig.getChannelData(0), S.orig.getChannelData(Math.min(1, S.orig.numberOfChannels - 1))];
    S.inLufs = SV.lufs(inCh, S.sr);
    $('sIn').innerHTML = `${S.inLufs.toFixed(1)}<small>LUFS</small>`; $('sInD').textContent = describeLoud(S.inLufs);
    $('sOut').innerHTML = `${m.lufs.toFixed(1)}<small>LUFS</small>`; { const dd = m.lufs - S.inLufs; $('sOutD').textContent = Math.abs(dd) < 0.5 ? 'same volume as original' : `${Math.abs(dd).toFixed(1)} dB ${dd > 0 ? 'louder' : 'quieter'} than original`; }
    $('sPk').innerHTML = `${m.truePeak.toFixed(1)}<small>dBTP</small>`;
    S.procPeaks = peaksOf(r.chs[0], S.clean.length * (r.rate / S.sr));
    if (ver === S.ver && cleanBuf === S.clean && !S.cleanPending) {
      const mb = S.ctx.createBuffer(r.chs.length, r.chs[0].length, r.rate); r.chs.forEach((c, i) => mb.copyToChannel(c, i));
      S.mastered = mb; S.masterFresh = true;
      if (S.playing) { const at = S.ctx.currentTime + 0.06; if (startMastered(at)) useMastered(true, at); }
    }
    setAB(S.ab, true); drawWave();
  } catch (e) { console.error(e); toast('Mastering error: ' + e.message, true); }
  finally { busy(false); }
}

/* ------------------------------------------------------------------ transport */
function position() {
  if (!S.playing) return S.offset;
  const d = S.orig.duration; let p = S.ctx.currentTime - S.startAt;
  if ($('loop').checked) p = ((p % d) + d) % d;
  return Math.min(p, d);
}
function play() {
  if (!S.clean || S.playing) return;
  const ctx = S.ctx; ctx.resume();
  if (S.offset >= S.orig.duration - 0.05) S.offset = 0;
  const loop = $('loop').checked, t = ctx.currentTime + 0.04;
  const mk = (buf, dest) => { const n = ctx.createBufferSource(); n.buffer = buf; n.loop = loop; n.connect(dest); n.start(t, S.offset); return n; };
  S.srcB = mk(S.clean, S.chain.N.input); S.srcA = mk(S.orig, S.nodes.dA);
  S.startAt = t - S.offset; S.playing = true;
  useMastered(startMastered(t), t);
  S.srcB.onended = () => { if (S.playing && !loop) { stop(true); S.offset = 0; } };
  setPlayIcon();
}
function stop(keep) {
  if (!S.playing) return;
  const p = position(); S.playing = false;
  for (const n of [S.srcA, S.srcB]) if (n) { n.onended = null; try { n.stop(); } catch {} n.disconnect(); }
  stopMastered();
  S.srcA = S.srcB = null; if (keep) S.offset = p; setPlayIcon();
}
function seek(t) { const was = S.playing; stop(true); S.offset = clamp(t, 0, S.orig.duration); if (was) play(); }
function setPlayIcon() {
  $('playIco').innerHTML = S.playing ? '<rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/>'
    : '<path d="M8 5.5v13a1 1 0 001.5.86l10.2-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z"/>';
}
function setAB(v, quiet) {
  S.ab = v;
  const ab = $('ab'); ab.classList.toggle('studio', v === 'B');
  ab.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  const on = ab.querySelector('button.on'), pill = $('abPill');
  pill.style.left = on.offsetLeft + 'px'; pill.style.width = on.offsetWidth + 'px';
  if (!S.nodes) return;
  const t = S.ctx.currentTime;
  const matchDb = $('match').checked && S.out ? clamp(S.out.lufs - S.inLufs, -30, 40) : 0;
  S.nodes.gA.gain.setTargetAtTime(v === 'A' ? dbToLin(matchDb) : 0, t, 0.012);
  S.nodes.gB.gain.setTargetAtTime(v === 'B' ? 1 : 0, t, 0.012);
}

/* ------------------------------------------------------------------ drawing */
function peaksOf(x, lenRef) {
  const W = 1600, out = new Float32Array(W * 2), n = Math.min(x.length, Math.round(lenRef || x.length));
  for (let i = 0; i < W; i++) {
    const a = Math.floor((i * n) / W), b = Math.max(a + 1, Math.floor(((i + 1) * n) / W));
    let mn = 0, mx = 0; for (let j = a; j < b && j < x.length; j++) { const v = x[j]; if (v < mn) mn = v; if (v > mx) mx = v; }
    out[2 * i] = mn; out[2 * i + 1] = mx;
  }
  return out;
}
function drawWave() {
  const cv = $('wave'); if (!S.orig) return;
  const { w, h } = sizeCanvas(cv), g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!S.origPeaks) S.origPeaks = peaksOf(S.origMono);
  const mid = h / 2;
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
  const paint = (pk, style) => {
    g.fillStyle = style; g.beginPath();
    const W = pk.length / 2;
    for (let x = 0; x < w; x++) { const i = Math.floor((x / w) * W); const y1 = mid - pk[2 * i + 1] * mid * 0.95, y2 = mid - pk[2 * i] * mid * 0.95; g.rect(x, y1, 1, Math.max(1, y2 - y1)); }
    g.fill();
  };
  if (S.procPeaks) { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ffc35c'); gr.addColorStop(0.55, '#ff8a3d'); gr.addColorStop(1, '#ff5e7e'); paint(S.procPeaks, gr); }
  paint(S.origPeaks, 'rgba(120,128,148,.85)');
}
let raf;
function frame() {
  raf = requestAnimationFrame(frame);
  if (!S.orig) return;
  const p = position(), d = S.orig.duration;
  $('time').textContent = fmtT(p) + ' / ' + fmtT(d);
  const hc = $('head'), { w, h } = sizeCanvas(hc), g = hc.getContext('2d');
  g.clearRect(0, 0, w, h);
  const x = (p / d) * w;
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, x, h);
  g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, h);
  if (hoverX != null) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(hoverX * w - 0.5, 0, 1, h); }
  drawSpec();
}
let specBuf;
function drawSpec() {
  const cv = $('spec'), { w, h } = sizeCanvas(cv), g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  const an = S.nodes && S.nodes.an; if (!an) return;
  if (!specBuf || specBuf.length !== an.frequencyBinCount) specBuf = new Float32Array(an.frequencyBinCount);
  an.getFloatFrequencyData(specBuf);
  const sr = S.ctx.sampleRate, f0 = 30, f1 = 18000, lg = Math.log(f1 / f0);
  g.font = `${Math.round(h * 0.09)}px Inter,Segoe UI,sans-serif`; g.fillStyle = 'rgba(255,255,255,.22)';
  for (const f of [100, 1000, 10000]) { const x = (Math.log(f / f0) / lg) * w; g.fillRect(x, 0, 1, h); g.fillText(f >= 1000 ? f / 1000 + 'k' : f, x + 4, h - 6); }
  if (!S.playing) {
    g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.38)'; g.font = `600 ${Math.round(h * 0.12)}px Inter,Segoe UI,sans-serif`;
    g.fillText('Press ▶ play to see your voice’s live sound spectrum', w / 2, h / 2); g.textAlign = 'left';
    return;
  }
  g.beginPath(); g.moveTo(0, h);
  const N = an.fftSize;
  for (let x = 0; x <= w; x += 2) {
    const f = f0 * Math.exp((x / w) * lg), k = Math.min(specBuf.length - 1, Math.round((f * N) / sr));
    const db = specBuf[k] === -Infinity ? -140 : specBuf[k] + 4.5 * Math.log2(f / 1000);
    const y = h - clamp((db + 105) / 90, 0, 1) * h;
    g.lineTo(x, y);
  }
  g.lineTo(w, h); g.closePath();
  const gr = g.createLinearGradient(0, 0, 0, h);
  if (S.ab === 'B') { gr.addColorStop(0, 'rgba(255,138,61,.75)'); gr.addColorStop(1, 'rgba(255,94,126,.05)'); }
  else { gr.addColorStop(0, 'rgba(150,158,178,.6)'); gr.addColorStop(1, 'rgba(150,158,178,.04)'); }
  g.fillStyle = gr; g.fill();
}
let eqCtx, eqNodes;
function drawEQ() {
  if (S.mode !== 'pro') return;
  const cv = $('eq'), { w, h, d } = sizeCanvas(cv), g = cv.getContext('2d'), s = S.eff;
  if (!eqCtx) {
    eqCtx = new OfflineAudioContext(1, 128, 48000);
    const mk = (t, q) => { const n = eqCtx.createBiquadFilter(); n.type = t; if (q) n.Q.value = q; return n; };
    eqNodes = { hp1: mk('highpass', 0.5412), hp2: mk('highpass', 1.3066), bass: mk('lowshelf'), warm: mk('peaking', 0.9), mud: mk('peaking', 1.3), pres: mk('peaking', 0.85), crisp: mk('peaking', 0.9), air: mk('highshelf') };
  }
  const E = eqNodes;
  E.hp1.frequency.value = E.hp2.frequency.value = s.hpf; E.bass.frequency.value = s.bassFreq; E.bass.gain.value = s.bass;
  E.warm.frequency.value = 230; E.warm.gain.value = s.warmth; E.mud.frequency.value = 380; E.mud.gain.value = -s.mud;
  E.pres.frequency.value = s.presFreq; E.pres.gain.value = s.presence; E.air.frequency.value = 10500; E.air.gain.value = s.air;
  E.crisp.frequency.value = 6200; E.crisp.gain.value = s.crisp;
  const n = 220, fr = new Float32Array(n), mag = new Float32Array(n), ph = new Float32Array(n), tot = new Float32Array(n);
  for (let i = 0; i < n; i++) fr[i] = 20 * Math.pow(1000, i / (n - 1));
  for (const k in E) { E[k].getFrequencyResponse(fr, mag, ph); for (let i = 0; i < n; i++) tot[i] += 20 * Math.log10(Math.max(1e-6, mag[i])); }
  g.clearRect(0, 0, w, h);
  const yOf = (db) => h / 2 - (clamp(db, -18, 18) / 18) * (h / 2 - 8 * d);
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = d;
  for (const db of [-12, -6, 0, 6, 12]) { g.beginPath(); g.moveTo(0, yOf(db)); g.lineTo(w, yOf(db)); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.25)'; g.font = `${10 * d}px Inter,Segoe UI,sans-serif`;
  for (const f of [100, 1000, 10000]) { const x = (Math.log(f / 20) / Math.log(1000)) * w; g.fillRect(x, 0, d, h); g.fillText(f >= 1000 ? f / 1000 + 'k' : f, x + 3 * d, h - 4 * d); }
  g.beginPath();
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * w, y = yOf(tot[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.strokeStyle = '#ffb547'; g.lineWidth = 2.2 * d; g.stroke();
  g.lineTo(w, h / 2); g.lineTo(0, h / 2); g.closePath(); g.fillStyle = 'rgba(255,181,71,.12)'; g.fill();
}

/* ------------------------------------------------------------------ export */
// When the app runs as a Claude page, files are handed over through its downloads capability.
const downloadsNS = (window.claude && typeof window.claude.use === 'function')
  ? Promise.race([window.claude.use('downloads').catch(() => null), new Promise((r) => setTimeout(() => r(null), 12000))])
  : Promise.resolve(null);
// one-file ZIP (stored, no compression: audio does not shrink anyway)
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
async function zipOne(name, blob) {
  const data = new Uint8Array(await blob.arrayBuffer()), nm = new TextEncoder().encode(name);
  let crc = 0xffffffff; for (let i = 0; i < data.length; i++) crc = CRC_T[(crc ^ data[i]) & 255] ^ (crc >>> 8); crc = (crc ^ 0xffffffff) >>> 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
  const loc = new DataView(new ArrayBuffer(30)), cen = new DataView(new ArrayBuffer(46)), end = new DataView(new ArrayBuffer(22));
  [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, dt, 2], [12, dd, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, nm.length, 2], [28, 0, 2]]
    .forEach(([o, v, n]) => (n === 4 ? loc.setUint32(o, v, true) : loc.setUint16(o, v, true)));
  [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, dt, 2], [14, dd, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, 0, 4]]
    .forEach(([o, v, n]) => (n === 4 ? cen.setUint32(o, v, true) : cen.setUint16(o, v, true)));
  const cdOff = 30 + nm.length + data.length, cdLen = 46 + nm.length;
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, 1, 2], [10, 1, 2], [12, cdLen, 4], [16, cdOff, 4], [20, 0, 2]]
    .forEach(([o, v, n]) => (n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true)));
  return new Blob([loc.buffer, nm, data, cen.buffer, nm, end.buffer], { type: 'application/zip' });
}
async function doExport() {
  if (!S.clean) return;
  const btn = $('dlBtn'), bar = $('dlBar'), txt = $('dlTxt');
  if (btn.disabled) return;
  btn.disabled = true;
  const step = (t, p) => { txt.textContent = t; bar.style.width = (p * 100).toFixed(0) + '%'; };
  try {
    const fmt = $('fmt').value, rate = +$('rate').value, nch = +$('chans').value, s = { ...S.eff };
    step('Rendering studio sound…', 0.1);
    const r = await SV.renderChain(S.clean, s, rate, nch);
    step('Mastering loudness…', 0.45); await new Promise((q) => setTimeout(q, 20));
    const m = SV.master(r.chs, rate, s.target, s.ceiling);
    let blob, ext;
    if (fmt.startsWith('mp3')) {
      const kb = +fmt.split('_')[1];
      blob = await SV.encodeMP3(r.chs, rate, kb, (p) => step('Encoding MP3…', 0.55 + p * 0.4)); ext = 'mp3';
    } else {
      step('Writing WAV…', 0.7); await new Promise((q) => setTimeout(q, 20));
      blob = SV.encodeWAV(r.chs, rate, fmt === 'wav16' ? '16' : fmt === 'wav24' ? '24' : '32f'); ext = 'wav';
    }
    step('Done ✓', 1);
    const base = S.name.replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').trim() || 'voice';
    const fname = `${base}_studio.${ext}`;
    const dl = await downloadsNS;
    let saved = fname;
    if (dl) {
      // inside the Claude page viewer: audio types are not on its save list, so the file travels in a .zip
      step('Packing download…', 1);
      saved = `${base}_studio_${ext}.zip`;
      try { await dl.save({ filename: saved, data: await zipOne(fname, blob) }); }
      catch (err) {
        const c = err && err.code;
        if (c === 'declined') { toast('Download cancelled.'); return; }
        if (c === 'rate_limited') { toast('A save box is already open. Try again in a moment.', true); return; }
        if (c === 'host_unavailable') { toast('This app cannot save files here. Open it in a browser or on a computer.', true); return; }
        throw new Error((err && err.message) || 'saving is not available here');
      }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    toast(`Downloaded ✓  ${m.lufs.toFixed(1)} LUFS · peak ${m.truePeak.toFixed(1)} dBTP · ${(blob.size / 1048576).toFixed(1)} MB`);
    window.__lastExport = { lufs: m.lufs, truePeak: m.truePeak, size: blob.size, name: saved };
  } catch (e) { console.error(e); toast('Export failed: ' + e.message, true); }
  finally { setTimeout(() => { btn.disabled = false; step('⬇ Download studio voice', 0); }, 1200); }
}

/* ------------------------------------------------------------------ recording */
let rec, recChunks, recT0, recTimer;
async function toggleRec() {
  const b = $('recBtn');
  if (rec && rec.state === 'recording') { rec.stop(); return; }
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    recChunks = []; rec = new MediaRecorder(st);
    rec.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
    rec.onstop = () => {
      st.getTracks().forEach((t) => t.stop()); clearInterval(recTimer); b.classList.remove('on'); $('recTxt').textContent = 'Record with mic';
      loadBlob(new Blob(recChunks, { type: rec.mimeType }), 'my recording');
    };
    rec.start(); recT0 = Date.now(); b.classList.add('on');
    recTimer = setInterval(() => ($('recTxt').textContent = 'Stop · ' + fmtT((Date.now() - recT0) / 1000)), 250);
  } catch (e) { toast('The microphone is blocked here. Record on your phone’s voice recorder, then upload the file.', true); }
}

/* ------------------------------------------------------------------ wiring */
let hoverX = null;
function wire() {
  const pick = (f) => f && loadBlob(f, f.name);
  $('file').onchange = (e) => pick(e.target.files[0]);
  $('file2').onchange = (e) => pick(e.target.files[0]);
  const dz = $('drop');
  ['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, () => dz.classList.remove('over')));
  dz.addEventListener('drop', (e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]); });
  $('recBtn').onclick = toggleRec;
  $('playBtn').onclick = () => (S.playing ? stop(true) : play());
  $('ab').querySelectorAll('button').forEach((b) => (b.onclick = () => setAB(b.dataset.v)));
  $('match').onchange = () => setAB(S.ab);
  $('loop').onchange = () => { if (S.playing) { const p = position(); stop(true); S.offset = p; play(); } };
  const ww = $('waveWrap');
  const tAt = (e) => { const r = ww.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  ww.addEventListener('pointerdown', (e) => { if (S.orig) seek(tAt(e) * S.orig.duration); });
  ww.addEventListener('pointermove', (e) => { hoverX = tAt(e); if (S.orig) $('hoverT').textContent = fmtT(hoverX * S.orig.duration); });
  ww.addEventListener('pointerleave', () => { hoverX = null; $('hoverT').textContent = ''; });
  $('magicBtn').onclick = () => { if (!S.autoPreset) return; S.preset = 'auto'; S.flavors.clear(); S.over = {}; renderPresets(); renderFlavors(); showNotes(); onChange(true); toast('✨ Tuned for your voice'); };
  $('resetBtn').onclick = () => { S.over = {}; S.flavors.clear(); S.strength = SV.STRENGTH_PRESET; saveStrength(); renderFlavors(); onChange(true); toast('Reset to preset'); };
  $('strength').oninput = (e) => setStrength(e.target.value);
  $('strength').ondblclick = () => setStrength(SV.STRENGTH_PRESET);
  $('fmt').onchange = () => { const r = $('fmt').selectedOptions[0].dataset.rate; if (r) $('rate').value = r; };
  $('saveBtn').onclick = () => { $('saveName').value = ''; $('saveDlg').showModal(); setTimeout(() => $('saveName').focus(), 50); };
  $('saveOk').onclick = () => {
    const n = $('saveName').value.trim() || 'My preset';
    const s = { ...settings }; const p = { id: 'my_' + Date.now(), e: '★', n, d: 'My saved sound', s, mine: 1 };
    S.custom.push(p); saveCustom(); S.preset = p.id; S.over = {}; S.flavors.clear(); renderPresets(); renderFlavors(); onChange(true);
    $('saveDlg').close(); toast('Saved “' + n + '”');
  };
  $('saveName').onkeydown = (e) => { if (e.key === 'Enter') $('saveOk').click(); };
  $('helpBtn').onclick = () => $('help').showModal();
  $('modeSeg').querySelectorAll('button').forEach((b) => (b.onclick = () => {
    S.mode = b.dataset.m; $('modeSeg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); renderControls();
  }));
  $('chans').onchange = () => { S.ver++; S.masterFresh = false; useMastered(false); clearTimeout(masterT); masterT = setTimeout(runMaster, 100); };
  $('dlBtn').onclick = doExport;
  document.addEventListener('keydown', (e) => {
    if (!S.orig || (e.target.tagName === 'INPUT' && e.target.type === 'text') || e.target.tagName === 'SELECT') return;
    if (e.target.tagName === 'INPUT' && e.target.type === 'range' && e.key.startsWith('Arrow')) return;
    if (e.code === 'Space') { e.preventDefault(); S.playing ? stop(true) : play(); }
    else if (e.key === 'b' || e.key === 'B') setAB(S.ab === 'A' ? 'B' : 'A');
    else if (e.key === 'ArrowRight') seek(position() + 5);
    else if (e.key === 'ArrowLeft') seek(position() - 5);
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { drawWave(); drawEQ(); setAB(S.ab, true); }, 120); });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
  renderPresets(); renderFlavors(); renderControls();
  frame();
  // ?src=url loads a file directly (handy for testing / sharing a sample)
  const src = new URLSearchParams(location.search).get('src');
  if (src) fetch(src).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then((b) => loadBlob(b, src.split('/').pop())).catch((e) => toast('Could not load ' + src + ': ' + e.message, true));
}
window.StudioVox = { S, get settings() { return settings; }, setAB, play, stop, doExport, runMaster, setStrength };
wire();
})();
