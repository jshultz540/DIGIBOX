/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 11-kits-pool.js: Kits, loading a sample on a track, the sample pool. */
function fullReset(i) {
  const t = S.tracks[i];
  t.p = { ...DEF, ...PRE[i] };
  t.scA = {};
  t.scB = {};
  t.buf = null;
  t.base = null;
  for (const n in S.pb) {
    if (pkOn(n)) S.pb[n][i] = 0;
    else delete S.pb[n][i];
  }
  t.sl = 0;
  t.mg = 0;
  t.mp = "";
  t.nb = false;
  t.mute = false;
  t.solo = false;
  NAMES[i] = ORIG[i];
  COL[i] = ORC[i];
  t.steps.forEach((s) => {
    s.on = false;
    s.lk = {};
    s.cond = "always";
  });
  if (S.sel === i) S.ed = null;
  applyLook();
  S.msg = "Fully reset " + ORIG[i] + ": sound, sample, name, colour and the pattern " + PL[S.pat] + " steps.";
  queueSave();
  paint();
}
const KITN = [
  "Kick",
  "Snare",
  "Clap",
  "Hat",
  "Open",
  "Tom",
  "Rim",
  "Cow",
  "Clave",
  "Conga",
  "Shaker",
  "Crash",
  "Bass",
  "Stab",
  "Pluck",
  "Pad",
];
const KITS_F = [
  { id: "f:dsyn", name: "Drum synth" },
  { id: "f:808", name: "808 Kit" },
  { id: "f:909", name: "909 Kit" },
  { id: "f:cr78", name: "CR-78 Kit" },
  { id: "f:606", name: "606 Kit" },
  { id: "f:lofi", name: "Lo-Fi Dust Kit" },
];
const KITC = {};
function kitMake(id) {
  const SR = 44100,
    TP = Math.PI * 2;
  const P = {
    "f:808": {
      k: [52, 150, 0.04, 0.9, 0.12],
      sn: [185, 0.09, 1400, 0.16, 0.55],
      cl: [1500, 0.22],
      hh: [0.04, 7500],
      oh: [0.32, 7000],
      tm: [105, 180, 0.06, 0.5],
      cw: [540, 800, 0.22],
      cv: [2400, 0.03],
      cg: [330, 400, 0.3],
      sh: [6500, 0.11],
      cr: [0.9, 5200],
      bs: [55, 0.7],
      hit: 1,
    },
    "f:cr78": {
      k: [62, 115, 0.03, 0.2, 0.05],
      sn: [235, 0.08, 2600, 0.1, 0.35],
      cl: [1100, 0.12],
      hh: [0.022, 8800],
      oh: [0.16, 8200],
      tm: [140, 175, 0.04, 0.28],
      cw: [620, 930, 0.11],
      cv: [2500, 0.022],
      cg: [400, 470, 0.18],
      sh: [5200, 0.07],
      cr: [0.6, 6200],
      bs: [62, 0.4],
      hit: 0,
    },
    "f:606": {
      k: [60, 175, 0.025, 0.17, 0.2],
      sn: [205, 0.05, 2300, 0.12, 0.6],
      cl: [1300, 0.13],
      hh: [0.022, 9000],
      oh: [0.2, 8600],
      tm: [155, 215, 0.04, 0.2],
      cw: [600, 880, 0.11],
      cv: [2700, 0.02],
      cg: [380, 450, 0.15],
      sh: [7200, 0.06],
      cr: [0.7, 6800],
      bs: [52, 0.3],
      hit: 1,
    },
    "f:909": {
      k: [48, 230, 0.03, 0.38, 0.35],
      sn: [215, 0.07, 1800, 0.2, 0.85],
      cl: [1250, 0.18],
      hh: [0.03, 9000],
      oh: [0.24, 8500],
      tm: [120, 220, 0.05, 0.32],
      cw: [560, 845, 0.16],
      cv: [2600, 0.02],
      cg: [360, 430, 0.22],
      sh: [7500, 0.08],
      cr: [1.1, 6500],
      bs: [49, 0.45],
      hit: 2,
    },
  }[id === "f:lofi" ? "f:909" : id];
  let sd = { "f:808": 7, "f:909": 11, "f:cr78": 17, "f:606": 19 }[id] || 13;
  const clean = id === "f:808" || id === "f:cr78";
  const rnd = () => {
    sd ^= sd << 13;
    sd ^= sd >>> 17;
    sd ^= sd << 5;
    return (sd >>> 0) / 2147483648 - 1;
  };
  const mk = (len, fn) => {
    const n = Math.floor(SR * len),
      d = new Float32Array(n);
    fn(d, n);
    return d;
  };
  const exp = (t, dc) => Math.exp(-t / dc),
    saw = (p) => 2 * (p - Math.floor(p)) - 1,
    sq = (p) => (p - Math.floor(p) < 0.5 ? 1 : -1);
  const hpN = (fc) => {
    let y = 0;
    const a = 1 - Math.exp((-TP * fc) / SR);
    return (x) => {
      y += a * (x - y);
      return x - y;
    };
  };
  const lpN = (fc) => {
    let y = 0;
    const a = 1 - Math.exp((-TP * Math.min(fc, SR / 3)) / SR);
    return (x) => {
      y += a * (x - y);
      return y;
    };
  };
  const sine = (f0, f1, tau) => {
    let ph = 0;
    return (t) => {
      ph += (f1 + (f0 - f1) * Math.exp(-t / tau)) / SR;
      return Math.sin(TP * ph);
    };
  };
  const metal = (base) => [2, 3, 4.16, 5.43, 6.79, 8.21].map((r) => base * r);
  const o = {};
  {
    const [f1, f0, tau, dec, cl] = P.k;
    o.Kick = mk(Math.min(1.2, dec * 2.6 + 0.1), (d, n) => {
      const s = sine(f0, f1, tau);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = s(t) * exp(t, dec) + cl * rnd() * exp(t, 0.004);
      }
    });
  }
  {
    const [tf, td, hp, nd, mx] = P.sn;
    o.Snare = mk(0.4, (d, n) => {
      const s = sine(tf * 1.3, tf, 0.02),
        h = hpN(hp);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = s(t) * exp(t, td) * 0.9 + h(rnd()) * exp(t, nd) * mx;
      }
    });
  }
  {
    const [bp, dec] = P.cl;
    o.Clap = mk(0.45, (d, n) => {
      const h = hpN(bp * 0.6),
        l = lpN(bp * 3);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let e = 0;
        for (let k = 0; k < 3; k++) {
          const tt = t - k * 0.011;
          if (tt >= 0) e += exp(tt, 0.004);
        }
        const tail = t >= 0.033 ? exp(t - 0.033, dec * 0.5) : 0;
        d[i] = l(h(rnd())) * (e * 0.6 + tail);
      }
    });
  }
  const HF = [205.3, 304.4, 369.6, 522.7, 540, 800],
    hatG = (dc, hp, nz, len, att) =>
      mk(len, (d, n) => {
        const h1 = hpN(hp),
          h2 = hpN(hp),
          l = lpN(Math.min(16000, hp * 2.6)),
          pk = [0, 0, 0, 0, 0, 0];
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          let s = 0;
          for (let k = 0; k < 6; k++) s += sq(HF[k] * (clean ? 1 : 1.04) * t) * (k % 2 ? 0.8 : 1);
          s = s / 4 + rnd() * nz;
          d[i] = l(h2(h1(s))) * Math.min(1, t / att) * (exp(t, dc) * 0.85 + exp(t, dc * 0.25) * 0.5);
        }
      });
  {
    const [dc, hp] = P.hh;
    o.Hat = hatG(dc, hp * 0.8, clean ? 0.12 : id === "f:606" ? 0.22 : 0.35, dc * 4 + 0.05, 0.0005);
  }
  {
    const [dc, hp] = P.oh;
    o.Open = hatG(dc * 0.9, hp * 0.75, clean ? 0.1 : id === "f:606" ? 0.2 : 0.3, dc * 1.8 + 0.1, 0.0008);
  }
  {
    const [f1, f0, tau, dc] = P.tm;
    o.Tom = mk(dc * 2.4 + 0.1, (d, n) => {
      const s = sine(f0, f1, tau);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = s(t) * exp(t, dc) + 0.1 * rnd() * exp(t, 0.006);
      }
    });
  }
  o.Rim = mk(0.12, (d, n) => {
    const a = sine(1700, 1650, 0.01),
      b = sine(480, 470, 0.01);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      d[i] = (a(t) * 0.6 + b(t) * 0.5) * exp(t, 0.012) + rnd() * exp(t, 0.003) * 0.5;
    }
  });
  {
    const [a, b, dc] = P.cw;
    o.Cow = mk(dc * 2.5 + 0.05, (d, n) => {
      const l = lpN(3500),
        h = hpN(300);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = h(l(sq(a * t) + sq(b * t))) * (exp(t, 0.008) * 0.7 + exp(t, dc) * 0.3);
      }
    });
  }
  {
    const [f, dc] = P.cv;
    o.Clave = mk(dc * 5, (d, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = Math.sin(TP * f * t) * exp(t, dc);
      }
    });
  }
  {
    const [f1, f0, dc] = P.cg;
    o.Conga = mk(dc * 2.5 + 0.1, (d, n) => {
      const s = sine(f0, f1, 0.05);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = s(t) * exp(t, dc) + 0.15 * rnd() * exp(t, 0.005);
      }
    });
  }
  {
    const [fc, dc] = P.sh;
    o.Shaker = mk(dc * 2.2 + 0.06, (d, n) => {
      const h = hpN(fc * 0.6),
        l = lpN(fc * 1.8);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = l(h(rnd())) * Math.min(1, t / 0.012) * exp(t, dc);
      }
    });
  }
  {
    const [dc, hp] = P.cr;
    o.Crash = mk(Math.min(2, dc * 2.4), (d, n) => {
      const F = metal(hp / 10),
        h = hpN(hp * 0.6);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (const f of F) s += sq(f * t);
        d[i] = h((s / 6) * 0.5 + rnd() * 0.7) * (exp(t, dc) * 0.8 + exp(t, 0.04) * 0.5);
      }
    });
  }
  {
    const [f, dc] = P.bs;
    o.Bass = mk(dc * 2 + 0.2, (d, n) => {
      const l = lpN(400);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = (Math.sin(TP * f * t) + 0.4 * l(saw(f * t))) * Math.min(1, t / 0.004) * exp(t, dc);
      }
    });
  }
  {
    const hit = P.hit;
    o.Stab = mk(0.55, (d, n) => {
      const l = lpN(1800 + hit * 600);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (const f of [220, 261.63, 329.63]) s += sq(f * t) * 0.5 + saw(f * 1.004 * t) * 0.5;
        d[i] = l(s / 3) * exp(t, 0.22);
      }
    });
  }
  o.Pluck = mk(0.9, (d, n) => {
    const L = Math.round(SR / (id === "f:808" ? 196 : 220)),
      b = new Float32Array(L);
    for (let i = 0; i < L; i++) b[i] = rnd();
    let p = 0;
    for (let i = 0; i < n; i++) {
      const j = (p + 1) % L;
      d[i] = b[p];
      b[p] = 0.498 * (b[p] + b[j]);
      p = j;
    }
  });
  o.Pad = mk(1.3, (d, n) => {
    const l = lpN(1400);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let s = 0;
      for (const c of [0, 0.7, -0.7]) s += saw(220 * Math.pow(2, c / 100) * t);
      d[i] = l(s / 3) * Math.min(1, t / 0.2) * (t > 1 ? Math.max(0, 1.3 - t) / 0.3 : 1);
    }
  });
  const out = KITN.map((nm) => {
    let d = o[nm];
    if (id === "f:lofi") {
      const hi = nm === "Hat" || nm === "Open" || nm === "Shaker" || nm === "Crash",
        l = lpN(hi ? 12000 : 5500),
        st = hi ? 1 : 3,
        q = hi ? 48 : 64;
      let hold = 0;
      for (let i = 0; i < d.length; i++) {
        if (i % st === 0) hold = Math.round(l(d[i]) * q) / q;
        d[i] = hold + (hi ? 0 : rnd() * 0.012);
      }
    }
    let m = 0;
    for (const v of d) m = Math.max(m, Math.abs(v));
    const g = m > 0 ? 0.9 / m : 1,
      fo = Math.floor(SR * 0.012);
    for (let i = 0; i < d.length; i++) {
      let v = d[i] * g;
      if (i > d.length - fo) v *= (d.length - i) / fo;
      d[i] = v;
    }
    const b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: SR });
    b.copyToChannel(d, 0);
    return b;
  });
  return out;
}
function kitFactory(id) {
  return KITC[id] || (KITC[id] = kitMake(id));
}

let KU = [];
const kitCur = () => (pkOn(S.pat) && S.pkn[S.pat]) || "";
function kitOpts() {
  const s = $("kitsel");
  s.innerHTML = "";
  const o = (v, t, p) => {
    const e = document.createElement("option");
    e.value = v;
    e.textContent = t;
    (p || s).appendChild(e);
  };
  o("", "Kit…");
  const g = document.createElement("optgroup");
  g.label = "Factory";
  o("f:synth", "Built-in synth voices", g);
  KITS_F.forEach((k) => o(k.id, k.name, g));
  s.appendChild(g);
  if (KU.length) {
    const u = document.createElement("optgroup");
    u.label = "My kits";
    KU.forEach((k) => o(k.id, k.name, u));
    s.appendChild(u);
  }
  s.value = kitCur();
  if (s.value !== kitCur()) s.value = "";
  $("kitdel").disabled = !/^u:/.test(s.value);
  {
    const bs = s.value && s.value !== "f:synth" && s.value !== "f:dsyn" ? kitBufs(s.value) : null;
    $("kitexp").disabled = !(bs && bs.some(Boolean));
  }
}
const nmFix = (n, i) => (n === SND[i] ? ORIG[i] : n);
function capOf(i) {
  const t = S.tracks[i];
  if (!t) return "";
  if ((t.p.mach | 0) === 6) return "Synth";
  if ((t.p.mach | 0) === 7) return "FM";
  if ((t.p.mach | 0) === 8) return "Pad";
  if ((t.p.mach | 0) === 5)
    return (
      [
        "Kick",
        "Snare",
        "Clap",
        "Hat",
        "Open",
        "Tom",
        "Rim",
        "Cow",
        "Clave",
        "Conga",
        "Crash",
        "Shaker",
        "Bongo",
        "Tri",
        "Tamb",
        "Snap",
      ][t.p.dytype | 0] || ""
    );
  const b = t.buf;
  if (b) {
    const p = POOL.find((x) => x.buf === b);
    return p ? p.name : BN.get(b) || "Sample";
  }
  return SND[i];
}
const TN = (i) => (NAMES[i] === ORIG[i] ? "track " + (i + 1) : NAMES[i]),
  TL = (i) => {
    const c = capOf(i);
    return NAMES[i] + (c && c !== NAMES[i] ? " · " + c : "");
  };
function trLbl(el, i, pad) {
  el.textContent = NAMES[i];
  const c = pad && S.lv ? lvCap(i) : capOf(i);
  if (c) {
    const s = document.createElement("span");
    s.className = "cp";
    s.textContent = c;
    el.appendChild(s);
  }
}
function kitBufs(id) {
  if (id === "f:synth" || id === "f:dsyn") return Array(16).fill(null);
  if (id.startsWith("f:")) {
    const bs = kitFactory(id);
    (bs || []).forEach((b, j) => {
      if (b && !BN.has(b)) BN.set(b, (kitName(id).replace(/ Kit$/, "") + " " + (KITN[j] || "")).trim());
    });
    return bs;
  }
  const k = KU.find((x) => x.id === id);
  return k ? k.bufs : null;
}
function kitName(id) {
  return id === "f:synth"
    ? "Built-in synth voices"
    : (KITS_F.find((k) => k.id === id) || KU.find((k) => k.id === id) || {}).name || "kit";
}
function kitApply(id) {
  const bufs = kitBufs(id);
  if (!bufs) return;
  init();
  pbStore();
  const tg = pgOn() ? S.psel.slice() : [S.pat];
  S.kitU = {
    pb: Object.fromEntries(Object.entries(S.pb).map(([n, o]) => [n, { ...o }])),
    kn: { ...S.pkn },
    tp: S.tracks.map((t) => ({ mach: t.p.mach, dytype: t.p.dytype, aa: t.p.aa, ar: t.p.ar })),
  };
  S.tracks.forEach((t, i) => {
    if (id === "f:dsyn") {
      if (i < 16) {
        Object.assign(t.p, {
          mach: 5,
          dytype: i < 10 ? i : i === 10 ? 11 : i === 11 ? 10 : i,
          aa: DEF.aa,
          ar: DEF.ar,
          dydec: 0.5,
          dytone: 0.5,
          dypun: 0.5,
          dynz: 0.5,
          tune: 0,
        });
      } else if ((t.p.mach | 0) >= 5) t.p.mach = 0;
    } else if ((t.p.mach | 0) >= 5) t.p.mach = 0;
  });
  tg.forEach((n) => {
    S.pb[n] = {};
    bufs.forEach((x, i) => {
      S.pb[n][i] = x || 0;
    });
    S.pkn[n] = id;
  });
  pbEnter(S.pat);
  kitOpts();
  $("kitundo").hidden = false;
  S.msg =
    "Loaded " +
    kitName(id) +
    " on " +
    (tg.length > 1 ? "patterns " + tg.map((n) => PL[n]).join(", ") : "pattern " + PL[S.pat]) +
    "." +
    (id === "f:dsyn"
      ? " All 16 tracks are now drum synth voices (Kick to Conga, Shaker on 11, Cymbal on 12, Bongo on 13, Triangle on 14, Tambourine on 15, Finger snap on 16). Steps are unchanged."
      : " Parameters and steps are unchanged.");
  if (!S.playing && !S.sl) trig(S.sel, -1, ctx.currentTime + 0.01, 60 / $("bpm").value / 4);
  S.dirty = 1;
  queueSave();
  buildK();
  syncMachine();
  renderWave();
  paint();
}
function kitUndo() {
  const u = S.kitU;
  if (!u) return;
  S.pb = u.pb;
  S.pkn = u.kn;
  S.kitU = null;
  if (u.tp)
    S.tracks.forEach((t, i) => {
      if (u.tp[i]) Object.assign(t.p, u.tp[i]);
    });
  $("kitundo").hidden = true;
  pbEnter(S.pat);
  kitOpts();
  S.msg = "Put the previous samples back.";
  S.dirty = 1;
  queueSave();
  buildK();
  syncMachine();
  renderWave();
  paint();
}
async function kitSaveUser() {
  try {
    await dbSet(
      KU.map((k) => ({ id: k.id, name: k.name, bufs: k.bufs.map(serBuf) })),
      "kits",
    );
  } catch (e) {
    S.msg = "Couldn’t store the kit on this device.";
    paint();
  }
}
async function kitLoadUser() {
  try {
    const l = await dbGet("kits");
    if (Array.isArray(l)) KU = l.map((k) => ({ id: k.id, name: k.name, bufs: k.bufs.map(desBuf) }));
  } catch (e) {}
  kitOpts();
}
function kitNameOpen(on) {
  const i = $("kitnm");
  i.hidden = !on;
  $("kitsave").hidden = false;
  if (on) {
    pbStore();
    if (!S.tracks.some((t) => t.buf)) {
      i.hidden = true;
      S.msg = "Kits hold samples, and every track here is still a built-in sound. Load or apply some samples first.";
      paint();
      return;
    }
    i.value = "";
    i.focus();
  }
}
const SMPK = ["start", "end", "lstart", "lend", "tstart", "tend", "mcut", "ss"];
const smpPar = (b) => ({
  aa: 0,
  ad: 0.1,
  asus: 1,
  ahold: 1,
  ar: 0.15,
  fa: 0,
  fd: 0.3,
  fr: 0.2,
  cut: 1,
  famt: 0,
  gate: Math.min(4, Math.max(0.1, b.duration / (60 / $("bpm").value / 4))),
});
function smpFresh(t) {
  SMPK.forEach((k) => {
    const d = DEF[k];
    t.p[k] = Array.isArray(d) ? d.slice() : d && typeof d === "object" ? { ...d } : d;
    delete t.scA[k];
    delete t.scB[k];
  });
}
function useBuf(b, fname) {
  const i = S.sel,
    t = S.tracks[i];
  t.buf = b;
  t.sl = 0;
  Object.assign(t.p, smpPar(b));
  smpFresh(t);
  if (fname) BN.set(b, fname.replace(/\.[^.]+$/, "").slice(0, 24));
  S.msg =
    "Loaded " +
    fname +
    " on track " +
    (i + 1) +
    ". Amp is set to play the whole sample, and Start, End and loop points are reset.";
  S.msgAct = {
    msg: S.msg,
    label: "Reset track settings",
    fn: () => {
      const t2 = S.tracks[i];
      if (!t2 || t2.buf !== b) return;
      t2.p = { ...DEF, ...PRE[i] };
      t2.scA = {};
      t2.scB = {};
      Object.assign(t2.p, smpPar(b));
      applyLook();
      S.msg = "Reset all the sound settings on " + TN(i) + ". The sample and steps are unchanged.";
      queueSave();
      buildK();
      paint();
    },
  };
  if (!S.playing) trig(S.sel, 0, ctx.currentTime, 60 / $("bpm").value / 4);
  queueSave();
}
async function loadFile(f) {
  if (!f) return;
  init();
  try {
    const b = await ctx.decodeAudioData(await f.arrayBuffer());
    addPool(b, f.name);
    useBuf(b, f.name);
  } catch (x) {
    S.msg = "Couldn’t read that file. Try a WAV or MP3.";
  }
  paint();
}
let POOL = [],
  PV = null,
  PVi = -1;
S.pb = {};
S.pkn = {};
const newId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function factoryPool() {
  const SR = 44100,
    TP = Math.PI * 2;
  const mk = (name, dur, fn) => {
    const n = Math.floor(SR * dur),
      d = new Float32Array(n);
    fn(d, n);
    let m = 0;
    for (let i = 0; i < n; i++) if (Math.abs(d[i]) > m) m = Math.abs(d[i]);
    const g = m > 0 ? 0.85 / m : 1,
      fo = Math.floor(SR * 0.02);
    for (let i = 0; i < n; i++) {
      let v = d[i] * g;
      if (i > n - fo) v *= (n - i) / fo;
      d[i] = v;
    }
    const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR });
    b.copyToChannel(d, 0);
    return { id: newId(), name, buf: b, fac: 1 };
  };
  const env = (t, a, dc, sus, rl, len) =>
    t < a
      ? t / a
      : t < a + dc
        ? 1 - ((1 - sus) * (t - a)) / dc
        : t < len - rl
          ? sus
          : Math.max(0, (sus * (len - t)) / rl);
  const saw = (ph) => 2 * (ph - Math.floor(ph)) - 1,
    sq = (ph) => (ph - Math.floor(ph) < 0.5 ? 1 : -1);
  const svf = (q) => {
    let lo = 0,
      bd = 0;
    return (x, fc) => {
      const f = 2 * Math.sin((Math.PI * Math.min(fc, SR / 6)) / SR);
      lo += f * bd;
      const hi = x - lo - q * bd;
      bd += f * hi;
      return lo;
    };
  };
  const o = [];
  o.push(
    mk("Syn Sub Bass", 1, (d, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = (Math.sin(TP * 55 * t) + 0.15 * Math.sin(TP * 110 * t)) * env(t, 0.005, 0.3, 0.8, 0.15, 1);
      }
    }),
  );
  o.push(
    mk("Syn Saw Bass", 1, (d, n) => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          fc = 300 + 1200 * Math.exp(-t * 6),
          a = 1 - Math.exp((-TP * fc) / SR);
        y += a * (saw(55 * t) - y);
        d[i] = y * env(t, 0.003, 0.25, 0.7, 0.12, 1);
      }
    }),
  );
  o.push(
    mk("Syn Square Bass", 1, (d, n) => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          a = 1 - Math.exp((-TP * (500 + 700 * Math.exp(-t * 8))) / SR);
        y += a * (sq(82.41 * t) - y);
        d[i] = y * env(t, 0.004, 0.2, 0.75, 0.12, 1);
      }
    }),
  );
  o.push(
    mk("Syn Acid Bass", 1, (d, n) => {
      const f = svf(0.18);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = f(saw(55 * t), 150 + 2600 * Math.exp(-t * 7)) * env(t, 0.002, 0.3, 0.6, 0.15, 1);
      }
    }),
  );
  o.push(
    mk("Syn FM Bell", 2, (d, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          ix = 5 * Math.exp(-t * 3);
        d[i] = Math.sin(TP * 440 * t + ix * Math.sin(TP * 440 * 3.5 * t)) * Math.exp(-t * 2.2);
      }
    }),
  );
  o.push(
    mk("Syn Pluck", 1.2, (d, n) => {
      const L = Math.round(SR / 220),
        b = new Float32Array(L);
      for (let i = 0; i < L; i++) b[i] = Math.random() * 2 - 1;
      let p = 0;
      for (let i = 0; i < n; i++) {
        const j = (p + 1) % L;
        d[i] = b[p];
        b[p] = 0.4985 * (b[p] + b[j]);
        p = j;
      }
    }),
  );
  o.push(
    mk("Syn Lead", 1, (d, n) => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          vb = 1 + 0.004 * Math.sin(TP * 5.5 * t) * Math.min(1, t * 3),
          s = (saw(220 * vb * t) + saw(220.9 * vb * t) + saw(219.2 * vb * t)) / 3,
          a = 1 - Math.exp((-TP * 3200) / SR);
        y += a * (s - y);
        d[i] = y * env(t, 0.01, 0.2, 0.8, 0.15, 1);
      }
    }),
  );
  o.push(
    mk("Syn Pad", 2, (d, n) => {
      let y = 0;
      const dt = [0, 0.7, -0.7, 1.6, -1.6];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (const c of dt) s += saw(220 * Math.pow(2, c / 100) * t);
        s /= 5;
        const a = 1 - Math.exp((-TP * (900 + 900 * Math.min(1, t))) / SR);
        y += a * (s - y);
        d[i] = y * env(t, 0.5, 0.4, 0.85, 0.6, 2);
      }
    }),
  );
  o.push(
    mk("Syn Organ", 1, (d, n) => {
      const H = [
        [1, 1],
        [2, 0.8],
        [3, 0.5],
        [4, 0.4],
        [6, 0.25],
        [8, 0.18],
      ];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (const [h, a] of H) s += a * Math.sin(TP * 220 * h * t);
        d[i] = s * env(t, 0.008, 0.05, 0.9, 0.08, 1);
      }
    }),
  );
  o.push(
    mk("Syn Stab", 0.6, (d, n) => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let s = 0;
        for (const f of [220, 261.63, 329.63]) s += saw(f * t) + saw(f * 1.004 * t);
        s /= 6;
        const a = 1 - Math.exp((-TP * (700 + 3000 * Math.exp(-t * 9))) / SR);
        y += a * (s - y);
        d[i] = y * env(t, 0.002, 0.15, 0.2, 0.15, 0.6);
      }
    }),
  );
  o.push(
    mk("Syn Zap", 0.5, (d, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          f = 80 + 1900 * Math.exp(-t * 14);
        ph += f / SR;
        d[i] = Math.sin(TP * ph) * Math.exp(-t * 5);
      }
    }),
  );
  o.push(
    mk("Syn Riser", 2, (d, n) => {
      const f = svf(0.35);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        d[i] = f(Math.random() * 2 - 1, 200 + Math.pow(t / 2, 2) * 7000) * Math.pow(t / 2, 1.5);
      }
    }),
  );
  o.push(
    mk("Syn 808 Kick", 1, (d, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR,
          f = 45 + 110 * Math.exp(-t * 28);
        ph += f / SR;
        d[i] = Math.sin(TP * ph) * Math.exp(-t * 4.5);
      }
    }),
  );
  return o;
}
POOL = factoryPool();
const pkOn = (n) => {
  const o = S.pb[n];
  return !!o && Object.keys(o).length >= S.tracks.length;
};
function pbStore() {
  const kp = pkOn(S.pat);
  S.tracks.forEach((t, i) => {
    if (!kp && t.base == null && t.buf) t.base = t.buf;
    const o = S.pb[S.pat] || (S.pb[S.pat] = {});
    if (kp) o[i] = t.buf || 0;
    else if (t.buf && t.buf !== t.base) o[i] = t.buf;
    else if (!t.buf && o[i] === 0 && t.base) {
    } else delete o[i];
  });
}
function pbEnter(n) {
  S.tracks.forEach((t, i) => {
    const o = S.pb[n] && S.pb[n][i];
    t.buf = o === undefined ? t.base || null : o || null;
  });
}
function effBuf(ti, pat) {
  const o = S.pb[pat] && S.pb[pat][ti];
  return o === undefined ? S.tracks[ti].base || null : o || null;
}
function packBufs(bases, pb, pool) {
  const U = [],
    m = new Map(),
    id = (b) => {
      if (!b) return -1;
      if (!m.has(b)) {
        m.set(b, U.length);
        U.push(b);
      }
      return m.get(b);
    };
  const bi = bases.map(id),
    pbi = {};
  for (const n in pb) {
    const o = {};
    for (const t in pb[n]) {
      if (pb[n][t] === 0) {
        o[t] = -1;
        continue;
      }
      const v = id(pb[n][t]);
      if (v >= 0) o[t] = v;
    }
    if (Object.keys(o).length) pbi[n] = o;
  }
  return { ub: U, bi, pbi, pu: pool.map((p) => ({ id: p.id, name: p.name, u: id(p.buf) })) };
}
function unpackBufs(ub, bi, pbi, pu) {
  const U = ub.map((x) => desBuf(x)),
    pb = {};
  for (const n in pbi) {
    pb[n] = {};
    for (const t in pbi[n]) pb[n][t] = pbi[n][t] < 0 ? 0 : U[pbi[n][t]];
  }
  return {
    U,
    bases: bi.map((i) => (i >= 0 ? U[i] : null)),
    pb,
    pool: (pu || []).filter((x) => x.u >= 0).map((x) => ({ id: x.id || newId(), name: x.name, buf: U[x.u] })),
  };
}
function addPool(b, fname) {
  const nm = fname.replace(/\.[^.]+$/, "").slice(0, 24),
    k = POOL.findIndex((p) => p.name === nm && p.buf.length === b.length && p.buf.sampleRate === b.sampleRate);
  if (k >= 0) return k;
  POOL.push({ id: newId(), name: nm, buf: b });
  SV.soon = true;
  poolPaint();
  queueSave();
  return POOL.length - 1;
}

function poolDragStart(e, i) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  const p = POOL[i];
  if (!p) return;
  e.preventDefault();
  const g = e.currentTarget;
  try {
    g.setPointerCapture(e.pointerId);
  } catch (_) {}
  const gh = document.createElement("div");
  gh.id = "pdghost";
  gh.textContent = p.name;
  document.body.appendChild(gh);
  let tg = -1,
    moved = false;
  const x0 = e.clientX,
    y0 = e.clientY;
  const at = (x, y) => {
    const el = document.elementFromPoint(x, y),
      b = el && el.closest && el.closest("#tracks .tr, .tr");
    return b && T.contains(b) ? [...T.children].indexOf(b) : -1;
  };
  const mv = (ev) => {
    if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5) moved = true;
    gh.style.left = ev.clientX + 12 + "px";
    gh.style.top = ev.clientY + 12 + "px";
    const k = at(ev.clientX, ev.clientY);
    if (k !== tg) {
      [...T.children].forEach((b, j) => b.classList.toggle("drop", j === k));
      tg = k;
    }
  };
  const end = (ev) => {
    g.removeEventListener("pointermove", mv);
    g.removeEventListener("pointerup", end);
    g.removeEventListener("pointercancel", end);
    gh.remove();
    [...T.children].forEach((b) => b.classList.remove("drop"));
    try {
      g.releasePointerCapture(e.pointerId);
    } catch (_) {}
    const k = ev.type === "pointerup" ? at(ev.clientX, ev.clientY) : -1;
    if (moved && k >= 0 && POOL[i] === p) {
      init();
      ctx.resume();
      S.sel = k;
      S.ed = null;
      useBuf(p.buf, p.name);
      S.msg = "Loaded “" + p.name + "” on " + TN(k) + ".";
      paint();
    }
  };
  g.addEventListener("pointermove", mv);
  g.addEventListener("pointerup", end);
  g.addEventListener("pointercancel", end);
  mv(e);
}
function poolStop() {
  if (PV) {
    try {
      PV.onended = null;
      PV.stop();
    } catch (_) {}
  }
  PV = null;
  PVi = -1;
}
function poolPlay(i) {
  init();
  if (ctx.state === "suspended") ctx.resume();
  const was = PVi;
  poolStop();
  if (was === i) {
    poolPaint();
    return;
  }
  const s = ctx.createBufferSource(),
    g = ctx.createGain();
  g.gain.value = 0.8;
  s.buffer = POOL[i].buf;
  s.connect(g);
  g.connect(ctx.destination);
  s.onended = () => {
    if (PV === s) {
      PV = null;
      PVi = -1;
      poolPaint();
    }
  };
  s.start();
  PV = s;
  PVi = i;
  poolPaint();
}
function poolUse(i) {
  const p = POOL[i];
  if (!p) return;
  init();
  const st = lkStep();
  if (st) {
    st.lk.smp = p.id;
    S.msg = "Locked “" + p.name + "” to step " + (S.ed + 1) + ".";
    queueSave();
    paint();
    return;
  }
  useBuf(p.buf, p.name);
  paint();
}
function lkStep() {
  return S.lock && S.ed !== null ? S.tracks[S.sel].steps[S.ed] : null;
}
function poolKey() {
  const st = lkStep(),
    t = S.tracks[S.sel];
  return (
    (st ? "L" + (st.lk.smp || "") : "T" + POOL.findIndex((p) => p.buf === t.buf)) +
    "|" +
    POOL.length +
    "|" +
    POOL.map((p) => p.id).join()
  );
}
let PSK = "";
function poolSync() {
  if (PSK !== poolKey()) poolPaint();
}
S.plsel = [];
function poolPaint() {
  const L = $("plist");
  if (!L) return;
  S.plsel = (S.plsel || []).filter((id) => POOL.some((p) => p.id === id));
  const st = lkStep(),
    cur = st ? (POOL.find((p) => p.id === st.lk.smp) || {}).buf : S.tracks[S.sel].buf;
  L.innerHTML = "";
  if (!POOL.length) {
    L.innerHTML = '<div class="pe">The pool is empty. Add samples to audition them and assign them to tracks.</div>';
  }
  POOL.forEach((p, i) => {
    const r = document.createElement("div");
    const si = S.plsel.indexOf(p.id);
    r.className = "pr" + (cur && cur === p.buf ? " use" : "") + (si >= 0 ? " sel" : "");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "pk";
    cb.checked = si >= 0;
    cb.setAttribute("aria-label", "Select " + p.name + " for a kit");
    cb.onchange = () => {
      const j = S.plsel.indexOf(p.id);
      if (cb.checked && j < 0) S.plsel.push(p.id);
      else if (!cb.checked && j >= 0) S.plsel.splice(j, 1);
      poolPaint();
    };
    const ks = document.createElement("span");
    ks.className = "pks";
    ks.textContent = si >= 0 ? String(si + 1) : "";
    lpAttach(r, i, (ix, x, y) => {
      if (!S.plsel.length) S.plsel.push(p.id);
      poolPaint();
      plkOpen(x, y);
    });
    const n = document.createElement("span");
    n.className = "pn";
    n.textContent = p.name;
    n.title = "Tap to rename";
    n.style.cursor = "text";
    n.onclick = () => {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = p.name;
      inp.maxLength = 24;
      inp.className = "pn";
      inp.setAttribute("aria-label", "Rename sample");
      let done = false;
      const fin = (ok) => {
        if (done) return;
        done = true;
        const v = inp.value.trim().slice(0, 24);
        if (ok && v && v !== p.name) {
          p.name = v;
          queueSave();
        }
        poolPaint();
      };
      inp.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") fin(true);
        else if (e.key === "Escape") fin(false);
      };
      inp.onblur = () => fin(true);
      n.replaceWith(inp);
      inp.focus();
      inp.select();
    };
    const d = document.createElement("span");
    d.className = "pd";
    d.textContent = p.buf.duration.toFixed(2) + "s";
    const pl = document.createElement("button");
    pl.className = "btn";
    pl.textContent = PVi === i ? "■" : "▶";
    pl.setAttribute("aria-label", (PVi === i ? "Stop " : "Play ") + p.name);
    pl.onclick = () => poolPlay(i);
    const u = document.createElement("button");
    u.className = "btn";
    u.textContent = st ? "Lock" : "Use";
    u.title = st ? "Lock this sample to the selected step" : "Put this sample on the selected track in this pattern";
    u.onclick = () => poolUse(i);
    const x = document.createElement("button");
    x.className = "btn";
    x.textContent = "✕";
    x.setAttribute("aria-label", "Remove " + p.name + " from the pool");
    x.onclick = () => {
      if (PVi === i) poolStop();
      POOL.splice(i, 1);
      poolPaint();
      queueSave();
    };
    const g = document.createElement("span");
    g.className = "pdg";
    g.textContent = "⠿";
    g.title = "Drag onto a track to load this sample on it";
    g.setAttribute("aria-label", "Drag " + p.name + " onto a track");
    g.onpointerdown = (e) => poolDragStart(e, i);
    r.append(cb, ks, g, n, d, pl, u, x);
    L.appendChild(r);
  });
  {
    const b = $("pkit");
    b.hidden = !S.plsel.length;
    b.textContent = "Make kit (" + S.plsel.length + ")…";
  }
  $("pstk").hidden = !(st && st.lk.smp);
  PSK = poolKey();
}
$("poolbtn").onclick = () => {
  const o = $("pool").hidden;
  $("pool").hidden = !o;
  $("poolbtn").setAttribute("aria-pressed", o);
  $("poolbtn").classList.toggle("on", o);
  if (o) poolPaint();
};
$("padd").onclick = () => $("poolfile").click();
$("pstk").onclick = () => {
  const st = lkStep();
  if (st) {
    delete st.lk.smp;
    S.msg = "Step " + (S.ed + 1) + " uses the track sample again.";
    queueSave();
    paint();
  }
};
function plkOpen(x, y) {
  const m = $("plkmenu"),
    n = S.plsel.length;
  $("plkh").textContent = "Make a kit from " + n + " sample" + (n === 1 ? "" : "s");
  $("plkg").disabled = !n;
  $("plkg").textContent = "Make kit";
  if (!$("plkn").value) $("plkn").value = "";
  m.hidden = false;
  const w = m.offsetWidth,
    hh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y + 12)) + "px";
  setTimeout(() => $("plkn").focus(), 0);
}
function plkMake() {
  const ids = S.plsel.filter((id) => POOL.some((p) => p.id === id));
  if (!ids.length) return;
  const nm = ($("plkn").value.trim() || "Pool kit").slice(0, 24),
    bufs = Array(N).fill(null);
  ids.slice(0, N).forEach((id, i) => {
    bufs[i] = POOL.find((p) => p.id === id).buf;
  });
  KU.push({ id: "u:" + newId(), name: nm, bufs });
  kitOpts();
  kitSaveUser();
  S.msg =
    "Saved kit “" +
    nm +
    "” with " +
    Math.min(ids.length, N) +
    " sample" +
    (ids.length === 1 ? "" : "s") +
    " on track" +
    (ids.length === 1 ? " 1" : "s 1–" + Math.min(ids.length, N)) +
    (ids.length > N ? " (" + (ids.length - N) + " left out, a kit holds " + N + ")" : "") +
    ". The other tracks keep their built-in sounds. Pick it from the Kit… menu.";
  S.plsel = [];
  $("plkn").value = "";
  $("plkmenu").hidden = true;
  poolPaint();
  paint();
}
$("pkit").onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  plkOpen(r.left + r.width / 2, r.bottom);
};
$("plkg").onclick = plkMake;
$("plkn").onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === "Enter") plkMake();
  else if (e.key === "Escape") $("plkmenu").hidden = true;
};
$("plka").onclick = () => {
  S.plsel = POOL.map((p) => p.id);
  poolPaint();
  plkOpen(parseFloat($("plkmenu").style.left) + $("plkmenu").offsetWidth / 2, parseFloat($("plkmenu").style.top) - 12);
};
$("plkc").onclick = () => {
  S.plsel = [];
  poolPaint();
  $("plkmenu").hidden = true;
};
$("plkd").onclick = () => {
  $("plkmenu").hidden = true;
};
addEventListener(
  "pointerdown",
  (e) => {
    const m = $("plkmenu");
    if (!m.hidden && !m.contains(e.target))
      setTimeout(() => {
        m.hidden = true;
      }, 0);
  },
  true,
);
let PADDING = false;
async function poolAddFiles(fs, cap) {
  if (PADDING || !fs.length) return;
  PADDING = true;
  try {
    init();
    let cut = 0;
    if (cap && fs.length > cap) {
      cut = fs.length - cap;
      fs = fs.slice(0, cap);
    }
    let bad = 0,
      n = 0;
    const t = fs.length;
    for (let k = 0; k < t; k++) {
      const f = fs[k];
      if (t > 1) {
        S.msg = "Adding " + (k + 1) + " of " + t + ": " + f.name;
        paint();
      }
      try {
        addPool(await ctx.decodeAudioData(await f.arrayBuffer()), f.name);
        n++;
      } catch (_) {
        bad++;
      }
    }
    S.msg =
      "Added " +
      n +
      " sample" +
      (n === 1 ? "" : "s") +
      " to the pool." +
      (bad ? " " + bad + " couldn’t be read." : "") +
      (cut ? " " + cut + " more were skipped (the limit is " + cap + " at a time)." : "");
    poolPaint();
    queueSave();
    paint();
  } finally {
    PADDING = false;
  }
}
$("poolfile").onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = "";
  await poolAddFiles(fs);
};
/* Drop files or whole folders onto the Sample pool panel */
{
  const P = $("pool"),
    AUD = /\.(wav|wave|mp3|m4a|aif|aiff|aifc|flac|ogg|oga|opus|aac|mp4|caf)$/i;
  let dc = 0;
  const has = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  const walk = async (en, out) => {
    if (en.isFile) {
      const f = await new Promise((r) => en.file(r, () => r(null)));
      if (f && AUD.test(f.name)) out.push(f);
    } else if (en.isDirectory) {
      const rd = en.createReader();
      for (;;) {
        const a = await new Promise((r) => rd.readEntries(r, () => r([])));
        if (!a.length) break;
        a.sort((x, y) => (x.name < y.name ? -1 : 1));
        for (const c of a) await walk(c, out);
      }
    }
  };
  P.addEventListener("dragenter", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    dc++;
    P.classList.add("pdrop");
  });
  P.addEventListener("dragover", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  });
  P.addEventListener("dragleave", (e) => {
    if (!has(e)) return;
    dc = Math.max(0, dc - 1);
    if (!dc) P.classList.remove("pdrop");
  });
  P.addEventListener("drop", async (e) => {
    if (!has(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dc = 0;
    P.classList.remove("pdrop");
    const items = [...(e.dataTransfer.items || [])],
      ens = items.map((i) => (i.kind === "file" && i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)),
      plain = [...e.dataTransfer.files];
    let files = [];
    if (ens.length && ens.every(Boolean) && ens.some((x) => x.isDirectory)) {
      S.msg = "Reading the folder…";
      paint();
      for (const en of ens) await walk(en, files);
      if (!files.length) {
        S.msg = "No audio files found in that folder.";
        paint();
        return;
      }
    } else files = plain;
    await poolAddFiles(files, 200);
  });
}
$("file").onchange = (e) => {
  loadFile(e.target.files[0]);
  e.target.value = "";
};
SC.ondragover = (e) => {
  e.preventDefault();
  SC.classList.add("drop");
};
SC.ondragleave = () => SC.classList.remove("drop");
SC.ondrop = (e) => {
  e.preventDefault();
  SC.classList.remove("drop");
  loadFile(e.dataTransfer.files[0]);
};
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => e.preventDefault());
