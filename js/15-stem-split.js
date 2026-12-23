/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. Parts adapted from demucs-web (MIT): see THIRD-PARTY.txt. */
/* 15-stem-split.js: Split Stems model and its signal processing. */
/* ---- Split Stems: HTDemucs (Meta, MIT) run with onnxruntime-web. The STFT and overlap logic is adapted from the MIT-licensed demucs-web. */
const SPL = {
    ort: () => window.DBX_ORT || "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/",
    model: () =>
      window.DBX_MODEL || "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx",
    sess: null,
    busy: false,
    cancel: false,
    ok: 0,
  },
  SP = { SR: 44100, FFT: 4096, HOP: 1024, TS: 343980, BINS: 2048, FR: 336, OV: 0.25 };
const SPtw = {},
  SPbr = {},
  SPhn = {};
function spTw(n, inv) {
  const k = n + (inv ? "i" : "f");
  if (SPtw[k]) return SPtw[k];
  const re = new Float32Array(n / 2),
    im = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    const a = ((inv ? 2 : -2) * Math.PI * i) / n;
    re[i] = Math.cos(a);
    im[i] = Math.sin(a);
  }
  return (SPtw[k] = { re, im });
}
function spBr(n) {
  if (SPbr[n]) return SPbr[n];
  const b = Math.log2(n) | 0,
    t = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0,
      x = i;
    for (let j = 0; j < b; j++) {
      r = (r << 1) | (x & 1);
      x >>= 1;
    }
    t[i] = r;
  }
  return (SPbr[n] = t);
}
function spHann(n) {
  if (SPhn[n]) return SPhn[n];
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / n));
  return (SPhn[n] = w);
}
function spFft(ro, io, ri, ii, n, inv) {
  const br = spBr(n),
    tw = spTw(n, inv);
  for (let i = 0; i < n; i++) {
    const j = br[i];
    ro[i] = ri[j];
    io[i] = ii ? ii[j] : 0;
  }
  for (let size = 2; size <= n; size *= 2) {
    const h = size / 2,
      st = n / size;
    for (let i = 0; i < n; i += size)
      for (let j = 0; j < h; j++) {
        const k = j * st,
          tr = tw.re[k],
          ti = tw.im[k],
          a = i + j,
          b = a + h,
          er = ro[a],
          ei = io[a],
          orr = ro[b] * tr - io[b] * ti,
          oi = ro[b] * ti + io[b] * tr;
        ro[a] = er + orr;
        io[a] = ei + oi;
        ro[b] = er - orr;
        io[b] = ei - oi;
      }
  }
  if (inv)
    for (let i = 0; i < n; i++) {
      ro[i] /= n;
      io[i] /= n;
    }
}
function spStft(sig, n, hop) {
  const nf = Math.floor((sig.length - n) / hop) + 1,
    nb = n / 2 + 1,
    w = spHann(n),
    sc = 1 / Math.sqrt(n),
    re = new Float32Array(nf * nb),
    im = new Float32Array(nf * nb),
    fr = new Float32Array(n),
    fi = new Float32Array(n),
    wf = new Float32Array(n);
  for (let f = 0; f < nf; f++) {
    const s = f * hop;
    for (let i = 0; i < n; i++) wf[i] = sig[s + i] * w[i];
    spFft(fr, fi, wf, null, n, false);
    const o = f * nb;
    for (let k = 0; k < nb; k++) {
      re[o + k] = fr[k] * sc;
      im[o + k] = fi[k] * sc;
    }
  }
  return { real: re, imag: im, numFrames: nf, numBins: nb };
}
function spIstft(sr, si, nf, nb, n, hop, len) {
  const out = new Float32Array(len),
    ws = new Float32Array(len),
    w = spHann(n),
    sc = Math.sqrt(n),
    fr = new Float32Array(n),
    fi = new Float32Array(n),
    or = new Float32Array(n),
    oi = new Float32Array(n);
  for (let f = 0; f < nf; f++) {
    fr.fill(0);
    fi.fill(0);
    for (let k = 0; k < nb; k++) {
      fr[k] = sr[f * nb + k];
      fi[k] = si[f * nb + k];
    }
    for (let k = 1; k < nb - 1; k++) {
      fr[n - k] = fr[k];
      fi[n - k] = -fi[k];
    }
    spFft(or, oi, fr, fi, n, true);
    const s = f * hop;
    for (let i = 0; i < n && s + i < len; i++) {
      out[s + i] += or[i] * w[i] * sc;
      ws[s + i] += w[i] * w[i];
    }
  }
  for (let i = 0; i < len; i++) if (ws[i] > 1e-8) out[i] /= ws[i];
  return out;
}
function spReflect(sig, pl, pr) {
  const n = sig.length,
    o = new Float32Array(pl + n + pr);
  for (let i = 0; i < pl; i++) o[i] = sig[Math.min(pl - i, n - 1)];
  o.set(sig, pl);
  for (let i = 0; i < pr; i++) o[pl + n + i] = sig[Math.max(0, n - 2 - i)];
  return o;
}
function spPrep(l, r) {
  const { TS, HOP, FFT, BINS, FR } = SP,
    pad = Math.floor(HOP / 2) * 3,
    le = Math.ceil(TS / HOP),
    pr = pad + le * HOP - TS,
    cp = FFT / 2;
  const A = spStft(spReflect(spReflect(l, pad, pr), cp, cp), FFT, HOP),
    B = spStft(spReflect(spReflect(r, pad, pr), cp, cp), FFT, HOP),
    mag = new Float32Array(4 * BINS * FR);
  for (let f = 0; f < FR; f++) {
    const sf = f + 2;
    for (let b = 0; b < BINS; b++) {
      const si = sf * A.numBins + b;
      mag[b * FR + f] = A.real[si];
      mag[BINS * FR + b * FR + f] = A.imag[si];
      mag[2 * BINS * FR + b * FR + f] = B.real[si];
      mag[3 * BINS * FR + b * FR + f] = B.imag[si];
    }
  }
  const wav = new Float32Array(2 * TS);
  wav.set(l, 0);
  wav.set(r, TS);
  return { wav, mag };
}
function spIspec(fd, t, ch) {
  const { BINS, FR, FFT, HOP, TS } = SP,
    PB = BINS + 1,
    PF = FR + 4,
    re = new Float32Array(PF * PB),
    im = new Float32Array(PF * PB),
    base = t * 4 * BINS * FR + ch * 2 * BINS * FR;
  for (let f = 0; f < FR; f++)
    for (let b = 0; b < BINS; b++) {
      const s = b * FR + f,
        d = (f + 2) * PB + b;
      re[d] = fd[base + s];
      im[d] = fd[base + BINS * FR + s];
    }
  const out = spIstft(re, im, PF, PB, FFT, HOP, (PF - 1) * HOP + FFT),
    off = FFT / 2 + Math.floor(HOP / 2) * 3;
  return out.subarray(off, off + TS);
}
function spOrt() {
  if (window.ort) return Promise.resolve(window.ort);
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = SPL.ort() + "ort.min.js";
    s.onload = () => {
      try {
        ort.env.wasm.wasmPaths = SPL.ort();
        ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      } catch (e) {}
      res(window.ort);
    };
    s.onerror = () => rej(new Error("Couldn\u2019t load the AI runtime. Check your connection and try again."));
    document.head.appendChild(s);
  });
}
async function spCached() {
  try {
    return !!(await (await caches.open("digibox-stems-v1")).match(SPL.model()));
  } catch (e) {
    return false;
  }
}
async function spModel(onp) {
  const url = SPL.model();
  let c = null;
  try {
    c = await caches.open("digibox-stems-v1");
    const r = await c.match(url);
    if (r) return await r.arrayBuffer();
  } catch (e) {
    c = null;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error("Couldn\u2019t download the AI model (" + r.status + ").");
  const tot = +r.headers.get("Content-Length") || 0,
    rd = r.body.getReader(),
    ch = [];
  let got = 0;
  for (;;) {
    if (SPL.cancel) throw new Error("cancel");
    const { done, value } = await rd.read();
    if (done) break;
    ch.push(value);
    got += value.length;
    onp(got, tot);
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const x of ch) {
    buf.set(x, o);
    o += x.length;
  }
  try {
    if (c) await c.put(url, new Response(buf.buffer));
  } catch (e) {}
  return buf.buffer;
}
async function spSession(onp, onl) {
  if (SPL.sess) return SPL.sess;
  const ort = await spOrt(),
    buf = await spModel(onp);
  onl();
  let s = null;
  if (navigator.gpu) {
    try {
      s = await ort.InferenceSession.create(buf, { executionProviders: ["webgpu"], graphOptimizationLevel: "basic" });
      s._be = "webgpu";
    } catch (e) {
      s = null;
    }
  }
  if (!s) {
    s = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"], graphOptimizationLevel: "basic" });
    s._be = "wasm";
  }
  return (SPL.sess = s);
}
async function spSep1(L, R, sess, onp, OV) {
  const { TS } = SP,
    N = L.length,
    stride = Math.floor(TS * (1 - OV)),
    segs = Math.max(1, Math.ceil((N - TS) / stride) + 1),
    O = [0, 1, 2, 3].map(() => [new Float32Array(N), new Float32Array(N)]),
    W = new Float32Array(N);
  let done = 0;
  for (let st = 0; st < N; st += stride) {
    if (SPL.cancel) throw new Error("cancel");
    const len = Math.min(TS, N - st),
      sl = new Float32Array(TS),
      sr = new Float32Array(TS);
    sl.set(L.subarray(st, st + len));
    sr.set(R.subarray(st, st + len));
    const inp = spPrep(sl, sr),
      feeds = {};
    feeds[sess.inputNames[0]] = new ort.Tensor("float32", inp.wav, [1, 2, TS]);
    if (sess.inputNames.length > 1)
      feeds[sess.inputNames[1]] = new ort.Tensor("float32", inp.mag, [1, 4, SP.BINS, SP.FR]);
    const res = await sess.run(feeds);
    let td = null,
      fd = null,
      sh = null;
    for (const nm of sess.outputNames) {
      const t = res[nm];
      if (t.dims.length === 4 && t.dims[2] === 2) {
        td = t.data;
        sh = t.dims;
      } else if (t.dims.length === 5 && t.dims[2] === 4) fd = t.data;
    }
    if (!td) throw new Error("The AI model gave an unexpected result.");
    const nt = sh[1],
      nc = sh[2],
      ns = sh[3],
      win = new Float32Array(len),
      h2 = stride * 0.5;
    for (let i = 0; i < len; i++) win[i] = Math.min(Math.min(i / h2, 1), Math.min((len - i) / h2, 1));
    for (let t = 0; t < nt && t < 4; t++) {
      const fl = fd ? spIspec(fd, t, 0) : null,
        fr = fd ? spIspec(fd, t, 1) : null;
      for (let i = 0; i < len; i++) {
        const a = td[t * nc * ns + i] + (fl ? fl[i] : 0),
          b = td[t * nc * ns + ns + i] + (fr ? fr[i] : 0);
        O[t][0][st + i] += a * win[i];
        O[t][1][st + i] += b * win[i];
      }
    }
    for (let i = 0; i < len; i++) W[st + i] += win[i];
    done++;
    onp(Math.min(1, done / segs));
    await new Promise((r) => setTimeout(r, 0));
  }
  for (let t = 0; t < 4; t++)
    for (let i = 0; i < N; i++)
      if (W[i] > 0) {
        O[t][0][i] /= W[i];
        O[t][1][i] /= W[i];
      }
  return O;
}
const SPQ = { fast: { ov: 0.25, sh: 1, nm: "Fast" }, better: { ov: 0.5, sh: 2, nm: "Better" } };
async function spSeparate(L, R, sess, onp, q) {
  q = q || SPQ.fast;
  const N = L.length,
    TS = SP.TS,
    stride = Math.floor(TS * (1 - q.ov)),
    acc = [0, 1, 2, 3].map(() => [new Float32Array(N), new Float32Array(N)]);
  for (let k = 0; k < q.sh; k++) {
    const d = Math.floor((k * stride) / q.sh),
      Ls = new Float32Array(N + d),
      Rs = new Float32Array(N + d);
    Ls.set(L, d);
    Rs.set(R, d);
    const O = await spSep1(Ls, Rs, sess, (f) => onp((k + f) / q.sh), q.ov);
    for (let t = 0; t < 4; t++)
      for (let c = 0; c < 2; c++) {
        const a = acc[t][c],
          o = O[t][c];
        for (let i = 0; i < N; i++) a[i] += o[i + d];
      }
  }
  if (q.sh > 1)
    for (let t = 0; t < 4; t++)
      for (let c = 0; c < 2; c++) {
        const a = acc[t][c];
        for (let i = 0; i < N; i++) a[i] /= q.sh;
      }
  return acc;
}
async function sdSplit() {
  const tr = sdTrk(),
    b0 = $("sdsplit");
  if (!tr || !tr.buf) return;
  if (SPL.busy) {
    SPL.cancel = true;
    b0.textContent = "Cancelling\u2026";
    return;
  }
  const p = tr.p,
    R = regn(tr, p),
    t0 = R.a + R.st * R.Le,
    dur = R.a + R.en * R.Le - t0;
  if (dur < 0.5) {
    S.msg = "Select at least half a second with Start and End first, then split.";
    paint();
    return;
  }
  if (dur > 300) {
    S.msg =
      "That selection is " +
      Math.round(dur) +
      " s long. Split Stems works on up to 5 minutes at a time, so narrow Start and End first.";
    paint();
    return;
  }
  if (!SPL.sess && !(await spCached()) && Date.now() > SPL.ok) {
    SPL.ok = Date.now() + 30000;
    S.msg =
      "Split Stems uses an AI model that runs on this device. It downloads once (roughly 100 MB or more) and is then kept here. Press Split Stems again within 30 seconds to start.";
    paint();
    return;
  }
  SPL.busy = true;
  SPL.cancel = false;
  const orig = "Split Stems",
    pg = $("spprog"),
    pt = $("sptxt"),
    pb = $("spbar"),
    t00 = Date.now();
  let ph = "Preparing",
    fr = null,
    tk = 0;
  const draw = () => {
    const e = Math.round((Date.now() - t00) / 1000);
    pt.textContent =
      ph +
      (fr == null
        ? "\u2026 " + e + " s (this can take a while, please keep this tab open)"
        : " \u2014 " + Math.round(fr * 100) + "%  (" + e + " s)");
    pb.style.width = fr == null ? "100%" : Math.round(fr * 100) + "%";
    pb.style.opacity = fr == null ? 0.35 + 0.25 * (e % 2) : 1;
  };
  const set = (t, f) => {
    b0.textContent = t.replace(/ \(click to cancel\)/, "");
    ph = t
      .replace(/ \(click to cancel\)/, "")
      .replace(/ \d+%$/, "")
      .replace(/\u2026$/, "");
    fr = f == null ? null : f;
    draw();
  };
  pg.style.display = "flex";
  $("spcancel").onclick = () => {
    SPL.cancel = true;
    $("spcancel").textContent = "Cancelling\u2026";
  };
  tk = setInterval(draw, 1000);
  S.msg = "";
  try {
    init();
    set("Preparing\u2026");
    const sr = SP.SR,
      off = new OfflineAudioContext(2, Math.ceil(dur * sr), sr),
      s = off.createBufferSource();
    s.buffer = tr.buf;
    s.connect(off.destination);
    s.start(0, t0, dur);
    const rb = await off.startRendering(),
      L = rb.getChannelData(0),
      Rr = rb.getChannelData(1);
    const sess = await spSession(
      (g, t) =>
        set(
          t
            ? "Downloading the AI model " + Math.round((g / t) * 100) + "%"
            : "Downloading the AI model " + Math.round(g / 1048576) + " MB",
          t ? g / t : null,
        ),
      () => set("Loading the model (first time is slow)\u2026"),
    );
    set("Splitting into stems 0%", 0);
    const q = SPQ[$("spq").value] || SPQ.fast;
    const O = await spSeparate(
      L,
      Rr,
      sess,
      (f) => set("Splitting into stems (" + q.nm + ") " + Math.round(f * 100) + "%", f),
      q,
    );
    let pk = 0;
    for (const o of O)
      for (const d of o)
        for (let i = 0; i < d.length; i++) {
          const a = Math.abs(d[i]);
          if (a > pk) pk = a;
        }
    const g = pk > 1 ? 0.99 / pk : 1,
      base = (BN.get(tr.buf) || "Sample").replace(/\./g, ""),
      names = [];
    ["drums", "bass", "other", "vocals"].forEach((stem, k) => {
      let nm = base.slice(0, 23 - stem.length) + " " + stem,
        j = 2;
      while (POOL.some((x) => x.name === nm)) nm = base.slice(0, 21 - stem.length) + j++ + " " + stem;
      const b = ctx.createBuffer(2, L.length, sr);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c),
          src = O[k][c];
        for (let i = 0; i < d.length; i++) d[i] = src[i] * g;
      }
      addPool(b, nm);
      BN.set(b, nm);
      names.push(nm);
    });
    queueSave();
    S.msg =
      "Split " +
      dur.toFixed(1) +
      " s into four stems in the sample pool (" +
      sess._be +
      "): " +
      names.join(", ") +
      ". Open the Sample pool bar to load them on tracks. This track was not changed.";
  } catch (e) {
    S.msg =
      e && e.message === "cancel"
        ? "Stem split cancelled."
        : "Couldn\u2019t split the stems. " + (e && e.message ? e.message : "");
  } finally {
    clearInterval(tk);
    pg.style.display = "none";
    $("spcancel").textContent = "Cancel";
    SPL.busy = false;
    SPL.cancel = false;
    b0.textContent = orig;
    paint();
  }
}
$("sdsplit").onclick = sdSplit;
