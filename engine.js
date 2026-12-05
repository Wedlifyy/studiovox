/* StudioVox audio engine: noise removal, cleanup, studio chain, loudness mastering, encoders.
   Runs fully in the browser (Web Audio + plain JS). No uploads anywhere. */
'use strict';
(function () {
const SV = (window.SV = {});
const dbToLin = (SV.dbToLin = (d) => Math.pow(10, d / 20));
const linToDb = (SV.linToDb = (l) => 20 * Math.log10(Math.max(l, 1e-12)));
const clamp = (SV.clamp = (x, a, b) => Math.max(a, Math.min(b, x)));
const tick = () => new Promise((r) => setTimeout(r, 0));

/* ------------------------------------------------------------------ FFT (radix-2, in place) */
class FFT {
  constructor(n) {
    this.n = n; const lv = Math.round(Math.log2(n));
    this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = Math.sin((2 * Math.PI * i) / n); }
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let r = 0, x = i; for (let j = 0; j < lv; j++) { r = (r << 1) | (x & 1); x >>>= 1; } this.rev[i] = r; }
  }
  run(re, im, inverse) {
    const n = this.n, rev = this.rev, C = this.cos, S = this.sin, sg = inverse ? 1 : -1;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const c = C[k], s = sg * S[k], l = j + half;
          const tr = re[l] * c - im[l] * s, ti = re[l] * s + im[l] * c;
          re[l] = re[j] - tr; im[l] = im[j] - ti; re[j] += tr; im[j] += ti;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
}
SV.FFT = FFT;
const hann = (n) => { const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); return w; };

/* ------------------------------------------------------------------ helpers */
SV.toMono = function (buf) {
  const n = buf.length, ch = buf.numberOfChannels, out = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] / ch; }
  return out;
};
// short-window RMS levels in dB (non-silent windows only), sorted ascending
SV.levelStats = function (x, sr, winMs = 50) {
  const w = Math.max(64, Math.round((sr * winMs) / 1000)), out = [];
  for (let i = 0; i + w <= x.length; i += w) {
    let s = 0; for (let j = i; j < i + w; j++) s += x[j] * x[j];
    const r = Math.sqrt(s / w); if (r > 1e-6) out.push(linToDb(r));
  }
  out.sort((a, b) => a - b);
  const q = (p) => (out.length ? out[Math.min(out.length - 1, Math.floor(p * out.length))] : -120);
  return { q, n: out.length };
};

/* ------------------------------------------------------------------ analysis (for Magic Auto) */
SV.analyze = function (mono, sr) {
  const st = SV.levelStats(mono, sr, 50);
  const noise = st.q(0.1), speech = st.q(0.9);
  let peak = 0; for (let i = 0; i < mono.length; i++) { const a = Math.abs(mono[i]); if (a > peak) peak = a; }
  // average spectrum of loud frames
  const N = 2048, fft = new FFT(N), win = hann(N), B = N / 2, pow = new Float64Array(B);
  const thr = dbToLin(st.q(0.6)); let used = 0;
  const hop = Math.max(N, Math.floor(mono.length / 400));
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = 0; s + N <= mono.length; s += hop) {
    let e = 0; for (let i = 0; i < N; i++) e += mono[s + i] * mono[s + i];
    if (Math.sqrt(e / N) < thr) continue;
    for (let i = 0; i < N; i++) { re[i] = mono[s + i] * win[i]; im[i] = 0; }
    fft.run(re, im, false);
    for (let k = 0; k < B; k++) pow[k] += re[k] * re[k] + im[k] * im[k];
    used++;
  }
  const band = (f0, f1) => { let s = 0; const k0 = Math.max(1, Math.floor((f0 * N) / sr)), k1 = Math.min(B - 1, Math.ceil((f1 * N) / sr)); for (let k = k0; k <= k1; k++) s += pow[k]; return s / Math.max(1, k1 - k0 + 1); };
  const mid = band(300, 3000) + 1e-30;
  const rel = (f0, f1) => 10 * Math.log10((band(f0, f1) + 1e-30) / mid);
  return {
    noiseDb: noise, speechDb: speech, snr: speech - noise, peakDb: linToDb(peak), framesUsed: used,
    low: rel(70, 220), lowmid: rel(220, 500), pres: rel(2000, 5000), sib: rel(5000, 9000), air: rel(9000, Math.min(14000, sr / 2 - 500)),
    lufs: SV.lufs([mono], sr),
  };
};

/* ------------------------------------------------------------------ spectral noise reduction */
SV.denoise = async function (x, sr, strengthPct, onProg) {
  const strength = clamp(strengthPct / 100, 0, 1);
  if (strength <= 0) return Float32Array.from(x);
  const N = sr > 32000 ? 2048 : 1024, H = N / 4, B = N / 2;
  const win = hann(N), fft = new FFT(N);
  const pad = N, L = x.length + 2 * pad, xin = new Float32Array(L); xin.set(x, pad);
  const out = new Float32Array(L);
  const nF = Math.floor((L - N) / H) + 1;
  const re = new Float64Array(N), im = new Float64Array(N);
  // 1) frame energies -> quietest 10% non-silent frames make the noise print
  const en = new Float64Array(nF);
  for (let f = 0; f < nF; f++) { let s = 0; const o = f * H; for (let i = 0; i < N; i += 2) { const v = xin[o + i]; s += v * v; } en[f] = s; }
  const idx = []; for (let f = 0; f < nF; f++) if (en[f] > 1e-10) idx.push(f);
  if (idx.length < 20) return Float32Array.from(x);
  idx.sort((a, b) => en[a] - en[b]);
  const take = idx.slice(0, Math.max(8, Math.floor(idx.length * 0.1)));
  const noise = new Float64Array(B + 1);
  for (const f of take) {
    const o = f * H; for (let i = 0; i < N; i++) { re[i] = xin[o + i] * win[i]; im[i] = 0; }
    fft.run(re, im, false);
    for (let k = 0; k <= B; k++) noise[k] += re[k] * re[k] + im[k] * im[k];
  }
  for (let k = 0; k <= B; k++) noise[k] /= take.length;
  const ns = Float64Array.from(noise); for (let k = 1; k < B; k++) ns[k] = 0.25 * noise[k - 1] + 0.5 * noise[k] + 0.25 * noise[k + 1];
  // 2) gain per bin (power subtraction), smoothed in time and frequency
  const over = 1.3 + 2.4 * strength, floorP = Math.pow(dbToLin(-(8 + 24 * strength)), 2);
  const gPrev = new Float64Array(B + 1).fill(1), g = new Float64Array(B + 1), gs = new Float64Array(B + 1);
  for (let f = 0; f < nF; f++) {
    const o = f * H;
    for (let i = 0; i < N; i++) { re[i] = xin[o + i] * win[i]; im[i] = 0; }
    fft.run(re, im, false);
    for (let k = 0; k <= B; k++) {
      const p = re[k] * re[k] + im[k] * im[k] + 1e-24;
      let gk = Math.sqrt(Math.max(floorP, 1 - (over * ns[k]) / p));
      if (gk < gPrev[k]) gk = gPrev[k] * 0.5 + gk * 0.5;   // close slowly -> no "musical noise"
      g[k] = gk;
    }
    gs[0] = g[0]; gs[B] = g[B];
    for (let k = 1; k < B; k++) gs[k] = 0.25 * g[k - 1] + 0.5 * g[k] + 0.25 * g[k + 1];
    for (let k = 0; k <= B; k++) {
      gPrev[k] = gs[k];
      re[k] *= gs[k]; im[k] *= gs[k];
      if (k > 0 && k < B) { re[N - k] *= gs[k]; im[N - k] *= gs[k]; }
    }
    fft.run(re, im, true);
    for (let i = 0; i < N; i++) out[o + i] += re[i] * win[i];
    if (onProg && (f & 255) === 0) { onProg(f / nF); await tick(); }
  }
  const res = new Float32Array(x.length), k = 1 / 1.5;
  for (let i = 0; i < x.length; i++) res[i] = out[pad + i] * k;
  return res;
};

/* ------------------------------------------------------------------ downward expander (room/breath cleanup) */
SV.expander = function (x, sr, amountPct) {
  const amt = clamp(amountPct / 100, 0, 1);
  if (amt <= 0) return x;
  const st = SV.levelStats(x, sr, 20);
  const floorDb = st.q(0.1), speech = st.q(0.9);
  // threshold sits between the room floor and the speech: opens on words, closes in pauses
  const thr = floorDb + Math.max(6, (speech - floorDb) * 0.4);
  const range = 4 + 22 * amt, ratio = 2 + 2 * amt;
  const y = new Float32Array(x.length);
  // RMS detector (5 ms) to match the 20 ms RMS stats, 4 ms look-ahead so word onsets are never clipped
  const aEnv = 1 - Math.exp(-1 / (0.005 * sr)), la = Math.round(0.004 * sr);
  const aOpen = 1 - Math.exp(-1 / (0.002 * sr)), aClose = 1 - Math.exp(-1 / (0.12 * sr));
  const hold = Math.round(0.08 * sr);
  let ms = 0, gDb = 0, h = 0;
  for (let i = 0; i < x.length + la; i++) {
    const v = i < x.length ? x[i] : 0;
    ms += (v * v - ms) * aEnv;
    const e = 10 * Math.log10(ms + 1e-20);
    const t = e >= thr ? 0 : Math.max(-range, (e - thr) * (ratio - 1));
    if (t >= gDb) { gDb += (t - gDb) * aOpen; h = hold; }
    else if (h > 0) h--;
    else gDb += (t - gDb) * aClose;
    const k = i - la;
    if (k >= 0) y[k] = x[k] * dbToLin(gDb);
  }
  return y;
};

/* ------------------------------------------------------------------ loudness (ITU-R BS.1770-4 / EBU R128) */
function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
function kWeight(x, sr) {
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr); const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const s1 = biquad(x, (Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan((Math.PI * f0) / sr); a0 = 1 + K / Q + K * K;
  return biquad(s1, 1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
}
SV.lufs = function (chs, sr) {
  const blk = Math.round(0.4 * sr), stp = Math.round(0.1 * sr), n = chs[0].length;
  if (n < blk) return -70;
  const pre = chs.map((c) => { const k = kWeight(c, sr), p = new Float64Array(n + 1); for (let i = 0; i < n; i++) p[i + 1] = p[i] + k[i] * k[i]; return p; });
  const ms = [];
  for (let s = 0; s + blk <= n; s += stp) { let z = 0; for (const p of pre) z += (p[s + blk] - p[s]) / blk; ms.push(z); }
  const L = (z) => -0.691 + 10 * Math.log10(z + 1e-30);
  const g1 = ms.filter((z) => L(z) > -70);
  if (!g1.length) return -70;
  const rel = L(g1.reduce((a, b) => a + b, 0) / g1.length) - 10;
  const g2 = g1.filter((z) => L(z) > rel);
  return L(g2.reduce((a, b) => a + b, 0) / g2.length);
};
// 4x Catmull-Rom true-peak estimate
SV.truePeak = function (chs) {
  let pk = 0;
  for (const x of chs) {
    for (let i = 1; i < x.length - 2; i++) {
      const p0 = x[i - 1], p1 = x[i], p2 = x[i + 1], p3 = x[i + 2];
      if (Math.abs(p1) > pk) pk = Math.abs(p1);
      for (let t = 0.25; t < 1; t += 0.25) {
        const t2 = t * t, t3 = t2 * t;
        const v = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        const a = Math.abs(v); if (a > pk) pk = a;
      }
    }
  }
  return linToDb(pk);
};
// look-ahead brick-wall limiter (offline): smooth gain never above ceiling/|x|
SV.limit = function (chs, sr, ceilDb) {
  const c = dbToLin(ceilDb), n = chs[0].length, la = Math.max(8, Math.round(0.005 * sr));
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) { let p = 0; for (const x of chs) { const a = Math.abs(x[i]); if (a > p) p = a; } req[i] = p > c ? c / p : 1; }
  // future-window minimum (monotonic deque)
  const h = new Float32Array(n), dq = new Int32Array(n + la + 1); let head = 0, tail = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const end = Math.min(n - 1, i + la);
    while (j <= end) { while (tail > head && req[dq[tail - 1]] >= req[j]) tail--; dq[tail++] = j; j++; }
    while (dq[head] < i) head++;
    h[i] = req[dq[head]];
  }
  // box-average over the last la samples (ramps down ahead of peaks), then slow release
  const rel = 1 - Math.exp(-1 / (0.08 * sr)); let acc = 0, g = 1;
  for (let i = 0; i < n; i++) {
    acc += h[i]; if (i >= la) acc -= h[i - la];
    const avg = acc / Math.min(i + 1, la);
    const tgt = Math.min(avg, h[i]);
    g = tgt < g ? tgt : g + (tgt - g) * rel;
    for (const x of chs) x[i] *= g;
  }
};
SV.master = function (chs, sr, target, ceiling) {
  // Find the gain that lands on the target AFTER limiting (peaky voices lose loudness in the limiter):
  // each try = original x gain -> limiter -> measure; secant steps between tries, at most 7.
  const src = chs.map((x) => Float32Array.from(x)), L0 = SV.lufs(src, sr);
  const tryGain = (gDb) => {
    const g = dbToLin(gDb), out = src.map((x) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * g; return y; });
    SV.limit(out, sr, ceiling - 0.35);
    return { gDb, out, L: SV.lufs(out, sr) };
  };
  const g0 = clamp(target - L0, -40, 40), lo = g0 - 6, hi = g0 + 18;
  let a = tryGain(g0), best = a;
  if (Math.abs(a.L - target) > 0.2) {
    let b = tryGain(clamp(g0 + (target - a.L) * 1.5, lo, hi));
    for (let k = 0; k < 6; k++) {
      if (Math.abs(b.L - target) < Math.abs(best.L - target)) best = b;
      if (Math.abs(b.L - target) <= 0.2) break;
      const slope = (b.L - a.L) / (b.gDb - a.gDb || 1e-9);
      const next = clamp(b.gDb + (target - b.L) / (slope > 0.05 ? slope : 0.3), lo, hi);
      if (Math.abs(next - b.gDb) < 0.01) break;
      a = b; b = tryGain(next);
    }
    if (Math.abs(b.L - target) < Math.abs(best.L - target)) best = b;
  }
  best.out.forEach((y, c) => chs[c].set(y));
  let L = best.L;
  let tp = SV.truePeak(chs);
  if (tp > ceiling) { const g = dbToLin(ceiling - tp - 0.02); for (const x of chs) for (let i = 0; i < x.length; i++) x[i] *= g; tp = SV.truePeak(chs); L = SV.lufs(chs, sr); }
  return { lufs: L, truePeak: tp };
};

/* ------------------------------------------------------------------ Web Audio compressor facts (latency + auto makeup) */
const dcnCache = new Map();
SV.dcnInfo = async function (rate, thr = -24, knee = 6, ratio = 3) {
  const key = [rate, thr.toFixed(2), knee, ratio.toFixed(3)].join('|');
  if (dcnCache.has(key)) return dcnCache.get(key);
  // Steady low-level noise (-80 dBFS, far below any threshold): after the start-up ramp the node is
  // a pure delay x makeup gain, so cross-correlation gives the latency and the RMS ratio the makeup.
  const len = Math.round(rate * 0.5), ctx = new OfflineAudioContext(1, len, rate);
  const b = ctx.createBuffer(1, len, rate); const d = b.getChannelData(0);
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < len; i++) d[i] = rnd() * 1e-4;
  const src = ctx.createBufferSource(); src.buffer = b;
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = thr; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = 0.003; c.release.value = 0.1;
  src.connect(c); c.connect(ctx.destination); src.start();
  const r = (await ctx.startRendering()).getChannelData(0);
  const s0 = Math.round(rate * 0.25), n = 4096;
  let best = -Infinity, lag = 0;
  for (let L = 0; L < 1024; L++) { let z = 0; for (let i = 0; i < n; i++) z += r[s0 + i + L] * d[s0 + i]; if (z > best) { best = z; lag = L; } }
  let e1 = 0, e2 = 0; for (let i = 0; i < n; i++) { e1 += d[s0 + i] * d[s0 + i]; e2 += r[s0 + i + lag] * r[s0 + i + lag]; }
  const info = { latency: lag, makeup: e1 > 0 && e2 > 0 ? Math.sqrt(e2 / e1) : 1 };
  dcnCache.set(key, info);
  return info;
};

/* ------------------------------------------------------------------ studio space impulse response */
SV.makeIR = function (ctx, sizePct) {
  const sr = ctx.sampleRate, sz = clamp(sizePct / 100, 0, 1);
  const len = Math.round(sr * (0.35 + sz * 1.9)), pre = Math.round(sr * (0.008 + sz * 0.018));
  const ir = ctx.createBuffer(2, len, sr), tau = (0.06 + sz * 0.45) * sr;
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0;
    const damp = 0.35 + 0.4 * (1 - sz);
    for (let i = pre; i < len; i++) { const t = i - pre; lp += (rnd() - lp) * (1 - damp); d[i] = lp * Math.exp(-t / tau); }
    // a few early reflections
    for (let e = 0; e < 6; e++) { const at = pre + Math.round(sr * (0.004 + 0.007 * e + 0.003 * c) * (0.6 + sz)); if (at < len) d[at] += (0.55 - e * 0.07) * (c ? -1 : 1); }
  }
  return ir;
};
function satCurve(pct) {
  const n = 4096, curve = new Float32Array(n), m = clamp(pct / 100, 0, 1) * 0.75, k = 1 + (pct / 100) * 5;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = (1 - m) * x + (m * Math.tanh(k * x)) / Math.tanh(k); }
  return curve;
}

/* ------------------------------------------------------------------ the studio chain (identical live and offline) */
SV.buildChain = function (ctx, s, live) {
  const bq = (type, f, q, g) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q != null) n.Q.value = q; if (g != null) n.gain.value = g; return n; };
  const N = {};
  N.input = ctx.createGain();
  N.hp1 = bq('highpass', s.hpf, 0.5412); N.hp2 = bq('highpass', s.hpf, 1.3066);
  N.bass = bq('lowshelf', s.bassFreq, null, s.bass);
  N.warm = bq('peaking', 230, 0.9, s.warmth);
  N.mud = bq('peaking', 380, 1.3, -s.mud);
  N.pres = bq('peaking', s.presFreq, 0.85, s.presence);
  N.air = bq('highshelf', 10500, null, s.air);
  N.crisp = bq('peaking', 6200, 0.9, s.crisp);   // the 5-8 kHz bite
  // split-band de-esser: Linkwitz-Riley 4th order crossover at 6.2 kHz, compressor on the top band only.
  // Web Audio reads lowpass/highpass Q in dB: Butterworth (0.7071) is -3.01 dB, which makes the bands sum flat.
  const QB = 20 * Math.log10(Math.SQRT1_2);
  N.dLP1 = bq('lowpass', 6200, QB); N.dLP2 = bq('lowpass', 6200, QB);
  N.dHP1 = bq('highpass', 6200, QB); N.dHP2 = bq('highpass', 6200, QB);
  N.dDelay = ctx.createDelay(0.05);
  N.dComp = ctx.createDynamicsCompressor(); N.dMk = ctx.createGain(); N.dSum = ctx.createGain();
  N.comp = ctx.createDynamicsCompressor(); N.cMk = ctx.createGain();
  N.sat = ctx.createWaveShaper(); N.sat.oversample = '4x';
  N.dry = ctx.createGain(); N.conv = ctx.createConvolver(); N.wet = ctx.createGain();
  N.output = ctx.createGain();
  const chain = [N.input, N.hp1, N.hp2, N.bass, N.warm, N.mud, N.pres, N.air, N.crisp];
  for (let i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
  N.crisp.connect(N.dLP1); N.dLP1.connect(N.dLP2); N.dLP2.connect(N.dDelay); N.dDelay.connect(N.dSum);
  N.crisp.connect(N.dHP1); N.dHP1.connect(N.dHP2); N.dHP2.connect(N.dComp); N.dComp.connect(N.dMk); N.dMk.connect(N.dSum);
  N.dSum.connect(N.comp); N.comp.connect(N.cMk); N.cMk.connect(N.sat);
  N.sat.connect(N.dry); N.dry.connect(N.output);
  N.sat.connect(N.conv); N.conv.connect(N.wet); N.wet.connect(N.output);
  const obj = { N, ctx, roomSize: null };
  obj.update = (s2, info) => SV.updateChain(obj, s2, info, live);
  return obj;
};
SV.deessParams = (s) => ({ thr: -12 - s.deess * 0.3, ratio: 1 + s.deess * 0.07, knee: 6 });
/* Strength 0-100: 0 = the original voice (only the volume changes), 70 = the preset as designed,
   100 = extra strong and crisp. Clarity, sparkle, punch and tube grow fully; bass and cleanup grow
   more gently above the preset (sub-bass eats phone-speaker loudness, too much cleanup sounds robotic). */
SV.STRENGTH_PRESET = 70;
SV.strengthMul = (pct) => { const p = clamp(+pct || 0, 0, 100); return p <= 70 ? p / 70 : 1 + ((p - 70) / 30) * 0.8; };
SV.withStrength = function (s, pct) {
  const m = SV.strengthMul(pct), lo = Math.min(m, 1), up = Math.max(0, m - 1);
  const mc = lo + up * 0.5, mb = lo + up * 0.35, o = { ...s };
  // above the preset, cleanup grows but Strength alone never pushes noise removal past 90% (robotic)
  o.nr = Math.round(m > 1 ? Math.max(s.nr, Math.min(90, s.nr * mc)) : s.nr * m);
  o.gate = Math.round(clamp(s.gate * mc, 0, 100));
  o.hpf = 20 + (s.hpf - 20) * lo;
  o.bass = s.bass * mb; o.warmth = s.warmth * lo; o.mud = s.mud * m;
  o.presence = s.presence * m; o.air = s.air * m; o.crisp = s.crisp * (lo + up * 0.4);
  o.deess = clamp(s.deess * m, 0, 100);
  o.compThr = clamp(-10 + (s.compThr + 10) * m, -50, 0); o.compRatio = clamp(1 + (s.compRatio - 1) * m, 1, 12);
  o.sat = clamp(s.sat * m, 0, 100); o.room = s.room * lo;
  return o;
};
// the 4x-oversampled WaveShaper delays the signal too (192 samples in Chrome): measure it once per rate
const wsCache = new Map();
SV.wsLatency = async function (rate) {
  if (wsCache.has(rate)) return wsCache.get(rate);
  const len = Math.round(rate * 0.3), ctx = new OfflineAudioContext(1, len, rate);
  const b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0);
  let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < len; i++) d[i] = rnd() * 0.01;
  const w = ctx.createWaveShaper(); w.oversample = '4x'; w.curve = satCurve(0);
  const src = ctx.createBufferSource(); src.buffer = b; src.connect(w); w.connect(ctx.destination); src.start();
  const r = (await ctx.startRendering()).getChannelData(0), s0 = Math.round(rate * 0.1), n = 4096;
  let best = -Infinity, lag = 0;
  for (let L = 0; L < 1024; L++) { let z = 0; for (let i = 0; i < n; i++) z += r[s0 + i + L] * d[s0 + i]; if (z > best) { best = z; lag = L; } }
  wsCache.set(rate, lag);
  return lag;
};
SV.chainInfo = async function (rate, s) {
  const d = SV.deessParams(s);
  const [di, ci, ws] = await Promise.all([SV.dcnInfo(rate, d.thr, d.knee, d.ratio), SV.dcnInfo(rate, s.compThr, 6, s.compRatio), SV.wsLatency(rate)]);
  return { deess: di, comp: ci, ws, latency: di.latency + ci.latency + ws };
};
SV.updateChain = function (obj, s, info, live) {
  const { N, ctx } = obj, t = ctx.currentTime;
  const set = (p, v) => { if (live) p.setTargetAtTime(v, t, 0.03); else p.value = v; };
  set(N.hp1.frequency, s.hpf); set(N.hp2.frequency, s.hpf);
  set(N.bass.frequency, s.bassFreq); set(N.bass.gain, s.bass);
  set(N.warm.gain, s.warmth); set(N.mud.gain, -s.mud);
  set(N.pres.frequency, s.presFreq); set(N.pres.gain, s.presence);
  set(N.air.gain, s.air); set(N.crisp.gain, s.crisp);
  const d = SV.deessParams(s);
  N.dComp.threshold.value = d.thr; N.dComp.ratio.value = d.ratio; N.dComp.knee.value = d.knee;
  N.dComp.attack.value = 0.001; N.dComp.release.value = 0.05;
  N.comp.threshold.value = s.compThr; N.comp.ratio.value = s.compRatio; N.comp.knee.value = 6;
  N.comp.attack.value = s.compAtk / 1000; N.comp.release.value = s.compRel / 1000;
  if (info) {
    N.dDelay.delayTime.value = info.deess.latency / ctx.sampleRate;
    set(N.dMk.gain, 1 / info.deess.makeup); set(N.cMk.gain, 1 / info.comp.makeup);
  }
  if (obj.satPct !== s.sat) { N.sat.curve = satCurve(s.sat); obj.satPct = s.sat; }
  const wet = Math.pow(clamp(s.room / 100, 0, 1), 1.3) * 0.55;
  set(N.wet.gain, wet); set(N.dry.gain, 1 - wet * 0.35);
  if (obj.roomSize !== s.roomSize) { N.conv.buffer = SV.makeIR(ctx, s.roomSize); obj.roomSize = s.roomSize; }
};

/* ------------------------------------------------------------------ offline render of the whole chain */
SV.renderChain = async function (cleanBuf, s, rate, nch) {
  const info = await SV.chainInfo(rate, s);
  const lat = info.latency;
  const tail = s.room > 0 ? Math.round(rate * (0.35 + (s.roomSize / 100) * 1.9) * 0.6) : 0;
  const main = Math.ceil(cleanBuf.duration * rate);
  const ctx = new OfflineAudioContext(nch, main + lat + tail + 256, rate);
  const src = ctx.createBufferSource(); src.buffer = cleanBuf;
  const ch = SV.buildChain(ctx, s, false); ch.update(s, info);
  src.connect(ch.N.input); ch.N.output.connect(ctx.destination); src.start(0);
  const r = await ctx.startRendering();
  const out = [];
  for (let c = 0; c < nch; c++) out.push(r.getChannelData(c).slice(lat, lat + main + tail));
  return { chs: out, rate, info };
};

/* ------------------------------------------------------------------ encoders */
SV.encodeWAV = function (chs, sr, fmt) {
  const nch = chs.length, n = chs[0].length;
  const bps = fmt === '16' ? 2 : fmt === '24' ? 3 : 4, float = fmt === '32f';
  const data = n * nch * bps, buf = new ArrayBuffer(44 + data), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + data, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, float ? 3 : 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nch * bps, true); v.setUint16(32, nch * bps, true); v.setUint16(34, bps * 8, true);
  w(36, 'data'); v.setUint32(40, data, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      let x = chs[c][i];
      if (float) { v.setFloat32(o, x, true); o += 4; continue; }
      if (bps === 2) {
        x = x * 32767 + (Math.random() - Math.random());           // TPDF dither
        v.setInt16(o, clamp(Math.round(x), -32768, 32767), true); o += 2;
      } else {
        const q = clamp(Math.round(x * 8388607), -8388608, 8388607);
        v.setUint8(o, q & 255); v.setUint8(o + 1, (q >> 8) & 255); v.setUint8(o + 2, (q >> 16) & 255); o += 3;
      }
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
};
SV.encodeMP3 = async function (chs, sr, kbps, onProg) {
  if (!window.lamejs) throw new Error('MP3 encoder (lame.min.js) is missing next to the app.');
  const nch = Math.min(2, chs.length), enc = new lamejs.Mp3Encoder(nch, sr, kbps), parts = [], blk = 1152, n = chs[0].length;
  const toI16 = (x, a, b) => { const o = new Int16Array(b - a); for (let i = a; i < b; i++) o[i - a] = clamp(Math.round(x[i] * 32767), -32768, 32767); return o; };
  for (let i = 0, k = 0; i < n; i += blk, k++) {
    const e = Math.min(n, i + blk);
    const mp = nch === 2 ? enc.encodeBuffer(toI16(chs[0], i, e), toI16(chs[1], i, e)) : enc.encodeBuffer(toI16(chs[0], i, e));
    if (mp.length) parts.push(new Uint8Array(mp));
    if (k % 400 === 0) { onProg && onProg(i / n); await tick(); }
  }
  const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts, { type: 'audio/mpeg' });
};
})();
