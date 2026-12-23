/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 08-view-master-eq-filter.js: Meters, playheads, envelopes, master EQ and compressor, track EQ and filter displays, renderWave(). */
function scope0() {
  const d = devicePixelRatio || 1,
    w = Math.round(SC.clientWidth * d),
    h = Math.round(SC.clientHeight * d);
  if (SC.width !== w || SC.height !== h) {
    SC.width = w;
    SC.height = h;
  }
  zfix();
  HIT = null;
  if (isLfo(PAGE)) {
    lfoDraw(w, h, d);
    return;
  }
  if (FXV()) {
    fxDraw(w, h, d);
    return;
  }
  sx.clearRect(0, 0, w, h);
  sx.strokeStyle = "rgba(255,255,255,.14)";
  sx.lineWidth = 1;
  sx.beginPath();
  sx.moveTo(0, h / 2);
  sx.lineTo(w, h / 2);
  sx.stroke();
  const tr0 = S.tracks[S.sel];
  if ((tr0.p.mach | 0) === 5) {
    const st = drumState();
    DR.idle = false;
    drumDraw(w, h, d, st.ty, st.el, COL[S.sel]);
    return;
  }
  if ((tr0.p.mach | 0) === 4) {
    sx.fillStyle = "rgba(255,255,255,.4)";
    sx.font = 15 * d + "px sans-serif";
    sx.textAlign = "center";
    sx.fillText("MIDI track — " + (tr0.mp ? "sending to an output" : "no output chosen"), w / 2, h / 2 - 12 * d);
    sx.textAlign = "left";
    return;
  }
  if (sview()) {
    sampleView(w, h, d, tr0);
    zbar(w, h, d);
    return;
  }
  if (!WV) return;
  const D = WV.getChannelData(0),
    n = D.length,
    T0 = n / WV.sampleRate,
    T = T0 + WS,
    XT = (t) => ((t / T - Z.a) / (Z.b - Z.a)) * w;
  sx.globalAlpha = ((PAGE === "Filter" || PAGE === "Filter 2") && S.fv.f) || (PAGE === "FX" && S.eq) ? 0.3 : 1;
  sx.fillStyle = COL[S.sel];
  drawPeaks(D, n, w, h, gpk(WV), null, WS / T, T0 / T);
  sx.globalAlpha = 1;
  let lx = null;
  {
    const pl = { ...tr0.p, ...elk(tr0) };
    if (PAGE === "Source" && sb(tr0) && pl.loop > 0) {
      const R = regn(tr0, pl),
        k = Math.pow(2, pl.tune / 12),
        rv = pl.dir > 0,
        e = R.a + R.Le,
        x1 = XT((rv ? (e - R.le) / k : (R.ls - R.a) / k) + WS),
        x2 = XT((rv ? (e - R.ls) / k : (R.le - R.a) / k) + WS);
      sx.fillStyle = "rgba(255,209,102,.13)";
      sx.fillRect(x1, 0, x2 - x1, h);
      sx.strokeStyle = "#ffd166";
      sx.lineWidth = 1.5 * d;
      sx.setLineDash([5 * d, 4 * d]);
      [x1, x2].forEach((x) => {
        sx.beginPath();
        sx.moveTo(x, 0);
        sx.lineTo(x, h);
        sx.stroke();
      });
      sx.setLineDash([]);
      sx.fillStyle = "#ffd166";
      [x1, x2].forEach((x) => {
        sx.beginPath();
        sx.roundRect(x - 4 * d, h * 0.62, 8 * d, 16 * d, 2 * d);
        sx.fill();
      });
      sx.font = 10 * d + "px sans-serif";
      sx.textAlign = "left";
      sx.fillText(rv ? "loop end" : "loop start", x1 + 7 * d, 12 * d);
      sx.textAlign = "right";
      sx.fillText(rv ? "loop start" : "loop end", x2 - 7 * d, 24 * d);
      sx.textAlign = "left";
      lx = [x1, x2];
    }
  }
  {
    const pp = { ...tr0.p, ...elk(tr0) };
    if (sb(tr0)) {
      const x0 = XT(Math.min(tr0.buf && pp.dir > 0 ? 0 : tsOf(tr0, pp), T0));
      if (x0 > 0) {
        sx.fillStyle = "rgba(15,20,23,.55)";
        sx.fillRect(0, 0, Math.min(x0, w), h);
      }
      if (PAGE === "Source" && x0 > -2) {
        sx.strokeStyle = sx.fillStyle = "#7be0a0";
        sx.lineWidth = 2 * d;
        sx.beginPath();
        sx.moveTo(x0 + d, 0);
        sx.lineTo(x0 + d, h);
        sx.stroke();
        sx.beginPath();
        sx.moveTo(x0 + d, h / 2 - 9 * d);
        sx.lineTo(x0 + 14 * d, h / 2);
        sx.lineTo(x0 + d, h / 2 + 9 * d);
        sx.closePath();
        sx.fill();
        sx.font = 10 * d + "px sans-serif";
        sx.textAlign = "left";
        sx.fillText("play start", x0 + 6 * d, h - 18 * d);
      }
      const R0 = regn(tr0, pp),
        rvb = pp.dir > 0 && !!tr0.buf,
        enR = rvb ? 1 - R0.st : R0.en,
        xe = XT(Math.min((enR * R0.Le) / Math.pow(2, pp.tune / 12), T0));
      if (!lpOn(R0, pp, pp.dir > 0) && enR < 1 && xe < w && !(tr0.buf && pp.dir > 0)) {
        sx.fillStyle = "rgba(15,20,23,.55)";
        sx.fillRect(Math.max(0, xe), 0, w - Math.max(0, xe), h);
      }
      if (PAGE === "Source" && xe < w + 2) {
        sx.strokeStyle = sx.fillStyle = "#ff8a65";
        sx.lineWidth = 2 * d;
        sx.beginPath();
        sx.moveTo(xe - d, 0);
        sx.lineTo(xe - d, h);
        sx.stroke();
        sx.beginPath();
        sx.moveTo(xe - d, h / 2 - 9 * d);
        sx.lineTo(xe - 14 * d, h / 2);
        sx.lineTo(xe - d, h / 2 + 9 * d);
        sx.closePath();
        sx.fill();
        sx.font = 10 * d + "px sans-serif";
        sx.textAlign = "right";
        sx.fillText("play end", xe - 6 * d, h - 18 * d);
        sx.textAlign = "left";
      }
      if (PAGE === "Source")
        HIT = {
          snd: 1,
          x: {
            ...(rvb ? { start: xe, end: x0 } : { start: x0, end: xe }),
            ...(lx ? (pp.dir > 0 ? { le: lx[0], ls: lx[1] } : { ls: lx[0], le: lx[1] }) : {}),
          },
          T: T0,
          tr: tr0,
          p: pp,
        };
    }
  }
  if (WM.length) {
    sx.strokeStyle = "rgba(255,255,255,.7)";
    sx.fillStyle = "rgba(255,255,255,.85)";
    sx.lineWidth = d;
    sx.font = 10 * d + "px sans-serif";
    sx.fillText(WR ? WN : 1, XT(WS) + 3 * d, h - 6 * d);
    WM.forEach((m, i) => {
      const x = XT(m + WS);
      if (x >= 0 && x < w) {
        sx.beginPath();
        sx.moveTo(x, 0);
        sx.lineTo(x, h);
        sx.stroke();
        sx.fillText(WR ? WN - 1 - i : i + 2, x + 3 * d, h - 6 * d);
      }
    });
  }
  sx.fillStyle = "rgba(255,255,255,.6)";
  sx.font = 11 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillText(T.toFixed(2) + " s" + zl(), 6 * d, 14 * d);
  zbar(w, h, d);
  if (PAGE === "FX" && S.eq) eqViz(w, h, d);
  if (PAGE === "Amp" && S.av) envViz(w, h, d, XT, T, ["aa", "ad", "ar"]);
  if (PAGE === "Mod Env") envViz(w, h, d, XT, T, ["mea", "med", "mer"]);
  if (PAGE === "Filter" || PAGE === "Filter 2") {
    const n = PAGE === "Filter 2" ? "2" : "";
    if (S.fv.e) envViz(w, h, d, XT, T, ["fa" + n, "fd" + n, "fr" + n]);
    if (S.fv.f) fltViz(w, h, d, n);
  }
}
const PH = [],
  LY = document.createElement("canvas");
let HD = false;
function scope() {
  if (S.mix || !SC.clientWidth) return;
  if (PAGE === "Master") {
    masterViz();
    return;
  }
  scope0();
  LY.width = SC.width;
  LY.height = SC.height;
  LY.getContext("2d").drawImage(SC, 0, 0);
  HD = heads();
}
function pal(tr, p, el, e) {
  const aa = tm(p.aa),
    ad = tm(p.ad),
    ar = tm(p.ar),
    gate = aa + ad;
  let tau = el;
  if (tr.sb && !tr.buf && (p.dir > 0 || p.start > 0)) {
    const dur = voiceDur(tr, p),
      ts = tsOf(tr, p);
    tau = p.dir > 0 ? dur - (ts + el) : ts + el;
  }
  let L = Math.max(
    0,
    Math.min(
      1,
      lpSus(tr, p)
        ? vcv(aa, 0, 1, ar, gate, 0, 1, tau, holdT(tr, p), true)
        : vcv(aa, ad, p.asus ?? 0.5, ar, gate, 0, 1, tau, holdT(tr, p), true),
    ),
  );
  if (e && e.kt != null && ctx)
    L *= Math.max(0, Math.min(1, 1 - (ctx.currentTime - e.kt) / Math.max(0.02, Math.min(ar, 1))));
  if (e && e.xt != null && ctx) L *= Math.max(0, Math.min(1, 1 - (ctx.currentTime - e.xt) / 0.03));
  return L;
}
function heads() {
  if (!ctx || !PH.length || S.mix) return false;
  const now = ctx.currentTime,
    d = devicePixelRatio || 1,
    w = SC.width,
    h = SC.height,
    tr = S.tracks[S.sel],
    sm = sview();
  let any = false;
  sx.save();
  sx.strokeStyle = "#fff";
  sx.lineWidth = 2.5 * d;
  sx.shadowColor = "rgba(255,255,255,.9)";
  sx.shadowBlur = 7 * d;
  let lt = -1;
  if (vmax(tr.p) === 1 || lpSus(tr, tr.p)) for (const e of PH) if (e.ti === S.sel && e.t <= now && e.t > lt) lt = e.t;
  for (const e of PH) {
    if (e.ti !== S.sel) continue;
    const el = now - e.t;
    if (el < 0 || el > (e.lp ? 61 : 13)) continue;
    if (e.t < lt) continue;
    const al = pal(tr, e.p, el, e);
    if (al < 0.02) continue;
    let x;
    if (sm) {
      if (!sb(tr)) continue;
      const R = regn(tr, e.p),
        k = Math.pow(2, e.p.tune / 12),
        rv = e.p.dir > 0,
        e0 = R.a + R.Le;
      const rb = rv && tr.buf,
        rS = rb ? R.a + R.en * R.Le : e0 - R.st * R.Le,
        rE = rb ? R.a + R.st * R.Le : e0 - R.en * R.Le;
      let pos = rv ? rS - el * k : R.a + R.st * R.Le + el * k;
      if (lpOn(R, e.p, rv)) {
        const ln = Math.max(1e-4, R.le - R.ls);
        if (rv) {
          const ep = rE;
          if (pos < ep) pos = R.le - ((ep - pos) % ln);
        } else {
          const ep = R.a + R.en * R.Le;
          if (pos > ep) pos = R.ls + ((pos - ep) % ln);
        }
      } else if (rv ? pos < rE : pos > R.a + R.en * R.Le) continue;
      x = ((pos / R.D - Z.a) / (Z.b - Z.a)) * w;
    } else {
      if (!WV) continue;
      const T = WV.length / WV.sampleRate + WS;
      let u = el;
      if (sb(tr)) {
        const R = regn(tr, e.p),
          k = Math.pow(2, e.p.tune / 12),
          rv = e.p.dir > 0,
          e0 = R.a + R.Le;
        const rb = rv && tr.buf,
          rS = rb ? R.a + R.en * R.Le : e0 - R.st * R.Le,
          rE = rb ? R.a + R.st * R.Le : e0 - R.en * R.Le;
        let pos = rv ? rS - el * k : R.a + R.st * R.Le + el * k;
        if (lpOn(R, e.p, rv)) {
          const ln = Math.max(1e-4, R.le - R.ls);
          if (rv) {
            const ep = rE;
            if (pos < ep) pos = R.le - ((ep - pos) % ln);
          } else {
            const ep = R.a + R.en * R.Le;
            if (pos > ep) pos = R.ls + ((pos - ep) % ln);
          }
        } else if (rv ? pos < rE : pos > R.a + R.en * R.Le) continue;
        u = rv ? (e0 - pos) / k : (pos - R.a) / k;
        if (rb) u = el;
      }
      if (u > T || u < 0) continue;
      x = ((u / T - Z.a) / (Z.b - Z.a)) * w;
    }
    if (x < 0 || x > w) continue;
    any = true;
    sx.globalAlpha = Math.pow(al, 0.6);
    sx.beginPath();
    sx.moveTo(x, 0);
    sx.lineTo(x, h);
    sx.stroke();
  }
  /* envelope follower dot: shows where the latest hit is on the Amp or Filter envelope picture */
  try {
    const E = HIT && HIT.env && HIT.ks ? HIT : null;
    if (E && !sm && WV) {
      let le = null;
      for (const e of PH) {
        if (e.ti !== S.sel || e.t > now) continue;
        if (!le || e.t > le.t) le = e;
      }
      if (le) {
        const p = { ...tr.p, ...elk(tr) },
          ks = E.ks,
          amp = ks[0] === "aa",
          a = E.a,
          dd = E.dd,
          hd = E.hd,
          r = tm(p[ks[2]]),
          s = amp ? (p.asus ?? 0.5) : ks[0] === "fa" ? (p.fsus ?? 0.5) : ks[0] === "mea" ? (p.mes ?? 0.5) : 0.5,
          gate = tm(p.fa) + tm(p.fd),
          el = now - le.t;
        let td = -1;
        if (amp && le.kt != null && now >= le.kt) {
          const q = now - le.kt;
          if (q <= r) td = a + dd + hd + q;
        } else if (el <= a + dd + hd + r + 0.02) td = el;
        if (td >= 0) {
          const x = (((E.bk ? E.dur - td : td) / E.T - Z.a) / (Z.b - Z.a)) * w,
            v = Math.max(0, Math.min(1, vcv(a, dd, s, r, gate, 0, 1, td, hd, true))),
            y = h * 0.1 + (1 - v) * h * 0.78;
          if (x >= 0 && x <= w) {
            any = true;
            sx.globalAlpha = 1;
            sx.lineWidth = d;
            sx.shadowBlur = 0;
            sx.shadowColor = "rgba(255,255,255,.95)";
            sx.shadowBlur = 10 * d;
            sx.fillStyle = "#fff";
            sx.beginPath();
            sx.arc(x, y, 6 * d, 0, 7);
            sx.fill();
          }
        }
      }
    }
  } catch (_) {}
  sx.restore();
  return any;
}
function headTick() {
  if (!ctx || !PH.length || S.mix) return;
  const now = ctx.currentTime;
  phPrune(now);
  const live = PH.some((e) => e.ti === S.sel && now - e.t >= 0 && now - e.t <= (e.lp ? 61 : 13));
  if (!live && !HD) return;
  sx.clearRect(0, 0, SC.width, SC.height);
  sx.drawImage(LY, 0, 0);
  HD = heads();
}
let FA = null;
function envViz(w, h, d, XT, T, ks = ["fa", "fd", "fr"]) {
  const tr = S.tracks[S.sel],
    p = { ...tr.p, ...elk(tr) },
    sd = 60 / $("bpm").value / 4,
    aa = tm(p.aa),
    gate = tm(p.fa) + tm(p.fd),
    a = tm(p[ks[0]]),
    dd = tm(p[ks[1]]),
    amp = ks[0] === "aa",
    s = amp ? (p.asus ?? 0.5) : ks[0] === "fa" ? (p.fsus ?? 0.5) : ks[0] === "mea" ? (p.mes ?? 0.5) : 0.5,
    hd = amp ? holdT(tr, p) : 0,
    r = tm(p[ks[2]]),
    bk = tr.sb && !tr.buf && p.dir > 0,
    dur = voiceDur(tr, p);
  const tauOf = (t) => (bk ? dur - t : t),
    uOf = (tb) => (bk ? dur - tb : tb),
    Y = (v) => h * 0.1 + (1 - v) * h * 0.78;
  sx.save();
  sx.beginPath();
  let first = true;
  for (let i = 0; i <= w; i += 2) {
    const t = (Z.a + (i / w) * (Z.b - Z.a)) * T,
      v = Math.max(0, Math.min(1, vcv(a, dd, s, r, gate, 0, 1, tauOf(t), hd, true)));
    first ? sx.moveTo(i, Y(v)) : sx.lineTo(i, Y(v));
    first = false;
  }
  sx.strokeStyle = "#7be0a0";
  sx.lineWidth = 2.5 * d;
  sx.shadowColor = "rgba(123,224,160,.6)";
  sx.shadowBlur = 5 * d;
  sx.stroke();
  sx.shadowBlur = 0;
  sx.lineTo(w, h);
  sx.lineTo(0, h);
  sx.closePath();
  sx.fillStyle = "rgba(123,224,160,.12)";
  sx.fill();
  const B = [0, a, a + dd + hd, a + dd + hd + r].map((tb) => XT(uOf(tb))).sort((x, y) => x - y),
    names = bk ? ["R", "D", "A"] : ["A", "D", "R"];
  sx.setLineDash([4 * d, 4 * d]);
  sx.lineWidth = d;
  sx.strokeStyle = "rgba(123,224,160,.55)";
  sx.fillStyle = "#7be0a0";
  sx.font = "bold " + 12 * d + "px sans-serif";
  sx.textAlign = "center";
  B.forEach((x, i) => {
    if (x >= 0 && x <= w) {
      sx.beginPath();
      sx.moveTo(x, 0);
      sx.lineTo(x, h);
      sx.stroke();
    }
  });
  sx.setLineDash([]);
  for (let i = 0; i < 3; i++) {
    const x0 = Math.max(0, B[i]),
      x1 = Math.min(w, B[i + 1]);
    if (x1 - x0 > 10 * d) sx.fillText(names[i], (x0 + x1) / 2, h - 8 * d);
  }
  sx.fillStyle = "#7be0a0";
  const pts = {
    A: { x: XT(uOf(a)), y: Y(1) },
    D: { x: XT(uOf(a + dd)), y: Y(s) },
    R: { x: XT(uOf(a + dd + hd + r)), y: Y(0) },
  };
  HIT = { env: 1, pts, x: {}, T, bk, dur, a, dd, hd, h, ks };
  for (const k in pts) {
    const q = pts[k],
      cx = Math.max(9 * d, Math.min(w - 9 * d, q.x)),
      cy = Math.max(9 * d, Math.min(h - 9 * d, q.y));
    pts[k] = { x: cx, y: cy };
    sx.beginPath();
    sx.arc(cx, cy, 8 * d, 0, 6.2832);
    sx.fillStyle = "#7be0a0";
    sx.fill();
    sx.strokeStyle = "#10171b";
    sx.lineWidth = 2 * d;
    sx.stroke();
    sx.fillStyle = "#10171b";
    sx.font = "bold " + 9 * d + "px sans-serif";
    sx.textAlign = "center";
    sx.fillText(k, cx, cy + 3.2 * d);
  }
  sx.fillStyle = "#7be0a0";
  sx.textAlign = "left";
  sx.font = 11 * d + "px sans-serif";
  sx.fillText(
    "A " +
      Math.round(a * 1000) +
      "ms  D " +
      Math.round(dd * 1000) +
      "ms  " +
      (amp ? "S " + Math.round(s * 100) + "%  " : "") +
      "R " +
      Math.round(r * 1000) +
      "ms",
    6 * d,
    29 * d,
  );
  sx.restore();
}
let MTD = null,
  MTI = null,
  MFD = null,
  MH = { i: -90, o: -90, g: 0 };
function lvl(an, buf) {
  an.getFloatTimeDomainData(buf);
  let s = 0,
    pk = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    s += a * a;
    if (a > pk) pk = a;
  }
  const db = (x) => (x > 1e-5 ? 20 * Math.log10(x) : -90);
  return [db(Math.sqrt(s / buf.length)), db(pk)];
}
function masterViz() {
  HIT = null;
  const d = devicePixelRatio || 1,
    w = Math.round(SC.clientWidth * d),
    h = Math.round(SC.clientHeight * d);
  if (!w) return;
  if (SC.width !== w || SC.height !== h) {
    SC.width = w;
    SC.height = h;
  }
  sx.clearRect(0, 0, w, h);
  if (S.mview === "eq") {
    mEqViz(w, h, d);
    return;
  }
  if (S.mview === "comp") {
    mCompViz(w, h, d);
    return;
  }
  if (S.mview === "tape") {
    mTapeViz(w, h, d);
    return;
  }
  const pw = Math.min(132 * d, w * 0.34),
    sw = w - pw;
  let ir = -90,
    ip = -90,
    or = -90,
    op = -90,
    gr = 0;
  sx.save();
  sx.beginPath();
  sx.rect(0, 0, sw, h);
  sx.clip();
  const X = (f) => (Math.log10(f / 20) / 3) * sw,
    Y = (db) => h * 0.08 + (-db / 90) * h * 0.84;
  sx.lineWidth = d;
  sx.strokeStyle = "rgba(255,255,255,.15)";
  sx.fillStyle = "rgba(255,255,255,.55)";
  sx.font = 10 * d + "px sans-serif";
  sx.textAlign = "left";
  [100, 1000, 10000].forEach((f) => {
    const x = X(f);
    sx.beginPath();
    sx.moveTo(x, 0);
    sx.lineTo(x, h);
    sx.stroke();
    sx.fillText(f >= 1000 ? f / 1000 + "k" : f, x + 3 * d, h - 4 * d);
  });
  [-20, -40, -60, -80].forEach((g) => {
    sx.beginPath();
    sx.moveTo(0, Y(g));
    sx.lineTo(sw, Y(g));
    sx.stroke();
  });
  if (MAN && MAI && ctx) {
    if (!MTD) {
      MTD = new Float32Array(MAN.fftSize);
      MTI = new Float32Array(MAI.fftSize);
      MFD = new Float32Array(MAN.frequencyBinCount);
    }
    [ir, ip] = lvl(MAI, MTI);
    [or, op] = lvl(MAN, MTD);
    gr = grNow();
    MAN.getFloatFrequencyData(MFD);
    sx.beginPath();
    sx.moveTo(0, h);
    const nb = MFD.length,
      sr = ctx.sampleRate;
    for (let x = 0; x <= sw; x += 2) {
      const f = 20 * Math.pow(1000, x / sw),
        bi = Math.min(nb - 1, Math.round((f / (sr / 2)) * nb)),
        v = Math.max(-90, Math.min(0, MFD[bi]));
      sx.lineTo(x, Y(v));
    }
    sx.lineTo(sw, h);
    sx.closePath();
    sx.fillStyle = "rgba(255,122,89,.35)";
    sx.fill();
    sx.strokeStyle = "#ff7a59";
    sx.lineWidth = 1.5 * d;
    sx.stroke();
  }
  sx.fillStyle = "rgba(255,255,255,.7)";
  sx.font = 11 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillText("Master out", 6 * d, 14 * d);
  sx.restore();
  MH.i = Math.max(ip, MH.i - 0.6);
  MH.o = Math.max(op, MH.o - 0.6);
  MH.g = Math.min(gr, MH.g + 0.25);
  // meter panel
  sx.save();
  sx.fillStyle = "rgba(0,0,0,.22)";
  sx.fillRect(sw, 0, pw, h);
  sx.strokeStyle = "rgba(255,255,255,.12)";
  sx.lineWidth = d;
  sx.beginPath();
  sx.moveTo(sw + 0.5, 0);
  sx.lineTo(sw + 0.5, h);
  sx.stroke();
  const top = 26 * d,
    bot = h - 18 * d,
    bh = bot - top,
    cw = pw / 3,
    bw = Math.min(18 * d, cw * 0.42),
    LV = (db) => bot - ((Math.max(-60, Math.min(0, db)) + 60) / 60) * bh,
    GY = (g) => top + Math.min(1, -g / 24) * bh;
  const col = (k) => sw + cw * k + cw / 2;
  const grad = sx.createLinearGradient(0, bot, 0, top);
  grad.addColorStop(0, "#5fe0c0");
  grad.addColorStop(0.7, "#7be0a0");
  grad.addColorStop(0.85, "#ffd166");
  grad.addColorStop(1, "#ff7a59");
  const trough = (x) => {
    sx.fillStyle = "rgba(255,255,255,.08)";
    sx.beginPath();
    sx.roundRect(x - bw / 2, top, bw, bh, 4 * d);
    sx.fill();
  };
  const hold = (x, y, c) => {
    sx.fillStyle = c;
    sx.fillRect(x - bw / 2 - 2 * d, y - 1 * d, bw + 4 * d, 2 * d);
  };
  sx.textAlign = "center";
  sx.textBaseline = "middle";
  // ticks
  sx.font = 8 * d + "px sans-serif";
  [-48, -36, -24, -12].forEach((g) => {
    sx.fillStyle = "rgba(255,255,255,.12)";
    sx.fillRect(sw + 4 * d, LV(g), pw - 8 * d, d);
  });
  // input
  let x = col(0);
  trough(x);
  if (ir > -89) {
    sx.fillStyle = grad;
    sx.beginPath();
    sx.roundRect(x - bw / 2, LV(ir), bw, bot - LV(ir), 4 * d);
    sx.fill();
    const yt = LV(G.cth);
    if (LV(ir) < yt) {
      sx.fillStyle = "rgba(255,122,89,.6)";
      sx.fillRect(x - bw / 2, LV(ir), bw, yt - LV(ir));
    }
  }
  if (MH.i > -89) hold(x, LV(MH.i), MH.i > -1 ? "#ff7a59" : "#fff");
  const yt = LV(G.cth);
  sx.setLineDash([4 * d, 3 * d]);
  sx.strokeStyle = "#ffd166";
  sx.lineWidth = 2 * d;
  sx.beginPath();
  sx.moveTo(sw + 3 * d, yt);
  sx.lineTo(sw + cw - 3 * d, yt);
  sx.stroke();
  sx.setLineDash([]);
  {
    const ty = yt > top + 14 * d ? yt - 8 * d : yt + 9 * d,
      tt = "T " + G.cth;
    sx.font = "bold " + 9 * d + "px sans-serif";
    const tw = sx.measureText(tt).width + 6 * d;
    sx.fillStyle = "rgba(16,23,27,.85)";
    sx.fillRect(x - tw / 2, ty - 6 * d, tw, 12 * d);
    sx.fillStyle = "#ffd166";
    sx.fillText(tt, x, ty);
  }
  // compression
  x = col(1);
  trough(x);
  const gy = GY(gr);
  if (gr < -0.05) {
    sx.fillStyle = "#ff7a59";
    sx.beginPath();
    sx.roundRect(x - bw / 2, top, bw, gy - top, 4 * d);
    sx.fill();
  }
  if (MH.g < -0.2) hold(x, GY(MH.g), "#fff");
  sx.fillStyle = "rgba(255,255,255,.35)";
  [6, 12, 18].forEach((g) => sx.fillRect(x - bw / 2 - 3 * d, GY(-g), 3 * d, d));
  // output
  x = col(2);
  trough(x);
  if (or > -89) {
    sx.fillStyle = grad;
    sx.beginPath();
    sx.roundRect(x - bw / 2, LV(or), bw, bot - LV(or), 4 * d);
    sx.fill();
  }
  if (MH.o > -89) hold(x, LV(MH.o), MH.o > -1 ? "#ff7a59" : "#fff");
  // values + labels
  sx.font = "bold " + 10 * d + "px sans-serif";
  sx.fillStyle = "#fff";
  sx.fillText(ip > -89 ? ip.toFixed(0) : "-∞", col(0), 12 * d);
  sx.fillStyle = "#ffd166";
  sx.fillText(gr < -0.05 ? gr.toFixed(1) : "0.0", col(1), 12 * d);
  sx.fillStyle = "#fff";
  sx.fillText(op > -89 ? op.toFixed(0) : "-∞", col(2), 12 * d);
  sx.font = 9 * d + "px sans-serif";
  sx.fillStyle = "rgba(255,255,255,.6)";
  ["IN", "COMP", "OUT"].forEach((t, k) => sx.fillText(t, col(k), h - 7 * d));
  sx.fillStyle = "#ffd166";
  sx.beginPath();
  sx.roundRect(sw + cw - 9 * d, yt - 6 * d, 7 * d, 12 * d, 3 * d);
  sx.fill();
  HIT = { mth: 1, x: {}, x0: sw, yt, top, bot, bh };
  sx.restore();
}
/* Master EQ and compressor views */
S.mview = "meter";
S.meqb = 1;
const MVK = {
  meter: (k) => /^(mvol|mflt|mres|mdrv|mwid)$/.test(k),
  eq: (k) => /^(meqon|me[1-4][pgqt])$/.test(k),
  comp: (k) => /^(cmp|cth|cratio|catk|crel|cmk|csc)$/.test(k),
  tape: (k) => /^tp(on|drv|bump|hf|mix)$/.test(k),
  lofi: (k) => /^lf(on|mix|rate|bit|tone|drv|nz|wow)$/.test(k),
};
const mvKey = (k) => (MVK[S.mview] || MVK.meter)(k);
const mHz = (n) => 20 * Math.pow(1000, G["me" + n + "p"]);
let MEQF = null;
function mEqResp(M) {
  if (!MEQF) {
    const c = new OfflineAudioContext(1, 1, 44100);
    MEQF = [0, 1, 2, 3].map(() => c.createBiquadFilter());
  }
  const fr = new Float32Array(M),
    mg = new Float32Array(M),
    ph = new Float32Array(M),
    db = new Float32Array(M);
  for (let i = 0; i < M; i++) fr[i] = 20 * Math.pow(1000, i / (M - 1));
  for (let n = 1; n <= 4; n++) {
    const f = MEQF[n - 1];
    f.type = n === 1 && G.me1t > 0 ? "lowshelf" : n === 4 && G.me4t > 0 ? "highshelf" : "peaking";
    f.frequency.value = mHz(n);
    f.gain.value = G["me" + n + "g"];
    f.Q.value = G["me" + n + "q"];
    f.getFrequencyResponse(fr, mg, ph);
    for (let i = 0; i < M; i++) db[i] += 20 * Math.log10(Math.max(mg[i], 1e-5));
  }
  return db;
}
function mSpec(w, h, d, Y) {
  if (!(MAN && ctx)) return;
  if (!MFD) MFD = new Float32Array(MAN.frequencyBinCount);
  MAN.getFloatFrequencyData(MFD);
  const nb = MFD.length,
    sr = ctx.sampleRate;
  sx.beginPath();
  sx.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) {
    const f = 20 * Math.pow(1000, x / w),
      bi = Math.min(nb - 1, Math.round((f / (sr / 2)) * nb)),
      v = Math.max(-90, Math.min(0, MFD[bi]));
    sx.lineTo(x, Y(v));
  }
  sx.lineTo(w, h);
  sx.closePath();
  sx.fillStyle = "rgba(255,122,89,.16)";
  sx.fill();
}
function mEqViz(w, h, d) {
  const M = Math.max(16, Math.floor(w / 3)),
    X = (f) => (Math.log10(f / 20) / 3) * w,
    Y = (g) => h * 0.1 + ((18 - Math.max(-18, Math.min(18, g))) / 36) * h * 0.8,
    db = mEqResp(M),
    eon = G.meqon > 0;
  sx.save();
  mSpec(w, h, d, (v) => h * 0.08 + (-v / 90) * h * 0.84);
  sx.lineWidth = d;
  sx.strokeStyle = "rgba(255,255,255,.18)";
  sx.fillStyle = "rgba(255,255,255,.6)";
  sx.font = 10 * d + "px sans-serif";
  sx.textAlign = "left";
  [100, 1000, 10000].forEach((f) => {
    const x = X(f);
    sx.beginPath();
    sx.moveTo(x, 0);
    sx.lineTo(x, h);
    sx.stroke();
    sx.fillText(f >= 1000 ? f / 1000 + "k" : f, x + 3 * d, h - 4 * d);
  });
  [12, 0, -12].forEach((g) => {
    sx.setLineDash(g ? [3 * d, 4 * d] : []);
    sx.strokeStyle = g ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.3)";
    sx.beginPath();
    sx.moveTo(0, Y(g));
    sx.lineTo(w, Y(g));
    sx.stroke();
    sx.textAlign = "right";
    sx.fillText((g > 0 ? "+" : "") + g + " dB", w - 5 * d, Y(g) + 11 * d);
    sx.textAlign = "left";
  });
  sx.setLineDash([]);
  sx.beginPath();
  for (let i = 0; i < M; i++) {
    const x = (i / (M - 1)) * w,
      y = Y(db[i]);
    i ? sx.lineTo(x, y) : sx.moveTo(x, y);
  }
  sx.strokeStyle = eon ? "#7fd1ff" : "rgba(170,185,195,.55)";
  sx.lineWidth = 2.5 * d;
  sx.stroke();
  sx.lineTo(w, Y(0));
  sx.lineTo(0, Y(0));
  sx.closePath();
  sx.fillStyle = eon ? "rgba(127,209,255,.16)" : "rgba(170,185,195,.08)";
  sx.fill();
  const pts = {};
  for (let n = 1; n <= 4; n++) {
    const cx = Math.max(10 * d, Math.min(w - 10 * d, X(mHz(n)))),
      cy = Math.max(10 * d, Math.min(h - 10 * d, Y(G["me" + n + "g"]))),
      sel = S.meqb === n;
    pts[n] = { x: cx, y: cy };
    sx.beginPath();
    sx.arc(cx, cy, (sel ? 10 : 8) * d, 0, 6.2832);
    sx.fillStyle = sel ? "#fff" : eon ? "#7fd1ff" : "#8a98a2";
    sx.fill();
    sx.strokeStyle = "#10171b";
    sx.lineWidth = 2 * d;
    sx.stroke();
    sx.fillStyle = "#10171b";
    sx.font = "bold " + 10 * d + "px sans-serif";
    sx.textAlign = "center";
    sx.fillText(n, cx, cy + 3.5 * d);
  }
  HIT = { meq: 1, pts, w, h, x: {} };
  const n = S.meqb,
    f = mHz(n),
    sh = (n === 1 && G.me1t > 0) || (n === 4 && G.me4t > 0);
  sx.fillStyle = eon ? "#7fd1ff" : "#8a98a2";
  sx.textAlign = "left";
  sx.font = 11 * d + "px sans-serif";
  sx.fillText(
    (eon ? "" : "EQ off  ") +
      "Master band " +
      n +
      (sh ? " shelf" : "") +
      "  " +
      (f >= 1000 ? (f / 1000).toFixed(2) + " kHz" : Math.round(f) + " Hz") +
      "  " +
      (G["me" + n + "g"] > 0 ? "+" : "") +
      G["me" + n + "g"] +
      " dB  Q " +
      G["me" + n + "q"],
    6 * d,
    14 * d,
  );
  sx.restore();
}
const cOut = (x, th, R) => {
  const K = 30,
    e = x - th;
  return 2 * e < -K ? x : 2 * Math.abs(e) <= K ? x + ((1 / R - 1) * Math.pow(e + K / 2, 2)) / (2 * K) : th + e / R;
};
function mCompViz(w, h, d) {
  const X = (db) => ((db + 60) / 60) * w,
    Y = (db) => h * 0.08 + (-db / 60) * h * 0.84,
    on = G.cmp > 0,
    th = on ? G.cth : 0,
    R = on ? G.cratio : 1;
  sx.save();
  sx.lineWidth = d;
  sx.font = 10 * d + "px sans-serif";
  sx.textAlign = "left";
  [-48, -36, -24, -12].forEach((g) => {
    sx.strokeStyle = "rgba(255,255,255,.12)";
    sx.beginPath();
    sx.moveTo(X(g), 0);
    sx.lineTo(X(g), h);
    sx.stroke();
    sx.beginPath();
    sx.moveTo(0, Y(g));
    sx.lineTo(w, Y(g));
    sx.stroke();
    sx.fillStyle = "rgba(255,255,255,.5)";
    sx.fillText(g, X(g) + 3 * d, h - 4 * d);
    sx.fillText(g, 3 * d, Y(g) - 3 * d);
  });
  sx.setLineDash([4 * d, 4 * d]);
  sx.strokeStyle = "rgba(255,255,255,.3)";
  sx.beginPath();
  sx.moveTo(X(-60), Y(-60));
  sx.lineTo(X(0), Y(0));
  sx.stroke();
  sx.setLineDash([]);
  sx.beginPath();
  for (let x = -60; x <= 0.001; x += 0.5) {
    const px = X(x),
      py = Y(Math.max(-60, cOut(x, th, R)));
    x === -60 ? sx.moveTo(px, py) : sx.lineTo(px, py);
  }
  sx.strokeStyle = on ? "#ff7a59" : "rgba(170,185,195,.55)";
  sx.lineWidth = 2.5 * d;
  sx.stroke();
  let ir = -90;
  if (MAI && ctx) {
    if (!MTI) MTI = new Float32Array(MAI.fftSize);
    ir = lvl(MAI, MTI)[1];
    const lx = Math.max(-60, Math.min(0, ir));
    if (ir > -89) {
      const o = Math.max(-60, cOut(lx, th, R));
      sx.strokeStyle = "rgba(255,255,255,.35)";
      sx.lineWidth = d;
      sx.beginPath();
      sx.moveTo(X(lx), h);
      sx.lineTo(X(lx), Y(o));
      sx.stroke();
      sx.beginPath();
      sx.arc(X(lx), Y(o), 4 * d, 0, 6.2832);
      sx.fillStyle = "#fff";
      sx.fill();
    }
  }
  const pts = {};
  if (on) {
    const cy = Math.max(10 * d, Math.min(h - 10 * d, Y(th)));
    pts.th = { x: Math.max(10 * d, Math.min(w - 10 * d, X(th))), y: cy };
    const o0 = cOut(0, th, R);
    pts.ratio = { x: w - 12 * d, y: Math.max(10 * d, Math.min(h - 10 * d, Y(o0))) };
    [
      ["th", "T", pts.th],
      ["ratio", "R", pts.ratio],
    ].forEach(([k, t, q]) => {
      sx.beginPath();
      sx.arc(q.x, q.y, 9 * d, 0, 6.2832);
      sx.fillStyle = "#ffd166";
      sx.fill();
      sx.strokeStyle = "#10171b";
      sx.lineWidth = 2 * d;
      sx.stroke();
      sx.fillStyle = "#10171b";
      sx.font = "bold " + 10 * d + "px sans-serif";
      sx.textAlign = "center";
      sx.fillText(t, q.x, q.y + 3.5 * d);
    });
  }
  HIT = { mcmp: 1, pts, w, h, x: {} };
  sx.fillStyle = on ? "#ffd166" : "#8a98a2";
  sx.textAlign = "left";
  sx.font = 11 * d + "px sans-serif";
  const gr = ctx && MCP ? grNow() : 0;
  sx.fillText(
    on
      ? "Comp" +
          (G.csc > 0 ? " (SC: " + TN(G.csc - 1) + ")" : "") +
          "  T " +
          G.cth +
          " dB  ratio " +
          G.cratio +
          ":1  GR " +
          gr.toFixed(1) +
          " dB"
      : "Compressor off",
    6 * d,
    14 * d,
  );
  sx.restore();
}
function mTapeViz(w, h, d) {
  const on = G.tpon > 0,
    pre = Math.pow(10, (G.tpdrv * 18) / 20),
    post = Math.pow(10, (-G.tpdrv * 9) / 20),
    mx = on ? G.tpmix : 0,
    X = (v) => ((v + 1) / 2) * w,
    Y = (v) => h * 0.5 - v * h * 0.42,
    f = (x) => x * (1 - mx) + mx * post * tpC(pre * x);
  sx.save();
  sx.lineWidth = d;
  sx.font = 10 * d + "px sans-serif";
  sx.strokeStyle = "rgba(255,255,255,.12)";
  [-0.5, 0, 0.5].forEach((g) => {
    sx.beginPath();
    sx.moveTo(X(g), 0);
    sx.lineTo(X(g), h);
    sx.stroke();
    sx.beginPath();
    sx.moveTo(0, Y(g));
    sx.lineTo(w, Y(g));
    sx.stroke();
  });
  sx.setLineDash([4 * d, 4 * d]);
  sx.strokeStyle = "rgba(255,255,255,.3)";
  sx.beginPath();
  sx.moveTo(X(-1), Y(-1));
  sx.lineTo(X(1), Y(1));
  sx.stroke();
  sx.setLineDash([]);
  sx.beginPath();
  for (let i = 0; i <= 200; i++) {
    const x = i / 100 - 1,
      px = X(x),
      py = Y(Math.max(-1.2, Math.min(1.2, f(x))));
    i ? sx.lineTo(px, py) : sx.moveTo(px, py);
  }
  sx.strokeStyle = on ? "#ff7a59" : "rgba(170,185,195,.55)";
  sx.lineWidth = 2.5 * d;
  sx.stroke();
  if (MAI && ctx) {
    if (!MTI) MTI = new Float32Array(MAI.fftSize);
    MAI.getFloatTimeDomainData(MTI);
    let pk = 0;
    for (let i = 0; i < MTI.length; i++) {
      const a = Math.abs(MTI[i]);
      if (a > pk) pk = a;
    }
    pk = Math.min(1, pk);
    if (pk > 0.002) {
      sx.fillStyle = "#fff";
      [pk, -pk].forEach((v) => {
        sx.beginPath();
        sx.arc(X(v), Y(f(v)), 4 * d, 0, 6.2832);
        sx.fill();
      });
    }
  }
  sx.fillStyle = on ? "#ffd166" : "#8a98a2";
  sx.textAlign = "left";
  sx.fillText(
    on
      ? "Tape saturation  drive " + Math.round(G.tpdrv * 100) + "%  (input vs output, dots = current peak)"
      : "Tape saturation off",
    6 * d,
    14 * d,
  );
  sx.restore();
}
const mvOn = () => PAGE === "Master" && !S.mix && (S.mview === "eq" || S.mview === "comp");
function mvPos(e) {
  const r = SC.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * SC.width, ((e.clientY - r.top) / r.height) * SC.height];
}
function mvHitK(e) {
  if (!HIT || !(HIT.meq || HIT.mcmp)) return null;
  const [x, y] = mvPos(e),
    d = devicePixelRatio || 1,
    th = (e.pointerType === "touch" ? 26 : 14) * d;
  let best = null,
    bd = th;
  for (const k in HIT.pts) {
    const dd = Math.hypot(x - HIT.pts[k].x, y - HIT.pts[k].y);
    if (dd < bd) {
      bd = dd;
      best = k;
    }
  }
  return best;
}
function mvDrag(k, e) {
  const [x, y] = mvPos(e),
    w = HIT.w,
    h = HIT.h;
  if (HIT.meq) {
    const n = +k,
      p = Math.max(0, Math.min(1, x / w));
    G["me" + n + "p"] = +p.toFixed(3);
    G["me" + n + "g"] = +Math.max(
      -18,
      Math.min(18, Math.round((18 - ((y - h * 0.1) / (h * 0.8)) * 36) * 2) / 2),
    ).toFixed(1);
  } else if (k === "th") {
    G.cth = Math.round(Math.max(-60, Math.min(0, -60 + (x / w) * 60)));
  } else {
    const th = G.cth,
      o0 = (-(y - h * 0.08) / (h * 0.84)) * 60;
    if (th < -0.5 && o0 > th + 0.1) {
      G.cratio = Math.max(1, Math.min(20, Math.round(((0 - th) / (o0 - th)) * 2) / 2));
    } else if (th < -0.5) G.cratio = 20;
  }
  mfx();
  knobPaint();
  paint();
  scope();
}
let MVD = null;
SC.addEventListener(
  "pointerdown",
  (e) => {
    if (!mvOn()) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const k = mvHitK(e);
    if (k) {
      MVD = { k, id: e.pointerId };
      try {
        SC.setPointerCapture(e.pointerId);
      } catch (x) {}
      if (HIT.meq && S.meqb !== +k) {
        S.meqb = +k;
        vwPaint();
      }
      mvDrag(k, e);
    }
  },
  true,
);
SC.addEventListener(
  "pointermove",
  (e) => {
    if (!mvOn()) return;
    e.stopImmediatePropagation();
    if (MVD && e.pointerId === MVD.id) {
      mvDrag(MVD.k, e);
    } else if (!MVD) SC.style.cursor = mvHitK(e) ? "pointer" : "default";
  },
  true,
);
["pointerup", "pointercancel"].forEach((t) =>
  SC.addEventListener(
    t,
    (e) => {
      if (!mvOn() && !MVD) return;
      if (MVD && e.pointerId === MVD.id) {
        MVD = null;
        queueSave();
      }
      e.stopImmediatePropagation();
    },
    true,
  ),
);
SC.addEventListener(
  "wheel",
  (e) => {
    if (!mvOn()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (HIT && HIT.meq) {
      const k = mvHitK(e) || S.meqb;
      S.meqb = +k;
      G["me" + k + "q"] = +Math.max(0.3, Math.min(8, G["me" + k + "q"] * Math.exp(-e.deltaY * 0.003))).toFixed(2);
      mfx();
      knobPaint();
      paint();
      scope();
    }
  },
  { passive: false, capture: true },
);
const MTG = { eq: ["meqon", "EQ"], comp: ["cmp", "Comp"], lofi: ["lfon", "Lo-fi"], tape: ["tpon", "Tape"] };
function mvSet(v) {
  S.mview = v;
  buildK();
  paint();
  scope();
  vwPaint();
}
$("mvm").onclick = () => mvSet("meter");
$("mve").onclick = () => mvSet(S.mview === "eq" ? "meter" : "eq");
$("mvc").onclick = () => mvSet(S.mview === "comp" ? "meter" : "comp");
$("mvl").onclick = () => mvSet(S.mview === "lofi" ? "meter" : "lofi");
$("mvt").onclick = () => mvSet(S.mview === "tape" ? "meter" : "tape");
$("mvon").onclick = () => {
  const k = MTG[S.mview][0];
  G[k] = G[k] > 0 ? 0 : 1;
  mfx();
  buildK();
  paint();
  scope();
  vwPaint();
  queueSave();
};
$("mves").onclick = () => {
  const k = S.meqb === 1 ? "me1t" : "me4t";
  G[k] = G[k] > 0 ? 0 : 1;
  mfx();
  knobPaint();
  paint();
  scope();
  vwPaint();
  queueSave();
};
function mvPaint() {
  const m = PAGE === "Master";
  {
    const sc = $("i_csc");
    if (sc)
      [...sc.options].forEach((o, i) => {
        if (i) o.textContent = TL(i - 1);
      });
  }
  $("wvm").style.display = m ? "" : "none";
  SC.parentElement.classList.toggle("mt", m);
  if (!m) return;
  [
    ["mvm", "meter"],
    ["mve", "eq"],
    ["mvc", "comp"],
    ["mvl", "lofi"],
    ["mvt", "tape"],
  ].forEach(([i, v]) => {
    const on = (S.mview || "meter") === v;
    $(i).classList.toggle("on", on);
    $(i).setAttribute("aria-pressed", on ? "true" : "false");
  });
  const v = S.mview,
    b = $("mvon");
  b.style.display = MTG[v] ? "" : "none";
  if (MTG[v]) {
    const k = MTG[v][0],
      on = G[k] > 0;
    b.textContent = MTG[v][1] + (on ? " on" : " off");
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  }
  const s = $("mves"),
    ends = v === "eq" && (S.meqb === 1 || S.meqb === 4);
  s.style.display = ends ? "" : "none";
  if (ends) {
    const sh = G[S.meqb === 1 ? "me1t" : "me4t"] > 0;
    s.textContent = sh ? "Shelf" : "Bell";
    s.classList.toggle("on", sh);
    s.setAttribute("aria-pressed", sh ? "true" : "false");
    s.style.whiteSpace = "nowrap";
  }
}

let EQF = null;
function eqViz(w, h, d) {
  const tr = S.tracks[S.sel];
  eqFix(tr);
  const p = { ...tr.p, ...elk(tr) };
  if (!EQF) {
    const c = new OfflineAudioContext(1, 1, 44100);
    EQF = [0, 1, 2, 3].map(() => {
      const f = c.createBiquadFilter();
      f.type = "peaking";
      return f;
    });
  }
  const M = Math.max(16, Math.floor(w / 3)),
    fr = new Float32Array(M),
    mg = new Float32Array(M),
    ph = new Float32Array(M),
    db = new Float32Array(M),
    X = (f) => (Math.log10(f / 20) / 3) * w,
    Y = (g) => h * 0.1 + ((18 - Math.max(-18, Math.min(18, g))) / 36) * h * 0.8;
  for (let i = 0; i < M; i++) fr[i] = 20 * Math.pow(1000, i / (M - 1));
  for (let n = 0; n < 4; n++) {
    const f = EQF[n];
    f.type = n !== 1 && p["e" + (n + 1) + "t"] > 0 ? (n === 0 ? "lowshelf" : "highshelf") : "peaking";
    f.frequency.value = p["e" + (n + 1) + "f"];
    f.gain.value = p["e" + (n + 1) + "g"];
    f.Q.value = p["e" + (n + 1) + "q"];
    f.getFrequencyResponse(fr, mg, ph);
    for (let i = 0; i < M; i++) db[i] += 20 * Math.log10(Math.max(mg[i], 1e-5));
  }
  sx.save();
  sx.lineWidth = d;
  sx.strokeStyle = "rgba(255,255,255,.18)";
  sx.fillStyle = "rgba(255,255,255,.6)";
  sx.font = 10 * d + "px sans-serif";
  sx.textAlign = "left";
  [100, 1000, 10000].forEach((f) => {
    const x = X(f);
    sx.beginPath();
    sx.moveTo(x, 0);
    sx.lineTo(x, h);
    sx.stroke();
    sx.fillText(f >= 1000 ? f / 1000 + "k" : f, x + 3 * d, h - 4 * d);
  });
  [12, 0, -12].forEach((g) => {
    sx.setLineDash(g ? [3 * d, 4 * d] : []);
    sx.strokeStyle = g ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.3)";
    sx.beginPath();
    sx.moveTo(0, Y(g));
    sx.lineTo(w, Y(g));
    sx.stroke();
    sx.textAlign = "right";
    sx.fillText((g > 0 ? "+" : "") + g + " dB", w - 5 * d, Y(g) + 11 * d);
    sx.textAlign = "left";
  });
  sx.setLineDash([]);
  sx.beginPath();
  for (let i = 0; i < M; i++) {
    const x = (i / (M - 1)) * w,
      y = Y(db[i]);
    i ? sx.lineTo(x, y) : sx.moveTo(x, y);
  }
  const eon = p.eqon > 0;
  sx.strokeStyle = eon ? "#7fd1ff" : "rgba(170,185,195,.55)";
  sx.lineWidth = 2.5 * d;
  sx.stroke();
  sx.lineTo(w, Y(0));
  sx.lineTo(0, Y(0));
  sx.closePath();
  sx.fillStyle = eon ? "rgba(127,209,255,.16)" : "rgba(170,185,195,.08)";
  sx.fill();
  const pts = {};
  for (let n = 1; n <= 4; n++) {
    const K = EQK[n - 1],
      cx = Math.max(10 * d, Math.min(w - 10 * d, X(p["e" + K + "f"]))),
      cy = Math.max(10 * d, Math.min(h - 10 * d, Y(p["e" + K + "g"]))),
      sel = S.eqb === n;
    pts[n] = { x: cx, y: cy };
    sx.beginPath();
    sx.arc(cx, cy, (sel ? 10 : 8) * d, 0, 6.2832);
    sx.fillStyle = sel ? "#fff" : eon ? "#7fd1ff" : "#8a98a2";
    sx.fill();
    sx.strokeStyle = "#10171b";
    sx.lineWidth = 2 * d;
    sx.stroke();
    sx.fillStyle = "#10171b";
    sx.font = "bold " + 10 * d + "px sans-serif";
    sx.textAlign = "center";
    sx.fillText(n, cx, cy + 3.5 * d);
  }
  HIT = { eq: 1, pts, x: {}, h };
  const n = S.eqb,
    K = EQK[n - 1],
    f = p["e" + K + "f"],
    shb = n === 1 || n === 4;
  {
    const b = $("eqs"),
      sh = shb && p["e" + K + "t"] > 0;
    b.style.display = shb ? "" : "none";
    b.textContent = sh ? "Shelf" : "Bell";
    b.style.whiteSpace = "nowrap";
    b.classList.toggle("on", sh);
    b.setAttribute("aria-pressed", sh ? "true" : "false");
  }
  sx.fillStyle = eon ? "#7fd1ff" : "#8a98a2";
  sx.textAlign = "left";
  sx.font = 11 * d + "px sans-serif";
  sx.fillText(
    (eon ? "" : "EQ off  ") +
      "Band " +
      n +
      (shb && p["e" + K + "t"] > 0 ? " shelf" : "") +
      "  " +
      (f >= 1000 ? (f / 1000).toFixed(2) + " kHz" : f + " Hz") +
      "  " +
      (p["e" + K + "g"] > 0 ? "+" : "") +
      p["e" + K + "g"] +
      " dB  Q " +
      p["e" + K + "q"],
    6 * d,
    29 * d,
  );
  sx.restore();
}
function fltViz(w, h, d, n = "") {
  const tr = S.tracks[S.sel],
    p0 = { ...tr.p, ...elk(tr) },
    p = { ...p0, cut: p0["cut" + n], res: p0["res" + n], famt: p0["famt" + n], fslope: n ? 0 : p0.fslope },
    tp = n ? (p0.ftype2 | 0) - 1 : p0.ftype | 0;
  if (tp < 0) {
    sx.save();
    sx.fillStyle = "rgba(255,255,255,.7)";
    sx.font = 12 * d + "px sans-serif";
    sx.textAlign = "left";
    sx.fillText("Filter 2 is Off. Choose a Type to turn it on.", 6 * d, 29 * d);
    sx.restore();
    HIT = null;
    return;
  }
  if (!FA) FA = new OfflineAudioContext(1, 1, 44100).createBiquadFilter();
  FA.type = ["lowpass", "highpass", "bandpass"][tp];
  const M = Math.max(16, Math.floor(w / 3)),
    fr = new Float32Array(M),
    mg = new Float32Array(M),
    ph = new Float32Array(M),
    X = (f) => (Math.log10(f / 20) / 3) * w;
  for (let i = 0; i < M; i++) fr[i] = 20 * Math.pow(1000, i / (M - 1));
  const sl = p.fslope > 0 ? 2 : 1,
    f0 = Math.min(20000, 20 * Math.pow(1000, p.cut)),
    q = sl > 1 ? Math.sqrt(0.5 + p.res * 14) : 0.5 + p.res * 14,
    Y = (db) => h * 0.1 + ((24 - Math.max(-48, Math.min(24, db))) / 72) * h * 0.8;
  const draw = (f, fill) => {
    FA.frequency.value = f;
    FA.Q.value = q;
    FA.getFrequencyResponse(fr, mg, ph);
    sx.beginPath();
    for (let i = 0; i < M; i++) {
      const x = (i / (M - 1)) * w,
        y = Y(sl * 20 * Math.log10(Math.max(mg[i], 1e-5)));
      i ? sx.lineTo(x, y) : sx.moveTo(x, y);
    }
    if (fill) {
      sx.stroke();
      sx.lineTo(w, h);
      sx.lineTo(0, h);
      sx.closePath();
      sx.fillStyle = "rgba(255,209,102,.16)";
      sx.fill();
    } else sx.stroke();
  };
  sx.save();
  sx.lineWidth = d;
  sx.strokeStyle = "rgba(255,255,255,.18)";
  sx.fillStyle = "rgba(255,255,255,.7)";
  sx.font = 10 * d + "px sans-serif";
  [100, 1000, 10000].forEach((f) => {
    const x = X(f);
    sx.beginPath();
    sx.moveTo(x, 0);
    sx.lineTo(x, h);
    sx.stroke();
    sx.fillText(f >= 1000 ? f / 1000 + "k" : f, x + 3 * d, h - 4 * d);
  });
  sx.lineWidth = 2 * d;
  sx.strokeStyle = "#ffd166";
  draw(f0, true);
  if (Math.abs(p.famt) > 0.02) {
    const f1 = Math.max(20, Math.min(20000, f0 * Math.pow(2, (p.famt * 9600) / 1200)));
    sx.fillStyle = "rgba(255,209,102,.1)";
    sx.fillRect(Math.min(X(f0), X(f1)), 0, Math.abs(X(f1) - X(f0)), h);
    sx.setLineDash([6 * d, 4 * d]);
    sx.lineWidth = 1.5 * d;
    draw(f1, false);
  }
  sx.setLineDash([]);
  const gx = Math.max(6 * d, Math.min(w - 6 * d, X(f0)));
  HIT = { flt: 1, fk: "cut" + n, x: { cut: gx } };
  sx.fillStyle = "#ffd166";
  sx.beginPath();
  sx.roundRect(gx - 5 * d, h * 0.5 - 13 * d, 10 * d, 26 * d, 3 * d);
  sx.fill();
  sx.strokeStyle = "#10171b";
  sx.lineWidth = 1.5 * d;
  sx.beginPath();
  sx.moveTo(gx - 1.5 * d, h * 0.5 - 6 * d);
  sx.lineTo(gx - 1.5 * d, h * 0.5 + 6 * d);
  sx.moveTo(gx + 1.5 * d, h * 0.5 - 6 * d);
  sx.lineTo(gx + 1.5 * d, h * 0.5 + 6 * d);
  sx.stroke();
  sx.fillStyle = "#ffd166";
  sx.font = 11 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillText(f0 >= 1000 ? (f0 / 1000).toFixed(1) + " kHz" : Math.round(f0) + " Hz", 6 * d, 29 * d);
  sx.restore();
}
function trimWave(b) {
  const sr = b.sampleRate,
    c = b.getChannelData(0);
  let last = 0;
  for (let i = c.length - 1; i >= 0; i--)
    if (Math.abs(c[i]) > 0.0004) {
      last = i;
      break;
    }
  const n = Math.min(c.length, Math.max(Math.ceil(sr * 0.1), last + Math.ceil(sr * 0.06)));
  if (n >= c.length) return b;
  const o = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 });
  o.copyToChannel(c.subarray(0, n), 0);
  return o;
}
const tr_ok = (ti, i) => !!S.tracks[ti].steps[i];
async function renderWave() {
  const my = ++WT2,
    ti = S.sel,
    tr = S.tracks[ti],
    ed = S.ed !== null ? S.ed : S.wst != null && tr_ok(S.sel, S.wst) ? S.wst : null,
    p = LPF({ ...tr.p, ...(S.sc ? tr["sc" + S.sc] : scMix(ti) || {}), ...(ed !== null ? tr.steps[ed].lk : {}) }),
    sd = 60 / $("bpm").value / 4;
  const lp0 = ed !== null ? POOL.find((x) => x.id === tr.steps[ed].lk.smp) : null,
    ob0 = tr.buf;
  if (lp0) tr.buf = lp0.buf;
  const rlp = p.dir > 0 && !!tr.buf,
    ovR = rlp ? {} : { start: 0, end: 1 };
  let sr,
    kk,
    dur,
    wm,
    wr,
    wts,
    wl = null,
    wn = 0;
  try {
    wn = (() => {
      const C = tr.buf && cutsOf(tr, p);
      return C ? C.length - 1 : 0;
    })();
    sr = 44100;
    kk = Math.pow(2, p.tune / 12);
    if (p.dir > 0 && p.loop > 0 && !(p.lhold > 0) && sb(tr) && !rlp) {
      ovR.ltime = Math.min(16, regn(tr, p).Le / kk + 1);
      ovR.lgate = 0;
    }
    dur = Math.min(tr.buf ? 12 : 4, voiceDur(tr, { ...p, ...ovR }));
    wm = (() => {
      const C = tr.buf && cutsOf(tr, p);
      return C && !(p.slice > 0) ? C.slice(1, -1).map((c) => (c * tr.buf.duration) / kk) : [];
    })();
    wr = p.dir > 0;
    wts = rlp ? 0 : tsOf(tr, p);
    if (sb(tr) && p.loop) {
      const R = regn(tr, p),
        e = rlp ? R.a + R.en * R.Le : R.a + R.Le;
      const bs = wr ? e : R.a;
      wl = wr ? [(bs - R.le) / kk, (bs - R.ls) / kk] : [(R.ls - bs) / kk, (R.le - bs) / kk];
    }
  } finally {
    tr.buf = ob0;
  }
  const off = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
  if (p.rate < 1 && off.audioWorklet && WURL) {
    try {
      await off.audioWorklet.addModule(WURL);
      off.wk = 1;
    } catch (e) {}
  }
  if (my !== WT2) return;
  const sv = [ctx, master, noise, dly, rev, cho];
  ctx = off;
  master = off.createGain();
  master.connect(off.destination);
  noise = off.createBuffer(1, sr, sr);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  dly = off.createGain();
  rev = off.createGain();
  cho = off.createGain();
  try {
    trig(ti, ed !== null ? ed : -1, 0, sd, ovR);
  } finally {
    [ctx, master, noise, dly, rev, cho] = sv;
  }
  off.startRendering().then((b) => {
    if (my === WT2) {
      b = trimWave(b);
      WV = b;
      WM = wm;
      WL = wl;
      WR = wr;
      WN = wn;
      WK = wts;
      scope();
    }
  });
}
addEventListener("resize", scope);
(function () {
  const ptr = new Map();
  let pinch = null,
    drag = null,
    last = 0,
    dn = null;
  const manualOn = () => {
    const t = S.tracks[S.sel];
    return sview() && (t.p.mach | 0) === 3 && (t.p.cmode | 0) === 2 && !!t.buf;
  };
  const stOn = () => {
    const t = S.tracks[S.sel];
    return !!S.slstr && sview() && (t.p.mach | 0) === 3 && !!t.buf;
  };
  function stEnd(C, sl, i) {
    const v = ssv(sl && sl[i + 1]);
    return C[i] + (C[i + 1] - C[i]) * v[3];
  }
  function stHit(e) {
    const t = S.tracks[S.sel],
      C = cutsOf(t, t.p);
    if (!C) return -1;
    const r = SC.getBoundingClientRect(),
      th = e.pointerType === "touch" ? 24 : 12,
      b = slBase(t);
    let bi = -1,
      bd = th;
    for (let i = 0; i < C.length - 1; i++) {
      const x = r.left + ((stEnd(C, b, i) - Z.a) / (Z.b - Z.a)) * r.width,
        dd = Math.abs(e.clientX - x);
      if (dd < bd) {
        bd = dd;
        bi = i;
      }
    }
    return bi;
  }
  const slEdit = () => {
    const t = S.tracks[S.sel];
    return !!S.sled && sview() && (t.p.mach | 0) === 3 && !!t.buf;
  };
  const mcs = () => {
    const t = S.tracks[S.sel];
    return manCuts(t.p).slice(1, -1);
  };
  const slAt = (e) => {
    const t = S.tracks[S.sel],
      C = cutsOf(t, t.p),
      b = sb(t);
    if (!C || !b) return -1;
    const pos = Z.a + Math.max(0, Math.min(1, fx(e.clientX))) * (Z.b - Z.a);
    for (let i = 0; i < C.length - 1; i++) if (pos >= C[i] && pos < C[i + 1]) return i;
    return -1;
  };
  const SLR = [24, 2, 2];
  const slBase = (t) => (S.sc ? t["sc" + S.sc].ss || t.p.ss || {} : t.p.ss || {});
  function slSet(i, k, val) {
    const t = S.tracks[S.sel],
      b = slBase(t),
      o = b[i + 1] || SSD,
      v = ssv(o);
    v[k] = val;
    const n = { ...b, [i + 1]: v };
    if (S.sc) t["sc" + S.sc].ss = n;
    else t.p.ss = n;
    paint();
  }
  function cutHit(e) {
    const r = SC.getBoundingClientRect(),
      th = e.pointerType === "touch" ? 22 : 10,
      C = mcs();
    let bi = -1,
      bd = th;
    C.forEach((c, i) => {
      const x = r.left + ((c - Z.a) / (Z.b - Z.a)) * r.width,
        dd = Math.abs(e.clientX - x);
      if (dd < bd) {
        bd = dd;
        bi = i;
      }
    });
    return bi;
  }
  function moveCut(i, pos) {
    const t = S.tracks[S.sel],
      C = mcs(),
      lo = (i > 0 ? C[i - 1] : 0) + 0.003,
      hi = (i < C.length - 1 ? C[i + 1] : 1) - 0.003;
    C[i] = Math.max(lo, Math.min(hi, pos));
    t.p.mcut = C;
    paint();
  }
  function delCut(i) {
    const t = S.tracks[S.sel],
      C = mcs();
    C.splice(i, 1);
    t.p.mcut = C;
    S.msg = "Removed a slice point. " + (C.length + 1) + " slice" + (C.length ? "s" : "") + ".";
    queueSave();
    paint();
  }
  function addCut(pos) {
    const t = S.tracks[S.sel],
      C = mcs();
    const [ta, tb] = trimR(t.p);
    if (pos <= ta + 0.003 || pos >= tb - 0.003) return;
    if (C.length >= 31) {
      S.msg = "That's the maximum of 32 slices.";
      paint();
      return;
    }
    if (C.some((c) => Math.abs(c - pos) < 0.003)) return;
    C.push(pos);
    C.sort((a, b) => a - b);
    t.p.mcut = C;
    S.msg = "Added a slice point. " + (C.length + 1) + " slices.";
    queueSave();
    paint();
  }
  const nview = () => {
    const t = S.tracks[S.sel],
      b = sview() ? sb(t) : WV;
    return b ? b.length : 0;
  };
  const fx = (x) => {
    const r = SC.getBoundingClientRect();
    return (x - r.left) / r.width;
  };
  function setZ(a, ns) {
    const mn = Math.min(1, 100 / Math.max(1, nview()));
    ns = Math.max(mn, Math.min(1, ns));
    a = Math.max(0, Math.min(1 - ns, a));
    Z.a = a;
    Z.b = a + ns;
    scope();
  }
  function putP(k, v) {
    const tr = S.tracks[S.sel];
    if (S.lock && S.ed !== null) {
      tr.steps[S.ed].lk[k] = v;
      if (pgOn())
        S.msg = "Lock is on, so this change only affects step " + (S.ed + 1) + ", not the other selected patterns.";
    } else if (S.sc) {
      tr["sc" + S.sc][k] = v;
      if (pgOn())
        S.msg = "You are editing Scene " + S.sc + ", so this change is not shared with the other selected patterns.";
    } else {
      tr.p[k] = v;
      recW(k, v);
      if (k === "lstart" || k === "lend" || k === "ldir") lpLive(tr);
    }
    msApply(k, v);
    S.lastK = k;
    paint();
  }
  const fy = (y) => {
    const r = SC.getBoundingClientRect();
    return ((y - r.top) / r.height) * SC.height;
  };
  function setMarker(t, f, y) {
    if (!HIT) return;
    if (HIT.mth) {
      G.cth = Math.round(Math.max(-60, Math.min(0, -60 + ((HIT.bot - y) / HIT.bh) * 60)));
      mfx();
      paint();
      return;
    }
    if (HIT.eq) {
      const fx0 = Math.max(0, Math.min(1, f));
      S.eqb = +t;
      const ek = EQK[t - 1];
      putP("e" + ek + "f", Math.round(20 * Math.pow(1000, fx0)));
      putP("e" + ek + "g", +Math.max(-18, Math.min(18, 18 - ((y - HIT.h * 0.1) / (HIT.h * 0.8)) * 36)).toFixed(1));
      return;
    }
    if (HIT.env) {
      const E = HIT,
        u = (Z.a + Math.max(0, Math.min(1, f)) * (Z.b - Z.a)) * E.T,
        tb = E.bk ? E.dur - u : u,
        inv = (s, mx = 1) => Math.max(0, Math.min(mx, Math.sqrt(Math.max(0, (s - 0.002) / 2.5))));
      if (t === "A") putP(E.ks[0], inv(tb));
      else if (t === "D") putP(E.ks[1], inv(tb - E.a));
      else putP(E.ks[2], inv(tb - E.a - E.dd - (E.hd || 0), 1.42));
      return;
    }
    if (HIT.flt) {
      putP(HIT.fk || "cut", Math.max(0, Math.min(1, f)));
      return;
    }
    if (HIT.snd) {
      const u = (Z.a + Math.max(0, Math.min(1, f)) * (Z.b - Z.a)) * HIT.T,
        R = regn(HIT.tr, HIT.p);
      const rvb = HIT.p.dir > 0 && !!HIT.tr.buf,
        v0 = (u * Math.pow(2, HIT.p.tune / 12)) / R.Le,
        v = rvb ? 1 - v0 : v0,
        en0 = HIT.p.end == null ? 1 : HIT.p.end;
      if (t === "end") putP("end", Math.max(R.st + 0.01, Math.min(1, v)));
      else if (t === "start") putP("start", Math.max(0, Math.min(0.99, en0 - 0.01, v)));
      else {
        const kk = Math.pow(2, HIT.p.tune / 12),
          rv = HIT.p.dir > 0,
          c = Math.max(0, Math.min(1, rv ? (R.Le - u * kk) / R.Lf : (u * kk) / R.Lf));
        if (t === "ls") putP("lstart", Math.max(0, Math.min(c, (HIT.p.lend == null ? 1 : HIT.p.lend) - 0.01)));
        else putP("lend", Math.min(1, Math.max(c, (HIT.p.lstart || 0) + 0.01)));
      }
      return;
    }
    if (t === "ts" || t === "te") {
      const tr = S.tracks[S.sel],
        pos = Z.a + Math.max(0, Math.min(1, f)) * (Z.b - Z.a),
        [ta, tb] = trimR(tr.p);
      if (t === "ts") tr.p.tstart = +Math.max(0, Math.min(tb - 0.01, pos)).toFixed(4);
      else tr.p.tend = +Math.min(1, Math.max(ta + 0.01, pos)).toFixed(4);
      paint();
      return;
    }
    const { D, R, rv, p } = HIT,
      s = (Z.a + Math.max(0, Math.min(1, f)) * (Z.b - Z.a)) * D,
      rel = Math.max(0, Math.min(1, (s - R.a) / R.Lf));
    if (t === "start") {
      const rs = Math.max(0, Math.min(1, (s - R.a) / R.Le));
      putP("start", Math.min(0.99, rv ? 1 - rs : rs));
    } else if (t === "end") {
      const rs = Math.max(0, Math.min(1, (s - R.a) / R.Le));
      putP("end", Math.max(R.st + 0.01, Math.min(1, rv ? 1 - rs : rs)));
    } else if (t === "ls") putP("lstart", Math.max(0, Math.min(rel, p.lend - 0.01)));
    else putP("lend", Math.min(1, Math.max(rel, p.lstart + 0.01)));
  }
  function hit(e) {
    if (!HIT) return null;
    const d = devicePixelRatio || 1,
      x = fx(e.clientX) * SC.width,
      th = (e.pointerType === "touch" ? 24 : 12) * d;
    let best = null,
      bd = th;
    if (HIT.mth) {
      const y = fy(e.clientY);
      return x >= HIT.x0 && Math.abs(y - HIT.yt) < th * 1.4 ? "th" : null;
    }
    if (HIT.env || HIT.eq) {
      const y = fy(e.clientY);
      for (const k in HIT.pts) {
        const dd = Math.hypot(x - HIT.pts[k].x, y - HIT.pts[k].y);
        if (dd < bd) {
          bd = dd;
          best = k;
        }
      }
      return best;
    }
    {
      const yt = HIT.x.ts !== undefined && fy(e.clientY) < SC.height * 0.3;
      for (const k of ["start", "ls", "le", "end", "cut", "ts", "te"]) {
        if (HIT.x[k] === undefined) continue;
        const tk = k === "ts" || k === "te";
        if (tk !== yt) continue;
        const dd = Math.abs(x - HIT.x[k]);
        if (dd < bd) {
          bd = dd;
          best = k;
        }
      }
    }
    return best;
  }
  SC.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (HIT && HIT.eq) {
        const k = hit(e);
        if (k) {
          const tr = S.tracks[S.sel],
            q0 = tr.p["e" + EQK[k - 1] + "q"];
          S.eqb = +k;
          putP("e" + EQK[k - 1] + "q", +Math.max(0.3, Math.min(8, q0 * Math.exp(-e.deltaY * 0.003))).toFixed(2));
        }
        return;
      }
      zfix();
      const f = fx(e.clientX),
        sp = Z.b - Z.a;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) setZ(Z.a + (e.deltaX / SC.clientWidth) * sp, sp);
      else {
        const fc = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));
        setZ(Z.a + f * sp - (f * sp) / fc, sp / fc);
      }
    },
    { passive: false },
  );
  SC.addEventListener("pointerdown", (e) => {
    zfix();
    SC.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, e.clientX);
    if (ptr.size === 2) {
      drag = null;
      const [x1, x2] = [...ptr.values()],
        fm = fx((x1 + x2) / 2);
      pinch =
        HIT && HIT.eq
          ? { eq: 1, d0: Math.abs(x1 - x2) || 1, q0: S.tracks[S.sel].p["e" + EQK[S.eqb - 1] + "q"] }
          : { d0: Math.abs(x1 - x2) || 1, c0: Z.a + fm * (Z.b - Z.a), sp0: Z.b - Z.a };
    } else {
      if (stOn()) {
        const si = stHit(e);
        if (si >= 0) {
          S.chs = si + 1;
          drag = { t: "stx", i: si, moved: false };
          dn = { x: e.clientX };
          scope();
          return;
        }
      }
      const mi = manualOn() ? cutHit(e) : -1;
      if (mi >= 0) {
        drag = { t: "mcut", i: mi, x0: e.clientX, moved: false };
        dn = { x: e.clientX };
        return;
      }
      const m = hit(e);
      if (!m && slEdit()) {
        const si = slAt(e);
        if (si >= 0) {
          const t = S.tracks[S.sel],
            k = S.slp | 0,
            v = slBase(t)[si + 1] || [0, 1, 0, 1];
          S.chs = si + 1;
          drag = { t: "sl", i: si, k, y0: e.clientY, v0: v[k], moved: false };
          dn = { x: e.clientX };
          scope();
          return;
        }
      }
      if (m && HIT && HIT.eq && S.eqb !== +m) {
        S.eqb = +m;
        scope();
      }
      drag = m ? { t: m } : { t: "pan", f: fx(e.clientX), a: Z.a, man: manualOn() };
      dn = { x: e.clientX };
    }
  });
  SC.addEventListener("pointermove", (e) => {
    if (!ptr.has(e.pointerId)) {
      SC.style.cursor = hit(e) ? (HIT && HIT.mth ? "ns-resize" : "ew-resize") : Z.b - Z.a < 0.995 ? "grab" : "default";
      return;
    }
    ptr.set(e.pointerId, e.clientX);
    if (ptr.size === 2 && pinch && pinch.eq) {
      const [x1, x2] = [...ptr.values()];
      putP(
        "e" + EQK[S.eqb - 1] + "q",
        +Math.max(0.3, Math.min(8, (pinch.q0 * (Math.abs(x1 - x2) || 1)) / pinch.d0)).toFixed(2),
      );
    } else if (ptr.size === 2 && pinch) {
      const [x1, x2] = [...ptr.values()],
        ns = (pinch.sp0 * pinch.d0) / (Math.abs(x1 - x2) || 1),
        fm = fx((x1 + x2) / 2);
      setZ(pinch.c0 - fm * ns, ns);
    } else if (drag && drag.t === "stx") {
      drag.moved = true;
      const t = S.tracks[S.sel],
        C = cutsOf(t, t.p);
      if (C) {
        const pos = Z.a + Math.max(0, Math.min(1, fx(e.clientX))) * (Z.b - Z.a);
        let st = (pos - C[drag.i]) / (C[drag.i + 1] - C[drag.i]);
        st = Math.round(Math.max(0.25, Math.min(4, st)) * 100) / 100;
        if (Math.abs(st - 1) < 0.03) st = 1;
        slSet(drag.i, 3, st);
      }
    } else if (drag && drag.t === "sl") {
      const dy = e.clientY - drag.y0;
      if (Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        const H = SC.getBoundingClientRect().height || 1,
          r = SLR[drag.k];
        let v = drag.v0 - (dy / H) * r;
        if (drag.k === 0) v = Math.round(Math.max(-24, Math.min(24, v)));
        else if (drag.k === 1) v = +Math.max(0, Math.min(2, v)).toFixed(2);
        else v = +Math.max(-1, Math.min(1, v)).toFixed(2);
        if (Math.abs(v) < 0.04 && drag.k === 2) v = 0;
        if (drag.k === 1 && Math.abs(v - 1) < 0.03) v = 1;
        slSet(drag.i, drag.k, v);
      }
    } else if (drag && drag.t === "mcut") {
      if (Math.abs(e.clientX - drag.x0) > 4) drag.moved = true;
      if (drag.moved) moveCut(drag.i, Z.a + Math.max(0, Math.min(1, fx(e.clientX))) * (Z.b - Z.a));
    } else if (drag) {
      if (drag.t === "pan") {
        const sp = Z.b - Z.a;
        setZ(drag.a - (fx(e.clientX) - drag.f) * sp, sp);
      } else setMarker(drag.t, fx(e.clientX), fy(e.clientY));
    }
  });
  const up = (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (ptr.size < 2) pinch = null;
    if (drag && drag.t === "stx") {
      if (drag.moved) queueSave();
      chopHit(drag.i);
      scope();
    }
    if (drag && drag.t === "sl") {
      if (drag.moved) queueSave();
      chopHit(drag.i);
      scope();
    }
    if (drag && (drag.t === "ts" || drag.t === "te")) queueSave();
    if (drag && drag.t === "mcut") {
      if (!drag.moved) delCut(drag.i);
      else queueSave();
    } else if (drag && drag.t === "pan" && drag.man && dn && Math.abs(e.clientX - dn.x) < 6) {
      addCut(Z.a + fx(e.clientX) * (Z.b - Z.a));
    } else if (drag && drag.t === "pan" && dn && Math.abs(e.clientX - dn.x) < 6) {
      const now = Date.now();
      if (now - last < 350) {
        Z.a = 0;
        Z.b = 1;
        scope();
      }
      last = now;
    }
    if (ptr.size === 0) {
      drag = null;
      dn = null;
    }
  };
  SC.addEventListener("pointerup", up);
  SC.addEventListener("pointercancel", up);
})();
