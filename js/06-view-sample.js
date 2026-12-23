/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 06-view-sample.js: Waveform display and zoom. */
const SC = $("scope"),
  sx = SC.getContext("2d");
let WV = null,
  WT2 = 0,
  WM = [],
  WL = null,
  WR = false,
  WN = 0,
  WS = 0,
  WK = 0;
const Z = { a: 0, b: 1, key: "" },
  AMP = 0.38,
  PKC = new WeakMap();
let HIT = null;
S.view = "sound";
function sview() {
  const t = S.tracks[S.sel],
    mc =
      ((PAGE === "Machine" && ((t.p.mach | 0) === 3 || (t.p.mach | 0) === 2)) ||
        (PAGE === "Source" && (t.p.mach | 0) === 3)) &&
      !!t.buf;
  return (mc || (PAGE === "Source" && (!!t.buf || S.view === "sample"))) && !!sb(t);
}
function gpk(b) {
  let v = PKC.get(b);
  if (v == null) {
    const c = b.getChannelData(0);
    v = 0.001;
    for (let i = 0; i < c.length; i++) {
      const a = Math.abs(c[i]);
      if (a > v) v = a;
    }
    PKC.set(b, v);
  }
  return v;
}
const ZM = {};
function zfix() {
  const t = S.tracks[S.sel],
    k = S.sel + (sview() ? "s" : "o");
  if (Z.key !== k) {
    if (Z.key) ZM[Z.key] = { a: Z.a, b: Z.b, buf: Z.buf };
    const m = ZM[k];
    Z.key = k;
    Z.buf = t.buf || null;
    if (m && m.buf === Z.buf) {
      Z.a = m.a;
      Z.b = m.b;
    } else {
      Z.a = 0;
      Z.b = 1;
    }
  } else if (Z.buf !== (t.buf || null)) {
    Z.buf = t.buf || null;
    Z.a = 0;
    Z.b = 1;
  }
}
function zl() {
  const s = Z.b - Z.a;
  return s < 0.995 ? "  " + (1 / s).toFixed(1) + "x" : "";
}
function drawPeaks(D, n, w, h, pk, inside, off = 0, frac = 1) {
  const za = ((Z.a - off) / frac) * n,
    zs = ((Z.b - Z.a) / frac) * n;
  for (let x = 0; x < w; x++) {
    const s0 = za + (x / w) * zs;
    if (s0 >= n) break;
    if (s0 < 0) continue;
    const a0 = Math.floor(s0),
      b0 = Math.max(a0 + 1, Math.floor(za + ((x + 1) / w) * zs));
    let lo = 0,
      hi = 0;
    for (let i = a0; i < b0 && i < n; i++) {
      const v = D[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (inside) sx.globalAlpha = inside((a0 + b0) / 2 / n);
    const y1 = h / 2 - (hi / pk) * h * AMP,
      y2 = h / 2 - (lo / pk) * h * AMP;
    sx.fillRect(x, y1, 1, Math.max(1, y2 - y1));
  }
  sx.globalAlpha = 1;
}
function zbar(w, h, d) {
  if (Z.b - Z.a < 0.995) {
    sx.fillStyle = "rgba(255,255,255,.12)";
    sx.fillRect(0, h - 3 * d, w, 3 * d);
    sx.fillStyle = "rgba(255,255,255,.5)";
    sx.fillRect(Z.a * w, h - 3 * d, (Z.b - Z.a) * w, 3 * d);
  }
}
function sampleView(w, h, d, tr) {
  const p = { ...tr.p, ...elk(tr) },
    b = sb(tr),
    D = b.duration,
    R = regn(tr, p),
    rv = p.dir > 0 && !tr.buf,
    X = (s) => ((s / D - Z.a) / (Z.b - Z.a)) * w,
    CU = tr.buf ? cutsOf(tr, p) : null,
    sl = !!CU && p.slice > 0;
  sx.fillStyle = COL[S.sel];
  const [ta, tb] = trimR(p),
    tw = (p.mach | 0) >= 2 && (ta > 0 || tb < 1);
  drawPeaks(b.getChannelData(0), b.length, w, h, gpk(b), (f) => {
    const s = f * D;
    if (sl) return s >= R.a && s <= R.a + R.L ? 1 : 0.28;
    if (tw) return s >= ta * D && s <= tb * D ? 1 : 0.28;
    return 1;
  });
  sx.globalAlpha = 1;
  sx.font = 10 * d + "px sans-serif";
  sx.textAlign = "left";
  if (CU) {
    const n = CU.length - 1;
    sx.strokeStyle = "rgba(255,255,255,.35)";
    sx.fillStyle = "rgba(255,255,255,.75)";
    sx.lineWidth = d;
    for (let i = 0; i < n; i++) {
      const x = X(CU[i] * D);
      if (x < -20 || x > w) continue;
      if (i) {
        if (p.cmode === 2) {
          sx.strokeStyle = "rgba(255,255,255,.85)";
          sx.lineWidth = 2 * d;
        }
        sx.beginPath();
        sx.moveTo(x, 0);
        sx.lineTo(x, h);
        sx.stroke();
        if (p.cmode === 2) {
          sx.fillStyle = "#fff";
          sx.beginPath();
          sx.moveTo(x - 7 * d, 0);
          sx.lineTo(x + 7 * d, 0);
          sx.lineTo(x, 11 * d);
          sx.fill();
          sx.fillStyle = "rgba(255,255,255,.75)";
          sx.strokeStyle = "rgba(255,255,255,.35)";
          sx.lineWidth = d;
        }
      }
      if (n <= 16) sx.fillText(i + 1, x + 3 * d, h - 6 * d);
    }
  }
  if (CU && S.slstr && (p.mach | 0) === 3) {
    const n = CU.length - 1;
    for (let i = 0; i < n; i++) {
      const st = ssv(p.ss && p.ss[i + 1])[3],
        xa = X(CU[i] * D),
        xb = X(CU[i + 1] * D),
        xe = X((CU[i] + (CU[i + 1] - CU[i]) * st) * D);
      if (Math.max(xb, xe) < 0 || xa > w) continue;
      if (Math.abs(st - 1) > 0.001) {
        sx.fillStyle = st > 1 ? "rgba(255,209,102,.18)" : "rgba(255,107,107,.22)";
        sx.fillRect(Math.min(xb, xe), 0, Math.abs(xe - xb), h);
      }
      sx.strokeStyle = "#ffd166";
      sx.lineWidth = 2 * d;
      sx.beginPath();
      sx.moveTo(xe, 0);
      sx.lineTo(xe, h);
      sx.stroke();
      sx.fillStyle = "#ffd166";
      sx.beginPath();
      sx.moveTo(xe, h / 2 - 12 * d);
      sx.lineTo(xe - 14 * d, h / 2);
      sx.lineTo(xe, h / 2 + 12 * d);
      sx.closePath();
      sx.fill();
      sx.fillStyle = "#fff";
      sx.font = "bold " + 11 * d + "px sans-serif";
      sx.textAlign = "right";
      sx.fillText("×" + st.toFixed(2), xe - 4 * d, h / 2 - 16 * d);
      sx.textAlign = "left";
    }
    sx.font = 10 * d + "px sans-serif";
    sx.fillStyle = "#ffd166";
    sx.textAlign = "right";
    sx.fillText("Drag a slice end to stretch it", w - 6 * d, 12 * d);
    sx.textAlign = "left";
  }
  if (CU && S.sled && (p.mach | 0) === 3) {
    const n = CU.length - 1,
      k = S.slp | 0,
      nm = ["Pitch", "Volume", "Pan"][k];
    for (let i = 0; i < n; i++) {
      const x0 = X(CU[i] * D),
        x1 = X(CU[i + 1] * D);
      if (x1 < 0 || x0 > w) continue;
      const v = (p.ss && p.ss[i + 1]) || [0, 1, 0, 1],
        val = v[k],
        y = k === 0 ? h / 2 - (val / 24) * h : k === 1 ? h / 2 - ((val - 1) / 2) * h : h / 2 - (val / 2) * h,
        sel = (S.chs || 1) === i + 1;
      sx.fillStyle = sel ? "rgba(255,255,255,.10)" : "rgba(255,255,255,.04)";
      sx.fillRect(x0, 0, x1 - x0, h);
      sx.fillStyle = "rgba(255,209,102,.28)";
      sx.fillRect(x0 + 1, Math.min(y, h / 2), Math.max(1, x1 - x0 - 2), Math.abs(y - h / 2));
      sx.fillStyle = "#ffd166";
      sx.fillRect(x0 + 1, y - 1.5 * d, Math.max(1, x1 - x0 - 2), 3 * d);
      const txt =
        k === 0
          ? (val > 0 ? "+" : "") + val
          : k === 1
            ? Math.round(val * 100) + "%"
            : val === 0
              ? "C"
              : (val < 0 ? "L" : "R") + Math.round(Math.abs(val) * 100);
      sx.fillStyle = "#fff";
      sx.textAlign = "left";
      sx.font = "bold " + 11 * d + "px sans-serif";
      if (x1 - x0 > 26 * d) sx.fillText(txt, x0 + 4 * d, Math.min(h - 16 * d, Math.max(14 * d, y - 6 * d)));
      sx.font = 10 * d + "px sans-serif";
    }
    sx.strokeStyle = "rgba(255,255,255,.25)";
    sx.setLineDash([3 * d, 4 * d]);
    sx.beginPath();
    sx.moveTo(0, h / 2);
    sx.lineTo(w, h / 2);
    sx.stroke();
    sx.setLineDash([]);
    sx.fillStyle = "#ffd166";
    sx.textAlign = "center";
    sx.fillText("Drag a slice up or down: " + nm, w / 2, 12 * d);
    sx.textAlign = "left";
  }
  const xl = X(R.ls),
    xr = X(R.le),
    lon = p.loop > 0;
  if (lon) {
    sx.globalAlpha = 1;
    sx.fillStyle = "rgba(255,209,102,.14)";
    sx.fillRect(xl, 0, xr - xl, h);
    sx.strokeStyle = "#ffd166";
    sx.lineWidth = 1.5 * d;
    sx.setLineDash([5 * d, 4 * d]);
    [xl, xr].forEach((x) => {
      sx.beginPath();
      sx.moveTo(x, 0);
      sx.lineTo(x, h);
      sx.stroke();
    });
    sx.setLineDash([]);
    sx.fillStyle = "#ffd166";
    [xl, xr].forEach((x) => {
      sx.beginPath();
      sx.roundRect(x - 4 * d, h * 0.62, 8 * d, 16 * d, 2 * d);
      sx.fill();
    });
    sx.fillText("loop start", xl + 7 * d, 12 * d);
    sx.textAlign = "right";
    sx.fillText("loop end", xr - 7 * d, 24 * d);
    sx.globalAlpha = 1;
  }
  const wp = (p.mach | 0) === 2;
  const xp = X(rv ? R.a + R.Le - R.st * R.Le : R.a + R.st * R.Le),
    dr = rv ? -1 : 1;
  sx.strokeStyle = sx.fillStyle = "#7be0a0";
  sx.lineWidth = 2 * d;
  if (!wp) {
    sx.beginPath();
    sx.moveTo(xp, 0);
    sx.lineTo(xp, h);
    sx.stroke();
  }
  if (!wp) {
    sx.beginPath();
    sx.moveTo(xp, h / 2 - 9 * d);
    sx.lineTo(xp + dr * 13 * d, h / 2);
    sx.lineTo(xp, h / 2 + 9 * d);
    sx.closePath();
    sx.fill();
    sx.textAlign = rv ? "right" : "left";
    sx.fillText("play start", xp + dr * 6 * d, h - 18 * d);
  }
  const xend = X(rv ? R.a + R.Le - R.en * R.Le : R.a + R.en * R.Le),
    de = -dr;
  if (!wp) {
    sx.strokeStyle = sx.fillStyle = "#ff8a65";
    sx.lineWidth = 2 * d;
    sx.beginPath();
    sx.moveTo(xend, 0);
    sx.lineTo(xend, h);
    sx.stroke();
    sx.beginPath();
    sx.moveTo(xend, h / 2 - 9 * d);
    sx.lineTo(xend + de * 13 * d, h / 2);
    sx.lineTo(xend, h / 2 + 9 * d);
    sx.closePath();
    sx.fill();
    sx.textAlign = de < 0 ? "right" : "left";
    sx.fillText("play end", xend + de * 6 * d, h - 30 * d);
  }
  let xts = null,
    xte = null;
  if ((p.mach | 0) >= 2) {
    xts = X(ta * D);
    xte = X(tb * D);
    sx.strokeStyle = sx.fillStyle = "#5ec8ff";
    sx.lineWidth = 2 * d;
    sx.setLineDash([6 * d, 4 * d]);
    [xts, xte].forEach((x) => {
      sx.beginPath();
      sx.moveTo(x, 0);
      sx.lineTo(x, h);
      sx.stroke();
    });
    sx.setLineDash([]);
    sx.beginPath();
    sx.moveTo(xts, 0);
    sx.lineTo(xts + 14 * d, 0);
    sx.lineTo(xts, 14 * d);
    sx.fill();
    sx.beginPath();
    sx.moveTo(xte, 0);
    sx.lineTo(xte - 14 * d, 0);
    sx.lineTo(xte, 14 * d);
    sx.fill();
    sx.textAlign = "left";
    sx.fillText("trim start", xts + 16 * d, 11 * d);
    sx.textAlign = "right";
    sx.fillText("trim end", xte - 16 * d, 11 * d);
  }
  sx.textAlign = "right";
  sx.fillStyle = "rgba(255,255,255,.6)";
  sx.fillText(D.toFixed(2) + " s" + zl(), w - 6 * d, h - 6 * d);
  sx.textAlign = "left";
  HIT = {
    D,
    R,
    rv,
    p,
    x: {
      ...(wp ? {} : { start: xp, end: xend }),
      ...(lon ? { ls: xl, le: xr } : {}),
      ...(xts !== null ? { ts: xts, te: xte } : {}),
    },
  };
}
