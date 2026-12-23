/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 02-audio-graph.js: Audio setup: init(), master chain, reverb, delay, chorus, tape, lo-fi, fx(). */
let ctx,
  master,
  noise,
  dly,
  dfb,
  dtn,
  rev,
  cho,
  clf,
  MD,
  MF,
  ME,
  MCP,
  MMK,
  MW,
  MVOL,
  MAN,
  MAI,
  SCB = null,
  SCN = null,
  SCGR = 0,
  LFN = null,
  TP = null;
var RGN = {},
  RAN = {},
  CHA = [],
  MAL = null;
const RGK = { d: "dret", r: "rret", c: "cret" },
  retG = (k) => (G[k + "mu"] || ((G.dso || G.rso || G.cso) && !G[k + "so"]) ? 0 : (G[RGK[k]] ?? 0.75) / 0.75);
function rg(k) {
  const g = ctx.createGain();
  g.gain.value = retG(k);
  g.connect(master);
  if (!(ctx instanceof OfflineAudioContext)) {
    RGN[k] = g;
    try {
      const a = ctx.createAnalyser();
      a.fftSize = 1024;
      a.smoothingTimeConstant = 0;
      g.connect(a);
      RAN[k] = a;
    } catch (_) {}
  }
  return g;
}
function chAn(ti) {
  if (!CHA[ti] || CHA[ti].context !== ctx) {
    const a = ctx.createAnalyser();
    a.fftSize = 1024;
    a.smoothingTimeConstant = 0;
    CHA[ti] = a;
  }
  return CHA[ti];
}
function mkChorus() {
  cho = ctx.createGain();
  clf = [];
  const cg = rg("c");
  [
    [0.017, 1, -0.8],
    [0.024, 1.27, 0.8],
  ].forEach(([b, m, pn]) => {
    const d = ctx.createDelay(0.1),
      l = ctx.createOscillator(),
      g = ctx.createGain(),
      pp = ctx.createStereoPanner(),
      o = ctx.createGain();
    d.delayTime.value = b;
    l.type = "sine";
    l.connect(g);
    g.connect(d.delayTime);
    pp.pan.value = pn;
    o.gain.value = 0.8;
    cho.connect(d);
    d.connect(pp);
    pp.connect(o);
    o.connect(cg);
    l.start();
    clf.push({ l, g, m });
  });
}
let IOSA = null;
function iosAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch (e) {}
  try {
    if (!IOSA) {
      const n = 800,
        b = new Uint8Array(44 + n * 2),
        v = new DataView(b.buffer),
        w = (o, s) => {
          for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i);
        };
      w(0, "RIFF");
      v.setUint32(4, 36 + n * 2, true);
      w(8, "WAVEfmt ");
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true);
      v.setUint32(28, 16000, true);
      v.setUint16(32, 2, true);
      v.setUint16(34, 16, true);
      w(36, "data");
      v.setUint32(40, n * 2, true);
      IOSA = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" })));
      IOSA.loop = true;
      IOSA.setAttribute("playsinline", "");
      IOSA.volume = 0.01;
    }
    IOSA.play().catch(() => {});
  } catch (e) {}
}
["pointerdown", "touchend", "keydown"].forEach((ev) =>
  addEventListener(
    ev,
    () => {
      iosAudio();
      if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    },
    { passive: true },
  ),
);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
});
const LAT = (() => {
  try {
    const v = localStorage.getItem("digibox.lat");
    return v === null ? 1 : +v || 0;
  } catch (e) {
    return 1;
  }
})();
let MCR = "";
const SOFTC = (() => {
  const c = new Float32Array(4097);
  for (let i = 0; i < 4097; i++) {
    const v = 2 * (i / 2048 - 1),
      a = Math.abs(v);
    c[i] = a <= 0.85 ? v : Math.sign(v) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  }
  return c;
})();
function mcpRoute() {
  if (!TP || !MCP || LAT < 1) return;
  const want = G.cmp > 0 || scOn(),
    k = want + "|" + !!LFN;
  if (k === MCR) return;
  MCR = k;
  try {
    TP.o.disconnect();
  } catch (e) {}
  if (want) TP.o.connect(MCP);
  else TP.o.connect(LFN || MMK);
}
function init() {
  if (ctx) return;
  iosAudio();
  const AC = window.AudioContext || window.webkitAudioContext;
  try {
    ctx = new AC(LAT >= 2 ? { latencyHint: 0 } : { latencyHint: "interactive" });
  } catch (e) {
    ctx = new AC();
  }
  master = ctx.createGain();
  master.gain.value = 0.8;
  MD = ctx.createGain();
  MF = ctx.createBiquadFilter();
  ME = [0, 1, 2, 3].map(() => ctx.createBiquadFilter());
  MCP = ctx.createDynamicsCompressor();
  MCP.knee.value = 30;
  MMK = ctx.createGain();
  MVOL = ctx.createGain();
  MAN = ctx.createAnalyser();
  MAN.fftSize = 2048;
  MAN.smoothingTimeConstant = 0.8;
  MAI = ctx.createAnalyser();
  MAI.fftSize = 2048;
  MAI.smoothingTimeConstant = 0;
  const sp = ctx.createChannelSplitter(2),
    mg = ctx.createChannelMerger(2),
    lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -1;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.08;
  MW = { ll: ctx.createGain(), lr: ctx.createGain(), rl: ctx.createGain(), rr: ctx.createGain() };
  master.connect(MD);
  mdH(ctx, MF);
  mfH(ctx);
  MF.connect(MF.h);
  MF.h.connect(ME[0]);
  ME[0].connect(ME[1]);
  ME[1].connect(ME[2]);
  ME[2].connect(ME[3]);
  mkTape();
  ME[3].connect(MAI);
  MCP.connect(MMK);
  MMK.connect(sp);
  sp.connect(MW.ll, 0);
  sp.connect(MW.lr, 0);
  sp.connect(MW.rl, 1);
  sp.connect(MW.rr, 1);
  MW.ll.connect(mg, 0, 0);
  MW.rl.connect(mg, 0, 0);
  MW.rr.connect(mg, 0, 1);
  MW.lr.connect(mg, 0, 1);
  if (LAT >= 1) {
    const pg = ctx.createGain();
    pg.gain.value = 0.5;
    const sc2 = ctx.createWaveShaper();
    sc2.curve = SOFTC;
    sc2.oversample = "none";
    mg.connect(pg);
    pg.connect(sc2);
    sc2.connect(MVOL);
  } else {
    mg.connect(lim);
    lim.connect(MVOL);
  }
  MVOL.connect(ctx.destination);
  MVOL.connect(MAN);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  dly = ctx.createDelay(2);
  dfb = ctx.createGain();
  dtn = ctx.createBiquadFilter();
  dtn.type = "lowpass";
  dlH(ctx);
  dly.connect(dtn);
  dtn.connect(dtn.h);
  dtn.h.connect(dfb);
  dfb.connect(dly);
  dtn.h.connect(rg("d"));
  rev = ctx.createConvolver();
  const rr = ctx.createGain();
  rr.gain.value = 0.8;
  rev.connect(rr);
  rr.connect(rg("r"));
  mkChorus();
  mkRev();
  fx();
  if (ctx.audioWorklet && WURL)
    ctx.audioWorklet
      .addModule(WURL)
      .then(() => {
        ctx.wk = 1;
        try {
          fx();
        } catch (_) {}
      })
      .catch(() => {});
}
const RVM = [0.6, 1, 0.7, 0.8, 1.8],
  RVN = ["Room", "Hall", "Plate", "Spring", "Cathedral"],
  RVL = () => (0.3 + G.rsz * 3.2) * RVM[G.rtype | 0];
function revBuf(sr) {
  const ty = G.rtype | 0,
    dm = Math.pow(0.2, (+G.rdamp - 0.5) * 2),
    Ls = RVL(),
    Lt = Math.floor(sr * Ls),
    ex = Math.floor((sr * (+G.rpre || 0)) / 1000),
    L = Lt + ex,
    b = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: sr });
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0,
      hp = 0;
    const pre = ty === 4 ? Math.floor(sr * 0.04) : ty === 1 ? Math.floor(sr * 0.012) : 0;
    for (let j = 0; j < L; j++) {
      const i = j - ex;
      if (i < pre) {
        d[j] = 0;
        continue;
      }
      const x = i / Lt,
        n = Math.random() * 2 - 1;
      let e, a;
      if (ty === 0) {
        e = Math.pow(1 - x, 4);
        a = 0.65 - 0.45 * x;
      } else if (ty === 1) {
        e = Math.pow(1 - x, 3);
        a = 0.55 - 0.35 * x;
      } else if (ty === 2) {
        e = Math.pow(1 - x, 3) * Math.min(1, i / (sr * 0.004));
        a = 0.97;
      } else if (ty === 3) {
        const ph = Math.cos((Math.PI * i) / (sr * 0.034)),
          p = Math.pow(Math.max(0, ph), 8);
        e = Math.pow(1 - x, 2.5) * (0.25 + 0.75 * p);
        a = 0.3;
      } else {
        e = Math.pow(1 - x, 2.5);
        a = 0.4 - 0.28 * x;
      }
      a = Math.min(0.98, Math.max(0.01, a * dm));
      lp += a * (n * e - lp);
      let y = lp;
      if (ty === 2 || ty === 3) {
        hp += 0.03 * (y - hp);
        y -= hp;
      }
      d[j] = y * (ty === 2 ? 0.8 : ty === 3 ? 2.2 : ty === 0 ? 1.4 : 1.6);
    }
    if (ty === 0)
      for (let k = 0; k < 8; k++) {
        const t = Math.floor(sr * (0.004 + k * 0.0045 + Math.random() * 0.003));
        if (t + ex < L) d[t + ex] += (Math.random() < 0.5 ? -1 : 1) * 0.5 * (1 - k / 9);
      }
  }
  return b;
}
function mkRev() {
  rev.buffer = revBuf(ctx.sampleRate);
}
function drvCurve(a) {
  const n = 1024,
    c = new Float32Array(n),
    k = 1 + a * a * 5 + a * 1.5,
    w = Math.min(1, a / 0.05),
    tk = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = x + (Math.tanh(k * x) / tk - x) * w;
  }
  return c;
}
function mdH(c, to) {
  const d = c.createGain(),
    pre = c.createGain(),
    sh = c.createWaveShaper(),
    q = c.createGain(),
    o = c.createGain();
  if (!MDCV) {
    MDCV = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) MDCV[i] = Math.tanh(7.5 * (i / 1024 - 1));
  }
  sh.curve = MDCV;
  sh.oversample = "2x";
  pre.gain.value = 1 / 7.5;
  q.gain.value = 0;
  MD.connect(d);
  d.connect(o);
  const cl = c.createWaveShaper();
  cl.curve = new Float32Array([-1, 1]);
  MD.connect(cl);
  cl.connect(pre);
  pre.connect(sh);
  sh.connect(q);
  q.connect(o);
  o.connect(to);
  MD.d = d;
  MD.p = pre;
  MD.q = q;
}
let MDCV = null;
function mfH(c) {
  MF.h = c.createBiquadFilter();
  MF.h.type = "highpass";
  MF.h.frequency.value = 1;
  MF.h.Q.value = 0.707;
  MF.type = "lowpass";
}
function scEns() {
  if (!ctx || SCN || !MD || !master || !(G.csc > 0 && G.cmp > 0)) return;
  try {
    if (!SCB || SCB.context !== ctx) SCB = ctx.createGain();
    SCN = ctx.createGain();
    try {
      master.disconnect(MD);
    } catch (_) {}
    master.connect(SCN);
    SCN.connect(MD);
    SCB.connect(MD);
  } catch (e) {
    SCN = null;
  }
}
function scDuck(t, p) {
  if (!SCN || !scOn()) return;
  const pk = 20 * Math.log10(Math.max(0.01, p.level || 0.8)) - 2,
    d = Math.min(36, Math.max(0, (pk - G.cth) * (1 - 1 / Math.max(1, G.cratio)))),
    g = Math.pow(10, -d / 20),
    a = Math.max(0.001, G.catk / 1000),
    r = Math.max(0.03, G.crel / 1000),
    q = SCN.gain;
  try {
    q.cancelScheduledValues(t);
    q.setTargetAtTime(g, t, a / 3);
    q.setTargetAtTime(1, t + a * 2 + 0.005, r / 3);
  } catch (_) {}
}
const tpC = (x) => (Math.tanh(1.5 * Math.max(-1, Math.min(1, x)) + 0.15) - Math.tanh(0.15)) / 1.47;
let TPCV = null;
function mkTape() {
  const c = ctx,
    n = {
      i: c.createGain(),
      dry: c.createGain(),
      pre: c.createGain(),
      ws: c.createWaveShaper(),
      post: c.createGain(),
      bump: c.createBiquadFilter(),
      lp: c.createBiquadFilter(),
      hp: c.createBiquadFilter(),
      wet: c.createGain(),
      s: c.createGain(),
      o: c.createGain(),
    };
  if (!TPCV) {
    TPCV = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) TPCV[i] = tpC(i / 1024 - 1);
  }
  n.ws.curve = TPCV;
  n.ws.oversample = "none";
  n.bump.type = "lowshelf";
  n.bump.frequency.value = 90;
  n.lp.type = "lowpass";
  n.lp.Q.value = 0.707;
  n.hp.type = "highpass";
  n.hp.frequency.value = 8;
  n.hp.Q.value = 0.5;
  ME[3].connect(n.i);
  n.i.connect(n.dry);
  n.dry.connect(n.s);
  n.i.connect(n.pre);
  n.pre.connect(n.ws);
  n.ws.connect(n.hp);
  n.hp.connect(n.post);
  n.post.connect(n.wet);
  n.wet.connect(n.s);
  n.s.connect(n.bump);
  n.bump.connect(n.lp);
  n.lp.connect(n.o);
  n.o.connect(MCP);
  TP = n;
}
function lfEns() {
  if (!ctx || !ctx.wk || LFN || !MCP || !MMK || !(G.lfon > 0)) return;
  try {
    LFN = new AudioWorkletNode(ctx, "lofi", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
    });
    try {
      MCP.disconnect(MMK);
    } catch (_) {}
    MCP.connect(LFN);
    LFN.connect(MMK);
  } catch (e) {
    LFN = null;
  }
}
const scOn = () => !!SCN && G.csc > 0 && G.cmp > 0,
  grNow = () => (scOn() ? 20 * Math.log10(Math.max(1e-4, SCN.gain.value)) : MCP ? Math.min(0, MCP.reduction) : 0);
function mfx(imm) {
  if (!MVOL) return;
  const t = ctx.currentTime,
    f = G.mflt,
    ST = (p, v) => (imm ? (p.value = v) : p.setTargetAtTime(v, t, 0.02));
  ST(MVOL.gain, G.mmu && !(ctx instanceof OfflineAudioContext) ? 0 : G.mvol);
  {
    const lo = f < 0 ? -f : 0,
      hi = f > 0 ? f : 0,
      w = Math.min(1, Math.abs(f) / 0.02),
      q = 0.707 + G.mres * 9 * w;
    ST(MF.frequency, 20000 * Math.pow(0.005, lo));
    ST(MF.h.frequency, hi >= 0.02 ? 20 * Math.pow(300, hi) : Math.pow(22.4, hi / 0.02));
    ST(MF.Q, f < 0 ? q : 0.707);
    ST(MF.h.Q, f > 0 ? q : 0.707);
  }
  {
    const a = G.mdrv,
      k = 1 + a * a * 5 + a * 1.5,
      w = Math.min(1, a / 0.05);
    ST(MD.p.gain, k / 7.5);
    ST(MD.q.gain, w / Math.tanh(k));
    ST(MD.d.gain, 1 - w);
  }
  if (ME)
    ME.forEach((f, i) => {
      const n = i + 1,
        on = G.meqon > 0;
      {
        const ty =
          n === 1
            ? G.me1t > 0
              ? "lowshelf"
              : "peaking"
            : n === 4
              ? G.me4t > 0
                ? "highshelf"
                : "peaking"
              : "peaking";
        if (f.type !== ty) f.type = ty;
      }
      ST(f.frequency, 20 * Math.pow(1000, G["me" + n + "p"]));
      ST(f.gain, on ? G["me" + n + "g"] : 0);
      if (f.Q.value !== G["me" + n + "q"]) f.Q.value = G["me" + n + "q"];
    });
  if (TP) {
    const on = G.tpon > 0,
      mx = on ? G.tpmix : 0;
    ST(TP.dry.gain, 1 - mx);
    ST(TP.wet.gain, mx);
    ST(TP.pre.gain, Math.pow(10, (G.tpdrv * 18) / 20));
    ST(TP.post.gain, Math.pow(10, (-G.tpdrv * 9) / 20));
    ST(TP.bump.gain, on ? G.tpbump * G.tpmix : 0);
    ST(TP.lp.frequency, 20000 * Math.pow(0.2, on ? G.tphf * G.tpmix : 0));
  }
  lfEns();
  if (LFN) {
    const q = LFN.parameters;
    [
      ["on", G.lfon],
      ["mix", G.lfmix],
      ["rate", G.lfrate],
      ["bits", G.lfbit],
      ["tone", G.lftone],
      ["nz", G.lfnz],
      ["wow", G.lfwow],
      ["drv", G.lfdrv],
    ].forEach(([k, v]) => {
      q.get(k).value = v;
    });
  }
  {
    const co = G.cmp > 0;
    scEns();
    const sc = scOn();
    MCP.threshold.value = co && !sc ? G.cth : 0;
    MCP.ratio.value = co && !sc ? G.cratio : 1;
    if (SCN && !sc)
      try {
        SCN.gain.setTargetAtTime(1, ctx.currentTime, 0.01);
      } catch (_) {}
    MCP.attack.value = G.catk / 1000;
    MCP.release.value = G.crel / 1000;
    MMK.gain.value = co ? Math.pow(10, G.cmk / 20) : 1;
    mcpRoute();
  }
  const a = (1 + G.mwid) / 2,
    b = (1 - G.mwid) / 2;
  MW.ll.gain.value = a;
  MW.rr.gain.value = a;
  MW.lr.gain.value = b;
  MW.rl.gain.value = b;
}
const DFM = [1, 2 / 3, 1.5];
function dlyT(sd) {
  return Math.min(1.9, G.dsync > 0 ? (+G.dms || 250) / 1000 : G.dtime * (DFM[G.dfeel | 0] || 1) * sd);
}
function dnote() {
  const u = G.dtime * (DFM[G.dfeel | 0] || 1),
    T = { 1: "1/16", 2: "1/8", 3: "1/8.", 4: "1/4", 6: "1/4.", 8: "1/2", 12: "1/2.", 16: "1/1" },
    R = [
      [2 / 3, "1/16T"],
      [4 / 3, "1/8T"],
      [8 / 3, "1/4T"],
      [16 / 3, "1/2T"],
      [1.5, "1/16."],
    ],
    r = Math.round(u * 1000) / 1000;
  if (T[r]) return T[r];
  const m = R.find((x) => Math.abs(x[0] - u) < 0.01);
  return m ? m[1] : Math.round(u * 100) / 100 + "/16";
}
function dlH(c) {
  dtn.h = c.createBiquadFilter();
  dtn.h.type = "highpass";
  dtn.h.Q.value = 0.707;
  dtn.h.frequency.value = 20 * Math.pow(100, G.dlc || 0);
}
function fx() {
  if (!ctx) return;
  mfx();
  for (const k in RGN) {
    try {
      RGN[k].gain.setTargetAtTime(retG(k), ctx.currentTime, 0.02);
    } catch (_) {}
  }
  dly.delayTime.setTargetAtTime(dlyT(60 / $("bpm").value / 4), ctx.currentTime, 0.05);
  dfb.gain.value = G.dfb;
  dtn.frequency.value = 400 * Math.pow(20, G.dtone);
  if (dtn.h) dtn.h.frequency.setTargetAtTime(20 * Math.pow(100, G.dlc || 0), ctx.currentTime, 0.03);
  if (clf)
    clf.forEach((c) => {
      c.l.frequency.value = (0.2 + G.crate * G.crate * 5) * c.m;
      c.g.gain.value = 0.0005 + G.cdep * 0.005;
    });
}
const $ = (id) => document.getElementById(id);
const REL = 0.03;
const tm = (x) => 0.002 + x * x * 2.5;
const sb = (tr) => tr.buf || tr.sb;
async function bake(ti) {
  const sr = 44100,
    len = ti >= 12 ? 2 : 1,
    off = new OfflineAudioContext(1, sr * len, sr),
    sv = [ctx, noise];
  ctx = off;
  noise = off.createBuffer(1, sr, sr);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  try {
    const g = off.createGain();
    g.connect(off.destination);
    src(ti, 0, len, 1, g, { d: [] });
  } finally {
    [ctx, noise] = sv;
  }
  S.tracks[ti].sb = await off.startRendering();
}
