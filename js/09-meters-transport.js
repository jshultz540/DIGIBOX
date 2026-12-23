/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 09-meters-transport.js: Mixer meters, frame(), the robot, start(), stop(). */
const MM = { v: null, sp: null, l: null, r: null, pl: 0, pr: 0, hl: 0, hr: 0, tl: 0, tr: 0, buf: null, t: 0 };
S.mxm = 1;
S.mxs = 0;
try {
  S.fold = localStorage.getItem("digibox.fold") === "1" ? 1 : 0;
} catch (e) {
  S.fold = 0;
}
try {
  S.mb = localStorage.getItem("digibox.mb") === "1" ? 1 : 0;
} catch (e) {
  S.mb = 0;
}
try {
  S.cm = localStorage.getItem("digibox.cm") === "1" ? 1 : 0;
} catch (e) {
  S.cm = 0;
}
function mxVis() {
  $("mxspec").hidden = !(S.mix && S.mxs);
  $("mxfold").setAttribute("aria-pressed", !!S.fold);
  $("mxsb").setAttribute("aria-pressed", !!S.mxs);
  $("mxfold").classList.toggle("on", !!S.fold);
  $("mxsb").classList.toggle("on", !!S.mxs);
  $("mixrow").classList.toggle("cmet", !!S.cm);
  $("mixrow").classList.toggle("bshut", !!S.mb);
  $("mbtog").setAttribute("aria-expanded", S.mb ? "false" : "true");
  $("mxcm").setAttribute("aria-pressed", !!S.cm);
  $("mxcm").classList.toggle("on", !!S.cm);
}
function mxSpecTick() {
  const c = $("mxspec");
  if (!c || c.hidden || !ctx || ctx instanceof OfflineAudioContext || !MVOL) return;
  if (MM.av !== MVOL || MM.acx !== ctx) {
    try {
      MM.a = ctx.createAnalyser();
      MM.a.fftSize = 4096;
      MM.a.smoothingTimeConstant = 0.6;
      MM.a.minDecibels = -90;
      MM.a.maxDecibels = -6;
      MVOL.connect(MM.a);
      MM.av = MVOL;
      MM.acx = ctx;
      MM.fb = new Uint8Array(MM.a.frequencyBinCount);
      MM.sm = null;
    } catch (e) {
      return;
    }
  }
  MM.a.getByteFrequencyData(MM.fb);
  const d = devicePixelRatio || 1,
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (!w || !h) return;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  const n = MM.fb.length,
    sr = ctx.sampleRate,
    f0 = 30,
    f1 = Math.min(20000, sr / 2),
    pl = 6 * d,
    pb = 12 * d,
    W = w - pl * 2,
    H = h - pb - 4 * d,
    B = Math.max(24, Math.min(96, Math.floor(W / (7 * d))));
  if (!MM.sm || MM.sm.length !== B) MM.sm = new Float32Array(B);
  g.fillStyle = "rgba(255,255,255,.4)";
  g.font = 9 * d + "px sans-serif";
  g.textAlign = "center";
  [50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach((f) => {
    const x = pl + (W * Math.log(f / f0)) / Math.log(f1 / f0);
    g.fillRect(x, 4 * d, 1, H);
    g.fillText(f >= 1000 ? f / 1000 + "k" : f, x, h - 2 * d);
  });
  const col = COL[S.sel] || "#5fe0a0";
  g.fillStyle = col;
  const bw = W / B;
  for (let i = 0; i < B; i++) {
    const a = f0 * Math.pow(f1 / f0, i / B),
      b = f0 * Math.pow(f1 / f0, (i + 1) / B);
    let k0 = Math.floor((a / sr) * 2 * n),
      k1 = Math.max(k0, Math.ceil((b / sr) * 2 * n) - 1),
      m = 0;
    for (let k = k0; k <= Math.min(k1, n - 1); k++) if (MM.fb[k] > m) m = MM.fb[k];
    const v = m / 255;
    MM.sm[i] = v > MM.sm[i] ? v : Math.max(v, MM.sm[i] - 0.03);
    const bh = H * MM.sm[i];
    g.globalAlpha = 0.9;
    g.fillRect(pl + i * bw + 1, 4 * d + H - bh, Math.max(1, bw - 2), bh);
  }
  g.globalAlpha = 1;
}
const BUS = [
  ["dret", "Delay", "RTN", "#7fd1ff", 0.75],
  ["rret", "Reverb", "RTN", "#a58cff", 0.75],
  ["cret", "Chorus", "RTN", "#7be0a0", 0.75],
  ["mvol", "Master", "MST", "#e8eef1", 1],
];
function buildBus() {
  const B = $("mixbus");
  if (!B) return;
  B.innerHTML = "";
  BUS.forEach(([k, nm, no, c, df]) => {
    const d = document.createElement("div");
    d.className = "ch bus" + (k === "mvol" ? " mst" : "");
    d.style.setProperty("--c", c);
    d.dataset.k = k;
    d.innerHTML =
      '<div class="no">' +
      no +
      '</div><div class="nm">' +
      nm +
      "</div>" +
      (k === "mvol"
        ? '<div class="mfx"><button data-v="eq" title="Open the master EQ. Shift-click turns it on or off">EQ</button><button data-v="comp" title="Open the master compressor. Shift-click turns it on or off">Comp</button><button data-v="lofi" title="Open the master Lo-fi. Shift-click turns it on or off">Lo-fi</button><button data-v="tape" title="Open the master tape saturation. Shift-click turns it on or off">Tape</button></div>'
        : "") +
      '<div class="cap">LEVEL</div><div class="fw"><input class="fd" type="range" min="0" max="1" step=".01" aria-label="' +
      nm +
      (k === "mvol" ? " volume" : " return level") +
      '"><i class="vm">' +
      (k === "mvol" ? "<em><b></b><u></u></em><em><b></b><u></u></em>" : "<em><b></b><u></u></em>") +
      '</i></div><output class="vo"></output><div class="ms"><button class="m" aria-label="Mute">M</button>' +
      (k === "mvol" ? "" : '<button class="s" aria-label="Solo">S</button>') +
      "</div>";
    d.querySelectorAll(".mfx button").forEach(
      (x) =>
        (x.onclick = (e) => {
          if (e && (e.shiftKey || e.ctrlKey || e.metaKey)) {
            const kk = MFXK[x.dataset.v];
            G[kk] = G[kk] > 0 ? 0 : 1;
            fx();
            S.dirty = 1;
            queueSave();
            return;
          }
          openMasterFx(x.dataset.v);
        }),
    );
    const f = d.querySelector(".fd");
    const mk = { dret: "dmu", rret: "rmu", cret: "cmu", mvol: "mmu" }[k];
    d.querySelector(".m").onclick = () => {
      G[mk] = G[mk] ? 0 : 1;
      fx();
      S.dirty = 1;
      queueSave();
    };
    const sb = d.querySelector(".s");
    if (sb)
      sb.onclick = () => {
        const sk = { dret: "dso", rret: "rso", cret: "cso" }[k];
        G[sk] = G[sk] ? 0 : 1;
        fx();
        S.dirty = 1;
        queueSave();
      };
    f.oninput = (e) => {
      const v = +e.target.value;
      gScStore(k, v);
      G[k] = v;
      fx();
      S.dirty = 1;
      queueSave();
    };
    let lt = 0;
    f.addEventListener("pointerup", () => {
      const n = performance.now();
      if (n - lt < 350) {
        lt = 0;
        gScStore(k, df);
        G[k] = df;
        fx();
        S.dirty = 1;
        queueSave();
      } else lt = n;
    });
    f.title = "Double-tap to reset";
    B.appendChild(d);
  });
}
const MFXK = { eq: "meqon", comp: "cmp", lofi: "lfon", tape: "tpon" };
function openMasterFx(v) {
  showView("main");
  if (S.kc) kcSet(false);
  PAGE = "Master";
  S.mview = v;
  buildK();
  paint();
  scope();
  vwPaint();
  try {
    window.scrollTo(0, 0);
  } catch (e) {}
}
function busPaint() {
  const B = $("mixbus");
  if (!B) return;
  B.querySelectorAll(".mfx button").forEach((x) => {
    const on = G[MFXK[x.dataset.v]] > 0;
    x.classList.toggle("on", on);
    x.setAttribute("aria-label", "Open master " + x.textContent + (on ? " (on)" : " (off)"));
  });
  B.querySelectorAll(".ch").forEach((d) => {
    const k = d.dataset.k,
      v = +G[k],
      f = d.querySelector(".fd");
    if (document.activeElement !== f || +f.value !== v) f.value = v;
    d.querySelector(".vo").textContent = Math.round((v / (k === "mvol" ? 1 : 0.75)) * 100);
    const mu = !!G[{ dret: "dmu", rret: "rmu", cret: "cmu", mvol: "mmu" }[k]],
      mb = d.querySelector(".m");
    mb.classList.toggle("on", mu);
    mb.setAttribute("aria-pressed", mu);
    const sk = { dret: "dso", rret: "rso", cret: "cso" }[k],
      sb = d.querySelector(".s"),
      anyS = G.dso || G.rso || G.cso;
    if (sb) {
      sb.classList.toggle("on", !!G[sk]);
      sb.setAttribute("aria-pressed", !!G[sk]);
    }
    d.classList.toggle("dim", mu || (k !== "mvol" && !!anyS && !G[sk]));
  });
}
const MTB2 = new Float32Array(1024),
  mtP = (pk) => Math.max(0, Math.min(1, (20 * Math.log10(Math.max(pk, 1e-5)) + 54) / 54));
function mtRead(a) {
  if (!a) return 0;
  a.getFloatTimeDomainData(MTB2);
  let pk = 0;
  for (let i = 0; i < MTB2.length; i++) {
    const x = Math.abs(MTB2[i]);
    if (x > pk) pk = x;
  }
  return pk;
}
function mtSet(b, pk) {
  const v = pk > (b._v || 0) ? pk : (b._v || 0) * 0.86;
  b._v = v < 1e-4 ? 0 : v;
  const p = mtP(b._v),
    now = performance.now();
  b.style.height = (p * 100).toFixed(1) + "%";
  if (p >= (b._h || 0)) {
    b._h = p;
    b._ht = now;
  } else if (now - (b._ht || 0) > 700) b._h = Math.max(p, b._h - 0.012);
  const u = b.nextElementSibling;
  if (u) {
    u.style.bottom = (b._h * 100).toFixed(1) + "%";
    u.style.opacity = b._h > 0.03 ? 1 : 0;
  }
  if (pk >= 0.97) {
    const vm = b.closest(".vm");
    if (vm) vm.dataset.clip = 1;
  }
}
document.addEventListener("click", (e) => {
  const vm = e.target.closest && e.target.closest(".vm");
  if (vm) delete vm.dataset.clip;
});
function mxChTick() {
  if (!S.mix || !S.cm || !ctx || ctx instanceof OfflineAudioContext) return;
  [...MX.children].forEach((d, i) => {
    const b = d.querySelector(".vm b");
    if (b) mtSet(b, CHA[i] && CHA[i].context === ctx ? mtRead(CHA[i]) : 0);
  });
  if (MVOL && (!MAL || MAL.cx !== ctx || MAL.v !== MVOL)) {
    try {
      const sp = ctx.createChannelSplitter(2),
        a = ctx.createAnalyser(),
        b = ctx.createAnalyser();
      a.fftSize = b.fftSize = 1024;
      a.smoothingTimeConstant = b.smoothingTimeConstant = 0;
      MVOL.connect(sp);
      sp.connect(a, 0);
      sp.connect(b, 1);
      MAL = { cx: ctx, v: MVOL, a, b };
    } catch (_) {}
  }
  $("mixbus")
    .querySelectorAll(".ch")
    .forEach((d) => {
      const k = d.dataset.k,
        bs = d.querySelectorAll(".vm b");
      if (k === "mvol") {
        if (MAL) {
          mtSet(bs[0], mtRead(MAL.a));
          mtSet(bs[1], mtRead(MAL.b));
        }
      } else {
        const rk = { dret: "d", rret: "r", cret: "c" }[k];
        mtSet(bs[0], RAN[rk] && RAN[rk].context === ctx ? mtRead(RAN[rk]) : 0);
      }
    });
}
function mxMeterTick() {
  mxSpecTick();
  const c = $("mxmeter");
  if (!c || c.hidden || !ctx || ctx instanceof OfflineAudioContext || !MVOL) return;
  if (MM.v !== MVOL || MM.cx !== ctx) {
    try {
      MM.sp = ctx.createChannelSplitter(2);
      MM.l = ctx.createAnalyser();
      MM.r = ctx.createAnalyser();
      MM.l.fftSize = MM.r.fftSize = 1024;
      MM.l.smoothingTimeConstant = MM.r.smoothingTimeConstant = 0;
      MVOL.connect(MM.sp);
      MM.sp.connect(MM.l, 0);
      MM.sp.connect(MM.r, 1);
      MM.v = MVOL;
      MM.cx = ctx;
      MM.buf = new Float32Array(1024);
    } catch (e) {
      return;
    }
  }
  const pk = (an) => {
      an.getFloatTimeDomainData(MM.buf);
      let m = 0;
      for (let i = 0; i < MM.buf.length; i++) {
        const v = Math.abs(MM.buf[i]);
        if (v > m) m = v;
      }
      return m;
    },
    now = performance.now(),
    dt = Math.min(0.1, (now - (MM.t || now)) / 1000);
  MM.t = now;
  const db = (v) => (v <= 0.0003 ? -90 : 20 * Math.log10(v)),
    nl = (db(pk(MM.l)) + 60) / 60,
    nr = (db(pk(MM.r)) + 60) / 60,
    cl = Math.max(0, Math.min(1, nl)),
    cr = Math.max(0, Math.min(1, nr));
  MM.pl = cl > MM.pl ? cl : Math.max(cl, MM.pl - dt * 1.6);
  MM.pr = cr > MM.pr ? cr : Math.max(cr, MM.pr - dt * 1.6);
  if (MM.pl >= MM.hl) {
    MM.hl = MM.pl;
    MM.tl = now;
  } else if (now - MM.tl > 900) MM.hl = Math.max(MM.pl, MM.hl - dt * 0.5);
  if (MM.pr >= MM.hr) {
    MM.hr = MM.pr;
    MM.tr = now;
  } else if (now - MM.tr > 900) MM.hr = Math.max(MM.pr, MM.hr - dt * 0.5);
  const d = devicePixelRatio || 1,
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (!w || !h) return;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  const x0 = 22 * d,
    x1 = w - 8 * d,
    bw = x1 - x0,
    by = [7 * d, h / 2 + 2 * d],
    bh = h / 2 - 10 * d;
  [
    [MM.pl, MM.hl, "L"],
    [MM.pr, MM.hr, "R"],
  ].forEach(([lv, hd, n], i) => {
    const y = by[i];
    g.fillStyle = "rgba(255,255,255,.06)";
    g.fillRect(x0, y, bw, bh);
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, "#5fe0a0");
    gr.addColorStop(0.72, "#5fe0a0");
    gr.addColorStop(0.85, "#ffd166");
    gr.addColorStop(1, "#ff6b6b");
    g.fillStyle = gr;
    g.fillRect(x0, y, bw * lv, bh);
    g.fillStyle = "#fff";
    g.fillRect(x0 + bw * hd - 1.5 * d, y, 3 * d, bh);
    g.fillStyle = "rgba(255,255,255,.75)";
    g.font = "bold " + 11 * d + "px sans-serif";
    g.textAlign = "left";
    g.fillText(n, 6 * d, y + bh * 0.5 + 4 * d);
  });
  g.fillStyle = "rgba(255,255,255,.45)";
  g.font = 9 * d + "px sans-serif";
  g.textAlign = "center";
  [-48, -36, -24, -12, -6, 0].forEach((v) => {
    const x = x0 + (bw * (v + 60)) / 60;
    g.fillRect(x, by[0] - 3 * d, 1, h - by[0] * 2 + 6 * d > 0 ? 3 * d : 0);
    g.fillText(v, x, h - 1 * d);
  });
}
function frame() {
  mxChTick();
  mxMeterTick();
  if (ctx && !(ctx instanceof OfflineAudioContext)) {
    S.ap = S.ap || [];
    S.tracks.forEach((t, i) => {
      const a = aud(i);
      if (S.ap[i] && !a) killTr(t);
      S.ap[i] = a;
    });
  }
  if (S.dirty) {
    S.dirty = 0;
    paint();
  }
  if (!$("chbig").hidden) bigSync();
  if (PAGE === "Master" && !S.mix) masterViz();
  else if (isLfo(PAGE) && !S.mix) lfoTick();
  else if (FXV() && !S.mix) fxTick();
  else if ((S.tracks[S.sel].p.mach | 0) === 5) drumTick();
  else headTick();
  if (ctx) {
    while (q.length && q[0].t <= ctx.currentTime) {
      const e = q.shift();
      S.step = e.s;
      S.sab = e.ab;
      S.stT = e.t;
      recFill();
      paintCur();
      pxCur();
      patCur();
      follow();
      sqCur();
      if (S.gv) sgCur();
    }
  }
  robot();
  requestAnimationFrame(frame);
}
const RB = $("robot"),
  RX = RB.getContext("2d"),
  RM = matchMedia("(prefers-reduced-motion: reduce)");
let RK = "";
S.dance = 0;
S.demo = 0;
function robot() {
  let a,
    b,
    up,
    spread,
    eyes = 1,
    lamp = 0,
    dx = 0,
    jump = 0;
  const t = Date.now();
  if (S.rkc) {
    RK = "";
    S.rkc = 0;
  }
  let s = null;
  if (S.playing && S.step != null) s = S.step;
  else if (S.demo > t) s = Math.floor((t - (S.demo - 1800)) / 110);
  if (s !== null && !RM.matches) {
    const beat = Math.floor(s / 4) % 4,
      e8 = Math.floor(s / 2) % 2;
    lamp = s % 4 === 0 ? 1 : 0;
    if (S.dance === 0) {
      up = e8;
      spread = beat % 2;
      [a, b] = [
        [2, 2],
        [0, 0],
        [2, 0],
        [0, 2],
      ][beat];
    } else if (S.dance === 1) {
      up = s % 2;
      spread = e8;
      [a, b] = e8 ? [2, 0] : [0, 2];
    } else {
      dx = beat % 2 ? 1 : -1;
      up = e8;
      spread = e8;
      jump = s % 4 < 2 ? 1 : 0;
      a = jump ? 2 : 1;
      b = jump ? 2 : 1;
      if (beat % 2) {
        a = 2;
        b = 0;
      }
    }
  } else {
    up = 0;
    spread = 0;
    a = 1;
    b = 1;
    eyes = t % 3200 > 3050 ? 0 : 1;
  }
  const col = COL[S.sel],
    k = [a, b, up, spread, eyes, lamp, dx, jump, col].join();
  if (k === RK) return;
  RK = k;
  const c = RX;
  c.clearRect(0, 0, 12, 14);
  c.save();
  c.translate(dx, 0);
  const R = (x, y, w, h, f) => {
      c.fillStyle = f;
      c.fillRect(x, y, w, h);
    },
    d = "#10171b",
    y = up ? 0 : 1,
    dim = "rgba(255,255,255,.35)";
  R(5, y, 2, 1, lamp ? "#fff" : dim);
  R(5, y + 1, 2, 1, col);
  R(3, y + 2, 6, 4, col);
  if (eyes) {
    R(4, y + 3, 1, 1, d);
    R(7, y + 3, 1, 1, d);
  } else {
    R(4, y + 3, 1, 1, col);
    R(7, y + 3, 1, 1, col);
  }
  R(4, y + 5, 4, 1, d);
  R(3, y + 6, 6, 4, col);
  R(5, y + 7, 2, 2, d);
  const arm = (x, v) => {
    const ay = [y + 8, y + 5, y + 2][v];
    R(x, ay, 2, 3, col);
  };
  arm(1, a);
  arm(9, b);
  if (spread) {
    R(2, 11, 2, 3, col);
    R(8, 11, 2, 3, col);
  } else {
    R(3, 11, 2, 3, col);
    R(7, 11, 2, 3, col);
  }
  c.restore();
}
RB.tabIndex = 0;
RB.setAttribute("role", "button");
RB.setAttribute("aria-label", "Change the robot’s dance");
RB.title = "Click to change the dance. It also changes with the pattern.";
RB.style.cursor = "pointer";
const RN = ["Bounce", "Swing", "Shuffle"];
RB.onclick = () => {
  S.dance = (S.dance + 1) % 3;
  S.demo = Date.now() + 1800;
  RK = "";
  S.msg = "Robot dance: " + RN[S.dance] + ".";
  paint();
};
RB.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    RB.click();
  }
};

function ratOff(x) {
  try {
    x.lv.gain.cancelScheduledValues(0);
    x.lv.gain.value = 0;
    x.lv.disconnect();
  } catch (e) {}
}
function start() {
  init();
  ctx.resume();
  S.playing = true;
  ROLL = {};
  rptReset(true);
  S.pos = 0;
  S.ab = 0;
  S.loop = 0;
  SG.start = true;
  CH.start = true;
  next = ctx.currentTime + 0.05;
  q = [];
  XC.cnt = 0;
  XC.q = [];
  if (XC.on && !(performance.now() - XC.lock < 1000)) S.msg = "Waiting for MIDI clock from the host.";
  timer = setInterval(tick, 25);
  $("play").classList.add("on");
  $("play").title = "Stop";
  $("play").setAttribute("aria-label", "Stop");
  smPlayUi();
  if (typeof PXO !== "undefined" && PXO) pxPaint();
  patCur();
}
function lpLive(tr) {
  if (!ctx || ctx instanceof OfflineAudioContext) return;
  const now = ctx.currentTime,
    p = tr.p;
  (tr.allV || []).forEach((x) => {
    const n = x.end > now && x.V && x.V.lpn;
    if (!n) return;
    const D = n.buf.duration,
      le = Math.max(0.02, Math.min(1, p.lend == null ? 1 : p.lend)),
      ls = Math.max(0, Math.min(p.lstart || 0, le - 0.01)),
      md = Math.max(0, Math.min(2, p.ldir | 0)),
      la = n.rv ? D - le * D : ls * D,
      lb = n.rv ? D - ls * D : le * D;
    try {
      if (md === 0 && n.md === 0) {
        n.s.loopStart = la;
        n.s.loopEnd = lb;
        return;
      }
      const s3 = ctx.createBufferSource();
      s3.playbackRate.value = n.k;
      s3.loop = true;
      if (md > 0) s3.buffer = lpBuf(n.buf, la, lb, md);
      else {
        s3.buffer = n.buf;
        s3.loopStart = la;
        s3.loopEnd = lb;
      }
      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0, now);
      g3.gain.linearRampToValueAtTime(1, now + 0.02);
      s3.connect(g3);
      g3.connect(n.dst);
      s3.start(now + 0.002, md > 0 ? 0 : la);
      s3.stop(Math.max(x.end, now + 0.1));
      if (n.g) {
        n.g.gain.cancelScheduledValues(now);
        n.g.gain.setValueAtTime(n.g.gain.value, now);
        n.g.gain.linearRampToValueAtTime(0, now + 0.02);
        n.s.stop(now + 0.03);
      } else n.s.stop(now + 0.005);
      x.V.st.push(s3);
      n.s = s3;
      n.g = g3;
      n.md = md;
    } catch (_) {}
  });
}
function lpKillTr(tr) {
  if (!ctx || ctx instanceof OfflineAudioContext) return;
  const now = ctx.currentTime,
    ti = S.tracks.indexOf(tr);
  PH.forEach((e) => {
    if (e.ti === ti && e.lp && e.kt == null) e.kt = now;
  });
  (tr.allV || []).forEach((x) => {
    if ((x.lp || (x.V && x.V.lpn)) && x.end > now) fadeV(x, now + 0.005, Math.max(0.02, Math.min(x.ar || 0, 3)));
  });
}
function lpRelAll() {
  if (!ctx || ctx instanceof OfflineAudioContext) return;
  const now = ctx.currentTime;
  PH.forEach((e) => {
    if (e.lp && e.kt == null) e.kt = now;
  });
  S.tracks.forEach((tr) =>
    (tr.allV || []).forEach((x) => {
      if (x.lp && x.end > now) fadeV(x, now + 0.005, Math.max(0.02, Math.min(x.ar || 0, 3)));
    }),
  );
}
function stop() {
  lpRelAll();
  /* the rest of a ratchet is already scheduled: silence the hits that have not started */
  if (ctx)
    S.tracks.forEach((t) => (t.allV || []).forEach((x) => x.rat && x.t0 > ctx.currentTime && x.lv.gain && ratOff(x)));
  S.fillR = false;
  ROLL = {};
  rptReset(true);
  moAllOff();
  MO.fill = {};
  if (LPR.wait) lpCancel();
  prFinish();
  PR.go = false;
  PRO = {};
  S.recK = null;
  S.playing = false;
  if (S.wst != null) {
    S.wst = null;
    renderWave();
  }
  setTimeout(() => {
    follow(true);
    sqCur();
  }, 0);
  S.nq = null;
  clearInterval(timer);
  q = [];
  XC.q = [];
  S.step = null;
  paintCur();
  $("play").classList.remove("on");
  $("play").title = "Play";
  $("play").setAttribute("aria-label", "Play");
  smPlayUi();
  if (typeof PXO !== "undefined" && PXO) pxPaint();
  patCur();
}
function togglePlay() {
  S.playing ? stop() : start();
}
$("play").onclick = togglePlay;
function panic() {
  moAllOff();
  if (S.playing) stop();
  if (!ctx) return;
  try {
    poolStop();
  } catch (_) {}
  try {
    smPrevStop();
  } catch (_) {}
  if (typeof ARP !== "undefined") {
    try {
      arpClear();
    } catch (_) {}
  }
  try {
    const o = master;
    o.gain.cancelScheduledValues(0);
    o.gain.value = 0;
    o.disconnect();
  } catch (_) {}
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(MD);
  [dly, dfb, dtn, rev].forEach((n) => {
    try {
      n.disconnect();
    } catch (_) {}
  });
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
  mkRev();
  try {
    (clf || []).forEach((c) => c.l.stop());
  } catch (_) {}
  mkChorus();
  S.tracks.forEach((t) => {
    t.lastV = null;
    t.lastVs = [];
  });
  try {
    PH.length = 0;
  } catch (_) {}
  fx();
  S.msg = "All sound stopped.";
  paint();
}
let LST = 0;
$("stopbtn").onclick = () => {
  if (!$("sed").hidden) {
    try {
      killTr(sdTrk(), true);
    } catch (_) {}
  }
  const n = Date.now();
  if (n - LST < 450) {
    LST = 0;
    panic();
    return;
  }
  LST = n;
  if (S.playing) stop();
};
addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    e.shiftKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
  ) {
    e.preventDefault();
    if (e.repeat) return;
    if (S.sv || S.gv || S.mix) {
      S.msg = "Record is on the main page. Go back to it to arm Rec.";
      paint();
      return;
    }
    $("recmode").click();
    return;
  }
  if (e.code === "Space" && !e.shiftKey && !/INPUT|SELECT/.test(e.target.tagName) && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    togglePlay();
  }
});
addEventListener("keyup", (e) => {
  if (e.code === "Space" && e.shiftKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) e.preventDefault();
});
document.addEventListener("gesturestart", (e) => e.preventDefault());

/* ---- Fill button ---- fillOn() in 05-sequencer.js says whether a fill is on. */
const FILLT = {};
function fillUi() {
  document.querySelectorAll(".fillb").forEach((b) => {
    b.classList.toggle("on", fillOn());
    b.setAttribute("aria-pressed", fillOn() ? "true" : "false");
  });
  document.body.classList.toggle("fillon", fillMe());
  if (fillMe()) rptWake();
}
function fillDown(src) {
  if (S.fillH.has(src)) return;
  FILLT[src] = { t: performance.now(), was: S.fillL };
  S.fillL = false;
  S.fillH.add(src);
  fillUi();
}
/* A quick tap leaves Fill on. A tap or hold while it is on turns it off. */
function fillUp(src, cancel) {
  if (!S.fillH.delete(src)) return;
  const d = FILLT[src];
  if (!cancel && !d.was && performance.now() - d.t < 250) S.fillL = true;
  fillUi();
  fillMsg();
}
function fillMsg() {
  S.msg = S.fillL
    ? "Fill is on. Hold a track pad to repeat it at " + RPQ[RPT.q][0] + ". Tap Fill again to turn it off."
    : "Fill is off.";
  paint();
}
document.querySelectorAll(".fillb").forEach((b) => {
  b.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
    fillDown(b.id);
  });
  b.addEventListener("pointerup", () => fillUp(b.id));
  b.addEventListener("pointercancel", () => fillUp(b.id, true));
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  /* detail 0 = pressed with Enter or Space */
  b.addEventListener("click", (e) => {
    if (e.detail) return;
    S.fillL = !S.fillL;
    fillUi();
    fillMsg();
  });
});
addEventListener("keydown", (e) => {
  /* with Chromatic keys on, F plays a note instead */
  if (S.chrom || e.code !== "KeyF" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range") return;
  fillDown("key");
});
addEventListener("keyup", (e) => {
  if (e.code === "KeyF") fillUp("key");
});
addEventListener("blur", () => [...S.fillH].forEach((s) => fillUp(s, true)));

/* ---- Note repeat ----
   While Fill is on, a held track pad repeats at the chosen rate, like Note Repeat on an MPC. HOLD has every pad that is down, by finger, mouse or MIDI key.
   While the pattern plays, hits land on the beat: rptClock() notes when each clock step (S.ab) happens, and positions are counted in steps from there.
   When stopped, the repeat starts at once. With Rec on, hits are written to the steps, and rates faster than 1/16 are written as ratchets. */
const RPQ = [
    ["1/4", 4, 1],
    ["1/4T", 8, 3],
    ["1/8", 2, 1],
    ["1/8T", 4, 3],
    ["1/16", 1, 1],
    ["1/16T", 2, 3],
    ["1/32", 1, 2],
    ["1/32T", 1, 3],
    ["1/64", 1, 4],
  ],
  RPT = { q: 4, timer: 0, clock: new Map(), wrote: new WeakMap() },
  HOLD = new Map();
{
  const v = lsGet("digibox.rptq");
  if (v !== null && RPQ[+v]) RPT.q = +v;
}
document.querySelectorAll(".rptq").forEach((sel) => {
  RPQ.forEach((r, i) => sel.add(new Option(r[0], i)));
  sel.value = RPT.q;
  sel.onchange = () => {
    RPT.q = +sel.value;
    lsSet("digibox.rptq", String(RPT.q));
    document.querySelectorAll(".rptq").forEach((x) => (x.value = RPT.q));
    rptReset();
    sel.blur();
    S.msg = "Fill repeats pads at " + RPQ[RPT.q][0] + ".";
    paint();
  };
});
function rptReset(all) {
  if (all) RPT.clock.clear();
  HOLD.forEach((h) => (h.m = h.nt = h.grp = null));
}
function rptClock(s, t, sd) {
  RPT.clock.set(S.ab, { s, t, sd, pat: S.pat });
  RPT.clock.delete(S.ab - 40);
}
function padDown(i, src) {
  HOLD.set(src, { i, src, ok: false, fresh: true, m: null, nt: null, grp: null });
}
function padUp(src) {
  const h = HOLD.get(src);
  if (!h) return;
  HOLD.delete(src);
  rptEnd(h);
}
/* A repeat stopped: silence hits that are already scheduled, and play recorded steps that were left to it but had not come round yet. */
function rptEnd(h) {
  if (!h.ok || !ctx) return;
  rptWrite(h);
  h.recs = null;
  const now = ctx.currentTime;
  (S.tracks[h.ti].allV || []).forEach((x) => x.rat === h.src && x.t0 > now && ratOff(x));
  const skipped = h.skipped || [];
  h.skipped = null;
  if (S.playing) skipped.forEach((x) => x.t > now && x.play());
}
["pointerup", "pointercancel"].forEach((n) => addEventListener(n, (e) => padUp("p" + e.pointerId), true));
addEventListener("blur", () => [...HOLD.keys()].forEach(padUp));
/* A pad was pressed in a mode where it makes sound. Returns true when the repeat plays it, so the normal hit is not needed. */
function rptTake(i, ov) {
  const h = [...HOLD.values()].find((x) => x.i === i && !x.ok);
  if (!h) return false;
  h.ok = true;
  h.ov = ov || {};
  h.ti = S.sel;
  if (!fillMe()) {
    h.fresh = false;
    return false;
  }
  rptWake();
  return true;
}
function rptWake() {
  rptRun();
  if (!RPT.timer) RPT.timer = setInterval(rptRun, 12);
}
function rptRun() {
  if (!HOLD.size || !fillMe()) {
    clearInterval(RPT.timer);
    RPT.timer = 0;
    HOLD.forEach((h) => {
      rptEnd(h);
      h.m = h.nt = h.grp = null;
      h.fresh = false;
    });
    return;
  }
  if (!ctx) return;
  const now = ctx.currentTime,
    [, num, den] = RPQ[RPT.q],
    r = num / den;
  HOLD.forEach((h) => {
    if (!h.ok) return;
    rptWrite(h);
    const tr = S.tracks[h.ti],
      fire = (t, sd) =>
        trig(h.ti, -1, Math.max(t, now + 0.003), sd, {
          ...h.ov,
          rat: h.src,
          legato: 0,
          gate: Math.min(tr.p.gate || 0.5, 0.9 * r),
          mlen: Math.min(tr.p.mlen, 0.9 * r),
        });
    if (!S.playing) {
      const sd = 60 / $("bpm").value / 4;
      if (h.nt === null || h.nt < now - 0.1) h.nt = now + 0.003;
      for (; h.nt < now + 0.05; h.nt += r * sd) fire(h.nt, sd);
      return;
    }
    if (h.m === null) {
      let pos = null;
      for (const [ab, c] of RPT.clock) if (pos === null || c.t <= now) pos = ab + Math.max(0, (now - c.t) / c.sd);
      if (pos === null) return;
      const back = Math.floor(pos / r + 1e-6);
      const c = RPT.clock.get(Math.floor(back * r + 1e-6));
      /* pressed just after the beat: play it now rather than waiting for the next one */
      h.m =
        h.fresh && c && (pos - back * r) * c.sd < Math.min(0.07, 0.35 * r * c.sd) ? back : Math.ceil(pos / r - 1e-6);
      h.fresh = false;
    }
    for (let guard = 0; guard < 64; guard++) {
      const a = Math.floor((h.m * num) / den),
        frac = ((h.m * num) % den) / den,
        c = RPT.clock.get(a);
      if (!c) break;
      const swung = den !== 3 || num === 1,
        t = c.t + (swung ? swOf(tr, c.s, c.sd) : 0) + frac * c.sd;
      if (t > now + 0.05) break;
      if (t > now - 0.12) {
        fire(t, c.sd);
        /* written when the hit sounds, so letting go early does not record a hit nobody heard */
        if (S.rec && !allOn())
          (h.recs = h.recs || []).push({ t, write: () => rptRec(h, tr, a, frac, c, swung, num, den) });
      }
      h.m++;
    }
  });
}
function rptWrite(h) {
  while (h.recs && h.recs.length && h.recs[0].t <= ctx.currentTime + 0.005) h.recs.shift().write();
}
/* Writes a repeated hit to the pattern. */
function rptRec(h, tr, a, frac, c, swung, num, den) {
  const r = num / den,
    at = (ab) => {
      const s = (c.s + ab - a) % cycLen(),
        steps = (S.pats[c.pat] || S.pats[S.pat])[h.ti];
      return [steps[stepIx({ steps, p: tr.p }, G.tind ? ab : s)], s];
    },
    write = (ab, f) => {
      const [st, s] = at(ab);
      if (!st) return null;
      const mt = f - (swung ? 0 : swOf(tr, s, c.sd) / c.sd);
      st.on = true;
      if (st.cond === "fill" || st.cond === "nofill") st.cond = "always";
      Object.assign(st.lk, h.ov);
      ["rt", "rl", "rv", "pn", "mt"].forEach((k) => delete st.lk[k]);
      if (Math.abs(mt) > 0.001) st.lk.mt = +mt.toFixed(4);
      RPT.wrote.set(st, ab);
      return st;
    };
  if (r >= 1) {
    const near = Math.floor(a + frac + 0.5);
    write(near, a + frac - near);
  } else {
    const size = den === 3 && num === 2 ? 2 : 1,
      base = Math.floor(a / size) * size;
    if (h.grp && h.grp.base === base && h.grp.pat === c.pat) {
      h.grp.n++;
      h.grp.st.lk.rt = den / num;
      h.grp.st.lk.rl = +((h.grp.n * num) / den).toFixed(4);
    } else {
      const st = write(a, frac);
      h.grp = st && { base, st, n: 1, pat: c.pat };
    }
  }
  S.dirty = 1;
}
/* While recording a repeat, the clock must not also play the steps the repeat has just written. */
function rptSkip(ti, st, t, play) {
  if (!RPT.wrote.has(st)) return false;
  if (RPT.wrote.get(st) === S.ab) return true;
  const h = S.rec && fillMe() && [...HOLD.values()].find((x) => x.ok && x.ti === ti);
  if (!h) return false;
  (h.skipped = (h.skipped || []).slice(-8)).push({ t, play });
  return true;
}

/* Fill sits in the Tracks card, next to the pads. On a phone that row is full, so it goes beside Rec. */
{
  const phone = matchMedia("(max-width: 560px)"),
    place = () => (phone.matches ? $("pgrp").append($("fillg")) : $("lockmode").before($("fillg")));
  place();
  phone.addEventListener("change", place);
}
