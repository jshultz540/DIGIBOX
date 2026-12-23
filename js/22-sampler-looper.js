/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 22-sampler-looper.js: Recording samples and the looper. */
/* ---- Sampler: record from mic / line in / tab audio ---- */
const SM = {
  stream: null,
  src: null,
  an: null,
  cap: null,
  zg: null,
  mon: null,
  mode: "idle",
  chunks: [],
  pre: [],
  n: 0,
  buf: null,
  a: 0,
  b: 1,
  prev: null,
  raf: 0,
  wait: false,
  limit: 0,
  tracksEnded: false,
};
const SMCODE =
  'class C extends AudioWorkletProcessor{constructor(){super();this.l=[];this.r=[];this.n=0}process(i){const x=i[0];if(x&&x[0]){this.l.push(x[0].slice());this.r.push((x[1]||x[0]).slice());this.n+=x[0].length;if(this.n>=1024){const L=new Float32Array(this.n),R=new Float32Array(this.n);let o=0;for(let k=0;k<this.l.length;k++){L.set(this.l[k],o);R.set(this.r[k],o);o+=this.l[k].length}this.port.postMessage([L,R]);this.l=[];this.r=[];this.n=0}}return true}}registerProcessor("smcap",C)';
let SMURL = "";
try {
  SMURL = URL.createObjectURL(new Blob([SMCODE], { type: "text/javascript" }));
} catch (e) {}
const smMsg = (t) => {
  $("smpmsg").textContent = t;
};
const smT = (s) => {
  const m = Math.floor(s / 60);
  return m + ":" + (s - m * 60).toFixed(1).padStart(4, "0");
};
function smSecs() {
  return SM.n / ctx.sampleRate;
}

/* ---- Looper: tempo-synced loop record with overdub layers ---- */
const LPR = {
  st: "idle",
  bars: 0,
  n: 0,
  layers: [],
  cur: null,
  tot: 0,
  ch: [],
  odOn: false,
  anchor: 0,
  src: null,
  gn: null,
  wait: false,
  tr: 0,
  cd: 0,
  buf: null,
  muted: false,
  lat: 0,
  resync: false,
  k: 0,
};
try {
  LPR.lat = +localStorage.getItem("dbxlat") || 0;
} catch (e) {}
function lpBeat() {
  return 60 / Math.max(20, +$("bpm").value || 120);
}
function lpClick(t, acc) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.value = acc ? 1600 : 1000;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.06);
}
function lpClicks(t) {
  const b = lpBeat();
  for (let k = 0; k < 4; k++) lpClick(t + k * b, k === 0);
}
function lpData(L, R) {
  if (LPR.st === "recw") {
    if (ctx.currentTime < LPR.tr) return;
    LPR.st = "rec";
    LPR.tot = 0;
    LPR.ch = [];
    lpUi();
  }
  if (LPR.st === "rec") {
    LPR.ch.push([L.slice(), R.slice()]);
    LPR.tot += L.length;
    if (LPR.bars && LPR.tot >= LPR.n) lpClose(LPR.n);
    return;
  }
  if (LPR.st !== "play" && LPR.st !== "od") return;
  const N = LPR.n;
  if (LPR.resync) {
    LPR.resync = false;
    LPR.tot = Math.max(0, Math.round((ctx.currentTime - LPR.anchor) * ctx.sampleRate));
  }
  if (LPR.odOn)
    for (let i = 0; i < L.length; i++) {
      const p = (LPR.tot + i) % N;
      if (!LPR.cur) {
        if (p !== 0) continue;
        LPR.cur = { L: new Float32Array(N), R: new Float32Array(N), c: 0 };
      }
      LPR.cur.L[p] = L[i];
      LPR.cur.R[p] = R[i];
      if (++LPR.cur.c >= N) {
        const c = LPR.cur;
        LPR.cur = null;
        lpLayer(c);
      }
    }
  LPR.tot += L.length;
}
function lpClose(n) {
  const N = Math.max(64, n),
    a = new Float32Array(N),
    b = new Float32Array(N);
  let o = 0;
  for (const c of LPR.ch) {
    if (o >= N) break;
    const k = Math.min(c[0].length, N - o);
    a.set(k < c[0].length ? c[0].subarray(0, k) : c[0], o);
    b.set(k < c[1].length ? c[1].subarray(0, k) : c[1], o);
    o += k;
  }
  LPR.ch = [];
  LPR.n = N;
  LPR.layers = [{ L: a, R: b }];
  LPR.anchor = LPR.tr;
  LPR.st = "play";
  LPR.odOn = false;
  LPR.cur = null;
  LPR.muted = false;
  lpMix();
  lpPlay();
  smMsg("Loop is playing. Press Overdub to add a layer.");
  lpUi();
}
function lpLayer(c) {
  LPR.layers.push({ L: c.L, R: c.R });
  lpMix();
  if (!LPR.muted) lpPlay();
  smMsg("Layer " + LPR.layers.length + " added.");
  lpUi();
}
function lpMix() {
  const N = LPR.n;
  if (!N || !LPR.layers.length) {
    LPR.buf = null;
    return;
  }
  const a = new Float32Array(N),
    b = new Float32Array(N);
  for (const l of LPR.layers)
    for (let i = 0; i < N; i++) {
      a[i] += l.L[i];
      b[i] += l.R[i];
    }
  let pk = 0;
  for (let i = 0; i < N; i++) {
    const v = Math.max(Math.abs(a[i]), Math.abs(b[i]));
    if (v > pk) pk = v;
  }
  const g = pk > 0.98 ? 0.98 / pk : 1,
    rot = Math.round((LPR.lat * ctx.sampleRate) / 1000) % N,
    buf = ctx.createBuffer(2, N, ctx.sampleRate),
    L = buf.getChannelData(0),
    R = buf.getChannelData(1);
  for (let i = 0; i < N; i++) {
    const j = (i + rot) % N;
    L[i] = a[j] * g;
    R[i] = b[j] * g;
  }
  LPR.buf = buf;
}
function lpFadeOut(t) {
  const s = LPR.src,
    g = LPR.gn;
  LPR.src = LPR.gn = null;
  if (!s) return;
  try {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.012);
    s.stop(t + 0.03);
  } catch (e) {}
}
function lpPlay() {
  if (!ctx) return;
  const when = ctx.currentTime + 0.03;
  lpFadeOut(when);
  if (!LPR.buf) return;
  const g = ctx.createGain(),
    s = ctx.createBufferSource();
  s.buffer = LPR.buf;
  s.loop = true;
  s.connect(g);
  g.connect(ctx.destination);
  const off = ((((when - LPR.anchor) * ctx.sampleRate) % LPR.n) + LPR.n) % LPR.n;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(1, when + 0.012);
  s.start(when, off / ctx.sampleRate);
  LPR.src = s;
  LPR.gn = g;
  LPR.muted = false;
}
function lpStop() {
  LPR.muted = true;
  lpFadeOut(ctx.currentTime + 0.01);
}
function lpDown(t) {
  if (LPR.st === "wait") {
    if ($("lpcnt").getAttribute("aria-pressed") === "true") {
      lpClicks(t);
      LPR.cd = t + lpBeat() * 4 - 0.02;
      LPR.st = "count";
      smMsg("Count-in…");
    } else {
      LPR.tr = t;
      LPR.st = "recw";
      LPR.wait = false;
      smMsg("Recording the loop…");
    }
  } else if (LPR.st === "count" && t >= LPR.cd) {
    LPR.tr = t;
    LPR.st = "recw";
    LPR.wait = false;
    smMsg("Recording the loop…");
  }
  lpUi();
}
function lpStart() {
  if (!(SM.stream || SM.res) || SM.mode !== "idle" || LPR.st !== "idle") return;
  init();
  LPR.bars = +$("lpbars").value;
  LPR.n = 0;
  LPR.layers = [];
  LPR.cur = null;
  LPR.buf = null;
  lpFadeOut(ctx.currentTime);
  LPR.ch = [];
  LPR.odOn = false;
  const cnt = $("lpcnt").getAttribute("aria-pressed") === "true",
    pat = $("lppat").getAttribute("aria-pressed") === "true";
  LPR.n = LPR.bars ? Math.round(LPR.bars * 4 * lpBeat() * ctx.sampleRate) : 0;
  if (pat) {
    LPR.wait = true;
    LPR.st = "wait";
    smMsg(S.playing ? "Waiting for the next pattern downbeat…" : "Starting the pattern…");
    if (!S.playing) start();
  } else {
    const t = ctx.currentTime + 0.06;
    if (cnt) {
      lpClicks(t);
      LPR.tr = t + lpBeat() * 4;
      smMsg("Count-in…");
    } else {
      LPR.tr = t;
      smMsg("Recording the loop…");
    }
    LPR.st = "recw";
  }
  lpUi();
}
function lpCancel() {
  LPR.wait = false;
  if (LPR.st === "wait" || LPR.st === "count" || LPR.st === "recw" || LPR.st === "rec") {
    LPR.st = "idle";
    LPR.ch = [];
    LPR.n = 0;
    smMsg("Loop cancelled.");
  }
  lpUi();
}
function lpPress() {
  const s = LPR.st;
  if (s === "idle") lpStart();
  else if (s === "rec" && !LPR.bars) lpClose(LPR.tot);
  else if (s === "wait" || s === "count" || s === "recw" || s === "rec") lpCancel();
  else if (s === "play") {
    LPR.odOn = true;
    LPR.st = "od";
    smMsg("Overdubbing. It records one full pass from the top of the loop.");
  } else if (s === "od") {
    LPR.odOn = false;
    if (LPR.cur && LPR.cur.c > 0) {
      const c = LPR.cur;
      LPR.cur = null;
      lpLayer(c);
    }
    LPR.cur = null;
    LPR.st = "play";
    smMsg("Overdub stopped.");
  }
  lpUi();
}
function lpUndo() {
  if (LPR.st === "od" && LPR.cur) {
    LPR.cur = null;
    smMsg("Dropped the layer in progress.");
  } else if (LPR.layers.length > 1) {
    LPR.layers.pop();
    lpMix();
    if (!LPR.muted) lpPlay();
    smMsg("Undid the last layer.");
  } else if (LPR.layers.length === 1) lpClear();
  lpUi();
}
function lpClear() {
  LPR.wait = false;
  lpFadeOut(ctx ? ctx.currentTime : 0);
  LPR.layers = [];
  LPR.cur = null;
  LPR.buf = null;
  LPR.n = 0;
  LPR.ch = [];
  LPR.odOn = false;
  LPR.st = "idle";
  smMsg("Loop cleared.");
  lpUi();
}
function lpUse() {
  if (!LPR.buf) return;
  const b = ctx.createBuffer(2, LPR.buf.length, ctx.sampleRate);
  b.getChannelData(0).set(LPR.buf.getChannelData(0));
  b.getChannelData(1).set(LPR.buf.getChannelData(1));
  smPrevStop();
  SM.buf = b;
  SM.a = 0;
  SM.b = 1;
  LPR.k++;
  $("smpname").value = "Loop " + LPR.k;
  $("smptm").textContent = smT(b.duration);
  smMsg("The loop is in the editor. Name it, then add it to the pool or load it to a track.");
  smInfo();
  smDraw();
  smUi();
}
function lpUi() {
  const live = !!(SM.stream || SM.res),
    s = LPR.st,
    r = $("lprec");
  r.disabled = !(live && (SM.mode === "idle" || s !== "idle"));
  r.textContent = {
    idle: "Loop",
    wait: "Waiting…",
    count: "Count-in…",
    recw: "Starting…",
    rec: LPR.bars ? "Recording…" : "Close loop",
    play: "Overdub",
    od: "Stop overdub",
  }[s];
  r.classList.toggle("on", s === "rec" || s === "od");
  $("lpundo").disabled = !(LPR.layers.length || LPR.cur);
  $("lpclr").disabled = !LPR.layers.length && s === "idle";
  $("lpuse").disabled = !LPR.buf;
  const p = $("lpplay");
  p.disabled = !LPR.buf;
  p.textContent = LPR.muted ? "Play loop" : "Stop loop";
  $("lpinfo").textContent =
    LPR.layers.length && ctx
      ? (LPR.bars ? LPR.bars + " bar" + (LPR.bars > 1 ? "s" : "") : (LPR.n / ctx.sampleRate).toFixed(2) + " s") +
        " · " +
        LPR.layers.length +
        " layer" +
        (LPR.layers.length > 1 ? "s" : "")
      : "";
  ["lpbars", "lpcnt", "lppat"].forEach((i) => ($(i).disabled = s !== "idle"));
}
function lpMeter() {
  const m = $("lpmt");
  if (!m) return;
  let w = 0;
  if (LPR.n && (LPR.st === "play" || LPR.st === "od") && ctx)
    w = (((((ctx.currentTime - LPR.anchor) * ctx.sampleRate) % LPR.n) + LPR.n) % LPR.n) / LPR.n;
  else if (LPR.st === "rec" && LPR.n) w = Math.min(1, LPR.tot / LPR.n);
  m.firstChild.style.width = w * 100 + "%";
}
function smData(L, R) {
  if (LPR.st !== "idle") lpData(L, R);
  if (SM.mode === "rec") {
    SM.chunks.push([L, R]);
    SM.n += L.length;
    if (SM.n / ctx.sampleRate >= 120) smStop();
    else if (SM.limit && SM.n / ctx.sampleRate >= SM.limit) smStop();
  } else if (SM.mode === "armed") {
    let pk = 0;
    for (let i = 0; i < L.length; i++) {
      const v = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (v > pk) pk = v;
    }
    SM.pre.push([L, R]);
    const keep = Math.ceil((ctx.sampleRate * 0.1) / 1024) + 1;
    while (SM.pre.length > keep) SM.pre.shift();
    if (pk > Math.pow(10, -45 / 20)) {
      SM.chunks = SM.pre.slice();
      SM.pre = [];
      SM.n = SM.chunks.reduce((a, c) => a + c[0].length, 0);
      SM.mode = "rec";
      smUi();
    }
  }
}
async function smGraph(stream) {
  smKill();
  init();
  if (ctx.state === "suspended") await ctx.resume();
  if (stream) {
    const as = stream.getAudioTracks();
    if (!as.length) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error("noaudio");
    }
    SM.stream = stream;
    as[0].addEventListener("ended", () => {
      if (SM.stream === stream) {
        if (SM.mode === "rec") smStop();
        smKill();
        smMsg("The input stopped (sharing ended or the device was unplugged).");
        smUi();
      }
    });
    SM.raw = ctx.createMediaStreamSource(new MediaStream(as));
    SM.src = ctx.createGain();
    SM.nch = Math.max(1, (as[0].getSettings && as[0].getSettings().channelCount) || 2);
    smChOpts();
    smRoute();
  } else {
    SM.raw = null;
    SM.nch = 2;
    smChOpts();
    SM.res = true;
    SM.src = ctx.createGain();
    MVOL.connect(SM.src);
  }
  SM.src.channelCountMode = "explicit";
  SM.src.channelCount = 2;
  SM.src.gain.value = SM.res ? 1 : Math.pow(10, SMG / 20);
  SM.sp = ctx.createChannelSplitter(2);
  SM.src.connect(SM.sp);
  SM.an = ctx.createAnalyser();
  SM.an.fftSize = 1024;
  SM.anR = ctx.createAnalyser();
  SM.anR.fftSize = 1024;
  SM.sp.connect(SM.an, 0);
  SM.sp.connect(SM.anR, 1);
  SM.zg = ctx.createGain();
  SM.zg.gain.value = 0;
  SM.zg.connect(ctx.destination);
  let ok = false;
  if (ctx.audioWorklet && SMURL) {
    try {
      await ctx.audioWorklet.addModule(SMURL);
      SM.cap = new AudioWorkletNode(ctx, "smcap", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 2,
        channelCountMode: "explicit",
        outputChannelCount: [2],
      });
      SM.cap.port.onmessage = (e) => smData(e.data[0], e.data[1]);
      ok = true;
    } catch (e) {
      SM.cap = null;
    }
  }
  if (!ok) {
    const sp = ctx.createScriptProcessor(2048, 2, 2);
    sp.onaudioprocess = (e) =>
      smData(
        e.inputBuffer.getChannelData(0).slice(),
        (e.inputBuffer.numberOfChannels > 1
          ? e.inputBuffer.getChannelData(1)
          : e.inputBuffer.getChannelData(0)
        ).slice(),
      );
    SM.cap = sp;
  }
  SM.src.connect(SM.cap);
  SM.cap.connect(SM.zg);
  SM.mon = ctx.createGain();
  SM.mon.gain.value = SM.res ? 0 : $("smpmon").getAttribute("aria-pressed") === "true" ? 1 : 0;
  SM.src.connect(SM.mon);
  SM.mon.connect(ctx.destination);
  smLoop();
  smUi();
}
function smChOpts() {
  const s = $("smpch"),
    n = SM.nch || 2,
    cur = s.value,
    o = [];
  if (n >= 2) {
    for (let i = 0; i < n; i += 2)
      if (i + 1 < n) o.push([i + "," + (i + 1), "Inputs " + (i + 1) + "+" + (i + 2) + " (stereo)"]);
      else o.push([i + "," + i, "Input " + (i + 1) + " (mono)"]);
    for (let i = 0; i < n; i++) o.push([i + "," + i, "Input " + (i + 1) + " (mono)"]);
  }
  const seen = {},
    u = o.filter((x) => (seen[x[0]] ? 0 : (seen[x[0]] = 1)));
  s.innerHTML = u.map((x) => '<option value="' + x[0] + '">' + x[1] + "</option>").join("");
  if (cur && u.some((x) => x[0] === cur)) s.value = cur;
  s.hidden = !(SM.raw && n >= 2);
}
function smRoute() {
  if (!SM.raw) return;
  try {
    SM.raw.disconnect();
  } catch (e) {}
  try {
    SM.spl && SM.spl.disconnect();
    SM.mrg && SM.mrg.disconnect();
  } catch (e) {}
  const n = SM.nch || 2;
  if (n < 2) {
    SM.raw.connect(SM.src);
    return;
  }
  const p = ($("smpch").value || "0,1").split(",").map(Number),
    a = Math.min(n - 1, p[0]),
    b = Math.min(n - 1, p.length > 1 ? p[1] : p[0]);
  SM.spl = ctx.createChannelSplitter(n);
  SM.mrg = ctx.createChannelMerger(2);
  SM.raw.connect(SM.spl);
  SM.spl.connect(SM.mrg, a, 0);
  SM.spl.connect(SM.mrg, b, 1);
  SM.mrg.connect(SM.src);
}
function smKill() {
  if (LPR.st !== "idle") {
    if (LPR.st === "play" || LPR.st === "od") {
      LPR.odOn = false;
      LPR.cur = null;
      LPR.st = "play";
      LPR.resync = true;
    } else {
      LPR.wait = false;
      LPR.st = "idle";
      LPR.ch = [];
      LPR.n = 0;
    }
  }
  cancelAnimationFrame(SM.raf);
  try {
    if (SM.res && SM.src) MVOL.disconnect(SM.src);
  } catch (e) {}
  SM.res = false;
  try {
    SM.raw && SM.raw.disconnect();
  } catch (e) {}
  try {
    SM.spl && SM.spl.disconnect();
    SM.mrg && SM.mrg.disconnect();
  } catch (e) {}
  SM.raw = SM.spl = SM.mrg = null;
  $("smpch").hidden = true;
  try {
    SM.src && SM.src.disconnect();
  } catch (e) {}
  try {
    SM.cap && SM.cap.disconnect();
  } catch (e) {}
  try {
    SM.mon && SM.mon.disconnect();
  } catch (e) {}
  if (SM.cap && SM.cap.port) SM.cap.port.onmessage = null;
  if (SM.stream) {
    const s = SM.stream;
    SM.stream = null;
    s.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch (e) {}
    });
  }
  SM.src = SM.an = SM.anR = SM.sp = SM.cap = SM.zg = SM.mon = null;
  if (SM.mode !== "rec") SM.mode = "idle";
  $("smpmt").children[0].style.width = "0";
  $("smpmt").children[1].style.width = "0";
}
async function smEnable() {
  const mode = $("smpsrc").value;
  try {
    let st;
    if (mode === "out") {
      await smGraph(null);
      smMsg("Capturing Digibox’s output. Press Record to play the pattern and capture it.");
      smUi();
      return;
    }
    if (mode === "tab") {
      const au = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      try {
        st = await navigator.mediaDevices.getDisplayMedia({
          video: { width: 1, height: 1, frameRate: 1 },
          audio: au,
          systemAudio: "include",
        });
      } catch (e) {
        if (e && e.name === "NotAllowedError") throw e;
        st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      }
      st.getVideoTracks().forEach((t) => {});
      if (!st.getAudioTracks().length) {
        st.getTracks().forEach((t) => t.stop());
        smMsg("No audio was shared. In the picker choose a Chrome tab and tick “Share tab audio”.");
        return;
      }
    } else {
      try {
        if (navigator.audioSession) navigator.audioSession.type = "play-and-record";
      } catch (e) {}
      const id = $("smpdev").value;
      const gm = (nc) =>
          navigator.mediaDevices.getUserMedia({
            audio: {
              deviceId: id ? { exact: id } : undefined,
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
              channelCount: nc,
            },
          }),
        chn = (s) => {
          const t = s.getAudioTracks()[0];
          return (t && t.getSettings && t.getSettings().channelCount) || 2;
        };
      st = await gm({ ideal: 32 });
      {
        let cur = chn(st),
          mx = 0;
        try {
          mx = st.getAudioTracks()[0].getCapabilities().channelCount.max | 0;
        } catch (e) {}
        if (cur <= 2) {
          const tries = [...new Set([mx, 32, 16, 8, 6, 4].filter((n) => n > cur))].sort((a, b) => b - a).slice(0, 6);
          for (const n of tries) {
            try {
              const s2 = await gm({ exact: n });
              if (chn(s2) > cur) {
                st.getTracks().forEach((t) => t.stop());
                st = s2;
                cur = chn(s2);
                break;
              }
              s2.getTracks().forEach((t) => t.stop());
            } catch (e) {}
          }
        }
        SM.devCh = cur;
      }
      smDevs();
    }
    await smGraph(st);
    smMsg(
      mode === "tab"
        ? "Tab audio is live. Press Record, then play the sound in that tab."
        : "Input is live" +
            (SM.nch > 2
              ? " (" + SM.nch + " inputs — choose which with the Inputs menu)"
              : SM.nch === 2
                ? ". The browser is only giving 2 channels from this device. If your interface has more, set it to its full channel count in your system’s sound settings, or look for another entry for it in the device list"
                : "") +
            ". Press Record.",
    );
  } catch (e) {
    smMsg(
      e && e.name === "NotAllowedError"
        ? await smWhyDenied()
        : e && e.name === "NotFoundError"
          ? "No input device found."
          : "Couldn’t start the input: " + ((e && e.message) || e),
    );
  }
  smUi();
}
async function smWhyDenied() {
  const url = "https://jshultz540.github.io/digibox/";
  let framed = false;
  try {
    framed = window.self !== window.top;
  } catch (e) {
    framed = true;
  }
  let pol = null;
  try {
    const P = document.permissionsPolicy || document.featurePolicy;
    if (P && P.allowsFeature) pol = P.allowsFeature("microphone");
  } catch (e) {}
  if (framed || pol === false)
    return (
      "This page is running inside another page, which blocks the microphone and line in. Open Digibox on its own at " +
      url +
      " and try again."
    );
  let st = null;
  try {
    if (navigator.permissions && navigator.permissions.query)
      st = (await navigator.permissions.query({ name: "microphone" })).state;
  } catch (e) {}
  if (st === "denied")
    return "The browser has this site's microphone set to Block. Tap the lock or settings icon next to the address, set Microphone to Allow, then reload. On an iPad, also check Settings > the browser's name > Microphone.";
  return "Microphone permission wasn't granted. Allow it when the browser asks. If no prompt appears, check the site's Microphone setting (lock icon by the address) and your device's Settings > the browser > Microphone, then reload.";
}
async function smDevs() {
  try {
    const d = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === "audioinput"),
      sel = $("smpdev"),
      cur = sel.value;
    sel.innerHTML = d
      .map(
        (x, i) =>
          '<option value="' + x.deviceId + '">' + (x.label || "Input " + (i + 1)).replace(/</g, "") + "</option>",
      )
      .join("");
    if (cur && [...sel.options].some((o) => o.value === cur)) sel.value = cur;
    sel.hidden = d.length < 2 || $("smpsrc").value !== "mic";
  } catch (e) {}
}

/* ---- live waveform while recording, and the loop while it plays ---- */
const LW = { pk: [], src: null, n: 0, cache: null };
function lwCanvas() {
  const c = $("smpwv"),
    r = c.getBoundingClientRect(),
    dpr = Math.min(2, devicePixelRatio || 1),
    W = Math.max(200, Math.round(r.width * dpr)),
    H = Math.max(80, Math.round(r.height * dpr));
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const g = c.getContext("2d");
  g.fillStyle = "#0a0f12";
  g.fillRect(0, 0, W, H);
  return { g, W, H, dpr };
}
function lwChunks(chunks) {
  if (LW.src !== chunks) {
    LW.src = chunks;
    LW.pk = [];
    LW.n = 0;
  }
  for (let i = LW.n; i < chunks.length; i++) {
    const L = chunks[i][0],
      R = chunks[i][1];
    let mn = 0,
      mx = 0,
      pk = 0;
    const st = Math.max(1, L.length >> 8);
    for (let j = 0; j < L.length; j += st) {
      const v = (L[j] + R[j]) / 2;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
      const a = Math.max(Math.abs(L[j]), Math.abs(R[j]));
      if (a > pk) pk = a;
    }
    const s = i ? LW.pk[i - 1].s + LW.pk[i - 1].l : 0;
    LW.pk.push({ s, l: L.length, mn, mx, pk });
  }
  LW.n = chunks.length;
}
function lwRec(chunks, total, limitSamples, msg) {
  LW.drawn = 1;
  const { g, W, H, dpr } = lwCanvas();
  lwChunks(chunks);
  const sr = ctx.sampleRate,
    span = limitSamples || Math.max(total, sr * 2);
  g.fillStyle = "#2a3a40";
  g.fillRect(0, H / 2, W, 1);
  for (const e of LW.pk) {
    const x = (e.s / span) * W,
      w = Math.max(1, (e.l / span) * W);
    g.fillStyle = e.pk >= 0.99 ? "#ff6b6b" : "#5fe0c0";
    const y1 = H / 2 - (e.mx * H) / 2,
      y2 = H / 2 - (e.mn * H) / 2;
    g.fillRect(x, y1, w, Math.max(1, y2 - y1));
  }
  const hx = Math.min(W - 1, (total / span) * W);
  g.fillStyle = "#ff6b6b";
  g.fillRect(hx, 0, 2, H);
  g.fillStyle = "#9fb0b8";
  g.font = 13 * dpr + "px sans-serif";
  g.fillText(msg, 12 * dpr, 18 * dpr);
}
function lwLoop(buf, pos) {
  LW.drawn = 1;
  const { g, W, H } = lwCanvas();
  let c = LW.cache;
  if (!c || c.buf !== buf || c.W !== W) {
    const L = buf.getChannelData(0),
      R = buf.getChannelData(1),
      n = buf.length,
      a = [];
    for (let x = 0; x < W; x++) {
      const s = Math.floor((x / W) * n),
        e = Math.max(s + 1, Math.floor(((x + 1) / W) * n)),
        st = Math.max(1, Math.floor((e - s) / 64));
      let mn = 0,
        mx = 0;
      for (let i = s; i < e; i += st) {
        const v = (L[i] + R[i]) / 2;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      a.push([mn, mx]);
    }
    c = LW.cache = { buf, W, a };
  }
  g.fillStyle = "#2a3a40";
  g.fillRect(0, H / 2, W, 1);
  g.fillStyle = "#5fe0c0";
  c.a.forEach(([mn, mx], x) => {
    const y1 = H / 2 - (mx * H) / 2,
      y2 = H / 2 - (mn * H) / 2;
    g.fillRect(x, y1, 1, Math.max(1, y2 - y1));
  });
  g.fillStyle = "#fff";
  g.fillRect(pos * W - 1, 0, 2, H);
}
function lwTick2() {
  if (!$("smp").hidden) lwTick();
}
function lwTick() {
  if (SM.buf) return;
  if (SM.mode === "rec") {
    const sr = ctx.sampleRate;
    lwRec(SM.chunks, SM.n, SM.limit ? Math.round(SM.limit * sr) : 0, "Recording…");
    return;
  }
  if (LPR.st === "rec") {
    lwRec(LPR.ch, LPR.tot, LPR.n || 0, "Recording the loop…");
    return;
  }
  if (LPR.buf && LPR.n && (LPR.st === "play" || LPR.st === "od")) {
    lwLoop(LPR.buf, (((((ctx.currentTime - LPR.anchor) * ctx.sampleRate) % LPR.n) + LPR.n) % LPR.n) / LPR.n);
    return;
  }
  if (LW.drawn) {
    LW.drawn = 0;
    smDraw();
  }
}
function smLoop() {
  const an = SM.an;
  if (!an) return;
  const pkOf = (n) => {
      const a = new Float32Array(n.fftSize);
      n.getFloatTimeDomainData(a);
      let p = 0;
      for (const v of a) {
        const x = Math.abs(v);
        if (x > p) p = x;
      }
      return p;
    },
    pl = pkOf(an),
    pr = SM.anR ? pkOf(SM.anR) : pl,
    wd = (p) => Math.max(0, Math.min(1, ((p > 0 ? 20 * Math.log10(p) : -99) + 60) / 60)),
    df = (p) => (p > 0 ? (20 * Math.log10(p)).toFixed(1) : "–∞");
  $("smpmt").children[0].style.width = wd(pl) * 100 + "%";
  $("smpmt").children[1].style.width = wd(pr) * 100 + "%";
  const pk = Math.max(pl, pr);
  $("smpdb").textContent = "L " + df(pl) + "  R " + df(pr) + " dB";
  if (pk >= 0.99) {
    $("smpclip").classList.add("on");
    clearTimeout(SM.ct);
    SM.ct = setTimeout(() => $("smpclip").classList.remove("on"), 1200);
  }
  if (SM.mode === "rec") $("smptm").textContent = smT(smSecs());
  lpMeter();
  lwTick2();
  SM.raf = requestAnimationFrame(smLoop);
}
function smPlayUi() {
  const b = $("smpplaybtn");
  if (!b) return;
  b.classList.toggle("on", !!S.playing);
  b.setAttribute("aria-pressed", S.playing ? "true" : "false");
  b.textContent = S.playing ? "■ Stop" : "▶ Play";
}
function smUi() {
  const live = !!(SM.stream || SM.res),
    m = SM.mode,
    has = !!SM.buf;
  $("smprec").disabled = !live || m !== "idle";
  $("smpstop").disabled = !(m === "rec" || m === "armed");
  $("smpen").textContent = live ? "Input on" : "Enable input";
  $("smpen").setAttribute("aria-pressed", live ? "true" : "false");
  $("smpen").title = live ? "Tap to turn the input off" : "Allow the microphone, line in or interface";
  $("smprec").textContent = m === "armed" ? "Waiting…" : m === "rec" ? "Recording" : "Record";
  ["smpadd", "smpuse", "smpdl", "smpdis", "smpprev"].forEach((i) => ($(i).disabled = !has));
  $("smpsrc").disabled = m !== "idle";
  $("smpplay").hidden = $("smpsrc").value !== "out";
  $("smpmon").hidden = $("smpsrc").value === "out";
  $("smpdev").hidden = $("smpsrc").value !== "mic" || $("smpdev").options.length < 2;
  $("smplen").disabled = m !== "idle";
  if (LPR.st !== "idle" && LPR.st !== "play") $("smprec").disabled = true;
  lpUi();
}
function smRecord() {
  if (!(SM.stream || SM.res) || SM.mode !== "idle") return;
  SM.chunks = [];
  SM.pre = [];
  SM.n = 0;
  SM.limit = (+$("smplen").value * 4 * 60) / Math.max(20, +$("bpm").value || 120);
  SM.buf = null;
  smPrevStop();
  smDraw();
  SM.mode = $("smpwait").getAttribute("aria-pressed") === "true" ? "armed" : "rec";
  if (SM.mode === "armed") smMsg("Waiting for sound…");
  else smMsg("Recording…");
  SM.startedPlay = false;
  if (SM.res && $("smpplay").getAttribute("aria-pressed") === "true" && !S.playing) {
    start();
    SM.startedPlay = true;
  }
  smUi();
}
function smEndPlay() {
  if (SM.startedPlay) {
    SM.startedPlay = false;
    if (S.playing) stop();
  }
}
function smStop() {
  smEndPlay();
  if (SM.mode === "armed") {
    SM.mode = "idle";
    SM.pre = [];
    smMsg("Cancelled.");
    smUi();
    return;
  }
  if (SM.mode !== "rec") return;
  SM.mode = "idle";
  const n = SM.limit ? Math.min(SM.n, Math.round(SM.limit * ctx.sampleRate)) : SM.n;
  if (n < 64) {
    SM.chunks = [];
    smMsg("Nothing recorded.");
    smUi();
    return;
  }
  const b = ctx.createBuffer(2, n, ctx.sampleRate),
    L = b.getChannelData(0),
    R = b.getChannelData(1);
  let o = 0;
  for (const c of SM.chunks) {
    if (o >= n) break;
    const k = Math.min(c[0].length, n - o);
    L.set(k < c[0].length ? c[0].subarray(0, k) : c[0], o);
    R.set(k < c[1].length ? c[1].subarray(0, k) : c[1], o);
    o += k;
  }
  SM.chunks = [];
  SM.n = 0;
  SM.buf = b;
  SM.a = 0;
  SM.b = 1;
  $("smptm").textContent = smT(b.duration);
  SM.k = (SM.k || 0) + 1;
  $("smpname").value = "Recording " + SM.k;
  smMsg("Drag the handles to trim, name it, then add it to the pool.");
  try {
    $("smpname").focus();
    $("smpname").select();
  } catch (e) {}
  smInfo();
  smDraw();
  smUi();
}
var SMG = 0;
try {
  const v = localStorage.getItem("digibox.smgain");
  SMG =
    v !== null
      ? Math.max(0, Math.min(36, +v || 0))
      : /iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        ? 12
        : 0;
} catch (e) {}
function smGainUi() {
  $("smpgain").value = SMG;
  $("smpgv").textContent = "+" + SMG + " dB";
}
function smPeak() {
  const b = SM.buf;
  if (!b) return 0;
  const s = Math.max(0, Math.floor(SM.a * b.length)),
    e = Math.min(b.length, Math.max(s + 1, Math.ceil(SM.b * b.length))),
    st = Math.max(1, Math.floor((e - s) / 2e6));
  let pk = 0;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = s; i < e; i += st) {
      const v = Math.abs(d[i]);
      if (v > pk) pk = v;
    }
  }
  return pk;
}
function smInfo() {
  const b = SM.buf;
  if (!b) {
    $("smpinfo").textContent = "";
    SM.ng = 1;
    return;
  }
  const pk = smPeak(),
    on = $("smpnorm").getAttribute("aria-pressed") === "true" && pk > 1e-4,
    k = on ? Math.min(1000, Math.pow(10, -1 / 20) / pk) : 1,
    db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : "-inf");
  SM.ng = k;
  $("smpinfo").textContent =
    "Selection " +
    ((SM.b - SM.a) * b.duration).toFixed(2) +
    " s of " +
    b.duration.toFixed(2) +
    " s. Peak " +
    db(pk) +
    " dB" +
    (on ? ", normalized to -1.0 dB (" + (k >= 1 ? "+" : "") + db(k) + " dB)" : "");
}
function smDraw() {
  const c = $("smpwv"),
    r = c.getBoundingClientRect(),
    dpr = Math.min(2, devicePixelRatio || 1),
    W = Math.max(200, Math.round(r.width * dpr)),
    H = Math.max(80, Math.round(r.height * dpr));
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const g = c.getContext("2d");
  g.fillStyle = "#0a0f12";
  g.fillRect(0, 0, W, H);
  const b = SM.buf;
  if (!b) {
    g.fillStyle = "#5d6d75";
    g.font = 13 * dpr + "px sans-serif";
    g.fillText("Recorded audio shows here", 12 * dpr, H / 2);
    return;
  }
  const L = b.getChannelData(0),
    R = b.getChannelData(1),
    n = b.length,
    kv = ($("smpnorm").getAttribute("aria-pressed") === "true" && SM.ng) || 1;
  g.fillStyle = "#5fe0c0";
  for (let x = 0; x < W; x++) {
    const s = Math.floor((x / W) * n),
      e = Math.max(s + 1, Math.floor(((x + 1) / W) * n));
    let mn = 0,
      mx = 0;
    const st = Math.max(1, Math.floor((e - s) / 64));
    for (let i = s; i < e; i += st) {
      const v = (L[i] + R[i]) / 2;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    const y1 = H / 2 - (Math.min(1, mx * kv) * H) / 2,
      y2 = H / 2 - (Math.max(-1, mn * kv) * H) / 2;
    g.fillRect(x, y1, 1, Math.max(1, y2 - y1));
  }
  g.fillStyle = "rgba(0,0,0,.6)";
  g.fillRect(0, 0, SM.a * W, H);
  g.fillRect(SM.b * W, 0, W - SM.b * W, H);
  g.fillStyle = "#ffc857";
  g.fillRect(SM.a * W - 2, 0, 4, H);
  g.fillRect(SM.b * W - 2, 0, 4, H);
  g.beginPath();
  g.arc(SM.a * W, 12 * dpr, 7 * dpr, 0, 7);
  g.arc(SM.b * W, 12 * dpr, 7 * dpr, 0, 7);
  g.fill();
  if (SM.pp != null) {
    g.fillStyle = "#fff";
    g.fillRect(SM.pp * W - 1, 0, 2, H);
  }
}
(function () {
  const c = $("smpwv");
  let drag = null;
  const fx = (e) => {
    const r = c.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  c.addEventListener("pointerdown", (e) => {
    if (!SM.buf) return;
    const x = fx(e),
      w = c.getBoundingClientRect().width,
      da = Math.abs(x - SM.a) * w,
      db = Math.abs(x - SM.b) * w;
    drag = da <= db ? "a" : "b";
    c.setPointerCapture(e.pointerId);
    mv(e);
  });
  const mv = (e) => {
    if (!drag) return;
    const x = fx(e),
      min = Math.min(0.5, 200 / (SM.buf ? SM.buf.length : 1));
    if (drag === "a") SM.a = Math.min(x, SM.b - min);
    else SM.b = Math.max(x, SM.a + min);
    smInfo();
    smDraw();
  };
  c.addEventListener("pointermove", mv);
  const up = () => {
    drag = null;
  };
  c.addEventListener("pointerup", up);
  c.addEventListener("pointercancel", up);
  addEventListener("resize", () => {
    if (!$("smp").hidden) smDraw();
  });
})();
function smPrevStop() {
  if (SM.prev) {
    try {
      SM.prev.onended = null;
      SM.prev.stop();
    } catch (e) {}
    SM.prev = null;
  }
  SM.pp = null;
  cancelAnimationFrame(SM.praf);
  $("smpprev").textContent = "Preview";
}
function smPreview() {
  if (!SM.buf) return;
  if (SM.prev) {
    smPrevStop();
    smDraw();
    return;
  }
  init();
  ctx.resume();
  const b = SM.buf,
    pb = smFinal();
  if (!pb) return;
  const s = ctx.createBufferSource();
  s.buffer = pb;
  s.connect(ctx.destination);
  const d = pb.duration,
    t0 = ctx.currentTime;
  s.start(0);
  SM.prev = s;
  $("smpprev").textContent = "Stop";
  s.onended = () => {
    smPrevStop();
    smDraw();
  };
  const f = () => {
    if (!SM.prev) return;
    const p = Math.min(d, ctx.currentTime - t0);
    SM.pp = SM.a + (p / d) * (SM.b - SM.a);
    smDraw();
    SM.praf = requestAnimationFrame(f);
  };
  f();
}
function smFinal() {
  const b = SM.buf;
  if (!b) return null;
  const sr = b.sampleRate,
    s = Math.max(0, Math.floor(SM.a * b.length)),
    e = Math.min(b.length, Math.max(s + 1, Math.ceil(SM.b * b.length))),
    n = e - s,
    o = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) o.getChannelData(c).set(b.getChannelData(c).subarray(s, e));
  if ($("smpnorm").getAttribute("aria-pressed") === "true") {
    let pk = 0;
    for (let c = 0; c < 2; c++) {
      const d = o.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const v = Math.abs(d[i]);
        if (v > pk) pk = v;
      }
    }
    if (pk > 1e-4) {
      const k = Math.pow(10, -1 / 20) / pk;
      for (let c = 0; c < 2; c++) {
        const d = o.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] *= k;
      }
    }
  }
  if ($("smpfade").getAttribute("aria-pressed") === "true") {
    const f = Math.min(Math.floor(sr * 0.004), Math.floor(n / 2));
    for (let c = 0; c < 2; c++) {
      const d = o.getChannelData(c);
      for (let i = 0; i < f; i++) {
        const k = i / f;
        d[i] *= k;
        d[n - 1 - i] *= k;
      }
    }
  }
  return o;
}
const smName = () => ($("smpname").value.trim() || "Recording") + ".wav";
function smClose() {
  smPrevStop();
  if (SM.mode === "rec") smStop();
  smKill();
  SM.mode = "idle";
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch (e) {}
  $("smp").hidden = true;
  smUi();
}
function smOpen() {
  init();
  smPlayUi();
  const tab =
    !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) &&
    !/iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  const s = $("smpsrc");
  if (tab && ![...s.options].some((o) => o.value === "tab")) {
    const o = document.createElement("option");
    o.value = "tab";
    o.textContent = "Tab audio (Chrome / Edge)";
    s.appendChild(o);
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) smMsg("This browser can’t record audio here.");
  $("smp").hidden = false;
  smUi();
  smDraw();
}
$("smpbtn").onclick = () => {
  if (S.mix || S.sv || S.gv) showView("main");
  else smOpen();
};
$("smpx").onclick = smClose;
$("smpen").onclick = () => {
  if ((SM.stream || SM.res) && SM.mode === "idle") {
    smKill();
    smMsg("Input is off. Tap Enable input to turn it back on.");
    smUi();
  } else if (!(SM.stream || SM.res)) smEnable();
};
$("smpplaybtn").onclick = () => {
  S.playing ? stop() : start();
};
$("smpch").onchange = smRoute;
try {
  navigator.mediaDevices.addEventListener("devicechange", () => {
    if (!$("smp").hidden) smDevs();
  });
} catch (e) {}
$("smprec").onclick = smRecord;
$("smpstop").onclick = smStop;
$("smpprev").onclick = smPreview;
$("smpsrc").onchange = () => {
  smUi();
  if ($("smpsrc").value === "out") {
    smEnable();
    return;
  }
  if (SM.res) smKill();
  $("smpdev").hidden = $("smpsrc").value !== "mic" || $("smpdev").options.length < 2;
  smMsg(
    $("smpsrc").value === "tab"
      ? "Tap “Enable input”, pick a Chrome tab and tick “Share tab audio”."
      : "Tap “Enable input” to allow the microphone or line in.",
  );
};
$("smpdev").onchange = () => {
  if (SM.stream && SM.mode === "idle") smEnable();
};
[["smpwait"], ["smpplay"], ["smpnorm"], ["smpfade"]].forEach(
  ([i]) =>
    ($(i).onclick = () => {
      const b = $(i);
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
    }),
);
$("smpnorm").addEventListener("click", () => {
  smInfo();
  smDraw();
});
smGainUi();
$("smpgain").oninput = (e) => {
  SMG = +e.target.value;
  smGainUi();
  if (SM.src && !SM.res) SM.src.gain.value = Math.pow(10, SMG / 20);
  try {
    localStorage.setItem("digibox.smgain", SMG);
  } catch (x) {}
};
$("smpsrc").addEventListener("change", () => {
  $("smpgain").disabled = $("smpsrc").value === "out";
});
$("lprec").onclick = lpPress;
$("lpundo").onclick = lpUndo;
$("lpclr").onclick = lpClear;
$("lpuse").onclick = lpUse;
$("lpplay").onclick = () => {
  if (LPR.muted) lpPlay();
  else lpStop();
  lpUi();
};
["lpcnt", "lppat"].forEach(
  (i) =>
    ($(i).onclick = () => {
      const b = $(i);
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
    }),
);
$("lplat").value = LPR.lat;
$("lplat").onchange = () => {
  LPR.lat = Math.max(0, Math.min(400, +$("lplat").value || 0));
  $("lplat").value = LPR.lat;
  try {
    localStorage.setItem("dbxlat", String(LPR.lat));
  } catch (e) {}
  if (LPR.buf) {
    lpMix();
    if (!LPR.muted) lpPlay();
  }
};
$("smpmon").onclick = () => {
  const b = $("smpmon"),
    on = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", on ? "true" : "false");
  if (SM.mon) SM.mon.gain.value = on ? 1 : 0;
};
$("smpadd").onclick = () => {
  const o = smFinal();
  if (!o) return;
  smPrevStop();
  addPool(o, smName());
  S.msg = "Added “" + $("smpname").value + "” to the sample pool.";
  smMsg("Added to the pool. You can keep recording.");
  queueSave();
  paint();
};
$("smpuse").onclick = () => {
  const o = smFinal();
  if (!o) return;
  smPrevStop();
  addPool(o, smName());
  useBuf(o, smName());
  smMsg("Loaded on track " + (S.sel + 1) + ".");
  paint();
};
$("smpdl").onclick = () => {
  const o = smFinal();
  if (!o) return;
  const bl = new Blob([wavBytes(o, 24)], { type: "audio/wav" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(bl);
  a.download = smName();
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(a.href);
  }, 2000);
};
$("smpdis").onclick = () => {
  smPrevStop();
  SM.buf = null;
  $("smptm").textContent = "0:00.0";
  $("smpinfo").textContent = "";
  smMsg(SM.stream || SM.res ? "Discarded. Press Record." : "Discarded.");
  smDraw();
  smUi();
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("smp").hidden) smClose();
});
async function smLoadFile(f, toPool) {
  try {
    init();
    if (ctx.state === "suspended") await ctx.resume();
    const src = await ctx.decodeAudioData(await f.arrayBuffer()),
      n = src.length,
      b = ctx.createBuffer(2, n, src.sampleRate);
    b.getChannelData(0).set(src.getChannelData(0));
    b.getChannelData(1).set(src.getChannelData(src.numberOfChannels > 1 ? 1 : 0));
    const nm = f.name.replace(/\.[^.]+$/, "").slice(0, 24) || "Import";
    if (toPool) {
      addPool(b, nm + ".wav");
      return true;
    }
    smPrevStop();
    if (SM.mode === "rec") smStop();
    SM.buf = b;
    SM.a = 0;
    SM.b = 1;
    $("smpname").value = nm;
    $("smptm").textContent = smT(b.duration);
    smInfo();
    smDraw();
    smUi();
    smMsg("Loaded “" + f.name + "”. Drag the handles to trim, then add it to the pool.");
    return true;
  } catch (e) {
    smMsg("Couldn’t read “" + f.name + "”. Try a WAV, MP3, M4A or a video that has sound.");
    return false;
  }
}
async function smFiles(files) {
  files = [...files];
  if (!files.length) return;
  const ok = await smLoadFile(files[0], false);
  let extra = 0;
  for (const f of files.slice(1)) if (await smLoadFile(f, true)) extra++;
  if (extra) {
    smMsg(
      $("smpmsg").textContent +
        " " +
        extra +
        " more file" +
        (extra === 1 ? " was" : "s were") +
        " added straight to the pool.",
    );
    poolPaint();
    queueSave();
  }
}
$("smpimp").onclick = () => $("smpfile").click();
$("smpfile").onchange = (e) => {
  const f = e.target.files;
  if (f && f.length) smFiles(f);
  e.target.value = "";
};
{
  const o = $("smp");
  let dc = 0;
  const has = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  o.addEventListener("dragenter", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    dc++;
    o.classList.add("drop");
  });
  o.addEventListener("dragover", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  o.addEventListener("dragleave", (e) => {
    if (!has(e)) return;
    dc = Math.max(0, dc - 1);
    if (!dc) o.classList.remove("drop");
  });
  o.addEventListener("drop", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    dc = 0;
    o.classList.remove("drop");
    smFiles(e.dataTransfer.files);
  });
}

S.follow = true;
