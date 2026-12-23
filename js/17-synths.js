/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 17-synths.js: Drum, mono, FM and pad synth engines and their panels. */
const PK = new Map();
["pointerup", "pointercancel"].forEach((ev) =>
  addEventListener(ev, (e) => {
    const id = PK.get(e.pointerId);
    if (id) {
      PK.delete(e.pointerId);
      noteOff(id);
    }
  }),
);
let MA = null,
  MID = "off",
  MOCT = 0;
/* ---- MIDI machine: sends notes, velocity, pressure, mod wheel and pitch bend to an external device ---- */
const MO = { q: [], held: new Map(), last: {}, lastId: null, live: {}, rec: {}, fill: {}, req: false };
const mdOn = (tr) => (tr.p.mach | 0) === 4;
const MDK = new Set(["mch", "mnote", "mvel", "mlen", "mmod", "mat", "mpat", "mpb"]),
  MDS = new Set(["tswg", "tsa"]);
const SYK = new Set([
    "xwv",
    "xwd",
    "xwa",
    "xvl",
    "xvd",
    "xva",
    "xat",
    "xad",
    "xaa",
    "xed",
    "xea",
    "gate",
    "sd1",
    "sw1",
    "so1",
    "sl1",
    "sw2",
    "so2",
    "sd2",
    "sl2",
    "sw3",
    "so3",
    "sd3",
    "sl3",
    "snz",
    "spw",
    "skt",
  ]),
  SYS = new Set(["tune", "fine", "level", "pan", "voice", "legato", "glide", "tswg", "tsa"]),
  MSPRE = {
    aa: 0,
    ad: 0.3,
    asus: 0.6,
    ahold: 1,
    ar: 0.18,
    ftype: 0,
    fslope: 1,
    cut: 0.38,
    res: 0.3,
    famt: 0.55,
    fa: 0,
    fd: 0.32,
    fr: 0.2,
    voice: 1,
  };
const DSK = new Set(["dytype", "dydec", "dytone", "dypun", "dynz", "dyspd"]),
  DSS = new Set(["tune", "fine", "level", "pan", "tswg", "tsa"]);
const CHK = new Set(["chd", "chs"]);
const PDK = new Set([
  "pdch",
  "pdun",
  "pdde",
  "pdsp",
  "pdsw",
  "pdpl",
  "pdsb",
  "pdnz",
  "pdpw",
  "pdpm",
  "pdpr",
  "pddr",
  "pdst",
]);
const MSK = new Set(["sd1", "sw1", "so1", "sl1", "sw2", "so2", "sd2", "sl2", "sw3", "so3", "sd3", "sl3", "snz", "spw"]),
  FMK = new Set(["fmal", "fmfb", "fmam", ...FMOP.map((a) => a[0])]);
const mdVis = (k, tr) => {
  const mm = tr.p.mach | 0,
    m = mm === 4,
    ds = mm === 5,
    sy = mm === 6,
    fy = mm === 7,
    py = mm === 8;
  if (CHK.has(k)) return CHM.includes(mm) && PAGE === "Source" && vmax(tr.p) > 1;
  if (FMK.has(k)) return fy && PAGE === "Source";
  if (PDK.has(k)) return py && PAGE === "Source";
  if (SYK.has(k)) return (sy || ((fy || py) && !MSK.has(k))) && PAGE === "Source";
  if (MDK.has(k)) return m && PAGE === "Source";
  if (k === "dyspd") return ds && PAGE === "Source" && ((tr.p.dytype | 0) === 11 || (tr.p.dytype | 0) === 14);
  if (DSK.has(k)) return ds && PAGE === "Source";
  if (PAGE === "Source" && m) return MDS.has(k);
  if (PAGE === "Source" && ds) return DSS.has(k);
  if (PAGE === "Source" && (sy || fy || py)) return SYS.has(k);
  if (PAGE === "Amp" && ds) return k === "aa" || k === "ar";
  return true;
};
const DSN = [
    "Kick",
    "Snare",
    "Clap",
    "Closed hat",
    "Open hat",
    "Tom",
    "Rim",
    "Cowbell",
    "Clave",
    "Conga",
    "Cymbal",
    "Shaker",
    "Bongo",
    "Triangle",
    "Tambourine",
    "Finger snap",
  ],
  DSB = [0.8, 0.4, 0.35, 0.11, 0.6, 0.7, 0.06, 0.3, 0.08, 0.25, 1.2, 0.16, 0.2, 1, 0.22, 0.12];
const DSL = [
  ["Decay", "Pitch", "Sweep", "Click"],
  ["Decay", "Tone", "Snap", "Snares"],
  ["Decay", "Tone", "Spread", "Room"],
  ["Decay", "Tone", "Metal", "Noise"],
  ["Decay", "Tone", "Metal", "Noise"],
  ["Decay", "Pitch", "Sweep", "Noise"],
  ["Decay", "Tone", "Punch", "Noise"],
  ["Decay", "Tone", "Detune", "Noise"],
  ["Decay", "Tone", "Punch", "Noise"],
  ["Decay", "Tone", "Sweep", "Slap"],
  ["Decay", "Tone", "Metal", "Noise"],
  ["Decay", "Tone", "Snap", "Return"],
  ["Decay", "Pitch", "Sweep", "Slap"],
  ["Decay", "Tone", "Strike", "Shimmer"],
  ["Decay", "Tone", "Thump", "Noise"],
  ["Decay", "Tone", "Pop", "Air"],
];
function dsL(k, l) {
  const tr = S.tracks[S.sel];
  if ((tr.p.mach | 0) !== 5 || PAGE !== "Source") return l;
  const i = ["dydec", "dytone", "dypun", "dynz"].indexOf(k);
  return i < 0 ? l : DSL[tr.p.dytype | 0][i];
}
const dsGap = (p) => 0.012 + 0.12 * Math.pow(1 - (p.dyspd ?? 0.5), 1.5);
function dsLen(p) {
  const ty = p.dytype | 0,
    sc = Math.pow(4, (p.dydec - 0.5) * 2);
  return Math.max(0.02, Math.min(4, DSB[ty] * sc + (ty === 11 ? dsGap(p) : ty === 14 ? dsGap(p) * 2 : 0)));
}
function dsyn(p, t, dur, k, out, V) {
  const ty = p.dytype | 0,
    T = p.dytone,
    P = p.dypun,
    Nn = p.dynz,
    d = dsLen(p),
    X = Math.max(0.01, 0);
  const O = (w, f1, f2, tc, a, dec, off = 0) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      t0 = t + off;
    dec = Math.max(0.01, dec);
    o.type = w;
    o.frequency.setValueAtTime(f1 * k, t0);
    if (f2 != null && f2 !== f1)
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2 * k), t0 + Math.max(0.004, tc));
    g.gain.setValueAtTime(a, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
    o.connect(g);
    g.connect(out);
    o.start(t0);
    o.stop(t0 + dec + 0.02);
    V.d.push(o.detune);
  };
  const Z = (ft, fq, q, a, dec, off = 0) => {
    if (a <= 0.001) return;
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t0 = t + off;
    dec = Math.max(0.008, dec);
    s.buffer = noise;
    s.loop = true;
    f.type = ft;
    f.frequency.value = fq * k;
    f.Q.value = q;
    g.gain.setValueAtTime(a, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t0, Math.random() * 0.5);
    s.stop(t0 + dec + 0.02);
  };
  const M = (f0, a, dec, hp, off = 0) => {
    const g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      t0 = t + off;
    f.type = "highpass";
    f.frequency.value = hp * k;
    g.gain.setValueAtTime(a * 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.01, dec));
    [1, 1.4471, 1.617, 1.9265, 2.5028, 2.6637].forEach((r) => {
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = f0 * r * k;
      o.connect(f);
      o.start(t0);
      o.stop(t0 + dec + 0.02);
      V.d.push(o.detune);
    });
    f.connect(g);
    g.connect(out);
  };
  switch (ty) {
    case 0: {
      const fe = 38 + T * 42,
        fs = fe * (1.4 + P * 7);
      O("sine", fs, fe, 0.03 + 0.05 * (1 - P), 0.95, d);
      O("triangle", fs * 1.5, fe * 3, 0.012, 0.25 * P, 0.025);
      Z("highpass", 2500 + T * 3000, 0.7, Nn * 0.45, 0.012);
      break;
    }
    case 1:
      O("triangle", 160 + T * 80, 110 + T * 40, 0.06, 0.75, d * 0.55);
      O("sine", 330 + T * 120, 200 + T * 80, 0.04, 0.35, d * 0.4);
      Z("highpass", 1500 + T * 2000, 0.6, 0.25 + Nn * 0.9, d);
      Z("bandpass", 3500, 1.2, P * 0.7, 0.03);
      break;
    case 2: {
      const sp = 0.006 + P * 0.02,
        fq = 1000 + T * 1800;
      for (let i = 0; i < 4; i++) Z("bandpass", fq, 1.1, 0.85, 0.012, i * sp);
      Z("bandpass", fq, 1.1, 0.55 + Nn * 0.4, d, 3 * sp);
      break;
    }
    case 3:
    case 4:
      M(250 + T * 250, 0.4 + P * 0.9, d, 6500 + T * 2500);
      Z("highpass", 7000, 0.7, Nn * 0.5, d * 0.8);
      break;
    case 5: {
      const fe = 85 + T * 90,
        fs = fe * (1.1 + P * 1.6);
      O("sine", fs, fe, 0.08, 0.95, d);
      O("triangle", fe * 1.5, fe * 1.2, 0.1, 0.2, d * 0.5);
      Z("bandpass", 1200, 1, Nn * 0.25, 0.03);
      break;
    }
    case 6:
      O("triangle", 440 + T * 260, null, 0, 0.7, d);
      O("sine", 1700 + T * 900, null, 0, 0.45, d * 0.8);
      Z("bandpass", 3500 + T * 2000, 1.4, 0.15 + Nn * 0.7, d * 0.7);
      Z("highpass", 6000, 0.6, P * 0.6, 0.01);
      break;
    case 7: {
      const f1 = 500 + T * 160,
        f2 = f1 * (1.35 + P * 0.3),
        g = ctx.createGain(),
        b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.frequency.value = (2200 + T * 800) * k;
      b.Q.value = 0.8;
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.01, d));
      [f1, f2].forEach((f) => {
        const o = ctx.createOscillator();
        o.type = "square";
        o.frequency.value = f * k;
        o.connect(b);
        o.start(t);
        o.stop(t + d + 0.02);
        V.d.push(o.detune);
      });
      b.connect(g);
      g.connect(out);
      Z("highpass", 6000, 0.6, Nn * 0.25, 0.02);
      break;
    }
    case 8:
      O("sine", 2500 + T * 900, 2400 + T * 850, 0.02, 0.9, d);
      O("triangle", 5000 + T * 1800, null, 0, 0.25 * (0.5 + P), d * 0.5);
      Z("highpass", 6000, 0.5, Nn * 0.25, 0.01);
      break;
    case 9: {
      const fe = 190 + T * 140;
      O("sine", fe * (1.15 + P * 0.5), fe, 0.03, 0.9, d);
      O("triangle", fe * 2.1, fe * 2, 0.04, 0.25, d * 0.5);
      Z("bandpass", 2500, 1.5, 0.15 + Nn * 0.6, 0.025);
      break;
    }
    case 11: {
      const at = 0.004 + (1 - P) * 0.03,
        fq = 4500 + T * 4000,
        pulse = (off, a, dc) => {
          const s = ctx.createBufferSource(),
            f = ctx.createBiquadFilter(),
            f2 = ctx.createBiquadFilter(),
            g = ctx.createGain(),
            t0 = t + off;
          s.buffer = noise;
          s.loop = true;
          f.type = "bandpass";
          f.frequency.value = fq * k;
          f.Q.value = 0.9;
          f2.type = "highpass";
          f2.frequency.value = 3500 * k;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(a, t0 + at);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dc);
          s.connect(f);
          f.connect(f2);
          f2.connect(g);
          g.connect(out);
          s.start(t0, Math.random() * 0.5);
          s.stop(t0 + at + dc + 0.02);
        };
      const gp = dsGap(p),
        sc = Math.pow(4, (p.dydec - 0.5) * 2),
        pd = DSB[11] * sc;
      pulse(0, 1, pd * 0.6);
      if (Nn > 0.02) pulse(gp, Nn * 1.3, pd);
      break;
    }
    case 12: {
      const fe = 300 + T * 220;
      O("sine", fe * (1.12 + P * 0.4), fe, 0.02, 0.9, d);
      O("triangle", fe * 2.3, fe * 2.1, 0.03, 0.3, d * 0.4);
      Z("bandpass", 3200, 1.4, 0.2 + Nn * 0.7, 0.02);
      break;
    }
    case 13: {
      const f0 = 1700 + T * 1500;
      [1, 2.32, 3.89, 5.16, 6.8].forEach((r, i) => {
        O("sine", f0 * r, null, 0, 0.3 / (1 + i * 0.5), d * (1 - i * 0.14));
        if (i < 3 && Nn > 0.02) O("sine", f0 * r * (1 + Nn * 0.008), null, 0, 0.2 / (1 + i * 0.5), d * (1 - i * 0.14));
      });
      Z("highpass", 7000, 0.6, P * 0.6, 0.012);
      break;
    }
    case 14: {
      const gp = dsGap(p),
        sc = Math.pow(4, (p.dydec - 0.5) * 2),
        pd = DSB[14] * sc;
      for (let i = 0; i < 3; i++) M(2400 + T * 1400, 1.15 - 0.25 * i, pd * (0.7 - 0.1 * i), 6000 + T * 2000, i * gp);
      O("sine", 190 + T * 60, 120, 0.03, P * 0.7, 0.05);
      Z("highpass", 7000, 0.6, Nn * 0.4, pd);
      break;
    }
    case 15: {
      const fq = 1700 + T * 1500;
      Z("bandpass", fq, 2.2, 0.9, d * 0.4);
      Z("bandpass", fq * 2.1, 1.5, 0.5, 0.012, 0.006);
      O("sine", 1000 + T * 500, 380, 0.03, P * 0.9, 0.06);
      Z("highpass", 4500, 0.6, Nn * 0.35, d * 0.9);
      break;
    }
    default:
      M(330 + T * 200, 0.55 + P * 0.5, d, 3500 + T * 2500);
      Z("highpass", 5000 + T * 2500, 0.6, 0.25 + Nn * 0.6, d * 0.9);
  }
}

const LIVE = new Map(),
  LH = new Set();
function liveRel(v, now) {
  const hold = (g) => {
    try {
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
      else g.cancelScheduledValues(now);
    } catch (e) {}
  };
  try {
    hold(v.vca.gain);
    v.vca.gain.setTargetAtTime(0, now, Math.max(0.004, v.ar / 3));
  } catch (e) {}
  [...v.FD, ...v.FD2].forEach((x) => {
    try {
      hold(x);
      x.setTargetAtTime(0, now, Math.max(0.004, v.fr / 3));
    } catch (e) {}
  });
  (v.V.env || []).forEach((x) => {
    try {
      hold(x);
      x.setTargetAtTime(0, now, Math.max(0.004, v.ar / 3));
    } catch (e) {}
  });
  (v.V.o || []).forEach((o) => {
    try {
      o.stop(now + v.ar * 1.5 + 0.2);
    } catch (e) {}
  });
  const tr = v.tr,
    end = now + v.ar * 1.5 + 0.2;
  [tr.lastV, ...(tr.allV || []), ...(tr.lastVs || [])].forEach((x) => {
    if (x && x.lv === v.lv) {
      x.rel = 1;
      if (x.end > end) x.end = end;
    }
  });
}
function liveUp(id) {
  if (!LIVE.size && !LH.size) return;
  LH.delete(id);
  const v = LIVE.get(id),
    now = ctx ? ctx.currentTime : 0;
  if (v && !(vmax(v.tr.p) === 1 && LH.size > 0)) {
    liveRel(v, now);
    LIVE.delete(id);
  }
  LIVE.forEach((x, k) => {
    if (typeof k === "string" && k.startsWith(id + "~")) {
      liveRel(x, now);
      LIVE.delete(k);
    }
  });
  if (LH.size === 0) {
    LIVE.forEach((x) => liveRel(x, now));
    LIVE.clear();
  }
}
addEventListener("blur", () => {
  LH.clear();
  liveUp(-1);
});
const PWM = new WeakMap();
function pwWave(d) {
  d = Math.round(Math.max(0.05, Math.min(0.95, d)) * 50) / 50;
  let m = PWM.get(ctx);
  if (!m) {
    m = new Map();
    PWM.set(ctx, m);
  }
  let w = m.get(d);
  if (!w) {
    const N = 48,
      re = new Float32Array(N + 1),
      im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) {
      re[n] = (2 * Math.sin(2 * Math.PI * n * d)) / (Math.PI * n);
      im[n] = (2 * (1 - Math.cos(2 * Math.PI * n * d))) / (Math.PI * n);
    }
    w = ctx.createPeriodicWave(re, im);
    m.set(d, w);
  }
  return w;
}
function msUse(p) {
  const u = new Set();
  ["xw", "xv", "xa", "xe"].forEach((s) => {
    if (p[s + "d"] | 0 && +p[s + "a"]) u.add(p[s + "d"] | 0);
  });
  [1, 2].forEach((n) =>
    ["", "2", "3"].forEach((x) => {
      const d = p["l" + n + "d" + x] | 0;
      if (d && +p["l" + n + "a" + x] > 0) u.add(d);
    }),
  );
  return u;
}
function MSD(d, C) {
  const V = C.V;
  switch (d) {
    case 1:
      return V.d.map((p) => ({ p, k: 1200 }));
    case 2:
      return C.FD.map((p) => ({ p, k: 9600 }));
    case 3:
      return [{ p: C.trem.gain, k: 0.5 }];
    case 4:
      return [{ p: C.pan.pan, k: 1 }];
    case 5:
      return C.FD2.map((p) => ({ p, k: 9600 }));
    case 6:
      return (V.ps || []).map((p) => ({ p, k: 1200 }));
    case 7:
      return C.QP.map((p) => ({ p, k: 14 }));
    case 8:
      return (V.pd || []).map((x) => ({ p: x.p, k: x.k }));
    case 9:
    case 10:
    case 11: {
      const g = (V.ol || [])[d - 9];
      return g ? [{ p: g.gain, k: 1 }] : [];
    }
    case 12:
      return V.nz ? [{ p: V.nz.gain, k: 1 }] : V.ol && V.ol[3] ? [{ p: V.ol[3].gain, k: 1 }] : [];
    case 13:
      return (V.fmk || []).map((x) => ({ p: x.p, k: x.k }));
    case 14:
      return (V.fbk || []).map((x) => ({ p: x.p, k: x.k }));
    case 15:
      return V.d.map((p) => ({ p, k: 50 }));
  }
  return [];
}
function msMod(p, t, dur, V, C, tr) {
  [
    ["xw", "xwv"],
    ["xv", "xvl"],
    ["xa", "xat"],
    ["xe", null],
  ].forEach(([s, vk]) => {
    const d = p[s + "d"] | 0,
      a = +p[s + "a"] || 0;
    if (!d || !a) return;
    const cs = ctx.createConstantSource();
    let out = cs;
    if (!vk) {
      cs.offset.value = 1;
      const eg = ctx.createGain(),
        aa = tm(p.aa),
        ad = tm(p.ad),
        ar = tm(p.ar);
      adsr(eg.gain, t, aa, ad, p.asus ?? 0.5, ar, aa + ad, 0, 1, holdT(tr, p), true);
      cs.connect(eg);
      out = eg;
      (V.env || (V.env = [])).push(eg.gain);
    } else {
      cs.offset.value = +p[vk] || 0;
      if (s === "xw" || s === "xa") {
        V.lvv = V.lvv || {};
        (V.lvv[s] = V.lvv[s] || []).push(cs.offset);
      }
    }
    MSD(d, C).forEach((x) => {
      const g = ctx.createGain();
      g.gain.value = a * x.k;
      out.connect(g);
      g.connect(x.p);
    });
    cs.start(t);
    cs.stop(t + dur + 0.02);
  });
}
function msIn(d) {
  const tr = S.tracks[S.sel];
  if (![6, 7, 8].includes(tr.p.mach | 0)) return false;
  const s = d[0] & 0xf0;
  let k, v;
  if (s === 0xb0 && d[1] === 1) {
    k = "xwv";
    v = d[2] / 127;
  } else if (s === 0xd0) {
    k = "xat";
    v = d[1] / 127;
  } else if (s === 0xa0) {
    k = "xat";
    v = d[2] / 127;
  } else return false;
  if (S.lock && S.ed !== null) {
    tr.steps[S.ed].lk[k] = v;
  } else {
    tr.p[k] = v;
    if (S.rec && S.playing) {
      const i = curIdx(tr);
      if (i !== null) tr.steps[i].lk[k] = v;
    }
  }
  const now = ctx ? ctx.currentTime : 0,
    sk = k === "xwv" ? "xw" : "xa";
  LIVE.forEach((x) => {
    const o = x.V.lvv && x.V.lvv[sk];
    if (o)
      o.forEach((y) => {
        try {
          y.setTargetAtTime(v, now, 0.01);
        } catch (e) {}
      });
  });
  S.dirty = 1;
  return true;
}
function msyn(p, t, dur, k, out, V) {
  const mix = ctx.createGain();
  mix.gain.value = 0.3;
  mix.connect(out);
  const st = t + dur + 0.02;
  V.o = V.o || [];
  V.ps = [];
  V.ol = [];
  [1, 2, 3].forEach((n) => {
    const lv = p["sl" + n];
    if (!(lv > 0.001) && !V.lm) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      w = p["sw" + n] | 0,
      f = 130.81 * Math.pow(2, p["so" + n] | 0) * k,
      dc = +p["sd" + n] || 0;
    o.frequency.value = f;
    o.detune.value = dc;
    g.gain.value = lv;
    g.connect(mix);
    V.ol[n - 1] = g;
    if (w === 3 && V.pwm) {
      o.type = "sawtooth";
      const o2 = ctx.createOscillator(),
        inv = ctx.createGain(),
        dl = ctx.createDelay(0.1);
      o2.type = "sawtooth";
      o2.frequency.value = f;
      o2.detune.value = dc;
      inv.gain.value = -1;
      dl.delayTime.value = Math.min(0.09, (p.spw ?? 0.5) / f);
      o.connect(g);
      o2.connect(inv);
      inv.connect(dl);
      dl.connect(g);
      o2.start(t);
      o2.stop(st);
      V.d.push(o2.detune);
      if (n > 1) V.ps.push(o2.detune);
      (V.pd || (V.pd = [])).push({ p: dl.delayTime, k: 0.45 / f });
      V.o.push(o2);
    } else {
      if (w === 3) o.setPeriodicWave(pwWave(p.spw ?? 0.5));
      else o.type = ["sawtooth", "triangle", "square"][w];
      o.connect(g);
    }
    o.start(t);
    o.stop(st);
    V.d.push(o.detune);
    if (n > 1) V.ps.push(o.detune);
    V.o.push(o);
  });
  if (p.snz > 0.01 || V.lm) {
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    g.gain.value = p.snz * 0.9;
    s.connect(g);
    g.connect(mix);
    s.start(t, Math.random() * 0.5);
    s.stop(st);
    V.o.push(s);
    V.nz = g;
  }
}

/* ---- FM synth engine: four sine operators and eight algorithms ---- */
const FMA = [
  {
    m: [
      [4, 3],
      [3, 2],
      [2, 1],
    ],
    o: [1],
  },
  {
    m: [
      [4, 3],
      [3, 1],
      [2, 1],
    ],
    o: [1],
  },
  {
    m: [
      [4, 2],
      [3, 2],
      [2, 1],
    ],
    o: [1],
  },
  {
    m: [
      [4, 1],
      [3, 1],
      [2, 1],
    ],
    o: [1],
  },
  {
    m: [
      [2, 1],
      [4, 3],
    ],
    o: [1, 3],
  },
  {
    m: [
      [4, 1],
      [3, 1],
    ],
    o: [1, 2],
  },
  {
    m: [
      [4, 3],
      [3, 1],
    ],
    o: [1, 2],
  },
  { m: [[2, 1]], o: [1, 3, 4] },
];
const fmRole = (A, n) => (A.o.includes(n) ? 1 : A.m.some((x) => x[0] === n) ? 2 : 0);
function fmsyn(p, t, dur, k, out, V, hd, gate) {
  const A = FMA[Math.max(0, Math.min(7, p.fmal | 0))],
    mix = ctx.createGain();
  mix.gain.value = 0.3;
  mix.connect(out);
  const st = t + dur + 0.02,
    f0 = 130.81 * k,
    ar = tm(p.ar),
    am = (p.fmam ?? 0.5) * 16,
    N = {};
  V.o = V.o || [];
  V.ps = [];
  V.ol = [];
  V.fmk = [];
  V.fbk = [];
  for (let n = 1; n <= 4; n++) {
    const ro = fmRole(A, n);
    if (!ro) continue;
    const f = f0 * (FMR[p["opr" + n] | 0] || 1),
      o = ctx.createOscillator(),
      env = ctx.createGain(),
      lg = ctx.createGain(),
      lv = Math.max(0, p["opl" + n] ?? 0.7);
    o.frequency.value = f;
    o.detune.value = +p["opf" + n] || 0;
    lg.gain.value = ro === 1 ? lv : lv * lv;
    adsr(env.gain, t, tm(p["opa" + n] ?? 0), tm(p["opd" + n] ?? 0.4), p["ope" + n] ?? 0.5, ar, gate, 0, 1, hd, true);
    o.connect(env);
    env.connect(lg);
    o.start(t);
    o.stop(st);
    V.o.push(o);
    V.d.push(o.detune);
    if (n > 1) V.ps.push(o.detune);
    V.ol[n - 1] = lg;
    N[n] = { o, env, lg, f };
  }
  A.m.forEach(([s, d]) => {
    const a = N[s],
      b = N[d];
    if (!a || !b) return;
    const mg = ctx.createGain();
    mg.gain.value = a.f * am;
    a.lg.connect(mg);
    mg.connect(b.o.frequency);
    V.fmk.push({ p: mg.gain, k: a.f * 8 });
  });
  A.o.forEach((n) => {
    if (N[n]) N[n].lg.connect(mix);
  });
  const q = N[4],
    fb = +p.fmfb || 0;
  if (q && (fb > 0.001 || V.fbu)) {
    const fg = ctx.createGain(),
      dl = ctx.createDelay(0.05);
    dl.delayTime.value = 0;
    fg.gain.value = fb * fb * q.f * 5;
    q.env.connect(fg);
    fg.connect(dl);
    dl.connect(q.o.frequency);
    V.fbk.push({ p: fg.gain, k: q.f * 4 });
  }
}
const FMN = [
    "Electric piano",
    "Bell",
    "FM bass",
    "Brass",
    "Pad",
    "Organ",
    "Pluck",
    "Marimba",
    "Vibraphone",
    "Clav",
    "Music box",
    "Tubular bell",
    "Strings",
    "Bright organ",
    "FM lead",
    "Reed",
    "Growl bass",
  ],
  FMBASE = {
    aa: 0,
    ad: 0.4,
    asus: 0.6,
    ahold: 1,
    ar: 0.2,
    ftype: 0,
    fslope: 0,
    cut: 1,
    res: 0,
    famt: 0,
    fa: 0,
    fd: 0.3,
    fr: 0.2,
    voice: 0,
    legato: 0,
    glide: 0,
    tune: 0,
  };
const FMP = [
  {
    al: 4,
    fb: 0,
    am: 0.5,
    p: { ad: 0.5, asus: 0.55, ar: 0.3 },
    o: [
      [3, 0, 0.8, 0, 0.55, 0.5],
      [3, 0, 0.4, 0, 0.35, 0.08],
      [3, 4, 0.55, 0, 0.6, 0.35],
      [15, 0, 0.32, 0, 0.08, 0],
    ],
  },
  {
    al: 3,
    fb: 0,
    am: 0.5,
    p: { ad: 0.8, asus: 0.2, ar: 0.6 },
    o: [
      [3, 0, 0.8, 0, 0.85, 0],
      [8, 0, 0.5, 0, 0.6, 0],
      [12, 0, 0.25, 0, 0.4, 0],
      [14, 0, 0.15, 0, 0.2, 0],
    ],
  },
  {
    al: 0,
    fb: 0,
    am: 0.5,
    p: { ad: 0.35, asus: 0.85, ar: 0.12, voice: 1 },
    o: [
      [3, 0, 0.9, 0, 0.35, 0.6],
      [3, 0, 0.5, 0, 0.2, 0.1],
      [3, 0, 0.2, 0, 0.15, 0],
      [3, 0, 0, 0, 0.1, 0],
    ],
  },
  {
    al: 0,
    fb: 0,
    am: 0.5,
    p: { ad: 0.3, asus: 0.8, ar: 0.2 },
    o: [
      [3, 0, 0.8, 0.05, 0.3, 0.8],
      [3, 0, 0.55, 0.18, 0.5, 0.45],
      [3, 0, 0, 0, 0.2, 0],
      [3, 0, 0, 0, 0.2, 0],
    ],
  },
  {
    al: 5,
    fb: 0.2,
    am: 0.4,
    p: { aa: 0.45, ad: 0.5, asus: 0.8, ar: 0.55 },
    o: [
      [3, 0, 0.6, 0.5, 0.5, 0.8],
      [3, 9, 0.6, 0.55, 0.5, 0.8],
      [5, 0, 0.25, 0.6, 0.6, 0.5],
      [3, -7, 0.2, 0.5, 0.6, 0.4],
    ],
  },
  {
    al: 7,
    fb: 0,
    am: 0.4,
    p: { ad: 0.2, asus: 1, ar: 0.12 },
    o: [
      [3, 0, 0.7, 0, 0.2, 1],
      [3, 0, 0.2, 0, 0.2, 1],
      [5, 0, 0.45, 0, 0.2, 1],
      [9, 0, 0.3, 0, 0.2, 1],
    ],
  },
  {
    al: 2,
    fb: 0,
    am: 0.5,
    p: { ad: 0.3, asus: 0.4, ar: 0.2 },
    o: [
      [3, 0, 0.85, 0, 0.3, 0.1],
      [5, 0, 0.6, 0, 0.18, 0],
      [3, 0, 0.3, 0, 0.1, 0],
      [7, 0, 0.25, 0, 0.08, 0],
    ],
  },
  {
    al: 4,
    fb: 0,
    am: 0.5,
    p: { ad: 0.35, asus: 0.1, ar: 0.25 },
    o: [
      [3, 0, 0.8, 0, 0.4, 0],
      [9, 0, 0.35, 0, 0.12, 0],
      [3, 5, 0.25, 0, 0.3, 0],
      [15, 0, 0.2, 0, 0.05, 0],
    ],
  },
  {
    al: 4,
    fb: 0,
    am: 0.4,
    p: { ad: 0.6, asus: 0.3, ar: 0.6 },
    o: [
      [3, 0, 0.75, 0, 0.8, 0.2],
      [3, 0, 0.25, 0, 0.7, 0],
      [3, 6, 0.45, 0, 0.8, 0.2],
      [9, 0, 0.15, 0, 0.1, 0],
    ],
  },
  {
    al: 1,
    fb: 0.3,
    am: 0.5,
    p: { ad: 0.25, asus: 0.25, ar: 0.08 },
    o: [
      [3, 0, 0.8, 0, 0.25, 0.15],
      [5, 0, 0.5, 0, 0.12, 0.05],
      [7, 0, 0.35, 0, 0.1, 0],
      [3, 0, 0.2, 0, 0.06, 0],
    ],
  },
  {
    al: 4,
    fb: 0,
    am: 0.5,
    p: { ad: 0.3, asus: 0.05, ar: 0.3 },
    o: [
      [3, 0, 0.8, 0, 0.3, 0],
      [10, 0, 0.25, 0, 0.08, 0],
      [5, 0, 0.3, 0, 0.25, 0],
      [13, 0, 0.12, 0, 0.05, 0],
    ],
  },
  {
    al: 3,
    fb: 0,
    am: 0.5,
    p: { ad: 0.9, asus: 0.05, ar: 0.8 },
    o: [
      [3, 0, 0.8, 0, 0.95, 0],
      [6, 0, 0.45, 0, 0.9, 0],
      [9, 0, 0.2, 0, 0.6, 0],
      [4, 0, 0.15, 0, 0.4, 0],
    ],
  },
  {
    al: 6,
    fb: 0.15,
    am: 0.4,
    p: { aa: 0.35, ad: 0.5, asus: 0.85, ar: 0.5 },
    o: [
      [3, 0, 0.6, 0.35, 0.5, 0.85],
      [3, 10, 0.55, 0.4, 0.5, 0.85],
      [3, -8, 0.2, 0.35, 0.5, 0.6],
      [5, 0, 0.15, 0.4, 0.5, 0.5],
    ],
  },
  {
    al: 7,
    fb: 0.3,
    am: 0.4,
    p: { ad: 0.2, asus: 1, ar: 0.1 },
    o: [
      [3, 0, 0.6, 0, 0.2, 1],
      [7, 0, 0.35, 0, 0.2, 1],
      [7, 0, 0.3, 0, 0.2, 1],
      [10, 0, 0.2, 0, 0.2, 1],
    ],
  },
  {
    al: 0,
    fb: 0.35,
    am: 0.5,
    p: { ad: 0.3, asus: 0.85, ar: 0.15, voice: 1, legato: 1, glide: 40 },
    o: [
      [3, 0, 0.8, 0, 0.3, 0.8],
      [3, 0, 0.5, 0, 0.5, 0.45],
      [5, 0, 0.25, 0, 0.4, 0.3],
      [3, 0, 0.2, 0, 0.3, 0.2],
    ],
  },
  {
    al: 1,
    fb: 0.5,
    am: 0.45,
    p: { aa: 0.04, ad: 0.3, asus: 0.8, ar: 0.15, voice: 1, legato: 1, glide: 20 },
    o: [
      [3, 0, 0.8, 0.04, 0.3, 0.8],
      [3, 0, 0.35, 0.06, 0.3, 0.5],
      [5, 0, 0.25, 0.06, 0.3, 0.4],
      [3, 0, 0.3, 0.05, 0.3, 0.3],
    ],
  },
  {
    al: 3,
    fb: 0.6,
    am: 0.6,
    p: { ad: 0.3, asus: 0.7, ar: 0.12, voice: 1 },
    o: [
      [3, 0, 0.85, 0, 0.3, 0.7],
      [1, 0, 0.5, 0, 0.3, 0.5],
      [5, 0, 0.4, 0, 0.2, 0.3],
      [3, 0, 0.3, 0, 0.3, 0.3],
    ],
  },
];
function fmApply(i) {
  const P = FMP[i];
  if (!P) return;
  const q = S.tracks[S.sel].p;
  Object.assign(q, FMBASE, P.p);
  q.fmal = P.al;
  q.fmfb = P.fb;
  q.fmam = P.am;
  P.o.forEach((o, j) => {
    const n = j + 1;
    q["opr" + n] = o[0];
    q["opf" + n] = o[1];
    q["opl" + n] = o[2];
    q["opa" + n] = o[3];
    q["opd" + n] = o[4];
    q["ope" + n] = o[5];
  });
}
/* ---- Pad synth engine: Juno / Prophet style polyphonic pads ---- */
const PDC = [
  [0],
  [0, 12],
  [0, 7],
  [0, 4, 7],
  [0, 3, 7],
  [0, 2, 7],
  [0, 5, 7],
  [0, 4, 7, 11],
  [0, 3, 7, 10],
  [0, 4, 7, 10],
  [0, 3, 10, 14],
  [0, 4, 11, 14],
  [0, 4, 7, 14],
  [0, 7, 10, 15],
  [-12, 0, 7, 12],
];
function padsyn(p, t, dur, k, out, V) {
  const ch = PDC[Math.max(0, Math.min(PDC.length - 1, p.pdch | 0))],
    nn = ch.length,
    un = Math.max(1, Math.min(3, Math.round(p.pdun || 1))),
    de = +p.pdde || 0,
    sp = +p.pdsp || 0,
    dr = +p.pddr || 0,
    gs = +p.pdsw || 0,
    gp = +p.pdpl || 0,
    gb = +p.pdsb || 0,
    pw = p.pdpw ?? 0.5,
    pm = +p.pdpm || 0,
    pr = 0.15 + Math.pow(+p.pdpr || 0, 2) * 5,
    sk = +p.pdst || 0,
    st = t + dur + 0.02,
    f0 = 130.81 * k;
  const mix = ctx.createGain();
  mix.gain.value = 0.3 / Math.sqrt(nn * (0.5 + un * 0.5));
  mix.connect(out);
  V.o = V.o || [];
  V.ps = [];
  V.ol = [];
  const grp = (lv, need) => {
    if (!(lv > 0.001) && !need) return null;
    const g = ctx.createGain();
    g.gain.value = lv;
    g.connect(mix);
    return g;
  };
  const g1 = grp(gs, V.lm),
    g2 = grp(gp, V.lm || V.pwm),
    g3 = grp(gb, V.lm);
  V.ol[0] = g1;
  V.ol[1] = g2;
  V.ol[2] = g3;
  const drift = () => (Math.random() * 2 - 1) * dr * 7,
    clampP = (x) => Math.max(-1, Math.min(1, x));
  const sink = (node, pn, g) => {
    if (Math.abs(pn) > 0.01 && ctx.createStereoPanner) {
      const sp2 = ctx.createStereoPanner();
      sp2.pan.value = clampP(pn);
      node.connect(sp2);
      sp2.connect(g);
    } else node.connect(g);
  };
  ch.forEach((semi, ni) => {
    const tn = t + ni * sk * 0.05,
      fn = f0 * Math.pow(2, semi / 12),
      np = nn > 1 ? ((ni / (nn - 1)) * 2 - 1) * 0.5 * sp : 0;
    if (g1) {
      for (let u = 0; u < un; u++) {
        const o = ctx.createOscillator(),
          ux = un > 1 ? (u / (un - 1)) * 2 - 1 : 0;
        o.type = "sawtooth";
        o.frequency.value = fn;
        o.detune.value = ux * de + drift();
        sink(o, ux * sp + np, g1);
        o.start(tn);
        o.stop(st);
        V.o.push(o);
        V.d.push(o.detune);
      }
    }
    if (g2) {
      const o = ctx.createOscillator(),
        o2 = ctx.createOscillator(),
        inv = ctx.createGain(),
        dl = ctx.createDelay(0.1),
        sm = ni % 2 ? 1 : -1,
        dc = sm * de * 0.35 + drift(),
        pg = ctx.createGain();
      o.type = o2.type = "sawtooth";
      o.frequency.value = o2.frequency.value = fn;
      o.detune.value = o2.detune.value = dc;
      inv.gain.value = -1;
      dl.delayTime.value = Math.min(0.09, Math.max(0, pw) / fn);
      o2.connect(inv);
      inv.connect(dl);
      const pn = np - sm * sp * 0.35,
        pp = ctx.createGain();
      o.connect(pp);
      dl.connect(pp);
      sink(pp, pn, g2);
      o.start(tn);
      o2.start(tn);
      o.stop(st);
      o2.stop(st);
      V.o.push(o, o2);
      V.d.push(o.detune, o2.detune);
      V.ps.push(o.detune, o2.detune);
      (V.pd || (V.pd = [])).push({ p: dl.delayTime, k: 0.45 / fn });
      if (pm > 0.001) {
        const l = ctx.createOscillator();
        l.type = "sine";
        l.frequency.value = pr * (1 + ni * 0.09);
        pg.gain.value = (pm * 0.4) / fn;
        l.connect(pg);
        pg.connect(dl.delayTime);
        l.start(tn);
        l.stop(st);
        V.o.push(l);
      }
    }
    if (g3) {
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = fn / 2;
      o.detune.value = drift() * 0.5;
      sink(o, np * 0.4, g3);
      o.start(tn);
      o.stop(st);
      V.o.push(o);
      V.d.push(o.detune);
      V.ps.push(o.detune);
    }
  });
  if (+p.pdnz > 0.01 || V.lm) {
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    g.gain.value = (+p.pdnz || 0) * 0.6;
    s.connect(g);
    g.connect(mix);
    s.start(t, Math.random() * 0.5);
    s.stop(st);
    V.o.push(s);
    V.nz = g;
  }
}
const PDBASE = {
  pdch: 3,
  pdun: 2,
  pdde: 14,
  pdsp: 0.7,
  pdsw: 0.7,
  pdpl: 0.55,
  pdsb: 0.35,
  pdnz: 0,
  pdpw: 0.5,
  pdpm: 0.5,
  pdpr: 0.25,
  pddr: 0.3,
  pdst: 0,
  aa: 0,
  ad: 0.4,
  asus: 0.7,
  ahold: 1,
  ar: 0.5,
  ftype: 0,
  fslope: 1,
  cut: 0.6,
  res: 0.15,
  famt: 0,
  fa: 0,
  fd: 0.4,
  fsus: 0.5,
  fr: 0.4,
  voice: 0,
  legato: 0,
  glide: 0,
  tune: 0,
  skt: 0.5,
  gate: 3,
};
const PDP = [
  [
    "Warm Juno pad",
    {
      pdch: 4,
      pdun: 2,
      pdde: 14,
      pdsp: 0.75,
      pdsw: 0.6,
      pdpl: 0.6,
      pdsb: 0.35,
      pdpm: 0.55,
      pdpr: 0.2,
      pddr: 0.3,
      aa: 0.35,
      ad: 0.5,
      asus: 0.8,
      ar: 0.7,
      cut: 0.5,
      res: 0.15,
      famt: 0.15,
      fa: 0.3,
      fd: 0.6,
      fsus: 0.6,
      fr: 0.5,
      gate: 4,
    },
  ],
  [
    "Prophet strings",
    {
      pdch: 3,
      pdun: 3,
      pdde: 20,
      pdsp: 0.9,
      pdsw: 0.85,
      pdpl: 0.25,
      pdsb: 0.1,
      pdpm: 0.2,
      pdpr: 0.15,
      pddr: 0.45,
      aa: 0.5,
      ad: 0.5,
      asus: 0.85,
      ar: 0.9,
      cut: 0.62,
      res: 0.1,
      famt: 0.2,
      fa: 0.5,
      fd: 0.6,
      fsus: 0.7,
      fr: 0.7,
      gate: 4,
    },
  ],
  [
    "Sweeping PWM",
    {
      pdch: 1,
      pdun: 1,
      pdde: 8,
      pdsp: 0.6,
      pdsw: 0.15,
      pdpl: 0.9,
      pdsb: 0.3,
      pdpm: 0.85,
      pdpr: 0.35,
      pddr: 0.25,
      aa: 0.2,
      ad: 0.4,
      asus: 0.8,
      ar: 0.6,
      cut: 0.45,
      res: 0.25,
      famt: 0.25,
      fa: 0.1,
      fd: 0.6,
      fsus: 0.4,
      fr: 0.5,
      gate: 4,
    },
  ],
  [
    "Slow swell",
    {
      pdch: 8,
      pdun: 2,
      pdde: 16,
      pdsp: 0.8,
      pdsw: 0.65,
      pdpl: 0.4,
      pdsb: 0.3,
      pdpm: 0.4,
      pdpr: 0.1,
      aa: 0.85,
      ad: 0.6,
      asus: 0.85,
      ar: 1.2,
      cut: 0.3,
      res: 0.2,
      famt: 0.5,
      fa: 0.85,
      fd: 0.6,
      fsus: 0.7,
      fr: 1,
      gate: 6,
    },
  ],
  [
    "Dark drone",
    {
      pdch: 2,
      pdun: 2,
      pdde: 10,
      pdsp: 0.5,
      pdsw: 0.5,
      pdpl: 0.3,
      pdsb: 0.7,
      pdpm: 0.35,
      pdpr: 0.08,
      aa: 0.6,
      ad: 0.5,
      asus: 0.9,
      ar: 1.1,
      cut: 0.22,
      res: 0.3,
      famt: 0.1,
      fa: 0.6,
      fd: 0.6,
      fsus: 0.6,
      fr: 0.8,
      tune: -12,
      gate: 8,
    },
  ],
  [
    "Sus4 shimmer",
    {
      pdch: 6,
      pdun: 3,
      pdde: 25,
      pdsp: 1,
      pdsw: 0.8,
      pdpl: 0.1,
      pdsb: 0,
      pdpm: 0.3,
      pdpr: 0.2,
      pddr: 0.5,
      aa: 0.3,
      ad: 0.4,
      asus: 0.8,
      ar: 0.8,
      cut: 0.85,
      res: 0.1,
      gate: 4,
    },
  ],
  [
    "Major 9 dream",
    {
      pdch: 11,
      pdun: 2,
      pdde: 18,
      pdsp: 0.85,
      pdsw: 0.55,
      pdpl: 0.5,
      pdsb: 0.2,
      pdpm: 0.5,
      pdpr: 0.18,
      aa: 0.45,
      ad: 0.5,
      asus: 0.8,
      ar: 1,
      cut: 0.55,
      res: 0.15,
      famt: 0.2,
      fa: 0.4,
      fd: 0.6,
      fsus: 0.6,
      fr: 0.7,
      gate: 5,
    },
  ],
  [
    "Open minor",
    {
      pdch: 13,
      pdun: 2,
      pdde: 12,
      pdsp: 0.8,
      pdsw: 0.7,
      pdpl: 0.4,
      pdsb: 0.3,
      pdpm: 0.4,
      pdpr: 0.22,
      aa: 0.25,
      ad: 0.5,
      asus: 0.75,
      ar: 0.8,
      cut: 0.45,
      res: 0.2,
      famt: 0.25,
      fa: 0.2,
      fd: 0.5,
      fsus: 0.5,
      fr: 0.5,
      gate: 4,
    },
  ],
  [
    "Soft brass stab",
    {
      pdch: 1,
      pdun: 2,
      pdde: 10,
      pdsp: 0.5,
      pdsw: 0.8,
      pdpl: 0.4,
      pdsb: 0.3,
      pdpm: 0.15,
      aa: 0.03,
      ad: 0.35,
      asus: 0.5,
      ar: 0.25,
      cut: 0.28,
      res: 0.2,
      famt: 0.55,
      fa: 0,
      fd: 0.35,
      fsus: 0.3,
      fr: 0.2,
      gate: 1.5,
    },
  ],
  [
    "Airy choir",
    {
      pdch: 3,
      pdun: 3,
      pdde: 15,
      pdsp: 0.9,
      pdsw: 0.2,
      pdpl: 0.85,
      pdsb: 0.15,
      pdnz: 0.12,
      pdpm: 0.3,
      pdpr: 0.15,
      pddr: 0.5,
      aa: 0.5,
      ad: 0.5,
      asus: 0.8,
      ar: 1,
      cut: 0.4,
      res: 0.3,
      famt: 0.1,
      fa: 0.4,
      fd: 0.5,
      fsus: 0.6,
      fr: 0.7,
      gate: 5,
    },
  ],
  [
    "Power stack",
    {
      pdch: 14,
      pdun: 2,
      pdde: 16,
      pdsp: 0.8,
      pdsw: 0.9,
      pdpl: 0.3,
      pdsb: 0.4,
      pdpm: 0.3,
      aa: 0.05,
      ad: 0.4,
      asus: 0.8,
      ar: 0.5,
      cut: 0.5,
      res: 0.2,
      famt: 0.3,
      fa: 0,
      fd: 0.5,
      fsus: 0.5,
      fr: 0.4,
      gate: 3,
    },
  ],
  [
    "Fat unison lead",
    {
      pdch: 0,
      pdun: 3,
      pdde: 22,
      pdsp: 0.7,
      pdsw: 0.85,
      pdpl: 0.4,
      pdsb: 0.3,
      pdpm: 0.25,
      aa: 0,
      ad: 0.3,
      asus: 0.75,
      ar: 0.2,
      cut: 0.55,
      res: 0.25,
      famt: 0.3,
      fa: 0,
      fd: 0.3,
      fsus: 0.5,
      fr: 0.2,
      voice: 1,
      legato: 1,
      glide: 40,
      gate: 1,
    },
  ],
];
function pdApply(i) {
  const P = PDP[i];
  if (!P) return;
  Object.assign(S.tracks[S.sel].p, PDBASE, P[1]);
}
function chUi() {
  const tr = S.tracks[S.sel],
    m = tr.p.mach | 0,
    pad = m === 8,
    on = pad || CHM.includes(m),
    w = $("kchw");
  w.hidden = !on;
  if (!on) return;
  const ck = pad ? "pdch" : "chd",
    sk = pad ? "pdst" : "chs",
    sel = $("kchord"),
    sig = pad ? "p" : "g";
  if (sel.dataset.s !== sig) {
    sel.dataset.s = sig;
    sel.innerHTML = "";
    (pad ? PDCN : CHDN).forEach((n, i) => sel.add(new Option(n, i)));
  }
  const poly = vmax(tr.p) > 1 || pad;
  sel.disabled = !poly;
  $("kstrum").disabled = !poly;
  w.title = poly
    ? "Chord: every key or step plays the whole chord, with the note as its root. In Lock mode, a change applies to the selected step only."
    : "A chord needs Voices set to Poly. Change Voices on Source.";
  if (document.activeElement !== sel) sel.value = String(kget(tr, ck, "k") | 0);
  const ss = $("kstrum");
  if (document.activeElement !== ss) ss.value = kget(tr, sk, "k");
}
$("kchord").onchange = (e) => {
  const pad = (S.tracks[S.sel].p.mach | 0) === 8;
  knobInput(pad ? "pdch" : "chd", +e.target.value);
};
$("kstrum").oninput = (e) => {
  const pad = (S.tracks[S.sel].p.mach | 0) === 8;
  knobInput(pad ? "pdst" : "chs", +e.target.value);
};
function pdUi() {
  const tr = S.tracks[S.sel],
    on = (tr.p.mach | 0) === 8 && PAGE === "Source";
  $("pdrow").hidden = !on;
}
{
  const s = $("pdpre");
  s.add(new Option("Choose…", ""));
  PDP.forEach((x, i) => s.add(new Option(x[0], i)));
  s.onchange = (e) => {
    const v = e.target.value;
    if (v === "") return;
    pdApply(+v);
    e.target.value = "";
    S.msg = "Loaded the " + PDP[+v][0].toLowerCase() + " sound.";
    S.dirty = 1;
    queueSave();
    buildK();
    renderWave();
    paint();
  };
}
function fmDia(p) {
  const A = FMA[Math.max(0, Math.min(7, p.fmal | 0))],
    dep = {},
    dp = (n) => {
      if (dep[n] != null) return dep[n];
      if (A.o.includes(n)) return (dep[n] = 0);
      return (dep[n] = 1 + Math.max(...A.m.filter((x) => x[0] === n).map((x) => dp(x[1]))));
    };
  const ops = [1, 2, 3, 4].filter((n) => fmRole(A, n)),
    mx = Math.max(...ops.map(dp)),
    rows = [];
  ops.forEach((n) => {
    (rows[dp(n)] = rows[dp(n)] || []).push(n);
  });
  const W = 150,
    H = 34 + mx * 34,
    pos = {};
  rows.forEach((r, d) => {
    if (r)
      r.forEach((n, i) => {
        pos[n] = { x: ((i + 1) * W) / (r.length + 1), y: H - 22 - d * 34 };
      });
  });
  const ink = "rgba(255,255,255,.75)";
  let s =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" width="' +
    W +
    '" height="' +
    H +
    '" role="img" aria-label="Algorithm ' +
    ((p.fmal | 0) + 1) +
    '" style="vertical-align:middle">';
  A.m.forEach(([a, b]) => {
    const u = pos[a],
      v = pos[b];
    if (!u || !v) return;
    const x1 = u.x,
      y1 = u.y + 9,
      x2 = v.x,
      y2 = v.y - 9,
      an = Math.atan2(y2 - y1, x2 - x1),
      hx = x2 - Math.cos(an) * 0,
      hy = y2 - Math.sin(an) * 0;
    s +=
      '<line x1="' +
      x1 +
      '" y1="' +
      y1 +
      '" x2="' +
      x2 +
      '" y2="' +
      y2 +
      '" stroke="' +
      ink +
      '" stroke-width="1.5"/><path d="M' +
      hx +
      " " +
      hy +
      "l" +
      -Math.cos(an - 0.45) * 6 +
      " " +
      -Math.sin(an - 0.45) * 6 +
      "M" +
      hx +
      " " +
      hy +
      "l" +
      -Math.cos(an + 0.45) * 6 +
      " " +
      -Math.sin(an + 0.45) * 6 +
      '" stroke="' +
      ink +
      '" stroke-width="1.5" fill="none"/>';
  });
  ops.forEach((n) => {
    const q = pos[n],
      car = A.o.includes(n);
    s +=
      '<rect x="' +
      (q.x - 10) +
      '" y="' +
      (q.y - 9) +
      '" width="20" height="18" rx="4" fill="' +
      (car ? COL[S.sel] : "none") +
      '" fill-opacity="' +
      (car ? 0.3 : 0) +
      '" stroke="' +
      ink +
      '" stroke-width="1.5"/><text x="' +
      q.x +
      '" y="' +
      (q.y + 4.5) +
      '" text-anchor="middle" font-size="12" fill="' +
      ink +
      '" font-family="sans-serif">' +
      n +
      "</text>";
    if (car)
      s +=
        '<line x1="' +
        q.x +
        '" y1="' +
        (q.y + 9) +
        '" x2="' +
        q.x +
        '" y2="' +
        (q.y + 16) +
        '" stroke="' +
        ink +
        '" stroke-width="1.5"/>';
  });
  if (pos[4] && +p.fmfb > 0.001) {
    const q = pos[4];
    s +=
      '<path d="M' +
      (q.x + 10) +
      " " +
      (q.y - 3) +
      'c9 -8 9 14 0 6" fill="none" stroke="' +
      ink +
      '" stroke-width="1.5"/>';
  }
  return s + "</svg>";
}
let FMSIG = "";
function fmUi() {
  const tr = S.tracks[S.sel],
    on = (tr.p.mach | 0) === 7 && PAGE === "Source";
  $("fmrow").hidden = !on;
  if (!on) return;
  const sg = S.sel + ":" + (tr.p.fmal | 0) + ":" + (+tr.p.fmfb > 0.001 ? 1 : 0) + ":" + COL[S.sel];
  if (sg !== FMSIG) {
    FMSIG = sg;
    $("fmdia").innerHTML = fmDia(tr.p);
  }
}
{
  const s = $("fmpre");
  s.add(new Option("Choose…", ""));
  FMN.forEach((n, i) => s.add(new Option(n, i)));
  s.onchange = (e) => {
    const v = e.target.value;
    if (v === "") return;
    fmApply(+v);
    e.target.value = "";
    FMSIG = "";
    S.msg = "Loaded the " + FMN[+v].toLowerCase() + " sound.";
    S.dirty = 1;
    queueSave();
    buildK();
    renderWave();
    paint();
  };
}
async function dsBounce() {
  init();
  const i = S.sel,
    tr = S.tracks[i];
  if ((tr.p.mach | 0) !== 5) return;
  const p = { ...tr.p },
    sr = 44100,
    aa = tm(p.aa),
    dl = dsLen(p),
    ar = tm(p.ar),
    len = Math.min(5, aa + dl + ar + 0.1),
    off = new OfflineAudioContext(1, Math.ceil(sr * len), sr),
    sv = [ctx, noise];
  ctx = off;
  noise = off.createBuffer(1, sr, sr);
  {
    const nd = noise.getChannelData(0);
    for (let j = 0; j < sr; j++) nd[j] = Math.random() * 2 - 1;
  }
  try {
    const g = off.createGain();
    g.connect(off.destination);
    adsr(g.gain, 0, aa, 0.001, 1, ar, 0, 0, 1, dl, true);
    dsyn(p, 0, len, Math.pow(2, p.tune / 12), g, { d: [] });
  } finally {
    [ctx, noise] = sv;
  }
  const b0 = await off.startRendering(),
    d0 = b0.getChannelData(0);
  let pk = 0,
    lst = 0;
  for (let j = 0; j < d0.length; j++) {
    const a = Math.abs(d0[j]);
    if (a > pk) pk = a;
  }
  for (let j = d0.length - 1; j > 0; j--) {
    if (Math.abs(d0[j]) > pk * 0.004) {
      lst = j;
      break;
    }
  }
  const nn = Math.max(512, Math.min(d0.length, lst + Math.round(sr * 0.03))),
    b = ctx.createBuffer(1, nn, sr),
    d = b.getChannelData(0);
  for (let j = 0; j < nn; j++) d[j] = d0[j] * (pk > 0 ? 0.9 / pk : 1);
  for (let j = 0; j < Math.min(nn, 441); j++) d[nn - 1 - j] *= j / 441;
  const nm = DSN[p.dytype | 0] + " synth";
  addPool(b, nm);
  useBuf(b, nm);
  tr.p.mach = 0;
  tr.p.tune = 0;
  buildK();
  S.msg =
    "Bounced the " +
    DSN[p.dytype | 0].toLowerCase() +
    " to a sample on " +
    TN(i) +
    ". It's in the pool too. Engine is back on One shot.";
  queueSave();
  paint();
}
