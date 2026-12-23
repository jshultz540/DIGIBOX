/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 18-midi.js: MIDI out, in, clock and arpeggiator. */
const mNN = (n) => {
  n = Math.round(n);
  return (
    ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][((n % 12) + 12) % 12] +
    (Math.floor(n / 12) - 1) +
    " (" +
    n +
    ")"
  );
};
function moOuts(tr) {
  if (!tr.mp) return [];
  if (!MA) {
    if (!MO.req && navigator.requestMIDIAccess) {
      MO.req = true;
      midiInit();
    }
    return [];
  }
  const a = [];
  MA.outputs.forEach((o) => {
    if (tr.mp === "all" || o.id === tr.mp) a.push(o);
  });
  return a;
}
function moSend(o, msg, t) {
  try {
    o.send(msg, performance.now() + Math.max(0, t - ctx.currentTime) * 1000);
  } catch (e) {}
}
function moCtl(ti, outs, ch, p, t) {
  const s = MO.last[ti] || (MO.last[ti] = {}),
    mod = Math.round(p.mmod),
    at = Math.round(p.mat),
    pb = Math.max(0, Math.min(16383, Math.round(8192 + p.mpb * 8191)));
  if (s.ch !== ch || s.nx !== outs.length) {
    s.ch = ch;
    s.nx = outs.length;
    s.mod = s.at = s.pb = null;
  }
  if (s.mod !== mod) {
    outs.forEach((o) => moSend(o, [0xb0 | ch, 1, mod], t - 0.002));
    s.mod = mod;
  }
  if (s.at !== at) {
    outs.forEach((o) => moSend(o, [0xd0 | ch, at], t - 0.002));
    s.at = at;
  }
  if (s.pb !== pb) {
    outs.forEach((o) => moSend(o, [0xe0 | ch, pb & 127, pb >> 7], t - 0.002));
    s.pb = pb;
  }
}
function moOn(ti, outs, ch, n, v, t, len, pat) {
  const key = ti + "|" + ch + "|" + n,
    old = MO.held.get(key);
  if (old) {
    old.dead = true;
    MO.held.delete(key);
    outs.forEach((o) => moSend(o, [0x80 | ch, n, 0], Math.max(ctx.currentTime, t - 0.001)));
  }
  outs.forEach((o) => {
    moSend(o, [0x90 | ch, n, v], t);
    if (pat > 0) moSend(o, [0xa0 | ch, n, pat], t + 0.001);
  });
  if (len > 0) {
    const e = { t: t + len, t0: t, key, ti, ch, n, outs, dead: false };
    MO.held.set(key, e);
    MO.q.push(e);
  }
}
function midiTrig(ti, si, t, sd, ov) {
  if (ctx instanceof OfflineAudioContext) return;
  const tr = S.tracks[ti],
    p = { ...tr.p, ...prO(ti), ...scMix(ti), ...(tr.steps[si] || {}).lk, ...ov };
  flashTr(ti, t);
  const outs = moOuts(tr);
  if (!outs.length) return;
  const ch = (p.mch | 0) & 15,
    v = Math.max(1, Math.min(127, Math.round(p.mvel))),
    len = Math.max(0.05, p.mlen) * sd,
    pat = Math.max(0, Math.min(127, Math.round(p.mpat)));
  moCtl(ti, outs, ch, p, t);
  [...new Set([p.mnote, ...(p.mpn || [])].map((n) => Math.max(0, Math.min(127, Math.round(n)))))].forEach((n) =>
    moOn(ti, outs, ch, n, v, t, len, pat),
  );
}
function moPump() {
  if (!ctx || !MO.q.length) return;
  const now = ctx.currentTime,
    rest = [];
  for (const e of MO.q) {
    if (e.dead) continue;
    if (e.t < now + 0.12) {
      e.outs.forEach((o) => moSend(o, [0x80 | e.ch, e.n, 0], e.t));
      if (MO.held.get(e.key) === e) MO.held.delete(e.key);
    } else rest.push(e);
  }
  MO.q = rest;
}
setInterval(moPump, 25);
function moAllOff() {
  const snd = (o, m) => {
    try {
      o.send(m);
    } catch (e) {}
  };
  for (const e of MO.q) {
    if (!e.dead) e.outs.forEach((o) => snd(o, [0x80 | e.ch, e.n, 0]));
    /* a note-on that is already sent for later (a ratchet) needs its own note-off */
    if (ctx && e.t0 > ctx.currentTime) e.outs.forEach((o) => moSend(o, [0x80 | e.ch, e.n, 0], e.t0 + 0.002));
  }
  MO.q = [];
  MO.held.clear();
  for (const k in MO.live) {
    const l = MO.live[k];
    l.outs.forEach((o) => snd(o, [0x80 | l.ch, l.n, 0]));
  }
  MO.live = {};
  MO.rec = {};
  if (typeof S !== "undefined" && S.tracks)
    S.tracks.forEach((tr) => {
      if (mdOn(tr) && tr.mp && MA) moOuts(tr).forEach((o) => snd(o, [0xb0 | ((tr.p.mch | 0) & 15), 123, 0]));
    });
  MO.last = {};
}
function moNote(sm, vel, at) {
  const ti = S.sel,
    tr = S.tracks[ti],
    outs = moOuts(tr),
    ch = (tr.p.mch | 0) & 15,
    mn = Math.max(0, Math.min(127, 60 + sm)),
    v = Math.max(1, Math.min(127, vel != null ? Math.round(vel * 127) : Math.round(tr.p.mvel))),
    sd = 60 / $("bpm").value / 4,
    t = at || ctx.currentTime + 0.003,
    id = MO.lastId;
  if (outs.length) {
    if (id) {
      const key = ti + "|" + ch + "|" + mn,
        old = MO.held.get(key);
      if (old) {
        old.dead = true;
        MO.held.delete(key);
      }
      outs.forEach((o) => {
        moSend(o, [0x80 | ch, mn, 0], t - 0.001);
        moSend(o, [0x90 | ch, mn, v], t);
      });
      MO.live[id] = { outs, ch, n: mn };
    } else moOn(ti, outs, ch, mn, v, t, Math.max(0.05, tr.p.mlen) * sd, 0);
  }
  flashTr(ti, t);
  const rec = () => {
    if (S.lock && S.ed !== null) {
      moPut(tr, S.ed, mn, v, "L" + ti + ":" + S.ed);
      paint();
    } else if (S.playing && S.rec) moRec(tr, mn, v, id);
  };
  if (at) setTimeout(rec, Math.max(0, (at - ctx.currentTime) * 1000));
  else rec();
}
function moPut(tr, idx, mn, v, key) {
  const s = tr.steps[idx],
    now = ctx.currentTime,
    add = RCN && RCN.k === key && s.on && (key[0] !== "L" || now - RCN.t < 0.7);
  RCN = { k: key, t: now };
  if (add) {
    const all = [s.lk.mnote, ...(s.lk.mpn || [])];
    if (!all.includes(mn)) s.lk.mpn = [...(s.lk.mpn || []), mn];
    return true;
  }
  s.on = true;
  s.lk.mnote = mn;
  delete s.lk.mpn;
  s.lk.mvel = v;
  return false;
}
function moRec(tr, mn, v, id) {
  const j = curIdx(tr);
  if (j === null) return;
  const sd = 60 / $("bpm").value / 4,
    L = tr.steps.length;
  let f = S.stT != null ? (ctx.currentTime - S.stT) / sd : 0;
  f = Math.max(0, Math.min(0.999, f));
  const g = QG[G.qg | 0][1],
    P = j + f,
    Q = G.qon ? Math.round(P / g) * g : P;
  let st = Math.floor(Q + 1e-6),
    mt = Q - st;
  if (mt >= 0.5) {
    st++;
    mt -= 1;
  }
  if (Math.abs(mt) < 0.001) mt = 0;
  const ix = ((st % L) + L) % L,
    s = tr.steps[ix],
    chord = moPut(tr, ix, mn, v, S.sel + ":" + ix + ":" + S.loop);
  if (mt) s.lk.mt = mt;
  else delete s.lk.mt;
  if (id && !chord) MO.rec[id] = { s, t: ctx.currentTime };
  paint();
}
function moRel(id) {
  const l = MO.live[id];
  if (l) {
    l.outs.forEach((o) => moSend(o, [0x80 | l.ch, l.n, 0], ctx.currentTime));
    delete MO.live[id];
  }
  const r = MO.rec[id];
  if (r) {
    delete MO.rec[id];
    if (S.playing && ctx) {
      const sd = 60 / $("bpm").value / 4,
        g = QG[G.qg | 0][1];
      let L = (ctx.currentTime - r.t) / sd;
      if (G.qon) L = Math.max(g, Math.round(L / g) * g);
      r.s.lk.mlen = Math.max(0.1, Math.min(16, Math.round(L * 100) / 100));
    }
  }
}
function moIn(d) {
  const s = d[0] & 0xf0,
    tr = S.tracks[S.sel],
    ch = (tr.p.mch | 0) & 15;
  let k, v;
  if (s === 0xb0 && d[1] === 1) {
    k = "mmod";
    v = d[2];
  } else if (s === 0xd0) {
    k = "mat";
    v = d[1];
  } else if (s === 0xa0) {
    k = "mpat";
    v = d[2];
  } else if (s === 0xe0) {
    k = "mpb";
    v = Math.max(-1, Math.min(1, (((d[2] << 7) | d[1]) - 8192) / 8191));
  } else return false;
  const st = MO.last[S.sel] || (MO.last[S.sel] = {});
  moOuts(tr).forEach((o) => {
    try {
      o.send(
        k === "mmod"
          ? [0xb0 | ch, 1, d[2]]
          : k === "mat"
            ? [0xd0 | ch, d[1]]
            : k === "mpat"
              ? [0xa0 | ch, d[1], d[2]]
              : [0xe0 | ch, d[1], d[2]],
      );
    } catch (e) {}
  });
  if (k === "mmod") st.mod = v;
  else if (k === "mat") st.at = v;
  else if (k === "mpb") st.pb = (d[2] << 7) | d[1];
  const rest = k === "mpb" ? Math.abs(v) < 0.01 : v === 0;
  if (S.lock && S.ed !== null) {
    const e = tr.steps[S.ed];
    if (e) {
      e.lk[k] = v;
      S.dirty = 1;
    }
  } else if (S.rec && S.playing) {
    if (rest) delete MO.fill[k];
    else MO.fill[k] = v;
    const i = curIdx(tr);
    if (i !== null) {
      tr.steps[i].lk[k] = v;
      S.dirty = 1;
    }
  }
  return true;
}
function moFill() {
  if (!(S.rec && S.playing)) return;
  const tr = S.tracks[S.sel];
  if (!mdOn(tr)) return;
  const i = curIdx(tr);
  if (i === null) return;
  let any = 0;
  for (const k in MO.fill) {
    tr.steps[i].lk[k] = MO.fill[k];
    any = 1;
  }
  if (any) S.dirty = 1;
}
function moPortFill(sel) {
  const tr = S.tracks[S.sel],
    cur = tr.mp || "";
  sel.innerHTML = "";
  sel.add(new Option("None", ""));
  if (MA) {
    sel.add(new Option("All outputs", "all"));
    MA.outputs.forEach((o) => sel.add(new Option(o.name || o.id, o.id)));
  }
  if (cur && ![...sel.options].some((o) => o.value === cur))
    sel.add(new Option(MA ? "(not connected)" : "(saved port, tap to connect)", cur));
  sel.value = cur;
}
function moPortUI() {
  const tr = S.tracks[S.sel];
  if (PAGE !== "Source" || !mdOn(tr)) return;
  const d = document.createElement("div");
  d.className = "kn";
  d.id = "k_mp";
  d.innerHTML = '<label for="i_mp">MIDI output</label><select id="i_mp"></select>';
  K.insertBefore(d, K.firstChild);
  const sel = d.querySelector("select");
  moPortFill(sel);
  sel.onfocus = sel.onmousedown = async () => {
    if (!MA) {
      await midiInit();
      moPortFill(sel);
    }
  };
  sel.onchange = () => {
    tr.mp = sel.value;
    MO.last[S.sel] = {};
    queueSave();
    S.msg = tr.mp
      ? "This track now sends MIDI to " +
        (sel.selectedOptions[0] ? sel.selectedOptions[0].text : "the port") +
        " on channel " +
        (((tr.p.mch | 0) & 15) + 1) +
        "."
      : "No output chosen. This track sends nothing.";
    paint();
  };
  if (!navigator.requestMIDIAccess) {
    const hh = document.createElement("div");
    hh.className = "hint";
    hh.style.gridColumn = "1/-1";
    hh.textContent = "This browser can't send MIDI. Use Chrome, Edge or Opera on a computer or Android.";
    K.appendChild(hh);
  }
}

for (let o = -3; o <= 3; o++) $("midoct").add(new Option((o > 0 ? "+" : "") + o, o, false, o === 0));
function midiSt(t) {
  $("midis").textContent = t;
}
async function midiInit() {
  if (MA) return true;
  if (!navigator.requestMIDIAccess) {
    midiSt("This browser has no MIDI support. Use Chrome, Edge or Opera on a computer or Android.");
    return false;
  }
  try {
    MA = await navigator.requestMIDIAccess();
    MA.onstatechange = midiList;
    return true;
  } catch (e) {
    midiSt(
      e && e.name === "SecurityError"
        ? "MIDI access was blocked. Allow it in the browser's site settings."
        : "Could not open MIDI: " + ((e && e.message) || e),
    );
    return false;
  }
}
function midiList() {
  {
    const q = $("i_mp");
    if (q) moPortFill(q);
  }
  const sel = $("midin"),
    cur = MID;
  sel.innerHTML = "";
  sel.add(new Option("Off", "off"));
  if (!MA) return;
  sel.add(new Option("All inputs", "all"));
  MA.inputs.forEach((i) => sel.add(new Option(i.name || i.id, i.id)));
  if ([...sel.options].some((o) => o.value === cur)) sel.value = cur;
  else {
    sel.value = "off";
    MID = "off";
  }
  midiBind();
  xcFill();
  const n = MA.inputs.size;
  midiSt(
    MID === "off"
      ? n
        ? n + " device" + (n > 1 ? "s" : "") + " found."
        : "No MIDI devices found. Plug one in."
      : "Listening. Play notes to hear the selected track. Turn on Chromatic keys, then Rec and play to record.",
  );
}
function xcFill() {
  const xs = $("xcin");
  if (!xs) return;
  const cur = XC.id;
  xs.innerHTML = "";
  xs.add(new Option("Off (internal clock)", "off"));
  if (MA) MA.inputs.forEach((i) => xs.add(new Option(i.name || i.id, i.id)));
  if (cur !== "off" && ![...xs.options].some((o) => o.value === cur))
    xs.add(new Option("Saved device (not found)", cur));
  xs.value = cur;
}
function midiBind() {
  if (!MA) return;
  MA.inputs.forEach((i) => {
    const nt = MID === "all" || MID === i.id,
      cl = XC.on && XC.id === i.id;
    i.onmidimessage =
      nt || cl
        ? (e) => {
            const b = e.data[0];
            if (b >= 0xf8 || b === 0xf2) {
              if (cl) xcMsg(e);
              return;
            }
            if (nt) midiMsg(e);
          }
        : null;
  });
}
function xcAt(ts) {
  const s = ctx.currentTime - performance.now() / 1000,
    w = XC.w || (XC.w = []);
  w.push(s);
  if (w.length > 64) w.shift();
  let m = -1e9;
  for (const v of w) if (v > m) m = v;
  return ts / 1000 + m;
}
const xcLocked = () => XC.on && performance.now() - XC.lock < 1000;
function xcSt() {
  const e = $("xcs");
  if (!e) return;
  e.textContent = !XC.on
    ? ""
    : xcLocked()
      ? "Locked to the host at " + XC.bpm.toFixed(1) + " BPM."
      : "Waiting for clock from the host.";
}
function xcPos(n) {
  const c = cycLen();
  S.ab = n;
  S.pos = n % c;
  S.loop = Math.floor(n / c);
  XC.cnt = 0;
  XC.q = [];
}
function xcMsg(e) {
  const d = e.data,
    ts = e.timeStamp || performance.now(),
    b = d[0];
  if (b === 0xf8) {
    const dt = ts - XC.last;
    XC.last = ts;
    XC.lock = performance.now();
    if (dt > 4 && dt < 250) {
      XC.iv.push(dt);
      if (XC.iv.length > 24) XC.iv.shift();
      if (XC.iv.length >= 12) {
        const a = XC.iv.reduce((x, y) => x + y, 0) / XC.iv.length,
          bp = Math.max(20, Math.min(400, Math.round((6e4 / (a * 24)) * 10) / 10));
        XC.bpm = bp;
        if (Math.abs(bp - +$("bpm").value) >= 0.1) $("bpm").value = bp;
      }
    } else XC.iv = [];
    if (S.playing && ctx) {
      const at = xcAt(ts);
      if (XC.cnt % 6 === 0) {
        XC.q.push(Math.max(ctx.currentTime + 0.003, at + XC.d));
        tick();
      }
      XC.cnt++;
    }
    return;
  }
  if (b === 0xfa) {
    XC.spp = 0;
    if (S.playing) stop();
    start();
    return;
  }
  if (b === 0xfb) {
    if (!S.playing) {
      start();
      xcPos(XC.spp);
    }
    return;
  }
  if (b === 0xfc) {
    if (S.playing) stop();
    return;
  }
  if (b === 0xf2) {
    XC.spp = d[1] | (d[2] << 7);
    if (S.playing) xcPos(XC.spp);
  }
}
function midiMsg(e) {
  const d = e.data,
    s = d[0] & 0xf0;
  if (mmHandle(d)) return;
  if (msIn(d)) return;
  if (mdOn(S.tracks[S.sel]) && moIn(d)) return;
  if ((S.tracks[S.sel].p.mach | 0) === 3 && !(S.tracks[S.sel].p.cchrom > 0)) {
    if (s === 0x90 && d[2] > 0) chopHit(d[1] - 36, d[2] / 127);
    return;
  }
  if (s === 0x90 && d[2] > 0) noteOn(d[1] - 60 + MOCT * 12, d[2] / 127, "m" + d[1]);
  else if (s === 0x80 || s === 0x90) noteOff("m" + d[1]);
}
$("midin").onchange = async (e) => {
  const v = e.target.value;
  MID = v;
  midiBind();
  try {
    localStorage.setItem("digibox.midi", v);
  } catch (x) {}
  midiList();
};
$("midin").onfocus = $("midin").onmousedown = async () => {
  if (!MA) {
    await midiInit();
    midiList();
  }
};
$("xcin").onfocus = $("xcin").onmousedown = async () => {
  if (!MA) {
    await midiInit();
    midiList();
  }
};
$("xcin").onchange = (e) => {
  const v = e.target.value;
  XC.id = v;
  XC.on = v !== "off";
  XC.q = [];
  XC.iv = [];
  XC.lock = 0;
  try {
    localStorage.setItem("digibox.xcin", v);
  } catch (x) {}
  midiBind();
  xcSt();
  if (!XC.on) $("bpm").readOnly = false;
};
$("xcd").onchange = (e) => {
  XC.d = +e.target.value / 1000;
  try {
    localStorage.setItem("digibox.xcd", e.target.value);
  } catch (x) {}
};
setInterval(() => {
  $("bpm").readOnly = xcLocked();
  xcSt();
}, 500);
(async () => {
  let v = null,
    dl = null;
  try {
    v = localStorage.getItem("digibox.xcin");
    dl = localStorage.getItem("digibox.xcd");
  } catch (x) {}
  if (dl && [...$("xcd").options].some((o) => o.value === dl)) {
    $("xcd").value = dl;
    XC.d = +dl / 1000;
  }
  if (v && v !== "off" && navigator.requestMIDIAccess && (await midiInit())) {
    XC.id = v;
    XC.on = true;
    midiList();
  }
})();
$("latsel").value = String(LAT);
$("latsel").onchange = (e) => {
  try {
    localStorage.setItem("digibox.lat", e.target.value);
  } catch (x) {}
  S.msg = "Audio latency changed. Reload the page to apply it.";
  paint();
  latInfo();
};
function latInfo() {
  const e = $("latinfo");
  if (!e) return;
  const dev = ctx ? Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000) : null,
    chain = LAT >= 1 ? (G.cmp > 0 ? 6 : 0) : 12;
  e.textContent =
    (dev === null ? "Starts when audio starts. " : "Browser and device about " + dev + " ms. ") +
    "Master chain adds about " +
    chain +
    " ms. Most of the rest is your audio interface's buffer size.";
}
setInterval(() => {
  const m = $("menu");
  if (m && !m.hidden) latInfo();
}, 1000);
$("midoct").onchange = (e) => {
  MOCT = +e.target.value;
  try {
    localStorage.setItem("digibox.moct", MOCT);
  } catch (x) {}
};
(async () => {
  let v = null,
    o = 0;
  try {
    v = localStorage.getItem("digibox.midi");
    o = +localStorage.getItem("digibox.moct") || 0;
  } catch (x) {}
  MOCT = Math.max(-3, Math.min(3, o));
  $("midoct").value = MOCT;
  if (v && v !== "off" && navigator.requestMIDIAccess && (await midiInit())) {
    MID = v;
    midiList();
    $("midin").value = MID;
  }
})();
const ARR = [
    ["1/4", 4],
    ["1/8", 2],
    ["1/16", 1],
    ["1/32", 0.5],
    ["1/16T", 2 / 3],
    ["1/8T", 4 / 3],
  ],
  ARP = { on: false, hold: false, mode: 0, rate: 2, held: [], down: new Set(), i: 0, dir: 1, nx: null };
ARR.forEach(([n], i) => $("arprate").add(new Option(n, i, false, i === 2)));
function arpUI() {
  $("arpon").classList.toggle("on", ARP.on);
  $("arpon").setAttribute("aria-pressed", ARP.on);
  $("arphold").classList.toggle("on", ARP.hold);
  $("arphold").setAttribute("aria-pressed", ARP.hold);
}
function arpClear() {
  ARP.held = [];
  ARP.down.clear();
  ARP.nx = null;
  ARP.i = 0;
  ARP.dir = 1;
}
function noteOn(sm, vel, id) {
  sm = ksSnap(sm);
  if (!ARP.on) {
    MO.lastId = id;
    if ([6, 7, 8].includes(S.tracks[S.sel].p.mach | 0)) LH.add(id);
    try {
      note(sm, vel);
    } finally {
      MO.lastId = null;
    }
    return;
  }
  init();
  ctx.resume();
  if (ARP.hold && ARP.down.size === 0) {
    ARP.held = [];
    ARP.nx = null;
  }
  if (!ARP.held.length) {
    ARP.i = 0;
    ARP.dir = 1;
  }
  ARP.held.push({ sm, v: vel, id });
  ARP.down.add(id);
}
function noteOff(id) {
  moRel(id);
  liveUp(id);
  gateOff(id);
  if (!ARP.on || !ARP.down.has(id)) return;
  ARP.down.delete(id);
  if (!ARP.hold) {
    ARP.held = ARP.held.filter((h) => h.id !== id);
    if (!ARP.held.length) ARP.nx = null;
  }
}
addEventListener("blur", () => {
  if (ARP.on) {
    ARP.down.clear();
    if (!ARP.hold) {
      ARP.held = [];
      ARP.nx = null;
    }
  }
});
function arpTick() {
  if (!ARP.on || !ctx || !ARP.held.length) {
    ARP.nx = null;
    return;
  }
  const sd = 60 / $("bpm").value / 4,
    iv = sd * ARR[ARP.rate][1];
  if (ARP.nx === null) ARP.nx = S.playing ? Math.max(next, ctx.currentTime + 0.005) : ctx.currentTime + 0.01;
  while (ARP.nx < ctx.currentTime + 0.12 && ARP.held.length) {
    const L = [...ARP.held].sort((a, b) => a.sm - b.sm),
      n = L.length;
    let k;
    if (ARP.mode === 2) k = Math.floor(Math.random() * n);
    else if (ARP.mode === 1 && n > 1) {
      const sq = [];
      for (let x = 0; x < n; x++) sq.push(x);
      for (let x = n - 2; x > 0; x--) sq.push(x);
      k = sq[ARP.i % sq.length];
      ARP.i++;
    } else {
      k = ARP.i % n;
      ARP.i++;
    }
    k = Math.max(0, Math.min(n - 1, k));
    if (aud(S.sel)) note(L[k].sm, L[k].v, ARP.nx);
    ARP.nx += iv;
  }
}
setInterval(arpTick, 25);
$("arpon").onclick = () => {
  ARP.on = !ARP.on;
  arpClear();
  S.msg = ARP.on
    ? "Arp is on. Hold keys to arpeggiate them. Turn on Hold to keep the notes going after you let go."
    : "";
  arpUI();
  paint();
};
$("arphold").onclick = () => {
  ARP.hold = !ARP.hold;
  if (!ARP.hold) {
    ARP.held = ARP.held.filter((h) => ARP.down.has(h.id));
    if (!ARP.held.length) ARP.nx = null;
  }
  S.msg = ARP.hold ? "Hold is on. The notes keep playing after you let go. Play a new chord to replace them." : "";
  arpUI();
  paint();
};
$("arpmode").onchange = (e) => {
  ARP.mode = +e.target.value;
  ARP.i = 0;
  ARP.dir = 1;
};
$("arprate").onchange = (e) => {
  ARP.rate = +e.target.value;
  ARP.nx = null;
};
$("chrom").onclick = () => {
  const t = S.tracks[S.sel],
    wasW = (t.p.mach | 0) === 2;
  if ((t.p.mach | 0) === 1 || wasW) t.p.mach = 0;
  t.p.kb = wasW ? 1 : t.p.kb > 0 ? 0 : 1;
  if (PAGE === "Machine") buildK();
  S.msg =
    t.p.kb > 0
      ? "Chromatic keys are on: play with A to ; (white) and W E T Y U O P (black). Z and X shift the octave. Notes only play, so you can jam along. Turn on Rec to record them onto the current step while the sequencer runs. In Lock mode, they set the selected step."
      : "";
  queueSave();
  paint();
};
addEventListener("keydown", (e) => {
  if (!S.chrom || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "z" || k === "x") {
    octSet(k === "x" ? 1 : -1);
  } else if (k in KM) noteOn(KM[k] + S.oct * 12, undefined, "c" + k);
});
addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (k in KM) noteOff("c" + k);
});
$("chop").onclick = () => {
  const t = S.tracks[S.sel],
    C = cutsOf(t, t.p);
  if (!C) return;
  const n = Math.min(C.length - 1, t.steps.length);
  t.steps.forEach((s, i) => {
    s.lk = {};
    s.cond = "always";
    s.on = i < n;
    if (s.on) s.lk.slice = i + 1;
  });
  S.ed = null;
  S.msg =
    "Laid " +
    n +
    " slice" +
    (n === 1 ? "" : "s") +
    " onto the first " +
    n +
    " steps. In Lock mode, pick a step and change its Slice to rearrange.";
  paint();
};
