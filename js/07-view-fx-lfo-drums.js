/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 07-view-fx-lfo-drums.js: Send FX, LFO and drum synth displays. */
const FXG = {
    sd: "delay",
    dtime: "delay",
    dsync: "delay",
    dfeel: "delay",
    dms: "delay",
    dfb: "delay",
    dtone: "delay",
    dlc: "delay",
    sr: "rev",
    rsz: "rev",
    rtype: "rev",
    rdamp: "rev",
    rpre: "rev",
    sc: "cho",
    crate: "cho",
    cdep: "cho",
  },
  RNG = Array.from({ length: 600 }, (_, i) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  });
const FXP = () => PAGE === "FX" || PAGE === "Master FX",
  FXV = () => FXP() && S.fxv && (PAGE === "Master FX" || !S.eq);
function fxAuto(k) {
  const g = FXG[k];
  if (g && S.fxv !== g) {
    S.fxv = g;
    S.eq = 0;
    vwPaint();
    scope();
  }
}
function fxClock(W) {
  const now = ctx ? ctx.currentTime : performance.now() / 1000;
  let lt = -1;
  if (ctx) {
    phPrune(now);
    for (const e of PH) if (e.ti === S.sel && e.t <= now && e.t > lt) lt = e.t;
  }
  const live = lt >= 0 && now - lt < W + 0.6,
    per = W + 0.6;
  return { live, el: live ? now - lt : now % per, now };
}
function fxDraw(w, h, d) {
  const tr = S.tracks[S.sel],
    p = { ...tr.p, ...elk(tr) },
    col = COL[S.sel],
    k = S.fxv,
    sdur = 60 / (+$("bpm").value || 112) / 4;
  sx.clearRect(0, 0, w, h);
  sx.save();
  const top = Math.min(h * 0.4, 64 * d) + 14 * d,
    bot = h - 28 * d,
    tx = (t, x, y, a = "left", c = "#fff", f = "bold ") => {
      sx.font = f + 12 * d + "px sans-serif";
      sx.textAlign = a;
      sx.fillStyle = c;
      sx.fillText(t, x, y);
    };
  sx.strokeStyle = "rgba(255,255,255,.14)";
  sx.lineWidth = d;
  sx.beginPath();
  sx.moveTo(0, bot);
  sx.lineTo(w, bot);
  sx.stroke();
  if (k === "delay") {
    const td = dlyT(sdur),
      fb = G.dfb,
      snd = +p.sd || 0,
      ref = snd > 0 ? snd : 1;
    let N = 1;
    while (N < 24 && ref * Math.pow(fb, N) > 0.03) N++;
    const W = Math.max(1, Math.min(8, td * (N + 0.6))),
      clk = fxClock(W),
      el = clk.el,
      X = (t) => (t / W) * w;
    for (let c = 0; c * sdur < W; c++) {
      const x = X(c * sdur);
      sx.strokeStyle = "rgba(255,255,255," + (c % 4 ? 0.05 : 0.12) + ")";
      sx.beginPath();
      sx.moveTo(x, top - 6 * d);
      sx.lineTo(x, bot);
      sx.stroke();
    }
    const bw = Math.max(5 * d, Math.min(16 * d, (w / (N + 2)) * 0.45));
    for (let i = 0; i <= N && i * td < W; i++) {
      const amp = i === 0 ? 1 : ref * Math.pow(fb, i),
        t = i * td,
        x = X(t),
        hh = (bot - top) * amp,
        lit = el >= t,
        age = el - t,
        glow = lit && age < 0.4 ? 1 - age / 0.4 : 0;
      sx.globalAlpha = i === 0 ? 1 : (snd > 0 ? (lit ? 0.9 : 0.35) : 0.18) * (0.55 + 0.45 * glow);
      sx.fillStyle = i === 0 ? "#fff" : col;
      sx.shadowColor = col;
      sx.shadowBlur = glow * 14 * d;
      sx.beginPath();
      sx.roundRect(x - bw / 2, bot - hh, bw, hh, 3 * d);
      sx.fill();
      sx.shadowBlur = 0;
      sx.globalAlpha = 1;
      if (i > 0 && i <= 6) {
        sx.strokeStyle = "rgba(255,255,255,.25)";
        sx.setLineDash([2 * d, 3 * d]);
        sx.beginPath();
        sx.moveTo(X((i - 1) * td) + bw / 2, bot - (i === 1 ? 1 : ref * Math.pow(fb, i - 1)) * (bot - top));
        sx.lineTo(x - bw / 2, bot - hh);
        sx.stroke();
        sx.setLineDash([]);
      }
    }
    const xe = X(el);
    sx.strokeStyle = "rgba(255,255,255,.4)";
    sx.beginPath();
    sx.moveTo(xe, top - 6 * d);
    sx.lineTo(xe, bot);
    sx.stroke();
    tx("Delay · " + (G.dsync > 0 ? "free" : dnote()) + " · " + Math.round(td * 1000) + " ms", 8 * d, 60 * d);
    tx(
      "Feedback " +
        Math.round(fb * 100) +
        "% · tone " +
        Math.round(400 * Math.pow(20, G.dtone)) +
        " Hz" +
        (G.dlc > 0.02 ? " · low cut " + Math.round(20 * Math.pow(100, G.dlc)) + " Hz" : ""),
      w - 8 * d,
      60 * d,
      "right",
      "#ffd166",
    );
    tx(
      snd > 0
        ? clk.live
          ? "Each note sends " + Math.round(snd * 100) + "% to the delay and the echoes follow"
          : "Preview. Send " + Math.round(snd * 100) + "%"
        : "Delay send is 0, so there are no echoes yet (dashed bars show how it would sound)",
      8 * d,
      h - 8 * d,
      "left",
      snd > 0 && clk.live ? "#ffd166" : "rgba(255,255,255,.6)",
      "",
    );
  } else if (k === "rev") {
    const L = RVL(),
      snd = +p.sr || 0,
      W = L * 1.05,
      clk = fxClock(W),
      el = clk.el,
      X = (t) => (t / W) * w,
      env = (t) => Math.pow(Math.max(0, 1 - t / L), 3),
      ref = snd > 0 ? Math.max(0.15, snd) : 1,
      xe = X(el),
      cols = Math.floor(w / (3 * d));
    for (let i = 0; i < cols; i++) {
      const x = i * 3 * d,
        t = (x / w) * W,
        e = env(t) * ref,
        r = RNG[i % 600],
        amp = e * (0.35 + 0.65 * r) * (bot - top) * 0.5,
        mid = (top + bot) / 2,
        lit = x <= xe;
      sx.globalAlpha = (snd > 0 ? 1 : 0.3) * (lit ? 1 : 0.3);
      sx.strokeStyle = col;
      sx.lineWidth = 2 * d;
      sx.beginPath();
      sx.moveTo(x, mid - amp);
      sx.lineTo(x, mid + amp);
      sx.stroke();
    }
    sx.globalAlpha = 1;
    sx.strokeStyle = "#fff";
    sx.lineWidth = 2 * d;
    sx.beginPath();
    for (let i = 0; i <= w; i += 3) {
      const e = env((i / w) * W) * ref,
        y = (top + bot) / 2 - e * (bot - top) * 0.5;
      i ? sx.lineTo(i, y) : sx.moveTo(i, y);
    }
    sx.stroke();
    sx.beginPath();
    for (let i = 0; i <= w; i += 3) {
      const e = env((i / w) * W) * ref,
        y = (top + bot) / 2 + e * (bot - top) * 0.5;
      i ? sx.lineTo(i, y) : sx.moveTo(i, y);
    }
    sx.stroke();
    const x60 = X(L * 0.9);
    sx.setLineDash([4 * d, 4 * d]);
    sx.strokeStyle = "#ffd166";
    sx.beginPath();
    sx.moveTo(x60, top);
    sx.lineTo(x60, bot);
    sx.stroke();
    sx.setLineDash([]);
    tx("≈ -60 dB", x60 - 4 * d, top + 10 * d, "right", "#ffd166", "");
    sx.strokeStyle = "rgba(255,255,255,.5)";
    sx.beginPath();
    sx.moveTo(xe, top - 6 * d);
    sx.lineTo(xe, bot);
    sx.stroke();
    const ye = (top + bot) / 2 - env(el) * ref * (bot - top) * 0.5;
    sx.fillStyle = "#fff";
    sx.shadowColor = "#fff";
    sx.shadowBlur = 10 * d;
    sx.beginPath();
    sx.arc(xe, ye, 5 * d, 0, 7);
    sx.fill();
    sx.shadowBlur = 0;
    tx(RVN[G.rtype | 0] + " reverb · tail ≈ " + L.toFixed(1) + " s", 8 * d, 60 * d);
    tx(
      "Send " + Math.round(snd * 100) + "% · size " + Math.round(G.rsz * 100) + "%",
      w - 8 * d,
      60 * d,
      "right",
      "#ffd166",
    );
    tx(
      snd > 0
        ? clk.live
          ? "Each note lights the tail as it fades out"
          : "Preview. Raise Size for a longer tail."
        : "Reverb send is 0 (faint shape shows how it would sound)",
      8 * d,
      h - 8 * d,
      "left",
      snd > 0 && clk.live ? "#ffd166" : "rgba(255,255,255,.6)",
      "",
    );
  } else if (k === "cho") {
    const snd = +p.sc || 0,
      r1 = 0.2 + G.crate * G.crate * 5,
      r2 = r1 * 1.27,
      dep = 0.0005 + G.cdep * 0.005,
      W = 4,
      now = ctx ? ctx.currentTime : performance.now() / 1000,
      mid = (top + bot) / 2,
      A = (bot - top) * 0.5 * (0.25 + 0.75 * G.cdep),
      X = (t) => (t / W) * w;
    [
      [r1, 0.017, "#7fd1ff", "L"],
      [r2, 0.024, "#ff9f7f", "R"],
    ].forEach(([r, b, c, n], i) => {
      sx.globalAlpha = snd > 0 ? 1 : 0.35;
      sx.strokeStyle = c;
      sx.lineWidth = 3 * d;
      sx.shadowColor = c;
      sx.shadowBlur = 5 * d;
      sx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const t = (x / w) * W,
          v = Math.sin(2 * Math.PI * r * (t + now - W)),
          y = mid + (i ? 0.12 : -0.12) * (bot - top) - v * A * 0.5;
        x ? sx.lineTo(x, y) : sx.moveTo(x, y);
      }
      sx.stroke();
      sx.shadowBlur = 0;
      const xe = w - 14 * d,
        y = mid + (i ? 0.12 : -0.12) * (bot - top) - Math.sin(2 * Math.PI * r * now) * A * 0.5;
      sx.fillStyle = "#fff";
      sx.beginPath();
      sx.arc(xe, y, 5 * d, 0, 7);
      sx.fill();
      tx(n, xe - 12 * d, y - 8 * d, "right", c, "");
      sx.globalAlpha = 1;
    });
    tx("Chorus · " + r1.toFixed(2) + " Hz · " + (dep * 1000).toFixed(1) + " ms", 8 * d, 60 * d);
    tx("Send " + Math.round(snd * 100) + "%", w - 8 * d, 60 * d, "right", "#ffd166");
    tx(
      snd > 0
        ? "Two delayed copies, panned left and right, wobble at slightly different speeds"
        : "Chorus send is 0 (waves show how it would move)",
      8 * d,
      h - 8 * d,
      "left",
      "rgba(255,255,255,.6)",
      "",
    );
  }
  sx.restore();
}
function fxTick() {
  if (S.mix || S.sv || S.gv || !SC.width) return;
  fxDraw(SC.width, SC.height, devicePixelRatio || 1);
}
function lfoVal(w, ph) {
  ph -= Math.floor(ph);
  return w === 0
    ? Math.sin(2 * Math.PI * ph)
    : w === 1
      ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * ph))
      : w === 2
        ? ph < 0.5
          ? 1
          : -1
        : 2 * (ph - Math.floor(ph + 0.5));
}
function lfoDraw(w, h, d) {
  const tr = S.tracks[S.sel],
    p = { ...tr.p, ...elk(tr) },
    n = PAGE === "LFO 2" ? 2 : 1,
    SL = ["", "2", "3"].map((x) => [p["l" + n + "d" + x] | 0, +p["l" + n + "a" + x] || 0]),
    tg = SL[0][0],
    wv = p["l" + n + "w"] | 0,
    sy = p["l" + n + "y"] | 0,
    sp = +p["l" + n + "s"] || 0,
    dp = Math.max(...SL.filter((s) => s[0] > 0).map((s) => s[1]), SL[0][1]),
    bpm = +$("bpm").value || 112,
    f = sy > 0 ? bpm / 60 / SYB[sy] : 0.1 + sp * sp * 30,
    per = 1 / f,
    W = per <= 1 ? 2 : Math.min(per * 2, 14),
    col = COL[S.sel],
    act = SL.some((s) => s[0] > 0 && s[1] > 0);
  sx.clearRect(0, 0, w, h);
  const now = ctx ? ctx.currentTime : performance.now() / 1000;
  if (ctx) phPrune(now);
  let lt = -1;
  if (ctx) for (const e of PH) if (e.ti === S.sel && e.t <= now && e.t > lt) lt = e.t;
  const live = lt >= 0 && now - lt < W * 1.2 + 0.5,
    el = live ? now - lt : now % W,
    top = h * 0.16,
    bot = h * 0.84,
    mid = h / 2,
    amp = (bot - top) / 2;
  const Y = (v, k) => mid - v * amp * k,
    X = (t) => (t / W) * w,
    fl = live && el < 0.35;
  // grid: cycle ticks
  sx.save();
  sx.strokeStyle = "rgba(255,255,255,.08)";
  sx.lineWidth = d;
  for (let c = 0; c * per < W; c++) {
    const x = X(c * per);
    sx.beginPath();
    sx.moveTo(x, top - 4 * d);
    sx.lineTo(x, bot + 4 * d);
    sx.stroke();
  }
  sx.strokeStyle = "rgba(255,255,255,.16)";
  sx.beginPath();
  sx.moveTo(0, mid);
  sx.lineTo(w, mid);
  sx.stroke();
  const pts = Math.max(60, Math.min(900, Math.round(w / 2)));
  const path = (k) => {
    sx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const t = (i / pts) * W,
        v = lfoVal(wv, t * f);
      const x = X(t),
        y = Y(v, k);
      if (i === 0) sx.moveTo(x, y);
      else {
        if (wv === 2) {
          const pv = lfoVal(wv, ((i - 1) / pts) * W * f);
          if (pv !== v) sx.lineTo(x, Y(pv, k));
        }
        sx.lineTo(x, y);
      }
    }
  };
  sx.globalAlpha = 1;
  sx.strokeStyle = col;
  sx.globalAlpha = 0.28;
  sx.lineWidth = 1.5 * d;
  sx.setLineDash([4 * d, 4 * d]);
  path(1);
  sx.stroke();
  sx.setLineDash([]);
  const TC = [col, "#7fd1ff", "#ffd166"],
    AT = SL.map((x, i) => ({ d: x[0], a: x[1], c: TC[i] })).filter((x) => x.d > 0 && x.a > 0);
  if (!AT.length) {
    sx.globalAlpha = 0.35;
    sx.lineWidth = 3 * d;
    sx.strokeStyle = col;
    path(0.04);
    sx.stroke();
    sx.globalAlpha = 1;
  } else
    AT.forEach((x, i) => {
      sx.globalAlpha = 1;
      sx.lineWidth = (i ? 2 : 3) * d;
      sx.strokeStyle = x.c;
      sx.shadowColor = x.c;
      sx.shadowBlur = 6 * d;
      path(Math.max(0.04, x.a));
      sx.stroke();
    });
  sx.shadowBlur = 0;
  sx.globalAlpha = 1;
  // sweep: filled trail and dot
  const xe = X(el % W),
    ph = el * f,
    k = Math.max(0.04, dp);
  sx.fillStyle = "rgba(255,255,255,.05)";
  sx.fillRect(0, 0, xe, h);
  sx.strokeStyle = "rgba(255,255,255,.35)";
  sx.lineWidth = d;
  sx.beginPath();
  sx.moveTo(xe, top - 4 * d);
  sx.lineTo(xe, bot + 4 * d);
  sx.stroke();
  const v = lfoVal(wv, ph),
    dy = Y(v, k);
  sx.fillStyle = "#fff";
  sx.shadowColor = "#fff";
  sx.shadowBlur = 10 * d;
  sx.beginPath();
  sx.arc(xe, dy, 6 * d, 0, 7);
  sx.fill();
  sx.shadowBlur = 0;
  sx.strokeStyle = "rgba(255,255,255,.5)";
  sx.setLineDash([2 * d, 3 * d]);
  sx.beginPath();
  sx.moveTo(xe, dy);
  sx.lineTo(w, dy);
  sx.stroke();
  sx.setLineDash([]);
  // value readout bar on right
  {
    const bx = w - 14 * d,
      bw = 8 * d;
    sx.fillStyle = "rgba(255,255,255,.08)";
    sx.fillRect(bx, top, bw, bot - top);
    sx.fillStyle = col;
    const y0 = mid,
      y1 = Y(v, k);
    sx.globalAlpha = act ? 1 : 0.35;
    sx.fillRect(bx, Math.min(y0, y1), bw, Math.abs(y1 - y0) || d);
    sx.globalAlpha = 1;
  }
  // retrigger flash
  if (fl) {
    const a = 1 - el / 0.35;
    sx.fillStyle = "rgba(255,209,102," + 0.25 * a + ")";
    sx.fillRect(0, 0, w, h);
    sx.strokeStyle = "rgba(255,209,102," + a + ")";
    sx.lineWidth = 4 * d;
    sx.beginPath();
    sx.moveTo(1.5 * d, 0);
    sx.lineTo(1.5 * d, h);
    sx.stroke();
  }
  sx.font = "bold " + 12 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillStyle = "#fff";
  sx.fillText(
    ["Sine", "Triangle", "Square", "Saw"][wv] +
      " · " +
      (f >= 10 ? f.toFixed(0) : f.toFixed(2)) +
      " Hz" +
      (sy > 0 ? " · " + SYN[sy] : " · free"),
    8 * d,
    16 * d,
  );
  sx.textAlign = "right";
  {
    let rx = w - 22 * d;
    for (let i = 2; i >= 0; i--) {
      const s = SL[i],
        on = s[0] > 0,
        t = i + 1 + ": " + (on ? DST[s[0]] + " " + Math.round(s[1] * 100) + "%" : "Off");
      sx.fillStyle = on && s[1] > 0 ? TC[i] : "rgba(255,255,255,.4)";
      sx.fillText(t, rx, 16 * d);
      rx -= sx.measureText(t).width + 12 * d;
    }
  }
  sx.font = 11 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillStyle = live ? "#ffd166" : "rgba(255,255,255,.55)";
  sx.fillText(
    live
      ? "Restarts at the start of every note (" + (el < 0.35 ? "retrigger!" : "now " + el.toFixed(1) + " s in") + ")"
      : "Preview. The LFO restarts at the start of every note.",
    8 * d,
    h - 8 * d,
  );
  sx.restore();
}
function lfoTick() {
  if (S.mix || S.sv || S.gv || !SC.width) return;
  lfoDraw(SC.width, SC.height, devicePixelRatio || 1);
}

const DR = { idle: false };
function drumState() {
  const tr = S.tracks[S.sel];
  let el = 99,
    ty = tr.p.dytype | 0,
    le = null;
  if (ctx && !(ctx instanceof OfflineAudioContext)) {
    const now = ctx.currentTime;
    let lt = -1;
    for (const e of PH)
      if (e.ti === S.sel && e.t <= now && e.t > lt) {
        lt = e.t;
        le = e;
      }
    if (le && now - lt < 4) {
      el = now - lt;
      ty = le.p.dytype | 0;
    }
  }
  return { el, ty };
}
function drumDraw(w, h, d, ty, el, col) {
  sx.clearRect(0, 0, w, h);
  const cx = w / 2,
    cy = h / 2 + 2 * d,
    R = Math.min(h * 0.3, w * 0.17),
    A = el < 4,
    e = A ? Math.exp(-el * 9) : 0,
    s = A ? Math.exp(-el * 3.5) * Math.cos(el * 38) : 0,
    sl = A ? Math.exp(-el * 1.6) * Math.cos(el * 28) : 0,
    ink = "rgba(255,255,255,.75)",
    body = "#1d272c",
    lw = 2 * d;
  sx.save();
  sx.lineJoin = "round";
  sx.lineCap = "round";
  sx.lineWidth = lw;
  const E = (x, y, rx, ry, f, st, a) => {
    sx.beginPath();
    sx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7);
    if (f) {
      sx.globalAlpha = a == null ? 1 : a;
      sx.fillStyle = f;
      sx.fill();
      sx.globalAlpha = 1;
    }
    if (st) {
      sx.strokeStyle = st;
      sx.stroke();
    }
  };
  const Ln = (x1, y1, x2, y2, c, wd) => {
    sx.beginPath();
    sx.moveTo(x1, y1);
    sx.lineTo(x2, y2);
    sx.strokeStyle = c || ink;
    sx.lineWidth = wd || lw;
    sx.stroke();
    sx.lineWidth = lw;
  };
  const rip = (x, y, rx, ry) => {
    if (el < 0.4) {
      const k = el / 0.4;
      E(x, y, rx * k * 1.1, ry * k * 1.1, null, "rgba(255,255,255," + 0.6 * (1 - k) + ")");
    }
  };
  const head = (x, y, rx, ry) => {
    E(x, y, rx, ry * (1 + 0.1 * s), col, ink, 0.22 + 0.5 * e);
    E(x, y, rx * 0.55, ry * 0.55 * (1 + 0.1 * s), null, "rgba(255,255,255,.18)");
    rip(x, y, rx, ry);
  };
  const cyl = (x, top, rx, ry, hh, bulge) => {
    sx.beginPath();
    sx.moveTo(x - rx, top);
    if (bulge) {
      sx.quadraticCurveTo(x - rx * bulge, top + hh * 0.5, x - rx * 0.72, top + hh);
      sx.lineTo(x + rx * 0.72, top + hh);
      sx.quadraticCurveTo(x + rx * bulge, top + hh * 0.5, x + rx, top);
    } else {
      sx.lineTo(x - rx, top + hh);
      sx.ellipse(x, top + hh, rx, ry, 0, Math.PI, 0, true);
      sx.lineTo(x + rx, top);
    }
    sx.closePath();
    sx.fillStyle = body;
    sx.fill();
    sx.strokeStyle = ink;
    sx.stroke();
  };
  switch (ty) {
    case 0: {
      const r = R * 1.05;
      E(cx, cy, r, r, body, ink);
      E(cx, cy, r * 0.9 * (1 + 0.04 * e), r * 0.9 * (1 + 0.04 * e), col, null, 0.16 + 0.5 * e);
      for (let i = 1; i < 4; i++)
        E(
          cx,
          cy,
          r * 0.9 * (1 - 0.2 * i) * (1 + 0.03 * s),
          r * 0.9 * (1 - 0.2 * i) * (1 + 0.03 * s),
          null,
          "rgba(255,255,255," + (0.12 + 0.25 * e) + ")",
        );
      E(cx, cy, r * 0.1, r * 0.1, ink);
      rip(cx, cy, r, r);
      break;
    }
    case 1: {
      cyl(cx, cy - R * 0.4, R * 1.15, R * 0.34, R * 0.7);
      for (let i = 0; i < 5; i++) {
        const y = cy + R * 0.1 + i * R * 0.09 + 1.5 * d * s * (i % 2 ? 1 : -1);
        Ln(cx - R * 1.05, y, cx + R * 1.05, y, "rgba(255,255,255," + (0.15 + 0.3 * e) + ")", d);
      }
      head(cx, cy - R * 0.4, R * 1.15, R * 0.34);
      break;
    }
    case 5: {
      cyl(cx, cy - R * 0.6, R * 0.85, R * 0.28, R * 1.15);
      for (const k of [-1, 1])
        Ln(cx + k * R * 0.85, cy - R * 0.35, cx + k * R * 0.85, cy + R * 0.4, "rgba(255,255,255,.3)", 3 * d);
      head(cx, cy - R * 0.6, R * 0.85, R * 0.28);
      break;
    }
    case 9: {
      cyl(cx, cy - R * 0.8, R * 0.72, R * 0.24, R * 1.7, 1.5);
      head(cx, cy - R * 0.8, R * 0.72, R * 0.24);
      for (let i = 1; i < 4; i++) {
        const y = cy - R * 0.8 + i * R * 0.42;
        Ln(cx - R * 0.78, y, cx + R * 0.78, y, "rgba(255,255,255,.1)", d);
      }
      break;
    }
    case 2: {
      const g = R * (0.95 * (1 - e) + 0.06);
      for (const k of [-1, 1]) {
        sx.save();
        sx.translate(cx + k * (g + R * 0.35), cy);
        sx.rotate(-k * 0.28);
        E(0, 0, R * 0.36, R * 0.85, body, ink);
        E(0, 0, R * 0.36, R * 0.85, col, null, 0.15 + 0.45 * e);
        for (let i = -1; i <= 1; i++)
          Ln(k * R * 0.2, i * R * 0.3, -k * R * 0.2, i * R * 0.3 + R * 0.08, "rgba(255,255,255,.2)", d);
        sx.restore();
      }
      if (e > 0.12)
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * 0.42,
            r1 = R * 0.35,
            r2 = R * (0.35 + 0.7 * e);
          Ln(
            cx + Math.cos(a) * r1,
            cy - R * 0.1 + Math.sin(a) * r1,
            cx + Math.cos(a) * r2,
            cy - R * 0.1 + Math.sin(a) * r2,
            "rgba(255,255,255," + e + ")",
            2 * d,
          );
        }
      break;
    }
    case 3:
    case 4: {
      const op = ty === 4,
        gap = op ? R * (0.3 - 0.1 * e) : R * 0.05,
        sh = (op ? 0.09 : 0.03) * sl,
        jx = (op ? 4 : 2) * d * sl;
      Ln(cx, cy - R * 0.1, cx, cy + R * 1.2, "rgba(255,255,255,.35)", 3 * d);
      Ln(cx - R * 0.5, cy + R * 1.2, cx + R * 0.5, cy + R * 1.2, "rgba(255,255,255,.25)", 2 * d);
      sx.save();
      sx.translate(cx, cy + gap * 0.6);
      E(0, 0, R * 1.25, R * 0.2, body, ink);
      E(0, 0, R * 1.25, R * 0.2, col, null, 0.1 + 0.2 * e);
      sx.restore();
      sx.save();
      sx.translate(cx + jx, cy - gap);
      sx.rotate(sh);
      E(0, 0, R * 1.25, R * 0.2, body, ink);
      E(0, 0, R * 1.25, R * 0.2, col, null, 0.15 + 0.45 * e);
      E(0, -R * 0.04, R * 0.2, R * 0.06, ink);
      sx.restore();
      break;
    }
    case 6: {
      E(cx - R * 0.2, cy + R * 0.2, R * 1.05, R * 0.34, body, ink);
      E(cx - R * 0.2, cy + R * 0.2, R * 0.9, R * 0.26, col, null, 0.15 + 0.4 * e);
      const lift = A ? R * 0.7 * (1 - Math.exp(-el * 5)) : R * 0.7,
        bx = cx + R * 0.85,
        by = cy + R * 0.3;
      sx.save();
      sx.translate(bx, by);
      Ln(0, 0, R * 0.7, -R * 0.9 - lift, "#d9c39a", R * 0.11);
      sx.restore();
      if (e > 0.15)
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * (0.15 + i * 0.18);
          Ln(
            bx + Math.cos(a) * R * 0.1,
            by + Math.sin(a) * R * 0.1,
            bx + Math.cos(a) * R * (0.1 + 0.45 * e),
            by + Math.sin(a) * R * (0.1 + 0.45 * e),
            "rgba(255,255,255," + e + ")",
            2 * d,
          );
        }
      break;
    }
    case 7: {
      sx.save();
      sx.translate(cx, cy - R * 0.7);
      sx.rotate(0.14 * sl);
      sx.translate(0, R * 0.7);
      sx.beginPath();
      sx.moveTo(-R * 0.5, -R * 0.7);
      sx.lineTo(R * 0.5, -R * 0.7);
      sx.lineTo(R * 0.9, R * 0.75);
      sx.lineTo(-R * 0.9, R * 0.75);
      sx.closePath();
      sx.fillStyle = body;
      sx.fill();
      sx.strokeStyle = ink;
      sx.stroke();
      sx.globalAlpha = 0.15 + 0.5 * e;
      sx.fillStyle = col;
      sx.fill();
      sx.globalAlpha = 1;
      E(0, R * 0.75, R * 0.9, R * 0.2, "#0d1316", ink);
      Ln(-R * 0.3, -R * 0.7, -R * 0.3, -R * 0.95, ink, R * 0.1);
      Ln(R * 0.3, -R * 0.7, R * 0.3, -R * 0.95, ink, R * 0.1);
      Ln(-R * 0.3, -R * 0.95, R * 0.3, -R * 0.95, ink, R * 0.1);
      sx.restore();
      break;
    }
    case 8: {
      Ln(cx - R * 0.95, cy + R * 0.35, cx + R * 0.95, cy + R * 0.35 + 2 * d * s, "#d9c39a", R * 0.2);
      sx.save();
      sx.translate(cx - R * 0.95, cy + R * 0.05);
      sx.rotate(-0.55 * (A ? 1 - Math.exp(-el * 6) : 1));
      Ln(0, 0, R * 1.9, 0, "#e8d3a8", R * 0.2);
      sx.restore();
      if (e > 0.15)
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * (0.2 + i * 0.15);
          Ln(
            cx + R * 0.9 + Math.cos(a) * R * 0.1,
            cy + R * 0.2 + Math.sin(a) * R * 0.1,
            cx + R * 0.9 + Math.cos(a) * R * (0.1 + 0.45 * e),
            cy + R * 0.2 + Math.sin(a) * R * (0.1 + 0.45 * e),
            "rgba(255,255,255," + e + ")",
            2 * d,
          );
        }
      break;
    }
    case 11: {
      sx.save();
      sx.translate(cx + R * 0.35 * s, cy);
      sx.rotate(-0.55 + 0.12 * s);
      const L = R * 1.0,
        W = R * 0.62;
      for (const sg of [-1, 1]) {
        sx.beginPath();
        sx.ellipse(sg * L * 1.03, 0, L * 0.16, W * 0.24, 0, 0, 7);
        sx.fillStyle = body;
        sx.fill();
        sx.strokeStyle = ink;
        sx.stroke();
        sx.globalAlpha = 0.15 + 0.45 * e;
        sx.fillStyle = col;
        sx.fill();
        sx.globalAlpha = 1;
      }
      sx.beginPath();
      sx.ellipse(0, 0, L, W, 0, 0, 7);
      sx.fillStyle = body;
      sx.fill();
      sx.strokeStyle = ink;
      sx.stroke();
      sx.globalAlpha = 0.15 + 0.45 * e;
      sx.fillStyle = col;
      sx.fill();
      sx.globalAlpha = 1;
      for (const q of [-0.35, 0.1, 0.45]) Ln(L * q - L * 0.12, -W * 0.95, L * q, -W * 0.55, "rgba(255,255,255,.18)", d);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + el * (A ? 9 * Math.exp(-el * 2) : 0);
        E(
          Math.cos(a) * L * 0.62 * ((i % 3) / 3 + 0.2),
          Math.sin(i * 1.7 + a) * W * 0.65,
          1.8 * d,
          1.8 * d,
          "rgba(255,255,255,.55)",
        );
      }
      sx.restore();
      if (e > 0.15)
        for (let i = 0; i < 4; i++)
          Ln(
            cx - R * 1.4 - i * R * 0.12,
            cy - R * 0.4 + i * R * 0.25,
            cx - R * 1.4 - i * R * 0.12 - R * 0.25 * e,
            cy - R * 0.4 + i * R * 0.25,
            "rgba(255,255,255," + e * 0.7 + ")",
            2 * d,
          );
      break;
    }
    case 12: {
      cyl(cx - R * 0.62, cy - R * 0.45, R * 0.55, R * 0.2, R * 0.95);
      cyl(cx + R * 0.58, cy - R * 0.4, R * 0.66, R * 0.24, R * 1.0);
      Ln(cx - R * 0.1, cy - R * 0.05, cx + R * 0.0, cy - R * 0.05, ink, R * 0.1);
      head(cx - R * 0.62, cy - R * 0.45, R * 0.55, R * 0.2);
      head(cx + R * 0.58, cy - R * 0.4, R * 0.66, R * 0.24);
      break;
    }
    case 13: {
      sx.save();
      sx.translate(cx, cy + R * 0.15);
      sx.rotate(0.1 * sl);
      const L = R * 1.25,
        H = R * 1.1,
        seg = [
          [0, -H, -L, H * 0.6],
          [-L, H * 0.6, L * 0.7, H * 0.6],
          [0, -H, L * 0.92, H * 0.5],
        ];
      Ln(0, -H - R * 0.55, 0, -H, "rgba(255,255,255,.35)", d);
      for (const q of seg) Ln(q[0], q[1], q[2], q[3], ink, R * 0.09);
      sx.globalAlpha = Math.min(1, e * 1.2);
      for (const q of seg) Ln(q[0], q[1], q[2], q[3], col, R * 0.09);
      sx.globalAlpha = 1;
      sx.restore();
      if (el < 1.2)
        for (let i = 1; i < 4; i++) {
          const k2 = Math.min(1, el * 1.2 * (1 + i * 0.3));
          E(
            cx,
            cy + R * 0.15,
            R * (1.1 + k2 * i * 0.5),
            R * (1 + k2 * i * 0.45),
            null,
            "rgba(255,255,255," + 0.35 * (1 - k2) * (1 - el / 1.2) + ")",
          );
        }
      break;
    }
    case 14: {
      sx.save();
      sx.translate(cx, cy);
      sx.rotate(0.2 * sl);
      E(0, 0, R * 1.08, R * 1.08, body, ink);
      E(0, 0, R * 0.86, R * 0.86, col, null, 0.15 + 0.45 * e);
      E(0, 0, R * 0.86, R * 0.86, null, "rgba(255,255,255,.3)");
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.3,
          x = Math.cos(a) * R * 0.97,
          y = Math.sin(a) * R * 0.97,
          j = 2 * d * s * (i % 2 ? 1 : -1);
        for (const o of [-1, 1])
          E(
            x + Math.cos(a + 1.57) * o * R * 0.1 + j,
            y + Math.sin(a + 1.57) * o * R * 0.1,
            R * 0.09,
            R * 0.09,
            "#c9d3d8",
            ink,
          );
      }
      sx.restore();
      rip(cx, cy, R * 1.1, R * 1.1);
      break;
    }
    case 15: {
      const g = R * (0.7 * (1 - e) + 0.1);
      for (const k2 of [-1, 1]) {
        sx.save();
        sx.translate(cx + k2 * (g + R * 0.25), cy + R * 0.25);
        sx.rotate(-k2 * 0.5);
        sx.beginPath();
        sx.roundRect(-R * 0.2, -R * 0.8, R * 0.4, R * 1.6, R * 0.2);
        sx.fillStyle = body;
        sx.fill();
        sx.strokeStyle = ink;
        sx.stroke();
        sx.globalAlpha = 0.12 + 0.4 * e;
        sx.fillStyle = col;
        sx.fill();
        sx.globalAlpha = 1;
        sx.restore();
      }
      if (e > 0.1)
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + (i - 4) * 0.38,
            r1 = R * 0.3,
            r2 = R * (0.3 + 0.75 * e);
          Ln(
            cx + Math.cos(a) * r1,
            cy - R * 0.35 + Math.sin(a) * r1,
            cx + Math.cos(a) * r2,
            cy - R * 0.35 + Math.sin(a) * r2,
            "rgba(255,255,255," + e + ")",
            2 * d,
          );
        }
      break;
    }
    case 10: {
      Ln(cx, cy - R * 0.1, cx, cy + R * 1.3, "rgba(255,255,255,.35)", 3 * d);
      sx.save();
      sx.translate(cx, cy - R * 0.1);
      sx.rotate(0.1 + 0.07 * sl);
      E(0, 0, R * 1.6, R * 0.26, body, ink);
      E(0, 0, R * 1.6, R * 0.26, col, null, 0.12 + 0.4 * Math.exp(-el * 2.2));
      for (let i = 1; i < 4; i++)
        E(
          0,
          0,
          R * 1.6 * (1 - i * 0.2),
          R * 0.26 * (1 - i * 0.2),
          null,
          "rgba(255,255,255," + (0.08 + 0.22 * e * (i % 2 ? 1 : 0.5)) + ")",
        );
      E(0, -R * 0.05, R * 0.3, R * 0.09, "#2a363c", ink);
      sx.restore();
      break;
    }
  }
  sx.restore();
  sx.fillStyle = "rgba(255,255,255,.5)";
  sx.font = 11 * d + "px sans-serif";
  sx.textAlign = "left";
  sx.fillText(DSN[ty] + " · drum synth", 8 * d, 15 * d);
}
function drumTick() {
  if (S.mix || !SC.clientWidth) return;
  const st = drumState();
  if (st.el > 3.5 && DR.idle) return;
  DR.idle = st.el > 3.5;
  const d = devicePixelRatio || 1,
    w = SC.width,
    h = SC.height;
  if (!w || !h) return;
  drumDraw(w, h, d, st.ty, st.el, COL[S.sel]);
}
