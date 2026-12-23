/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 16-sample-editor-panels.js: Sample editor: envelope, LFO, filter and EQ panels. */
function sdWarpToggle() {
  const tr = sdTrk(),
    p = tr.p,
    g = sdGet();
  killTr(tr);
  if (g.w) {
    p.mach = 0;
    delete p.wpm;
    p.start = +g.s.toFixed(5);
    p.end = +g.e.toFixed(5);
    p.tstart = 0;
    p.tend = 1;
    p.lstart = 0;
    p.lend = 1;
  } else {
    p.tstart = +g.s.toFixed(5);
    p.tend = +g.e.toFixed(5);
    p.start = 0;
    p.end = 1;
    p.lstart = 0;
    p.lend = 1;
    p.mach = 2;
    p.wbars = sdNear();
  }
  SD.cache = SD.ocache = null;
  sdFit("all");
  queueSave();
  paint();
  try {
    if (typeof syncMachine === "function") syncMachine();
  } catch (_) {}
}
function sdPos(e) {
  const r = $("sdcv").getBoundingClientRect();
  return { x: e.clientX - r.left, w: r.width };
}
function sdFrameLoop() {
  if (!SD.open) return;
  const tr = S.tracks[SD.ti];
  if (S.sel !== SD.ti || !tr || !sdOk(tr)) {
    sdClose();
    return;
  }
  $("sed").classList.toggle("chop", (tr.p.mach | 0) === 3);
  sdDraw();
  SD.raf = requestAnimationFrame(sdFrameLoop);
}
function sdOpen() {
  const tr = S.tracks[S.sel];
  eqFix(tr);
  if (!tr.buf) {
    S.msg =
      "Load a sample to edit it. This track is a built-in sound, so there is no sample yet. Right-click the track and choose Load sample…";
    paint();
    return;
  }
  if ((tr.p.mach | 0) > 3) {
    S.msg =
      "The sample editor works with the One shot, Warp and Chop engines. Change this track’s Engine to one of them to edit its sample.";
    paint();
    return;
  }
  if (S.sc) {
    S.sc = null;
    xfUI();
  }
  if (S.lock) {
    S.lock = false;
    S.ed = null;
  }
  S.msgAct = null;
  SD.ti = S.sel;
  SD.cache = SD.ocache = null;
  SD.open = true;
  $("sed").classList.toggle("chop", (tr.p.mach | 0) === 3);
  $("sdt").textContent = "Edit sample · " + TN(SD.ti) + " · " + (BN.get(tr.buf) || "sample");
  $("sed").hidden = false;
  placePlay();
  sdFit("all");
  paint();
  SD.raf = requestAnimationFrame(sdFrameLoop);
  try {
    $("sdplay").focus();
  } catch (_) {}
}
function sdClose() {
  if (!SD.open) return;
  SD.open = false;
  cancelAnimationFrame(SD.raf);
  $("sed").hidden = true;
  placePlay();
  SD.drag = null;
  SD.ptr.clear();
  try {
    const tr = S.tracks[SD.ti];
    if (tr) killTr(tr, true);
  } catch (_) {}
  queueSave();
  paint();
}
(function () {
  const cv = $("sdcv"),
    ov = $("sdov");
  const hit = (e) => {
    const { x, w } = sdPos(e),
      r = cv.getBoundingClientRect(),
      low = e.clientY - r.top > r.height * 0.55,
      d = Math.min(2, devicePixelRatio || 1),
      th = e.pointerType === "touch" ? 28 : 14,
      hs = sdHandles(w * d).map((o) => ({ ...o, x: o.x / d }));
    let best = null,
      bd = 1e9;
    hs.forEach((o) => {
      const dd = Math.abs(o.x - x);
      if (dd > th) return;
      const sc = dd + ((o.k === "ls" || o.k === "le") === low ? 0 : 4);
      if (sc < bd) {
        bd = sc;
        best = o;
      }
    });
    return best;
  };
  cv.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    cv.setPointerCapture(e.pointerId);
    SD.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (SD.ptr.size === 2) {
      const [p1, p2] = [...SD.ptr.values()];
      SD.drag = null;
      SD.pin = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, s: SD.b - SD.a };
      return;
    }
    const h = hit(e),
      { x, w } = sdPos(e);
    SD.drag = h ? { k: h.k } : { pan: true, x0: e.clientX, a0: SD.a, b0: SD.b };
    e.preventDefault();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!SD.ptr.has(e.pointerId)) {
      cv.style.cursor = hit(e) ? "ew-resize" : "grab";
      return;
    }
    SD.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { w } = sdPos(e);
    if (SD.pin && SD.ptr.size >= 2) {
      const [p1, p2] = [...SD.ptr.values()],
        dd = Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1,
        r = cv.getBoundingClientRect(),
        mid = ((p1.x + p2.x) / 2 - r.left) / r.width,
        cx = SD.a + mid * (SD.b - SD.a),
        ns = Math.max(0, Math.min(1, (SD.pin.s * SD.pin.d) / dd)),
        s = SD.b - SD.a;
      sdSpan(cx - ((cx - SD.a) * ns) / s, cx - ((cx - SD.a) * ns) / s + ns);
      return;
    }
    const D = SD.drag;
    if (!D) return;
    if (D.pan) {
      const span = D.b0 - D.a0,
        da = (-(e.clientX - D.x0) / w) * span;
      sdSpan(D.a0 + da, D.b0 + da);
    } else {
      const { x } = sdPos(e);
      sdSet(D.k, SD.a + (x / w) * (SD.b - SD.a), true);
    }
  });
  const up = (e) => {
    if (!SD.ptr.has(e.pointerId)) return;
    SD.ptr.delete(e.pointerId);
    if (SD.ptr.size < 2) SD.pin = null;
    const D = SD.drag;
    if (D && !D.pan && SD.ptr.size === 0) {
      SD.drag = null;
      queueSave();
      paint();
    } else if (SD.ptr.size === 0) SD.drag = null;
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const s = SD.b - SD.a,
          dx = ((e.deltaX || e.deltaY) / r.width) * s;
        sdSpan(SD.a + dx, SD.b + dx);
      } else {
        const cx = SD.a + ((e.clientX - r.left) / r.width) * (SD.b - SD.a);
        sdZoom(Math.exp(e.deltaY * 0.0018), cx);
      }
    },
    { passive: false },
  );
  let od = false;
  const ovAt = (e) => {
    const r = ov.getBoundingClientRect(),
      f = (e.clientX - r.left) / r.width,
      s = SD.b - SD.a;
    sdSpan(f - s / 2, f + s / 2);
  };
  ov.addEventListener("pointerdown", (e) => {
    od = true;
    ov.setPointerCapture(e.pointerId);
    ovAt(e);
  });
  ov.addEventListener("pointermove", (e) => {
    if (od) ovAt(e);
  });
  ov.addEventListener("pointerup", () => {
    od = false;
  });
  ov.addEventListener("pointercancel", () => {
    od = false;
  });
})();
function sdMatch(toLoop) {
  const tr = sdTrk(),
    p = tr.p,
    g = sdGet();
  if (g.w || !g.lp) return;
  if (toLoop) {
    p.lstart = +g.s.toFixed(5);
    p.lend = +g.e.toFixed(5);
    lpLive(tr);
    sdRec("lstart", p.lstart);
    sdRec("lend", p.lend);
  } else {
    p.start = +g.ls.toFixed(5);
    p.end = +g.le.toFixed(5);
    sdRec("start", p.start);
    sdRec("end", p.end);
  }
  queueSave();
  paint();
}
$("sdl2s").onclick = () => sdMatch(true);
$("sds2l").onclick = () => sdMatch(false);
$("sdx").onclick = sdClose;
$("sdfs").onclick = () => sdFit("sel");
$("sdfl").onclick = () => sdFit("loop");
$("sdfa").onclick = () => sdFit("all");
$("sdzi").onclick = () => sdZoom(0.5);
$("sdzo").onclick = () => sdZoom(2);
$("sdsnap").onclick = () => {
  SD.snap = !SD.snap;
  try {
    localStorage.setItem("digibox.sdsnap", SD.snap ? "1" : "0");
  } catch (_) {}
};
try {
  if (localStorage.getItem("digibox.sdsnap") === "0") SD.snap = false;
} catch (_) {}
$("sdld").onclick = () => {
  const p = sdTrk().p;
  p.ldir = ((p.ldir | 0) + 1) % 3;
  sdRec1("ldir", p.ldir);
  lpLive(sdTrk());
  queueSave();
  paint();
};
$("sdrt").onclick = () => {
  const p = sdTrk().p;
  p.rtm = p.rtm > 0 ? 0 : 1;
  sdRec1("rtm", p.rtm);
  queueSave();
  paint();
};
$("sdlh").onclick = () => {
  const p = sdTrk().p,
    was = p.lhold > 0;
  p.lhold = was ? 0 : 1;
  if (was) lpKillTr(sdTrk());
  queueSave();
  paint();
};
$("sdrv").onclick = () => {
  const p = sdTrk().p;
  p.dir = p.dir > 0 ? 0 : 1;
  sdRec1("dir", p.dir);
  queueSave();
  paint();
};
$("sdlp").onclick = () => {
  const p = sdTrk().p,
    was = p.loop > 0;
  p.loop = was ? 0 : 1;
  if (was) lpKillTr(sdTrk());
  queueSave();
  paint();
};
(function () {
  const b = $("sdplay");
  let cur = null,
    n = 0;
  const rel = (id) => {
    if (!ctx) return;
    const tr = sdTrk(),
      now = ctx.currentTime,
      sd = 60 / (+$("bpm").value || 112) / 4;
    let T = now;
    PH.forEach((e) => {
      if (e.p && e.p.hid === id && e.kt == null && !lpSus(tr, e.p)) {
        T = Math.max(now, e.t + lpNote(e.p, sd));
        e.kt = T;
      }
    });
    (tr.allV || []).forEach((x) => {
      if (x.hid === id && x.end > now) fadeV(x, T + 0.005, Math.max(0.02, Math.min(x.ar || 0, 3)));
    });
  };
  const flash = () => {
      b.style.setProperty("--hc", COL[SD.ti] || "#ff9f43");
      b.classList.add("hit");
      b._ht = performance.now();
    },
    unflash = () => {
      const w = Math.max(0, 140 - (performance.now() - (b._ht || 0)));
      setTimeout(() => b.classList.remove("hit"), w);
    };
  const down = () => {
    if (cur != null) return;
    flash();
    init();
    ctx.resume();
    cur = 1;
    trig(SD.ti, -1, ctx.currentTime + 0.01, 60 / $("bpm").value / 4);
  };
  const up = () => {
    if (cur == null) return;
    cur = null;
    unflash();
  };
  b.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
    down();
  });
  b.addEventListener("pointerup", up);
  b.addEventListener("pointercancel", up);
  b.addEventListener("lostpointercapture", up);
  b.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      down();
    }
  });
  b.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      up();
    }
  });
  b.addEventListener("click", (e) => e.preventDefault());
  b.addEventListener("blur", up);
})();
[
  ["sds", "s"],
  ["sde", "e"],
  ["sdls", "ls"],
  ["sdle", "le"],
].forEach(([id, k]) => {
  $(id).onchange = () => {
    const D = sdTrk().buf.duration,
      v = parseFloat($(id).value);
    if (!isFinite(v)) return;
    sdSet(k, v / 1000 / D, false);
    queueSave();
    paint();
  };
  $(id).onkeydown = (e) => {
    if (e.key === "Enter") $(id).blur();
  };
});
$("sed").addEventListener("keydown", (e) => {
  if (e.target && e.target.tagName === "INPUT") e.stopPropagation();
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && SD.open && !(e.target && e.target.tagName === "INPUT")) {
    e.preventDefault();
    sdClose();
  }
});

const sdInv = (t) => Math.sqrt(Math.max(0, (t - 0.002) / 2.5)),
  sdF = (t) => (t < 0.01 ? (t * 1000).toFixed(1) + " ms" : t < 1 ? Math.round(t * 1000) + " ms" : t.toFixed(2) + " s");
SD.em = "";
try {
  const v = localStorage.getItem("digibox.sdenv");
  if (["amp", "filt", "menv", "fltr", "lfo1", "lfo2", "eq"].includes(v)) SD.em = v;
} catch (_) {}
function sdEnvGeo(fz) {
  const tr = sdTrk(),
    p = sdPe(),
    ls = lpSus(tr, p),
    a = tm(p.aa),
    d = ls ? 0 : tm(p.ad),
    r = tm(p.ar),
    hold = holdT(tr, p),
    C = 1.5,
    hd = fz
      ? fz.hd
      : ls
        ? Math.min(hold, Math.max(0.4 * (a + r), 0.12))
        : hold <= C
          ? hold
          : C + Math.min(1, 0.15 * (hold - C)),
    T = fz ? fz.T : Math.max(0.1, a + d + hd + Math.max(3 * r, 1.5)),
    sl = hold > C && !ls ? (hd - C) / (hold - C) : hold > 0 ? hd / hold : 1,
    mapH = (x) => (ls ? x * sl : x <= C ? x : C + (x - C) * sl),
    invH = (y) => (ls ? y / Math.max(sl, 1e-9) : y <= C ? y : C + (y - C) / Math.max(sl, 1e-9));
  return { tr, p, ls, a, d, r, hold, hd, T, C, mapH, invH };
}
function sdFGeo(fz, K) {
  K = K || { a: "fa", d: "fd", r: "fr" };
  const p = sdPe(),
    a = tm(p[K.a]),
    d = tm(p[K.d]),
    r = tm(p[K.r]);
  return { p, a, d, r, hd: 0, T: fz ? fz.T : Math.max(0.1, a + d + Math.max(3 * r, 1)) };
}
const FRW = 46;
function sdEnvPaint(T, lo, hi, fn, pts, grid, prx, bs) {
  const c = $("sdenv"),
    { W, H, d } = sdSize(c),
    g2 = c.getContext("2d"),
    pl = 10 * d,
    pr = (10 + (prx || 0)) * d,
    pt = 10 * d,
    pb = 16 * d,
    X = (t) => pl + (t / T) * (W - pl - pr),
    Y = (l) => pt + ((hi - l) / (hi - lo)) * (H - pt - pb);
  g2.clearRect(0, 0, W, H);
  g2.fillStyle = "#0a0f12";
  g2.fillRect(0, 0, W, H);
  g2.strokeStyle = "rgba(255,255,255,.08)";
  g2.lineWidth = d;
  for (const l of grid) {
    g2.beginPath();
    g2.moveTo(pl, Y(l));
    g2.lineTo(W - pr, Y(l));
    g2.stroke();
  }
  const base = bs != null ? bs : lo < 0 ? 0 : lo,
    n = 240;
  g2.beginPath();
  for (let i = 0; i <= n; i++) {
    const td = (i / n) * T,
      l = fn(td);
    i ? g2.lineTo(X(td), Y(l)) : g2.moveTo(X(td), Y(l));
  }
  g2.lineTo(X(T), Y(base));
  g2.lineTo(X(0), Y(base));
  g2.closePath();
  g2.fillStyle = "rgba(255,159,67,.18)";
  g2.fill();
  g2.beginPath();
  for (let i = 0; i <= n; i++) {
    const td = (i / n) * T,
      l = fn(td);
    i ? g2.lineTo(X(td), Y(l)) : g2.moveTo(X(td), Y(l));
  }
  g2.strokeStyle = "#ff9f43";
  g2.lineWidth = 2 * d;
  g2.stroke();
  SD.epts = pts.map((o) => ({ k: o.k, px: X(o.x) / d, py: Y(o.y) / d }));
  pts.forEach((o) => {
    g2.beginPath();
    g2.arc(X(o.x), Y(o.y), 6 * d, 0, 7);
    g2.fillStyle = o.c;
    g2.fill();
    g2.strokeStyle = "#0a0f12";
    g2.lineWidth = 2 * d;
    g2.stroke();
  });
  return { g2, W, H, d, X, Y, pt, pb };
}
function sdEnvDot(o, td, l) {
  const g2 = o.g2,
    x = o.X(td),
    y = o.Y(l);
  g2.save();
  g2.strokeStyle = "rgba(255,255,255,.35)";
  g2.lineWidth = o.d;
  g2.beginPath();
  g2.moveTo(x, o.pt);
  g2.lineTo(x, o.H - o.pb);
  g2.stroke();
  g2.shadowColor = "rgba(255,255,255,.95)";
  g2.shadowBlur = 10 * o.d;
  g2.fillStyle = "#fff";
  g2.beginPath();
  g2.arc(x, y, 5 * o.d, 0, 7);
  g2.fill();
  g2.restore();
}
function sdLastHit() {
  if (!ctx || !PH.length) return null;
  const now = ctx.currentTime;
  let b = null;
  for (const e of PH) {
    if (e.ti !== SD.ti || e.t > now) continue;
    if (!b || e.t > b.t) b = e;
  }
  return b;
}
function sdEnvDraw() {
  const em = SD.em,
    on = em !== "";
  $("sdenvw").style.display = on ? "flex" : "none";
  $("sdea").classList.toggle("on", em === "amp");
  $("sdea").setAttribute("aria-pressed", em === "amp" ? "true" : "false");
  $("sdef").classList.toggle("on", em === "filt");
  $("sdef").setAttribute("aria-pressed", em === "filt" ? "true" : "false");
  $("sdfb").classList.toggle("on", em === "fltr");
  $("sdfb").setAttribute("aria-pressed", em === "fltr" ? "true" : "false");
  $("sdme").classList.toggle("on", em === "menv");
  $("sdme").setAttribute("aria-pressed", em === "menv" ? "true" : "false");
  $("sdlf1").classList.toggle("on", em === "lfo1");
  $("sdlf1").setAttribute("aria-pressed", em === "lfo1" ? "true" : "false");
  $("sdlf2").classList.toggle("on", em === "lfo2");
  $("sdlf2").setAttribute("aria-pressed", em === "lfo2" ? "true" : "false");
  $("sdqb").classList.toggle("on", em === "eq");
  $("sdqb").setAttribute("aria-pressed", em === "eq" ? "true" : "false");
  if (!on) {
    SD.epts = null;
    SD.fpts = null;
    return;
  }
  const fq = em === "fltr" || em === "eq";
  $("sdenv").style.display = fq ? "none" : "";
  $("sdfq").style.display = fq ? "block" : "none";
  $("sdfl_c").style.display = em === "fltr" ? "flex" : "none";
  $("sdeq_c").style.display = em === "eq" ? "flex" : "none";
  $("sdme_c").style.display = em === "menv" ? "flex" : "none";
  $("sdl_c").style.display = em === "lfo1" || em === "lfo2" ? "flex" : "none";
  if (fq) {
    SD.epts = null;
    $("sdea_c").style.display = "none";
    $("sdef_c").style.display = "none";
    sdFqDraw(em);
    return;
  }
  SD.fpts = null;
  if (em === "lfo1" || em === "lfo2") {
    SD.epts = null;
    $("sdea_c").style.display = "none";
    $("sdef_c").style.display = "none";
    sdLfoDraw(em === "lfo2" ? 2 : 1);
    return;
  }
  $("sdea_c").style.display = em === "amp" ? "" : "none";
  $("sdef_c").style.display = em === "filt" ? "flex" : "none";
  if (em === "amp") {
    const G = sdEnvGeo(SD.ef),
      { tr, p, ls, a, d: dd, r, hold, hd, T, C, mapH, invH } = G;
    $("sdah").classList.toggle("on", p.ahold > 0);
    $("sdah").setAttribute("aria-pressed", p.ahold > 0 ? "true" : "false");
    $("sdah").disabled = ls;
    {
      const on2 = p.loop > 0 && !ls && (p.mach | 0) < 3;
      $("sdltl").style.display = on2 ? "" : "none";
      const lt = $("sdlt");
      if (document.activeElement !== lt) lt.value = (+p.ltime > 0 ? +p.ltime : 1).toFixed(1);
      lt.disabled = !(p.ahold > 0);
    }
    const real = (td) => (td <= a + dd ? td : td <= a + dd + hd ? a + dd + invH(td - a - dd) : td - hd + hold),
      sus = ls ? 1 : (p.asus ?? 0.5),
      pts = [{ k: "a", x: a, y: 1, c: "#5fe0c0" }];
    if (!ls) pts.push({ k: "d", x: a + dd, y: sus, c: "#ffd166" });
    pts.push({ k: "r", x: a + dd + hd + r, y: 0, c: "#ff6b8b" });
    const o = sdEnvPaint(T, 0, 1, (td) => pal(tr, p, real(td)), pts, [0, 0.5, 1]);
    {
      const e = sdLastHit();
      if (e && ctx) {
        const now = ctx.currentTime,
          el = now - e.t,
          heldT = e.p && e.p.hold > 0 && p.loop > 0 && !ls;
        let td = -1;
        if (e.kt != null && now >= e.kt) {
          const q = now - e.kt;
          if (q <= r) td = a + dd + hd + q;
        } else {
          const ee = heldT ? Math.min(el, a + dd + hold) : el;
          if (heldT || el <= a + dd + hold + r + 0.02)
            td = ee <= a + dd ? ee : ee <= a + dd + hold ? a + dd + mapH(ee - a - dd) : ee - hold + hd;
        }
        if (td >= 0) {
          td = Math.min(T, td);
          sdEnvDot(o, td, pal(tr, p, real(td)));
        }
      }
    }
    if (hd > 0 && !ls) {
      o.g2.fillStyle = "rgba(255,255,255,.4)";
      o.g2.font = 11 * o.d + "px sans-serif";
      o.g2.textAlign = "center";
      o.g2.fillText(
        hold >= 1 ? "hold " + hold.toFixed(1) + " s" : "hold " + Math.round(hold * 1000) + " ms",
        o.X(a + dd + hd / 2),
        o.H - 4 * o.d,
      );
      if (hold > C) {
        const bx = o.X(a + dd + C);
        o.g2.save();
        o.g2.setLineDash([3 * o.d, 3 * o.d]);
        o.g2.strokeStyle = "rgba(255,255,255,.35)";
        o.g2.lineWidth = o.d;
        o.g2.beginPath();
        o.g2.moveTo(bx, o.pt);
        o.g2.lineTo(bx, o.H - o.pb);
        o.g2.stroke();
        o.g2.restore();
        o.g2.fillText("⋯ squashed", Math.min(o.W - 40 * o.d, bx + 34 * o.d), o.pt + 10 * o.d);
      }
    }
    $("sdenvt").textContent = ls
      ? "Loop hold is on, so the loop stays at full level. Attack " +
        sdF(a) +
        ", Release " +
        sdF(r) +
        ". Hold sets only the Attack and Release here."
      : "Amp: Attack " +
        sdF(a) +
        " · Decay " +
        sdF(dd) +
        " · Sustain " +
        Math.round(sus * 100) +
        "% · Release " +
        sdF(r) +
        (p.ahold > 0 ? "" : ". Hold Sustain is off, so the sound releases right after the Decay.");
  } else if (em === "filt") sdAmtDraw(KFL);
  else if (em === "menv") {
    const e = $("sdmet");
    if (document.activeElement !== e) e.value = sdPe().met | 0;
    sdAmtDraw(KME);
  }
}
const KFL = {
  a: "fa",
  d: "fd",
  s: "fsus",
  r: "fr",
  m: "famt",
  sl: "sdfam",
  slt: "sdfamt",
  hi: "+8",
  lo: "-8",
  txt: (p, am) => (am >= 0 ? "+" : "") + (am * 8).toFixed(1) + " oct",
  off: (p, am) => Math.abs(am) < 0.02,
  dim: (p) => "Env Amount is 0, so this does nothing yet. Drag the amount handle.",
  hint: (p, a, dd, fs, r, am) =>
    "Filter: Attack " +
    sdF(a) +
    " \u00b7 Decay " +
    sdF(dd) +
    " \u00b7 Sustain " +
    Math.round(fs * 100) +
    "% \u00b7 Release " +
    sdF(r) +
    " \u00b7 Amount " +
    (am >= 0 ? "+" : "") +
    (am * 8).toFixed(1) +
    " octaves" +
    (Math.abs(am) < 0.02
      ? ". Drag the orange handle on the right to sweep the cutoff with each hit."
      : ". Drag the orange handle on the right to change the amount."),
};
const sdMeTxt = (p, am) => {
  const t = p.met | 0;
  return t === 1
    ? (am >= 0 ? "+" : "") + (am * 4).toFixed(1) + " oct"
    : t === 2 || t === 5
      ? (am >= 0 ? "+" : "") + (am * 8).toFixed(1) + " oct"
      : (am >= 0 ? "+" : "") + Math.round(am * 100) + "%";
};
const KME = {
  a: "mea",
  d: "med",
  s: "mes",
  r: "mer",
  m: "mem",
  sl: "sdmem",
  slt: "sdmemt",
  hi: "+1",
  lo: "-1",
  txt: sdMeTxt,
  off: (p, am) => !(p.met | 0) || Math.abs(am) < 0.02,
  dim: (p) =>
    p.met | 0
      ? "Amount is 0, so this does nothing yet. Drag the amount handle."
      : "Target is Off. Choose a Target above to turn Mod Env on.",
  hint: (p, a, dd, fs, r, am) =>
    "Mod Env \u2192 " +
    DST[p.met | 0] +
    ": Attack " +
    sdF(a) +
    " \u00b7 Decay " +
    sdF(dd) +
    " \u00b7 Sustain " +
    Math.round(fs * 100) +
    "% \u00b7 Release " +
    sdF(r) +
    " \u00b7 Amount " +
    sdMeTxt(p, am) +
    (p.met | 0 ? ". Drag the orange handle on the right to change the amount." : ". Pick a Target to use it."),
};
function sdAmtDraw(K) {
  const G = sdFGeo(SD.ef, K),
    { p, a, d: dd, r, T } = G,
    am = +p[K.m] || 0,
    fs = p[K.s] == null ? 0.5 : +p[K.s],
    pos = am >= 0,
    nf = (td) => vcv(a, dd, fs, r, 0, 0, 1, td, 0, false),
    lv = (s) => (pos ? s : 1 - s),
    bl = pos ? 0 : 1,
    pts = [
      { k: "a", x: a, y: lv(1), c: "#5fe0c0" },
      { k: "d", x: a + dd, y: lv(fs), c: "#ffd166" },
      { k: "r", x: a + dd + r, y: bl, c: "#ff6b8b" },
    ],
    oct = K.txt(p, am);
  {
    const o = sdEnvPaint(T, 0, 1, (td) => lv(nf(td)), pts, [0, 0.5, 1], FRW, bl),
      g2 = o.g2,
      d = o.d,
      W = o.W,
      H = o.H,
      pl = 10 * d,
      pr = (10 + FRW) * d,
      gt = o.pt,
      gb = H - o.pb,
      e = sdLastHit();
    if (e && ctx) {
      const el = ctx.currentTime - e.t;
      if (el <= a + dd + r + 0.02) sdEnvDot(o, Math.min(T, el), lv(nf(el)));
    }
    const py = o.Y(pos ? 1 : 0),
      dim = K.off(p, am);
    g2.save();
    g2.setLineDash([4 * d, 4 * d]);
    g2.strokeStyle = "rgba(255,159,67,.7)";
    g2.lineWidth = d;
    g2.beginPath();
    g2.moveTo(pl, py);
    g2.lineTo(W - pr, py);
    g2.stroke();
    g2.setLineDash([]);
    g2.fillStyle = "rgba(255,159,67,.95)";
    g2.font = "bold " + 11 * d + "px sans-serif";
    g2.textAlign = "right";
    g2.fillText(oct, W - pr - 6 * d, pos ? py + 14 * d : py - 5 * d);
    if (dim) {
      g2.fillStyle = "rgba(10,15,18,.55)";
      g2.fillRect(0, 0, W - pr + 4 * d, H);
      g2.fillStyle = "rgba(255,255,255,.75)";
      g2.textAlign = "center";
      g2.fillText(K.dim(p), (pl + W - pr) / 2, H / 2);
    }
    const rx = W - (10 + FRW / 2) * d,
      ry = gt + ((1 - am) / 2) * (gb - gt);
    g2.strokeStyle = "rgba(255,255,255,.12)";
    g2.lineWidth = d;
    g2.beginPath();
    g2.moveTo(W - pr + 8 * d, gt - 4 * d);
    g2.lineTo(W - pr + 8 * d, gb + 4 * d);
    g2.stroke();
    g2.strokeStyle = "rgba(255,255,255,.25)";
    g2.lineWidth = 2 * d;
    g2.beginPath();
    g2.moveTo(rx, gt);
    g2.lineTo(rx, gb);
    g2.stroke();
    g2.lineWidth = d;
    g2.beginPath();
    g2.moveTo(rx - 9 * d, (gt + gb) / 2);
    g2.lineTo(rx + 9 * d, (gt + gb) / 2);
    g2.stroke();
    g2.fillStyle = "rgba(255,255,255,.45)";
    g2.font = 9 * d + "px sans-serif";
    g2.textAlign = "left";
    g2.fillText(K.hi, rx + 7 * d, gt + 8 * d);
    g2.fillText("0", rx + 10 * d, (gt + gb) / 2 + 3 * d);
    g2.fillText(K.lo, rx + 7 * d, gb);
    g2.setLineDash([3 * d, 3 * d]);
    g2.strokeStyle = "rgba(255,159,67,.9)";
    g2.lineWidth = 1.5 * d;
    g2.beginPath();
    g2.moveTo(rx - 16 * d, ry);
    g2.lineTo(rx + 6 * d, ry);
    g2.stroke();
    g2.setLineDash([]);
    g2.beginPath();
    g2.arc(rx, ry, 6 * d, 0, 7);
    g2.fillStyle = "#ff9f43";
    g2.fill();
    g2.strokeStyle = "#0a0f12";
    g2.lineWidth = 2 * d;
    g2.stroke();
    g2.restore();
    SD.epts.push({ k: "m", px: rx / d, py: ry / d });
  }
  {
    const am2 = +p[K.m] || 0;
    if (document.activeElement !== $(K.sl)) $(K.sl).value = am2;
    $(K.slt).textContent = K.txt(p, am2);
  }
  $("sdenvt").textContent = K.hint(p, a, dd, fs, r, am);
}
function sdLfoDraw(n) {
  const p = sdPe(),
    c = $("sdenv"),
    { W, H, d } = sdSize(c),
    g2 = c.getContext("2d"),
    k = (x) => "l" + n + x,
    wv = p[k("w")] | 0,
    sy = p[k("y")] | 0,
    sp = +p[k("s")] || 0,
    bpm = +$("bpm").value || 112,
    per = sy > 0 ? (SYB[sy] * 60) / bpm : 1 / (0.1 + sp * sp * 30),
    hz = 1 / per,
    SL = ["", "2", "3"].map((x) => ({ d: p[k("d" + x)] | 0, a: +p[k("a" + x)] || 0 })),
    act = SL.filter((x) => x.d > 0 && x.a > 0);
  const sv = (id, v) => {
    const e = $(id);
    if (document.activeElement !== e) e.value = v;
  };
  sv("sdlw", wv);
  sv("sdly", sy);
  sv("sdlfs", sp);
  $("sdlsl").style.display = sy > 0 ? "none" : "";
  $("sdlst").textContent = hz.toFixed(2) + " Hz";
  SL.forEach((x, i) => {
    sv("sdld" + (i + 1), x.d);
    sv("sdla" + (i + 1), x.a);
    $("sdlat" + (i + 1)).textContent = Math.round(x.a * 100) + "%";
  });
  const pl = 10 * d,
    pr = 10 * d,
    pt = 10 * d,
    pb = 16 * d,
    T = Math.max(0.25, Math.min(6, per * 3)),
    X = (t) => pl + (t / T) * (W - pl - pr),
    Y = (v) => pt + (1 - (v + 1) / 2) * (H - pt - pb);
  g2.clearRect(0, 0, W, H);
  g2.fillStyle = "#0a0f12";
  g2.fillRect(0, 0, W, H);
  g2.strokeStyle = "rgba(255,255,255,.08)";
  g2.lineWidth = d;
  [-1, 0, 1].forEach((v) => {
    g2.beginPath();
    g2.moveTo(pl, Y(v));
    g2.lineTo(W - pr, Y(v));
    g2.stroke();
  });
  const amp = act.length ? Math.max(...act.map((x) => x.a)) : 1;
  g2.beginPath();
  for (let i = 0; i <= 400; i++) {
    const t = (i / 400) * T,
      v = lfoVal(wv, t / per) * amp;
    i ? g2.lineTo(X(t), Y(v)) : g2.moveTo(X(t), Y(v));
  }
  g2.strokeStyle = act.length ? "#7fd1ff" : "rgba(127,209,255,.35)";
  g2.lineWidth = 2 * d;
  g2.stroke();
  g2.setLineDash([3 * d, 3 * d]);
  g2.strokeStyle = "rgba(255,255,255,.18)";
  g2.lineWidth = d;
  for (let q = 1; q * per < T - 1e-6; q++) {
    g2.beginPath();
    g2.moveTo(X(q * per), pt);
    g2.lineTo(X(q * per), H - pb);
    g2.stroke();
  }
  g2.setLineDash([]);
  g2.fillStyle = "rgba(255,255,255,.55)";
  g2.font = 11 * d + "px sans-serif";
  g2.textAlign = "left";
  g2.fillText(T.toFixed(T < 1 ? 2 : 1) + " s window", pl + 4 * d, H - 4 * d);
  if (!act.length) {
    g2.fillStyle = "rgba(255,255,255,.8)";
    g2.textAlign = "center";
    g2.fillText("LFO " + n + " is off. Pick a Target and raise its Depth.", W / 2, H / 2 - 10 * d);
  }
  $("sdenvt").textContent =
    "LFO " +
    n +
    ": " +
    WAV[wv] +
    ", " +
    (sy > 0 ? SYN[sy] + " (" + hz.toFixed(2) + " Hz at " + Math.round(bpm) + " BPM)" : hz.toFixed(2) + " Hz") +
    ". It restarts with every note." +
    " " +
    SL.map(
      (x, i) => "Target " + (i + 1) + ": " + (x.d > 0 ? DST[x.d] + " " + Math.round(x.a * 100) + "%" : "Off"),
    ).join(", ") +
    "." +
    (act.length ? "" : " Nothing is moving yet.");
}

let SDAN = null;
function sdAn() {
  if (SDAN && SDAN.context === ctx) return;
  SDAN = ctx.createAnalyser();
  SDAN.fftSize = 4096;
  SDAN.smoothingTimeConstant = 0.55;
  const z = ctx.createGain();
  z.gain.value = 0;
  SDAN.connect(z);
  z.connect(ctx.destination);
}
function sdFqDraw(em) {
  eqFix(sdTrk());
  const c = $("sdfq"),
    { W, H, d } = sdSize(c),
    g2 = c.getContext("2d"),
    p = sdPe(),
    pl = 10 * d,
    pr = 10 * d,
    pt = 14 * d,
    pb = 16 * d,
    pw = W - pl - pr,
    ph = H - pt - pb,
    X = (f) => pl + (Math.log10(Math.max(20, Math.min(20000, f)) / 20) / 3) * pw,
    isF = em === "fltr";
  g2.fillStyle = "#0a0f12";
  g2.fillRect(0, 0, W, H);
  g2.lineWidth = d;
  g2.font = 10 * d + "px sans-serif";
  g2.textAlign = "left";
  const M = Math.max(32, Math.floor(pw / 3)),
    fr = new Float32Array(M),
    mg = new Float32Array(M),
    ph0 = new Float32Array(M);
  for (let i = 0; i < M; i++) fr[i] = 20 * Math.pow(1000, i / (M - 1));
  g2.fillStyle = "rgba(255,255,255,.55)";
  [100, 1000, 10000].forEach((f) => {
    const x = X(f);
    g2.strokeStyle = "rgba(255,255,255,.18)";
    g2.beginPath();
    g2.moveTo(x, pt);
    g2.lineTo(x, pt + ph);
    g2.stroke();
    g2.fillText(f >= 1000 ? f / 1000 + "k" : f, x + 3 * d, H - 4 * d);
  });
  g2.fillStyle = "rgba(95,224,192,.7)";
  g2.textAlign = "right";
  g2.fillText("Green: live spectrum of this track", W - pr - 4 * d, 11 * d);
  g2.textAlign = "left";
  if (SDAN && SDAN.context === ctx) {
    const A = SDAN,
      nb = A.frequencyBinCount;
    if (!SD.lf || SD.lf.length !== nb) SD.lf = new Float32Array(nb);
    A.getFloatFrequencyData(SD.lf);
    const sr = ctx.sampleRate,
      rr = Math.pow(1000, 1 / (M - 1)),
      sq = Math.sqrt(rr);
    let any = false;
    g2.beginPath();
    for (let i = 0; i < M; i++) {
      const f = 20 * Math.pow(1000, i / (M - 1)),
        lo = (f / sq / sr) * 2 * nb,
        hi = ((f * sq) / sr) * 2 * nb;
      let v = -140;
      if (hi - lo < 1) {
        const c = Math.min(nb - 2, (lo + hi) / 2),
          k = Math.floor(c),
          q2 = c - k;
        v = SD.lf[k] * (1 - q2) + SD.lf[k + 1] * q2;
      } else {
        for (let k = Math.ceil(lo); k <= Math.floor(hi) && k < nb; k++) if (SD.lf[k] > v) v = SD.lf[k];
      }
      if (!isFinite(v)) v = -140;
      if (v > -85) any = true;
      const x = pl + (i / (M - 1)) * pw,
        y = pt + ph - Math.max(0, Math.min(1, (v + 90) / 70)) * ph * 0.92;
      i ? g2.lineTo(x, y) : g2.moveTo(x, y);
    }
    if (any) {
      g2.strokeStyle = "rgba(95,224,192,.9)";
      g2.lineWidth = 1.5 * d;
      g2.stroke();
      g2.lineTo(pl + pw, pt + ph);
      g2.lineTo(pl, pt + ph);
      g2.closePath();
      g2.fillStyle = "rgba(95,224,192,.2)";
      g2.fill();
      g2.lineWidth = d;
    } else g2.beginPath();
  }
  SD.fpts = [];
  if (isF) {
    if (!SD.fa) SD.fa = new OfflineAudioContext(1, 1, 44100).createBiquadFilter();
    const FA2 = SD.fa,
      tp = Math.max(0, Math.min(2, p.ftype | 0)),
      sl = p.fslope > 0 ? 2 : 1,
      res = +p.res || 0,
      cut = p.cut == null ? 1 : +p.cut,
      am = +p.famt || 0,
      f0 = Math.min(20000, 20 * Math.pow(1000, cut)),
      q = sl > 1 ? Math.sqrt(0.5 + res * 14) : 0.5 + res * 14,
      Y = (db) => pt + ((24 - Math.max(-48, Math.min(24, db))) / 72) * ph;
    FA2.type = ["lowpass", "highpass", "bandpass"][tp];
    const curve = (f, fill) => {
      FA2.frequency.value = f;
      FA2.Q.value = q;
      FA2.getFrequencyResponse(fr, mg, ph0);
      g2.beginPath();
      for (let i = 0; i < M; i++) {
        const x = pl + (i / (M - 1)) * pw,
          y = Y(sl * 20 * Math.log10(Math.max(mg[i], 1e-5)));
        i ? g2.lineTo(x, y) : g2.moveTo(x, y);
      }
      g2.stroke();
      if (fill) {
        g2.lineTo(pl + pw, pt + ph);
        g2.lineTo(pl, pt + ph);
        g2.closePath();
        g2.fillStyle = "rgba(255,209,102,.16)";
        g2.fill();
      }
    };
    g2.strokeStyle = "rgba(255,255,255,.14)";
    g2.setLineDash([3 * d, 4 * d]);
    g2.beginPath();
    g2.moveTo(pl, Y(0));
    g2.lineTo(pl + pw, Y(0));
    g2.stroke();
    g2.setLineDash([]);
    if (Math.abs(am) > 0.02) {
      const f1 = Math.max(20, Math.min(20000, f0 * Math.pow(2, am * 8)));
      g2.fillStyle = "rgba(255,159,67,.1)";
      g2.fillRect(Math.min(X(f0), X(f1)), pt, Math.abs(X(f1) - X(f0)), ph);
      g2.setLineDash([6 * d, 4 * d]);
      g2.strokeStyle = "rgba(255,159,67,.85)";
      g2.lineWidth = 1.5 * d;
      curve(f1, false);
      g2.setLineDash([]);
    }
    g2.lineWidth = 2.5 * d;
    g2.strokeStyle = "#ffd166";
    curve(f0, true);
    const hx = Math.max(pl, Math.min(pl + pw, X(f0))),
      hy = pt + (1 - res) * ph;
    g2.strokeStyle = "rgba(255,209,102,.35)";
    g2.lineWidth = d;
    g2.beginPath();
    g2.moveTo(hx, pt);
    g2.lineTo(hx, pt + ph);
    g2.stroke();
    g2.beginPath();
    g2.arc(hx, hy, 10 * d, 0, 6.2832);
    g2.fillStyle = "#ffd166";
    g2.fill();
    g2.strokeStyle = "#10171b";
    g2.lineWidth = 2 * d;
    g2.stroke();
    SD.fpts.push({ k: "c", px: hx / d, py: hy / d });
    g2.fillStyle = "#ffd166";
    g2.font = 11 * d + "px sans-serif";
    g2.fillText(
      ["Low pass", "High pass", "Band pass"][tp] +
        (sl > 1 ? " 24 dB" : " 12 dB") +
        "  " +
        (f0 >= 1000 ? (f0 / 1000).toFixed(2) + " kHz" : Math.round(f0) + " Hz") +
        "  Resonance " +
        Math.round(res * 100) +
        "%",
      pl + 4 * d,
      11 * d,
    );
    $("sdft").textContent = "Type: " + ["LP", "HP", "BP"][tp];
    $("sdfsl").textContent = "Slope: " + (sl > 1 ? "24" : "12") + " dB";
    if (document.activeElement !== $("sdfc")) $("sdfc").value = cut;
    if (document.activeElement !== $("sdfrs")) $("sdfrs").value = res;
    $("sdfct").textContent = f0 >= 1000 ? (f0 / 1000).toFixed(1) + " kHz" : Math.round(f0) + " Hz";
    $("sdfrt").textContent = Math.round(res * 100) + "%";
    $("sdenvt").textContent =
      "Filter: drag the yellow dot left or right for Cutoff and up or down for Resonance. " +
      (Math.abs(am) > 0.02 ? "The dashed curve shows where the Filter Env sweeps the cutoff to. " : "") +
      "The green shape is a live spectrum of what this track is playing, so it only moves while a sound plays (press Play Sample or play the pattern).";
  } else {
    if (!SD.qf) {
      const oc = new OfflineAudioContext(1, 1, 44100);
      SD.qf = [0, 1, 2, 3].map(() => oc.createBiquadFilter());
    }
    const eon = p.eqon > 0,
      db = new Float32Array(M),
      Y = (g) => pt + ((18 - Math.max(-18, Math.min(18, g))) / 36) * ph;
    for (let n = 0; n < 4; n++) {
      const f = SD.qf[n];
      f.type = n !== 1 && p["e" + (n + 1) + "t"] > 0 ? (n === 0 ? "lowshelf" : "highshelf") : "peaking";
      f.frequency.value = p["e" + (n + 1) + "f"];
      f.gain.value = p["e" + (n + 1) + "g"];
      f.Q.value = p["e" + (n + 1) + "q"];
      f.getFrequencyResponse(fr, mg, ph0);
      for (let i = 0; i < M; i++) db[i] += 20 * Math.log10(Math.max(mg[i], 1e-5));
    }
    g2.fillStyle = "rgba(255,255,255,.55)";
    [12, 0, -12].forEach((v) => {
      g2.setLineDash(v ? [3 * d, 4 * d] : []);
      g2.strokeStyle = v ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.3)";
      g2.beginPath();
      g2.moveTo(pl, Y(v));
      g2.lineTo(pl + pw, Y(v));
      g2.stroke();
      g2.textAlign = "right";
      g2.fillText((v > 0 ? "+" : "") + v + " dB", pl + pw - 4 * d, Y(v) - 3 * d);
      g2.textAlign = "left";
    });
    g2.setLineDash([]);
    g2.beginPath();
    for (let i = 0; i < M; i++) {
      const x = pl + (i / (M - 1)) * pw,
        y = Y(db[i]);
      i ? g2.lineTo(x, y) : g2.moveTo(x, y);
    }
    g2.strokeStyle = eon ? "#7fd1ff" : "rgba(170,185,195,.55)";
    g2.lineWidth = 2.5 * d;
    g2.stroke();
    g2.lineTo(pl + pw, Y(0));
    g2.lineTo(pl, Y(0));
    g2.closePath();
    g2.fillStyle = eon ? "rgba(127,209,255,.16)" : "rgba(170,185,195,.08)";
    g2.fill();
    for (let n = 1; n <= 4; n++) {
      const K = EQK[n - 1],
        cx = Math.max(pl, Math.min(pl + pw, X(p["e" + K + "f"]))),
        cy = Y(p["e" + K + "g"]),
        sel = S.eqb === n;
      SD.fpts.push({ k: n, px: cx / d, py: cy / d });
      g2.beginPath();
      g2.arc(cx, cy, (sel ? 11 : 9) * d, 0, 6.2832);
      g2.fillStyle = sel ? "#fff" : eon ? "#7fd1ff" : "#8a98a2";
      g2.fill();
      g2.strokeStyle = "#10171b";
      g2.lineWidth = 2 * d;
      g2.stroke();
      g2.fillStyle = "#10171b";
      g2.font = "bold " + 11 * d + "px sans-serif";
      g2.textAlign = "center";
      g2.fillText(n, cx, cy + 4 * d);
    }
    const n = S.eqb || 1,
      K = EQK[n - 1],
      shb = n === 1 || n === 4,
      f = p["e" + K + "f"],
      sh = shb && p["e" + K + "t"] > 0;
    g2.textAlign = "left";
    g2.font = 11 * d + "px sans-serif";
    g2.fillStyle = eon ? "#7fd1ff" : "#8a98a2";
    g2.fillText(
      (eon ? "" : "EQ off  ") +
        "Band " +
        n +
        (sh ? " shelf" : "") +
        "  " +
        (f >= 1000 ? (f / 1000).toFixed(2) + " kHz" : Math.round(f) + " Hz") +
        "  " +
        (p["e" + K + "g"] > 0 ? "+" : "") +
        p["e" + K + "g"] +
        " dB  Q " +
        p["e" + K + "q"],
      pl + 4 * d,
      11 * d,
    );
    const on = $("sdeqon");
    on.textContent = eon ? "EQ On" : "EQ Off";
    on.classList.toggle("on", eon);
    on.setAttribute("aria-pressed", eon ? "true" : "false");
    [1, 2, 3, 4].forEach((k) => {
      const b = $("sdeq" + k);
      b.classList.toggle("on", k === n);
      b.setAttribute("aria-pressed", k === n ? "true" : "false");
    });
    const sb = $("sdeqs");
    sb.style.display = shb ? "" : "none";
    sb.textContent = sh ? "Shelf" : "Bell";
    sb.classList.toggle("on", sh);
    sb.setAttribute("aria-pressed", sh ? "true" : "false");
    const qs = $("sdeqq");
    if (document.activeElement !== qs) qs.value = p["e" + K + "q"];
    $("sdeqqt").textContent = (+p["e" + K + "q"]).toFixed(1);
    $("sdenvt").textContent =
      "EQ: drag a dot for its frequency and gain. Scroll the wheel over the graph, or use the Q slider, to change its width. This is the same EQ as the FX page. The green shape is a live spectrum of what this track is playing, so it only moves while a sound plays (press Play Sample or play the pattern).";
  }
}
(function () {
  const cv = $("sdenv");
  let drag = null;
  const pos = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  cv.addEventListener("pointerdown", (e) => {
    if (!SD.epts) return;
    const q = pos(e),
      th = e.pointerType === "touch" ? 26 : 14;
    let best = null,
      bd = 1e9;
    SD.epts.forEach((o) => {
      const dd = Math.hypot(o.px - q.x, o.py - q.y);
      if (dd < th && dd < bd) {
        bd = dd;
        best = o;
      }
    });
    if (!best) return;
    const G = SD.em === "amp" ? sdEnvGeo(null) : sdFGeo(null, SD.em === "menv" ? KME : KFL);
    SD.ef = { hd: G.hd, T: G.T };
    drag = { k: best.k, a: G.a, d: G.d, m: SD.em };
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag || !SD.ef) return;
    const q = pos(e),
      p = sdTrk().p,
      T = SD.ef.T,
      hd = SD.ef.hd,
      pl = 10,
      pr = drag.m === "filt" || drag.m === "menv" ? 10 + FRW : 10,
      pt = 10,
      pb = 16,
      t = Math.max(0, (q.x - pl) / (q.w - pl - pr)) * T;
    if (drag.m === "amp") {
      if (drag.k === "a") p.aa = +Math.min(1, sdInv(t)).toFixed(3);
      else if (drag.k === "d") {
        const tt = Math.max(0, t - drag.a);
        p.ad = +Math.min(1, sdInv(tt)).toFixed(3);
        p.asus = +Math.max(0, Math.min(1, 1 - (q.y - pt) / (q.h - pt - pb))).toFixed(2);
      } else {
        const tt = Math.max(0, t - (drag.a + drag.d + hd));
        p.ar = +Math.min(1.42, sdInv(tt)).toFixed(3);
      }
    } else {
      const K = drag.m === "menv" ? KME : KFL;
      if (drag.k === "m") {
        let v = Math.max(-1, Math.min(1, 1 - ((q.y - pt) / (q.h - pt - pb)) * 2));
        if (Math.abs(v) < 0.03) v = 0;
        p[K.m] = +v.toFixed(2);
      } else if (drag.k === "a") p[K.a] = +Math.min(1, sdInv(t)).toFixed(3);
      else if (drag.k === "d") {
        p[K.d] = +Math.min(1, sdInv(Math.max(0, t - drag.a))).toFixed(3);
        const l = Math.max(0, Math.min(1, 1 - (q.y - pt) / (q.h - pt - pb)));
        p[K.s] = +(p[K.m] >= 0 ? l : 1 - l).toFixed(2);
      } else p[K.r] = +Math.min(1.42, sdInv(Math.max(0, t - (drag.a + drag.d)))).toFixed(3);
    }
    (
      (({
        amp: { a: ["aa"], d: ["ad", "asus"], r: ["ar"] },
        filt: { m: ["famt"], a: ["fa"], d: ["fd", "fsus"], r: ["fr"] },
        menv: { m: ["mem"], a: ["mea"], d: ["med", "mes"], r: ["mer"] },
      })[drag.m] || {})[drag.k] || []
    ).forEach((k) => sdRec(k, p[k]));
  });
  const end = () => {
    if (drag) {
      drag = null;
      SD.ef = null;
      queueSave();
      paint();
    }
  };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
  const tu = (v) => {
    const p = sdTrk().p;
    p.tune = Math.max(-24, Math.min(24, Math.round(v)));
    sdRec("tune", p.tune);
    queueSave();
    paint();
  };
  $("sdtm").onclick = () => tu((sdTrk().p.tune | 0) - 1);
  $("sdtp").onclick = () => tu((sdTrk().p.tune | 0) + 1);
  $("sdtn").onchange = () => {
    const v = parseFloat($("sdtn").value);
    if (isFinite(v)) tu(v);
  };
  $("sdtn").onkeydown = (e) => {
    if (e.key === "Enter") $("sdtn").blur();
  };
  const tg = (m) => {
    SD.em = SD.em === m ? "" : m;
    try {
      localStorage.setItem("digibox.sdenv", SD.em);
    } catch (_) {}
  };
  $("sdea").onclick = () => tg("amp");
  $("sdef").onclick = () => tg("filt");
  (function () {
    const lab = $("sdltl"),
      inp = $("sdlt");
    let st = null;
    const down = (e) => {
      if (inp.disabled) return;
      st = {
        y: e.clientY,
        v: +sdTrk().p.ltime > 0 ? +sdTrk().p.ltime : 1,
        mv: false,
        id: e.pointerId,
        t: e.currentTarget,
      };
    };
    const move = (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dy = st.y - e.clientY;
      if (!st.mv && Math.abs(dy) < 5) return;
      if (!st.mv) {
        st.mv = true;
        try {
          st.t.setPointerCapture(st.id);
        } catch (_) {}
        try {
          inp.blur();
        } catch (_) {}
      }
      e.preventDefault();
      const stp = Math.round(dy / (e.shiftKey ? 12 : 4)),
        v = Math.max(0.1, Math.min(16, Math.round((st.v + stp * 0.1) * 10) / 10));
      sdTrk().p.ltime = v;
      sdRec("ltime", v);
      inp.value = v.toFixed(1);
    };
    const up = (e) => {
      if (!st || e.pointerId !== st.id) return;
      const mv = st.mv;
      st = null;
      if (mv) {
        e.preventDefault();
        queueSave();
        paint();
      }
    };
    [lab, inp].forEach((el) => {
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });
    lab.title = "Drag up or down to change the Loop time, or tap the box to type it. Hold Shift to go finer.";
    inp.title = lab.title;
  })();
  $("sdlt").onchange = () => {
    const v = parseFloat($("sdlt").value);
    if (isFinite(v)) {
      sdTrk().p.ltime = Math.max(0.1, Math.min(16, Math.round(v * 10) / 10));
      sdRec("ltime", sdTrk().p.ltime);
      queueSave();
      paint();
    }
  };
  $("sdah").onclick = () => {
    const p = sdTrk().p;
    p.ahold = p.ahold > 0 ? 0 : 1;
    queueSave();
    paint();
  };
  $("sdenvr").onclick = () => {
    const p = sdTrk().p,
      b = smpPar(sdTrk().buf);
    ["aa", "ad", "asus", "ahold", "ar"].forEach((k) => (p[k] = b[k]));
    queueSave();
    paint();
  };
  $("sdft").onclick = () => {
    const p = sdTrk().p;
    p.ftype = ((p.ftype | 0) + 1) % 3;
    sdRec1("ftype", p.ftype);
    queueSave();
    paint();
  };
  $("sdfc").oninput = () => {
    sdTrk().p.cut = +$("sdfc").value;
    sdRec("cut", sdTrk().p.cut);
  };
  $("sdfc").onchange = () => {
    queueSave();
    paint();
  };
  $("sdfrs").oninput = () => {
    sdTrk().p.res = +$("sdfrs").value;
    sdRec("res", sdTrk().p.res);
  };
  $("sdfrs").onchange = () => {
    queueSave();
    paint();
  };
  $("sdfam").oninput = () => {
    sdTrk().p.famt = +$("sdfam").value;
    sdRec("famt", sdTrk().p.famt);
  };
  $("sdfam").onchange = () => {
    queueSave();
    paint();
  };
  $("sdfre").onclick = () => {
    const p = sdTrk().p;
    p.fa = DEF.fa;
    p.fd = DEF.fd;
    p.fsus = DEF.fsus;
    p.fr = DEF.fr;
    p.famt = DEF.famt;
    queueSave();
    paint();
  };
})();

(function () {
  const cv = $("sdfq");
  let drag = null;
  const pos = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  const near = (q, th) => {
    let best = null,
      bd = 1e9;
    (SD.fpts || []).forEach((o) => {
      const dd = Math.hypot(o.px - q.x, o.py - q.y);
      if (dd < th && dd < bd) {
        bd = dd;
        best = o;
      }
    });
    return best;
  };
  cv.addEventListener("pointerdown", (e) => {
    if (!SD.fpts) return;
    const b = near(pos(e), e.pointerType === "touch" ? 30 : 16);
    if (!b) return;
    if (SD.em === "eq") S.eqb = +b.k;
    drag = { k: b.k, m: SD.em };
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
    sdEnvDraw();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const q = pos(e),
      p = sdTrk().p,
      pl = 10,
      pt = 14,
      pw = q.w - 20,
      ph = q.h - 30,
      fx = Math.max(0, Math.min(1, (q.x - pl) / pw)),
      fy = Math.max(0, Math.min(1, (q.y - pt) / ph));
    if (drag.m === "fltr") {
      p.cut = +fx.toFixed(3);
      p.res = +(1 - fy).toFixed(2);
      sdRec("cut", p.cut);
      sdRec("res", p.res);
    } else {
      const n = EQK[drag.k - 1];
      p["e" + n + "f"] = Math.round(20 * Math.pow(1000, fx));
      p["e" + n + "g"] = +Math.max(-18, Math.min(18, 18 - fy * 36)).toFixed(1);
      sdRec("e" + n + "f", p["e" + n + "f"]);
      sdRec("e" + n + "g", p["e" + n + "g"]);
    }
    sdEnvDraw();
  });
  const end = () => {
    if (drag) {
      drag = null;
      queueSave();
      paint();
    }
  };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
  cv.addEventListener(
    "wheel",
    (e) => {
      if (SD.em !== "eq") return;
      e.preventDefault();
      const b = near(pos(e), 30),
        n = b ? +b.k : S.eqb || 1,
        p = sdTrk().p;
      S.eqb = n;
      const K = EQK[n - 1];
      p["e" + K + "q"] = +Math.max(0.3, Math.min(8, p["e" + K + "q"] * Math.exp(-e.deltaY * 0.003))).toFixed(2);
      sdRec("e" + K + "q", p["e" + K + "q"]);
      sdEnvDraw();
      queueSave();
    },
    { passive: false },
  );
  $("sdfb").onclick = () => {
    SD.em = SD.em === "fltr" ? "" : "fltr";
    try {
      localStorage.setItem("digibox.sdenv", SD.em);
    } catch (_) {}
    paint();
  };
  $("sdqb").onclick = () => {
    SD.em = SD.em === "eq" ? "" : "eq";
    try {
      localStorage.setItem("digibox.sdenv", SD.em);
    } catch (_) {}
    paint();
  };
  $("sdfsl").onclick = () => {
    const p = sdTrk().p;
    p.fslope = p.fslope > 0 ? 0 : 1;
    sdRec1("fslope", p.fslope);
    queueSave();
    paint();
  };
  $("sdeqon").onclick = () => {
    const p = sdTrk().p;
    p.eqon = p.eqon > 0 ? 0 : 1;
    queueSave();
    paint();
  };
  [1, 2, 3, 4].forEach(
    (k) =>
      ($("sdeq" + k).onclick = () => {
        S.eqb = k;
        paint();
      }),
  );
  $("sdeqs").onclick = () => {
    const n = S.eqb || 1;
    if (n !== 1 && n !== 4) return;
    const p = sdTrk().p,
      K = "e" + EQK[n - 1] + "t";
    p[K] = p[K] > 0 ? 0 : 1;
    sdRec1(K, p[K]);
    queueSave();
    paint();
  };
  $("sdeqq").oninput = () => {
    const n = EQK[(S.eqb || 1) - 1],
      p = sdTrk().p;
    p["e" + n + "q"] = +$("sdeqq").value;
    sdRec("e" + n + "q", p["e" + n + "q"]);
    sdEnvDraw();
  };
  $("sdeqq").onchange = () => {
    queueSave();
    paint();
  };
  $("sdeqr").onclick = () => {
    const p = sdTrk().p;
    ["e1f", "e1g", "e1q", "e1t", "e2f", "e2g", "e2q", "e3f", "e3g", "e3q", "e3t", "e4f", "e4g", "e4q"].forEach(
      (k) => (p[k] = DEF[k]),
    );
    queueSave();
    paint();
  };
})();

$("sdwarp").onclick = sdWarpToggle;
$("sdbars").onchange = () => {
  sdTrk().p.wbars = +$("sdbars").value;
  queueSave();
  paint();
};
$("sdnear").onclick = () => {
  sdTrk().p.wbars = sdNear();
  queueSave();
  paint();
};
$("sdbtn").onclick = sdOpen;
$("octd").onclick = () => octSet(-1);
$("octu").onclick = () => octSet(1);
octUI();
