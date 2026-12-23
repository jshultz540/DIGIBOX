/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 14-sample-editor.js: Sample editor: waveform, markers, zoom. */
/* Samples menu on the track page */

/* ---- Sample editor: big waveform for the selected track, trim, loop, zoom ---- */
const SD = {
  a: 0,
  b: 1,
  snap: true,
  drag: null,
  ptr: new Map(),
  pin: null,
  cache: null,
  ocache: null,
  raf: 0,
  open: false,
  ti: -1,
  min: 0.01,
};
const sdOk = (tr) => !!tr.buf && ((tr.p.mach | 0) < 3 || (tr.p.mach | 0) === 3);
const sdWarp = () => (sdTrk().p.mach | 0) === 2,
  sdRv = () => false;
const WBL = [0.25, 0.5, 1, 2, 4, 8, 16];
const sdTrk = () => S.tracks[SD.ti];
/* what the editor shows: the track settings, plus the recorded automation of the step that is playing */
function sdPe() {
  const tr = sdTrk(),
    p = tr.p;
  if (!S.playing || S.ed !== null) return p;
  let i = null;
  try {
    i = curIdx(tr);
  } catch (_) {}
  const lk = i != null && tr.steps[i] ? tr.steps[i].lk : null;
  if (!lk) return p;
  for (const k in lk) return { ...p, ...lk };
  return p;
}

function sdGet() {
  const p = sdPe();
  if ((p.mach | 0) === 2 || (p.mach | 0) === 3) {
    const [ta, tb] = trimR(p);
    return { s: ta, e: tb, ls: 0, le: 1, lp: (p.mach | 0) === 2 && p.loop > 0, w: true };
  }
  let s = Math.max(0, Math.min(0.99, +p.start || 0)),
    e = Math.min(1, p.end == null ? 1 : +p.end);
  if (e < s + SD.min) e = Math.min(1, s + SD.min);
  let ls = Math.max(0, Math.min(0.99, +p.lstart || 0)),
    le = Math.min(1, p.lend == null ? 1 : +p.lend);
  if (le < ls + SD.min) le = Math.min(1, ls + SD.min);
  return { s, e, ls, le, lp: p.loop > 0 };
}
const sdRec = (k, v) => {
  try {
    recW(k, v);
    S.lastK = k;
  } catch (_) {}
};
const sdRec1 = (k, v) => {
  sdRec(k, v);
  S.recK = null;
};
function sdSet(k, f, snap) {
  sdSet0(k, f, snap);
  const g = sdGet(),
    p = sdTrk().p,
    K = g.w ? { s: "tstart", e: "tend" }[k] : { s: "start", e: "end", ls: "lstart", le: "lend" }[k];
  if (K) sdRec(K, p[K]);
}
function sdSet0(k, f, snap) {
  const p = sdTrk().p,
    g = sdGet();
  f = Math.max(0, Math.min(1, f));
  if (snap && SD.snap) f = sdSnapZ(f);
  if (g.w) {
    if (k === "s") p.tstart = +Math.max(0, Math.min(f, g.e - SD.min, 0.99)).toFixed(5);
    else if (k === "e") p.tend = +Math.min(1, Math.max(f, g.s + SD.min)).toFixed(5);
    return;
  }
  if (k === "s") p.start = +Math.max(0, Math.min(f, g.e - SD.min, 0.99)).toFixed(5);
  else if (k === "e") p.end = +Math.min(1, Math.max(f, g.s + SD.min)).toFixed(5);
  else if (k === "ls") p.lstart = +Math.max(0, Math.min(f, g.le - SD.min, 0.99)).toFixed(5);
  else p.lend = +Math.min(1, Math.max(f, g.ls + SD.min)).toFixed(5);
  if (k === "ls" || k === "le") lpLive(sdTrk());
}
function sdSnapZ(f) {
  const tr = sdTrk(),
    b = tr.buf,
    N = b.length,
    rv = sdRv(),
    c0 = b.getChannelData(0),
    c1 = b.numberOfChannels > 1 ? b.getChannelData(1) : c0,
    val = (i) => {
      const j = rv ? N - 1 - i : i;
      return (c0[j] + c1[j]) * 0.5;
    },
    i0 = Math.round(f * N),
    w = Math.round(b.sampleRate * 0.006);
  let best = -1;
  for (let d = 0; d <= w && best < 0; d++) {
    for (const i of d ? [i0 - d, i0 + d] : [i0]) {
      if (i < 1 || i >= N) continue;
      const a = val(i - 1),
        c = val(i);
      if (a === 0 || a < 0 !== c < 0) {
        best = i;
        break;
      }
    }
  }
  return best < 0 ? f : best / N;
}
function sdFmt(t) {
  return t >= 1 ? t.toFixed(2) + " s" : Math.round(t * 1000) + " ms";
}
function sdSpan(a, b) {
  const N = sdTrk().buf.length,
    mn = Math.min(1, 48 / N);
  let s = b - a;
  if (s < mn) {
    const c = (a + b) / 2;
    a = c - mn / 2;
    b = c + mn / 2;
  }
  if (a < 0) {
    b -= a;
    a = 0;
  }
  if (b > 1) {
    a -= b - 1;
    b = 1;
  }
  SD.a = Math.max(0, a);
  SD.b = Math.min(1, b);
}
function sdZoom(f, cx) {
  const s = SD.b - SD.a,
    ns = Math.max(0, Math.min(1, s * f));
  if (cx == null) cx = (SD.a + SD.b) / 2;
  const a = cx - ((cx - SD.a) * ns) / s;
  sdSpan(a, a + ns);
}
function sdFit(kind) {
  const g = sdGet();
  let a = 0,
    b = 1;
  if (kind === "sel") {
    a = g.s;
    b = g.e;
  } else if (kind === "loop") {
    a = g.ls;
    b = g.le;
  }
  if (kind !== "all") {
    const m = Math.max(0.002, (b - a) * 0.04);
    a = Math.max(0, a - m);
    b = Math.min(1, b + m);
  }
  sdSpan(a, b);
}
function sdPeaks(W, H, rv, a, b, thick) {
  const tr = sdTrk(),
    buf = tr.buf,
    N = buf.length,
    c0 = buf.getChannelData(0),
    c1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : c0,
    cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#ff7a59";
  for (let x = 0; x < W; x++) {
    const s = Math.floor((a + (x / W) * (b - a)) * N),
      e = Math.max(s + 1, Math.floor((a + ((x + 1) / W) * (b - a)) * N)),
      st = Math.max(1, Math.floor((e - s) / 64));
    let mn = 0,
      mx = 0;
    for (let i = s; i < e && i < N; i += st) {
      const j = rv ? N - 1 - i : i,
        v = (c0[j] + c1[j]) * 0.5;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    const y1 = H / 2 - ((Math.min(1, mx) * H) / 2) * 0.92,
      y2 = H / 2 - ((Math.max(-1, mn) * H) / 2) * 0.92;
    g.fillRect(x, y1, 1, Math.max(thick || 1, y2 - y1));
  }
  return cv;
}
function sdSize(c) {
  const r = c.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1),
    W = Math.max(100, Math.round(r.width * d)),
    H = Math.max(40, Math.round(r.height * d));
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  return { W, H, d };
}
function sdHandles(W) {
  const g = sdGet(),
    X = (f) => ((f - SD.a) / (SD.b - SD.a)) * W,
    h = [
      { k: "s", f: g.s, c: "#5fe0c0" },
      { k: "e", f: g.e, c: "#ff9f43" },
    ];
  if (g.lp && !g.w) h.push({ k: "ls", f: g.ls, c: "#ffd166" }, { k: "le", f: g.le, c: "#ffd166" });
  h.forEach((o) => (o.x = X(o.f)));
  return h;
}
function sdDraw() {
  const tr = sdTrk(),
    c = $("sdcv"),
    { W, H, d } = sdSize(c),
    g2 = c.getContext("2d"),
    buf = tr.buf,
    D = buf.duration,
    rv = sdRv(),
    g = sdGet(),
    X = (f) => ((f - SD.a) / (SD.b - SD.a)) * W,
    RH = 22 * d;
  g2.fillStyle = "#0a0f12";
  g2.fillRect(0, 0, W, H);
  const key = W + "|" + H + "|" + rv + "|" + SD.a + "|" + SD.b;
  if (!SD.cache || SD.cache.key !== key || SD.cache.buf !== buf)
    SD.cache = { key, buf, cv: sdPeaks(W, H, rv, SD.a, SD.b, 1) };
  g2.drawImage(SD.cache.cv, 0, 0);
  g2.fillStyle = "rgba(255,255,255,.08)";
  g2.fillRect(0, H / 2, W, 1);
  g2.fillStyle = "rgba(0,0,0,.6)";
  g2.fillRect(0, 0, Math.max(0, X(g.s)), H);
  g2.fillRect(Math.min(W, X(g.e)), 0, W, H);
  if (g.lp && !g.w) {
    const x1 = X(g.ls),
      x2 = X(g.le);
    g2.fillStyle = "rgba(255,209,102,.15)";
    g2.fillRect(x1, 0, x2 - x1, H);
  } else if (g.lp && g.w) {
    const x1 = X(g.s),
      x2 = X(g.e);
    g2.fillStyle = "rgba(255,209,102,.12)";
    g2.fillRect(x1, 0, x2 - x1, H);
  }
  // ruler
  g2.fillStyle = "rgba(0,0,0,.45)";
  g2.fillRect(0, 0, W, RH);
  const span = (SD.b - SD.a) * D,
    want = Math.max(2, W / (110 * d)),
    raw = span / want,
    pw = Math.pow(10, Math.floor(Math.log10(raw))),
    st = [1, 2, 5, 10].map((m) => m * pw).find((v) => v >= raw) || raw;
  g2.font = 11 * d + "px sans-serif";
  g2.textBaseline = "middle";
  g2.fillStyle = "#9fb0b8";
  g2.strokeStyle = "rgba(159,176,184,.5)";
  g2.lineWidth = 1;
  for (let t = Math.ceil((SD.a * D) / st) * st; t <= SD.b * D + 1e-9; t += st) {
    const x = Math.round(X(t / D)) + 0.5;
    g2.beginPath();
    g2.moveTo(x, RH - 6 * d);
    g2.lineTo(x, RH);
    g2.stroke();
    g2.fillText(sdFmt(t), x + 3 * d, RH / 2 - 1 * d);
  }
  // handles
  sdHandles(W).forEach((o) => {
    if (o.x < -10 || o.x > W + 10) return;
    g2.fillStyle = o.c;
    g2.strokeStyle = o.c;
    g2.lineWidth = 2 * d;
    if (o.k === "ls" || o.k === "le") {
      g2.setLineDash([5 * d, 4 * d]);
    }
    g2.beginPath();
    g2.moveTo(o.x, RH);
    g2.lineTo(o.x, H);
    g2.stroke();
    g2.setLineDash([]);
    const gy = o.k === "ls" || o.k === "le" ? H - 14 * d : RH + 12 * d;
    const gx = Math.max(10 * d, Math.min(W - 10 * d, o.x));
    g2.beginPath();
    g2.arc(gx, gy, 8 * d, 0, 7);
    g2.fill();
    g2.fillStyle = "#10171b";
    g2.font = "bold " + 10 * d + "px sans-serif";
    g2.textAlign = "center";
    g2.fillText({ s: "S", e: "E", ls: "L", le: "L" }[o.k], gx, gy + 0.5 * d);
    g2.textAlign = "left";
  });
  // chop slice markers
  try {
    if ((tr.p.mach | 0) === 3) {
      const CU = cutsOf(tr, sdPe());
      if (CU && CU.length > 1) {
        g2.save();
        g2.setLineDash([3 * d, 4 * d]);
        g2.lineWidth = d;
        g2.strokeStyle = "rgba(255,255,255,.55)";
        g2.fillStyle = "rgba(255,255,255,.8)";
        g2.font = "bold " + 10 * d + "px sans-serif";
        g2.textAlign = "left";
        for (let i = 0; i < CU.length - 1; i++) {
          const x = X(CU[i]);
          if (i > 0 && x >= 0 && x <= W) {
            g2.beginPath();
            g2.moveTo(x, RH);
            g2.lineTo(x, H);
            g2.stroke();
          }
          const xm = Math.max(2 * d, x) + 3 * d;
          if (xm < W && X(CU[i + 1]) > 0 && CU.length <= 33) g2.fillText(i + 1, xm, H - 8 * d);
        }
        g2.restore();
      }
    }
  } catch (_) {}
  try {
    if (ctx && PH.length && (tr.p.mach | 0) !== 3) {
      const now = ctx.currentTime,
        k = Math.pow(2, (sdPe().tune || 0) / 12);
      let lt = -1;
      if (vmax(sdPe()) === 1 || lpSus(tr, sdPe()))
        for (const e of PH) if (e.ti === SD.ti && e.t <= now && e.t > lt) lt = e.t;
      for (const best of PH) {
        if (best.ti !== SD.ti || best.t > now || best.t < lt) continue;
        const k = Math.pow(2, (best.p && best.p.tune != null ? best.p.tune : sdPe().tune || 0) / 12),
          el = now - best.t;
        let pos;
        if (g.w) {
          const bp = +$("bpm").value || 112,
            B = (WBL[Math.max(0, Math.min(6, sdPe().wbars | 0))] * 240) / bp,
            st = +sdPe().start || 0,
            en = sdPe().end == null ? 1 : +sdPe().end,
            ls = +sdPe().lstart || 0,
            le = sdPe().lend == null ? 1 : +sdPe().lend;
          let w = st + el / B;
          if (w > en) {
            if (g.lp && le - ls > 0.005) w = ls + ((w - en) % (le - ls));
            else w = -1;
          }
          pos = w < 0 ? -1 : (g.s + w * (g.e - g.s)) * D;
        } else if ((best.p && best.p.dir != null ? best.p.dir : sdPe().dir) > 0) {
          pos = g.e * D - el * k;
          const ep = g.s * D;
          if (pos < ep) {
            if (g.lp) {
              const ln = Math.max(1e-4, (g.le - g.ls) * D);
              const q = (ep - pos) % (2 * ln),
                md = sdPe().ldir | 0;
              pos =
                md === 0
                  ? g.le * D - (q % ln)
                  : md === 1
                    ? g.ls * D + (q % ln)
                    : q < ln
                      ? g.le * D - q
                      : g.ls * D + (q - ln);
            } else pos = -1;
          }
        } else {
          pos = g.s * D + el * k;
          const ep = g.e * D;
          if (pos > ep) {
            if (g.lp) {
              const ln = Math.max(1e-4, (g.le - g.ls) * D);
              const q = (pos - ep) % (2 * ln),
                md = sdPe().ldir | 0;
              pos =
                md === 0 ? g.ls * D + (q % ln) : md === 1 ? g.le * D - (q % ln) : g.ls * D + (q < ln ? q : 2 * ln - q);
            } else pos = -1;
          }
        }
        const al = pal(tr, best.p, el, best);
        if (pos >= 0 && el < 65 && al >= 0.02) {
          const x = X(pos / D);
          if (x >= 0 && x <= W) {
            g2.globalAlpha = Math.min(1, al * 1.2);
            g2.strokeStyle = "#fff";
            g2.lineWidth = 2 * d;
            g2.shadowColor = "rgba(255,255,255,.9)";
            g2.shadowBlur = 6 * d;
            g2.beginPath();
            g2.moveTo(x, RH);
            g2.lineTo(x, H);
            g2.stroke();
            g2.shadowBlur = 0;
            g2.globalAlpha = 1;
          }
        }
      }
    }
  } catch (_) {}
  sdOver(rv, g);
  sdNums(g);
  sdEnvDraw();
}
function sdOver(rv, g) {
  const c = $("sdov"),
    { W, H, d } = sdSize(c),
    g2 = c.getContext("2d"),
    tr = sdTrk(),
    buf = tr.buf,
    key = W + "|" + H + "|" + rv;
  g2.fillStyle = "#0a0f12";
  g2.fillRect(0, 0, W, H);
  if (!SD.ocache || SD.ocache.key !== key || SD.ocache.buf !== buf)
    SD.ocache = { key, buf, cv: sdPeaks(W, H, rv, 0, 1, 1) };
  g2.globalAlpha = 0.7;
  g2.drawImage(SD.ocache.cv, 0, 0);
  g2.globalAlpha = 1;
  g2.fillStyle = "rgba(0,0,0,.55)";
  g2.fillRect(0, 0, g.s * W, H);
  g2.fillRect(g.e * W, 0, W - g.e * W, H);
  if (g.lp && !g.w) {
    g2.fillStyle = "rgba(255,209,102,.2)";
    g2.fillRect(g.ls * W, 0, (g.le - g.ls) * W, H);
  }
  g2.strokeStyle = "#fff";
  g2.lineWidth = 2 * d;
  g2.fillStyle = "rgba(255,255,255,.12)";
  const x1 = SD.a * W,
    x2 = SD.b * W;
  g2.fillRect(x1, 0, x2 - x1, H);
  g2.strokeRect(x1 + d, d, Math.max(2, x2 - x1 - 2 * d), H - 2 * d);
}
function sdNums(g) {
  const tr = sdTrk(),
    nl = lkClr(tr, true);
  {
    const a = $("sdl2s"),
      b = $("sds2l");
    a.style.display = b.style.display = g.w ? "none" : "";
    a.disabled = b.disabled = !g.lp;
  }
  {
    const c = $("sdcl");
    c.disabled = !nl;
    c.textContent = nl ? "Clear Locks (" + nl + ")" : "Clear Locks";
  }
  const D = tr.buf.duration,
    m = { sds: g.s, sde: g.e, sdls: g.ls, sdle: g.le };
  for (const id in m) {
    const el = $(id);
    if (document.activeElement !== el) el.value = (m[id] * D * 1000).toFixed(1);
  }
  $("sdls").disabled = $("sdle").disabled = !g.lp;
  $("sdl1").firstChild.nodeValue = g.w ? "Trim start" : "Start";
  $("sdl2").firstChild.nodeValue = g.w ? "Trim end" : "End";
  $("sdl3").style.display = $("sdl4").style.display = g.w ? "none" : "";
  $("sdwr").style.display = g.w && sdWarp() ? "flex" : "none";
  $("sdld").textContent = "Dir: " + ["Fwd", "Rev", "Ping"][sdPe().ldir | 0];
  $("sdld").classList.toggle("on", (sdPe().ldir | 0) > 0);
  $("sdld").disabled = !g.lp;
  $("sdrt").textContent = "Retrig: " + (sdPe().rtm > 0 ? "Cut" : "Blend");
  $("sdrt").classList.toggle("on", sdPe().rtm > 0);
  $("sdrt").setAttribute("aria-pressed", sdPe().rtm > 0 ? "true" : "false");
  $("sdrt").disabled = !g.lp;
  $("sdlh").classList.toggle("on", sdPe().lhold > 0);
  $("sdlh").setAttribute("aria-pressed", sdPe().lhold > 0 ? "true" : "false");
  $("sdlh").disabled = !g.lp;
  {
    const tn = $("sdtn");
    if (document.activeElement !== tn && tn.value !== String(sdPe().tune | 0)) tn.value = String(sdPe().tune | 0);
  }
  $("sdrv").classList.toggle("on", sdPe().dir > 0);
  $("sdrv").setAttribute("aria-pressed", sdPe().dir > 0 ? "true" : "false");
  $("sdlp").classList.toggle("on", g.lp);
  $("sdlp").setAttribute("aria-pressed", g.lp ? "true" : "false");
  $("sdsnap").classList.toggle("on", SD.snap);
  $("sdsnap").setAttribute("aria-pressed", SD.snap ? "true" : "false");
  $("sdwarp").classList.toggle("on", !!g.w);
  $("sdwarp").setAttribute("aria-pressed", g.w ? "true" : "false");
  let t;
  if (g.w && !sdWarp()) {
    t =
      "Sample " +
      sdFmt(D) +
      ". Slicing " +
      sdFmt((g.e - g.s) * D) +
      " into " +
      Math.max(0, ((cutsOf(tr, sdPe()) || []).length || 1) - 1) +
      " slices. Showing " +
      sdFmt((SD.b - SD.a) * D) +
      ".";
  } else if (g.w) {
    const bi = Math.max(0, Math.min(6, sdPe().wbars | 0)),
      bars = WBL[bi],
      sel = (g.e - g.s) * D,
      bp = +$("bpm").value || 112,
      src = (bars * 240) / sel,
      ratio = (bars * 240) / bp / sel,
      pct = Math.round((ratio - 1) * 100);
    if ($("sdbars").value !== String(bi) && document.activeElement !== $("sdbars")) $("sdbars").value = String(bi);
    t =
      "Selection " +
      sdFmt(sel) +
      ". As " +
      $("sdbars").selectedOptions[0].textContent +
      " that is " +
      src.toFixed(1) +
      " BPM. The project is at " +
      bp.toFixed(1) +
      " BPM, so it is stretched " +
      (pct === 0 ? "by 0%" : pct > 0 ? "longer by " + pct + "%" : "shorter by " + -pct + "%") +
      (Math.abs(ratio - 1) > 0.3 ? ". That is a big stretch and may sound rough." : ".") +
      " Showing " +
      sdFmt((SD.b - SD.a) * D) +
      " of " +
      sdFmt(D) +
      ".";
  } else
    t =
      "Sample " +
      sdFmt(D) +
      ". Plays " +
      sdFmt((g.e - g.s) * D) +
      (g.lp ? ". Loop " + sdFmt((g.le - g.ls) * D) : "") +
      ". Showing " +
      sdFmt((SD.b - SD.a) * D) +
      ".";
  $("sdinfo").textContent = t;
}
function sdNear() {
  const tr = sdTrk(),
    g = sdGet(),
    sel = (g.e - g.s) * tr.buf.duration,
    est = (sel * (+$("bpm").value || 112)) / 240;
  let bi = 0,
    bd = 1e9;
  WBL.forEach((v, i) => {
    const dd = Math.abs(Math.log(v / est));
    if (dd < bd) {
      bd = dd;
      bi = i;
    }
  });
  return bi;
}
async function sdBounce() {
  const tr = sdTrk();
  if (!tr || !tr.buf || SD.bnc) return;
  const b0 = $("sdbounce");
  SD.bnc = true;
  b0.disabled = true;
  b0.textContent = "Bouncing…";
  try {
    init();
    const ti = S.tracks.indexOf(tr),
      sd = 60 / (+$("bpm").value || 112) / 4,
      ov = { pan: 0, sd: 0, sr: 0, sc: 0 },
      sr = 44100;
    killTr(tr);
    const dur = Math.max(0.1, Math.min(30, voiceDur(tr, { ...tr.p, ...ov }) + 0.1));
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    if (tr.p.rate < 1 && off.audioWorklet && WURL) {
      try {
        await off.audioWorklet.addModule(WURL);
        off.wk = 1;
      } catch (e) {}
    }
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
      trig(ti, -1, 0, sd, ov);
    } finally {
      [ctx, master, noise, dly, rev, cho] = sv;
    }
    const r = await off.startRendering(),
      ch = [r.getChannelData(0), r.getChannelData(1)];
    let pk = 0,
      last = 0;
    for (const d of ch)
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > pk) pk = a;
      }
    if (pk < 1e-5) {
      S.msg = "That sound is silent, so there is nothing to bounce. Check the Amp envelope and the Filter.";
      return;
    }
    for (const d of ch)
      for (let i = d.length - 1; i > last; i--) {
        if (Math.abs(d[i]) > pk * 0.004) {
          last = i;
          break;
        }
      }
    const n = Math.max(512, Math.min(r.length, last + Math.round(sr * 0.03))),
      b = ctx.createBuffer(2, n, sr),
      g = 0.89 / pk,
      fo = Math.min(n, Math.round(sr * 0.01));
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = ch[c][i] * g;
      for (let i = 0; i < fo; i++) d[n - 1 - i] *= i / fo;
    }
    let base = (BN.get(tr.buf) || "Sample").replace(/\./g, "").slice(0, 17),
      nm = base + " bounce",
      k = 2;
    while (POOL.some((x) => x.name === nm)) nm = base.slice(0, 13) + " bounce " + k++;
    addPool(b, nm);
    BN.set(b, nm);
    queueSave();
    S.msg =
      "Bounced " +
      (n / sr).toFixed(2) +
      " s to the sample pool as \u201c" +
      nm +
      "\u201d. Open the Sample pool bar to load it on a track. This track was not changed.";
    b0.textContent = "Bounced \u2713";
    setTimeout(() => {
      if (!SD.bnc) b0.textContent = "Bounce";
    }, 1600);
  } catch (e) {
    S.msg = "Couldn\u2019t bounce that sound.";
  } finally {
    SD.bnc = false;
    b0.disabled = false;
    if (b0.textContent === "Bouncing\u2026") b0.textContent = "Bounce";
    setTimeout(() => {
      if (b0.textContent.startsWith("Bounced")) b0.textContent = "Bounce";
    }, 1600);
    paint();
  }
}
(function () {
  const fill = (id, list) => {
    const e = $(id);
    e.innerHTML = "";
    list.forEach((t, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = t;
      e.appendChild(o);
    });
  };
  fill("sdmet", DST);
  fill("sdlw", WAV);
  fill("sdly", SYN);
  [1, 2, 3].forEach((i) => fill("sdld" + i, DST));
  const sfx = ["", "2", "3"],
    nn = () => (SD.em === "lfo2" ? 2 : 1),
    put = (k, v, one) => {
      const p = sdTrk().p;
      p[k] = v;
      (one ? sdRec1 : sdRec)(k, v);
    },
    fin = () => {
      queueSave();
      paint();
    };
  const tg = (m) => {
    SD.em = SD.em === m ? "" : m;
    try {
      localStorage.setItem("digibox.sdenv", SD.em);
    } catch (_) {}
    paint();
  };
  $("sdme").onclick = () => tg("menv");
  $("sdlf1").onclick = () => tg("lfo1");
  $("sdlf2").onclick = () => tg("lfo2");
  $("sdmet").onchange = () => {
    put("met", +$("sdmet").value, 1);
    fin();
  };
  $("sdmem").oninput = () => {
    put("mem", +$("sdmem").value);
  };
  $("sdmem").onchange = fin;
  $("sdmre").onclick = () => {
    const p = sdTrk().p;
    ["met", "mem", "mea", "med", "mes", "mer"].forEach((k) => (p[k] = DEF[k]));
    fin();
  };
  $("sdlw").onchange = () => {
    put("l" + nn() + "w", +$("sdlw").value, 1);
    fin();
  };
  $("sdly").onchange = () => {
    put("l" + nn() + "y", +$("sdly").value, 1);
    fin();
  };
  $("sdlfs").oninput = () => {
    put("l" + nn() + "s", +$("sdlfs").value);
    $("sdlst").textContent = (0.1 + $("sdlfs").value * $("sdlfs").value * 30).toFixed(2) + " Hz";
  };
  $("sdlfs").onchange = fin;
  [1, 2, 3].forEach((i) => {
    $("sdld" + i).onchange = () => {
      put("l" + nn() + "d" + sfx[i - 1], +$("sdld" + i).value, 1);
      fin();
    };
    $("sdla" + i).oninput = () => {
      put("l" + nn() + "a" + sfx[i - 1], +$("sdla" + i).value);
      $("sdlat" + i).textContent = Math.round($("sdla" + i).value * 100) + "%";
    };
    $("sdla" + i).onchange = fin;
  });
  $("sdlre").onclick = () => {
    const p = sdTrk().p,
      n = nn();
    sfx.forEach((x) => {
      p["l" + n + "d" + x] = 0;
      p["l" + n + "a" + x] = 0;
    });
    fin();
  };
})();
$("sdbounce").onclick = sdBounce;
$("sdsnd").onclick = () => {
  const tr = sdTrk();
  if (!tr) return;
  const i = S.tracks.indexOf(tr);
  if (i < 0) return;
  sndKeep(i);
  fbk("sdsnd", "Saved \u2713");
};
