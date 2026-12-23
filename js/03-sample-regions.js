/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 03-sample-regions.js: Trim, chop slices, time-stretch, loop points, note length maths. */
const trimR = (p) => {
  const m = p.mach | 0;
  if (m < 2) return [0, 1];
  const a = Math.max(0, Math.min(0.99, +p.tstart || 0)),
    b = Math.max(a + 0.01, Math.min(1, p.tend == null ? 1 : +p.tend));
  return [a, b];
};
const evenCuts = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
function onsets(b, p, ta = 0, tb = 1) {
  const sr = b.sampleRate,
    s0 = Math.floor(ta * b.length),
    L = Math.max(1, Math.floor((tb - ta) * b.length)),
    c0 = b.getChannelData(0),
    c1 = b.numberOfChannels > 1 ? b.getChannelData(1) : c0,
    hop = 256,
    nf = Math.floor(L / hop);
  if (nf < 4) return [0, 1];
  const e = new Float32Array(nf);
  let mx = 0;
  for (let f = 0; f < nf; f++) {
    let s = 0;
    const o = s0 + f * hop;
    for (let i = 0; i < hop; i++) {
      const v = (c0[o + i] + c1[o + i]) * 0.5;
      s += v * v;
    }
    e[f] = Math.sqrt(s / hop);
    if (e[f] > mx) mx = e[f];
  }
  if (mx < 1e-5) return [0, 1];
  const ratio = 1.3 + (+p.cthr || 0) * 5,
    gap = Math.max(1, Math.round((((+p.cgap || 80) / 1000) * sr) / hop)),
    floor = mx * 0.03,
    acc = [];
  for (let f = 1; f < nf; f++) {
    let m = 0,
      n = 0;
    for (let k = Math.max(0, f - 8); k < f; k++) {
      m += e[k];
      n++;
    }
    m /= n;
    const r = e[f] / (m + mx * 0.01);
    if (e[f] > floor && r > ratio && e[f] >= e[f - 1]) {
      const last = acc[acc.length - 1];
      if (!last || f - last.f >= gap) acc.push({ f, r });
    }
  }
  let use = acc;
  if (use.length > 31) {
    use = use
      .slice()
      .sort((a, b) => b.r - a.r)
      .slice(0, 31)
      .sort((a, b) => a.f - b.f);
  }
  const out = [0];
  use.forEach((c) => {
    const x = Math.max(0, (c.f - 1) * hop) / L;
    if (x > out[out.length - 1] + 0.002 && x < 0.998) out.push(x);
  });
  out.push(1);
  return out;
}
const manCuts = (p) => {
  const [ta, tb] = trimR(p),
    o = [ta];
  [...(p.mcut || [])]
    .filter((x) => x > ta + 0.002 && x < tb - 0.002)
    .sort((a, b) => a - b)
    .forEach((x) => {
      if (x > o[o.length - 1] + 0.002) o.push(x);
    });
  o.push(tb);
  return o;
};
function cutsOf(tr, p) {
  if ((p.mach | 0) !== 3 || !tr.buf) return null;
  const [ta, tb] = trimR(p),
    mode = p.cmode | 0,
    key =
      ta.toFixed(4) +
      "~" +
      tb.toFixed(4) +
      "|" +
      mode +
      "|" +
      (p.cn | 0) +
      "|" +
      (+p.cthr).toFixed(2) +
      "|" +
      (p.cgap | 0) +
      "|" +
      (mode === 2 ? (p.mcut || []).join() : ""),
    wm = tr.cc || (tr.cc = new WeakMap());
  let e = wm.get(tr.buf);
  if (!e || e.k !== key) {
    e = {
      k: key,
      b:
        mode === 2
          ? manCuts(p)
          : (mode > 0 ? onsets(tr.buf, p, ta, tb) : evenCuts(Math.max(2, Math.min(32, p.cn | 0 || 8)))).map(
              (c) => ta + c * (tb - ta),
            ),
    };
    wm.set(tr.buf, e);
  }
  return e.b;
}
const WB = [0.25, 0.5, 1, 2, 4, 8, 16];
function wsola(b, ratio, gms) {
  const sr = b.sampleRate,
    nc = b.numberOfChannels,
    len = b.length,
    N = Math.max(1, Math.round(len * ratio));
  let win = Math.max(256, Math.round((sr * gms) / 1000));
  win += win % 2;
  const hs = win / 2,
    ha = hs / ratio,
    tol = Math.min(hs >> 1, Math.round(sr * 0.006)),
    w = new Float32Array(win);
  for (let i = 0; i < win; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);
  const ch = Array.from({ length: nc }, (_, c) => b.getChannelData(c)),
    m0 = ch[0],
    out = Array.from({ length: nc }, () => new Float32Array(N + win * 2)),
    frames = Math.ceil(N / hs) + 1;
  let pq = 0;
  for (let m = 0; m < frames; m++) {
    const nom = Math.round(m * ha);
    let q = nom;
    if (m > 0) {
      const tg = pq + hs;
      if (tg + hs <= len) {
        let best = -1e30,
          bq = nom;
        for (let d = -tol; d <= tol; d += 2) {
          const s = nom + d;
          if (s < 0 || s + hs > len) continue;
          let c = 0;
          for (let i = 0; i < hs; i += 4) c += m0[s + i] * m0[tg + i];
          if (c > best) {
            best = c;
            bq = s;
          }
        }
        q = bq;
      }
    }
    pq = q;
    const o = m * hs;
    for (let c = 0; c < nc; c++) {
      const src = ch[c],
        dst = out[c];
      for (let i = 0; i < win; i++) {
        const x = q + i;
        if (x >= len) break;
        dst[o + i] += src[x] * w[i];
      }
    }
  }
  const r = new AudioBuffer({ length: N, numberOfChannels: nc, sampleRate: sr });
  out.forEach((d, c) => r.copyToChannel(d.subarray(0, N), c));
  return r;
}
const WC = new WeakMap();
const TC = new WeakMap();
function trimOf(buf, ta, tb) {
  let m = TC.get(buf);
  if (!m) {
    m = new Map();
    TC.set(buf, m);
  }
  const key = ta.toFixed(4) + "|" + tb.toFixed(4);
  let r = m.get(key);
  if (!r) {
    const s0 = Math.floor(ta * buf.length),
      n = Math.max(1, Math.floor(tb * buf.length) - s0);
    r = new AudioBuffer({ length: n, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
    for (let c = 0; c < buf.numberOfChannels; c++) r.copyToChannel(buf.getChannelData(c).slice(s0, s0 + n), c);
    m.set(key, r);
    if (m.size > 6) m.delete(m.keys().next().value);
  }
  return r;
}
function warpGet(buf0, p) {
  const [ta, tb] = trimR(p),
    buf = ta > 0 || tb < 1 ? trimOf(buf0, ta, tb) : buf0,
    bpm = +$("bpm").value || 112,
    bars = WB[Math.max(0, Math.min(6, p.wbars | 0))],
    k = Math.pow(2, (Math.round(p.tune || 0) + (p.fine || 0) / 100) / 12),
    ratio = (((bars * 4 * 60) / bpm) * k) / buf.duration;
  if (Math.abs(ratio - 1) < 0.002) return buf;
  const gms = 20 + (+p.wgr || 0) * 130,
    key = ratio.toFixed(5) + "|" + Math.round(gms);
  let m = WC.get(buf);
  if (!m) {
    m = new Map();
    WC.set(buf, m);
  }
  let r = m.get(key);
  if (!r) {
    r = wsola(buf, ratio, gms);
    m.set(key, r);
    if (m.size > 6) m.delete(m.keys().next().value);
  }
  return r;
}
function regn(tr, p) {
  const D = sb(tr).duration,
    C = tr.buf ? cutsOf(tr, p) : null,
    sl = !!C && p.slice > 0,
    ix = sl ? Math.min(p.slice, C.length - 1) - 1 : 0,
    lo = C ? (sl ? C[ix] : C[0]) : 0,
    hi = C ? (sl ? C[ix + 1] : C[C.length - 1]) : 1,
    L = (hi - lo) * D,
    Le = tr.buf ? L : Math.min(D, voiceDur(tr, p) * Math.pow(2, p.tune / 12)),
    Lf = tr.buf ? L : Le,
    a = lo * D,
    le = Math.max(0.02, Math.min(1, p.lend)),
    ls = Math.max(0, Math.min(p.lstart, le - 0.01));
  return {
    D,
    a,
    L,
    st: Math.max(0, Math.min(0.99, p.start || 0)),
    en: Math.max(Math.min(1, p.end == null ? 1 : p.end), Math.max(0, Math.min(0.99, p.start || 0)) + 0.01),
    ls: a + ls * Lf,
    le: a + le * Lf,
    Lf,
    Le,
  };
}
const LPF = (p) => p;
const lpHd = (tr, p) => !!(tr && tr.buf && p.hold > 0 && p.loop > 0 && !(p.lhold > 0) && (p.mach | 0) < 3);
const LPMAX = 60,
  lpNote = (p, sd) => (p.lgate > 0 ? p.lgate * sd : p.ltime > 0 ? +p.ltime : 1),
  lpSus = (tr, p) => !!(tr && tr.buf && p.loop > 0 && p.lhold > 0 && (p.mach | 0) < 3);
function phPrune(now) {
  while (PH.length && PH[0].t < now - (PH[0].lp ? 62 : 14)) PH.shift();
}
function holdT(tr, p) {
  const LS = lpSus(tr, p),
    HD = lpHd(tr, p);
  if (!LS && !HD && !(p.ahold > 0)) return 0;
  const aa = tm(p.aa),
    ad = tm(p.ad),
    ar = tm(p.ar),
    sd = 60 / (+$("bpm").value || 112) / 4;
  let G;
  if (tr.buf) {
    if (p.loop > 0) G = LS || HD ? LPMAX : lpNote(p, sd) + ar;
    else {
      const R = regn(tr, p);
      G = ((R.en - R.st) * R.Le) / Math.pow(2, (p.tune || 0) / 12) + ar;
    }
  } else G = (p.gate || 0.5) * sd;
  return Math.max(0, Math.min(LS || HD ? LPMAX : 30, G - ar - aa - ad));
}
function voiceDur(tr, p) {
  const tot = tm(p.aa) + tm(p.ad) + tm(p.ar) + holdT(tr, p);
  return tot + 0.05;
}
function tsOf(tr, p) {
  if (!sb(tr)) return 0;
  const R = regn(tr, p);
  return ((p.dir > 0 && tr.buf ? 1 - R.en : R.st) * R.Le) / Math.pow(2, p.tune / 12);
}
function lpOn(R, p, rv) {
  return p.loop > 0;
}
const LPC = [];
function lpBuf(buf, a, b, md) {
  const sr = buf.sampleRate,
    i0 = Math.max(0, Math.min(buf.length - 2, Math.round(a * sr))),
    i1 = Math.max(i0 + 2, Math.min(buf.length, Math.round(b * sr))),
    key = i0 + "|" + i1 + "|" + md;
  for (const e of LPC) if (e.buf === buf && e.key === key) return e.out;
  const N = i1 - i0,
    L = md === 2 ? 2 * N - 2 : N,
    out = new AudioBuffer({ length: L, numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const src = buf.getChannelData(c).subarray(i0, i1),
      d = new Float32Array(L);
    if (md === 1) {
      for (let i = 0; i < N; i++) d[i] = src[N - 1 - i];
    } else {
      for (let i = 0; i < N; i++) d[i] = src[i];
      for (let i = 1; i < N - 1; i++) d[N - 1 + i] = src[N - 1 - i];
    }
    out.copyToChannel(d, c);
  }
  LPC.push({ buf, key, out });
  if (LPC.length > 12) LPC.shift();
  return out;
}
function getRev(tr) {
  if (!tr.rb || tr.rb.src !== sb(tr)) {
    const b = sb(tr),
      r = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
    for (let c = 0; c < b.numberOfChannels; c++) r.copyToChannel(Float32Array.from(b.getChannelData(c)).reverse(), c);
    tr.rb = { src: b, buf: r };
  }
  return tr.rb.buf;
}
const gt = (tr, p, sd) => {
  const k = Math.pow(2, p.tune / 12);
  if (tr.buf)
    return p.loop > 0
      ? 4
      : (() => {
          const C = cutsOf(tr, p);
          if (C) {
            if (p.slice > 0) {
              const i = Math.min(p.slice, C.length - 1);
              return (C[i] - C[i - 1]) * tr.buf.duration;
            }
            return (C[C.length - 1] - C[0]) * tr.buf.duration;
          }
          return tr.buf.duration;
        })() / k;
  return p.loop > 0 ? 2 : Math.max(tm(p.aa) + tm(p.ad), p.as > 0.02 ? p.gate * sd : 0);
};
