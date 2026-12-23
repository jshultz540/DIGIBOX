/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 12-keys-pads.js: Piano keys, chromatic notes, chop pads. */
const NN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
  KM = {
    a: 0,
    w: 1,
    s: 2,
    e: 3,
    d: 4,
    f: 5,
    t: 6,
    g: 7,
    y: 8,
    h: 9,
    u: 10,
    j: 11,
    k: 12,
    o: 13,
    l: 14,
    p: 15,
    ";": 16,
  };
S.oct = 0;
S.chrom = false;
function note(sm, vel, at) {
  init();
  ctx.resume();
  if (mdOn(S.tracks[S.sel])) {
    moNote(sm, vel, at);
    return;
  }
  const ti = S.sel,
    tr = S.tracks[ti],
    tu = Math.max(-24, Math.min(24, tr.p.tune + sm)),
    lv = vel != null ? Math.max(0.01, Math.min(1, tr.p.level * vel)) : null,
    ov = { tune: tu };
  if (lv !== null) ov.level = lv;
  if ([6, 7, 8].includes(tr.p.mach | 0)) {
    if (vel != null) ov.xvl = vel;
    if (!at && MO.lastId != null) {
      ov.live = MO.lastId;
      ov.ahold = 1;
      ov.gate = 300;
    }
  }
  if ((tr.p.mach | 0) === 3 && tr.p.cchrom > 0) {
    const C = tr.buf && cutsOf(tr, tr.p);
    if (C) ov.slice = Math.max(1, Math.min(S.chs || 1, C.length - 1));
  }
  trig(ti, -1, at || ctx.currentTime + (LAT >= 1 ? 0.003 : 0.005), 60 / $("bpm").value / 4, ov);
  const rec = () => {
    if (S.lock && S.ed !== null) {
      putNote(tr, S.ed, tu, lv, "L" + ti + ":" + S.ed);
      paint();
    } else if (S.playing && S.rec) recNote(tr, tu, lv);
  };
  if (at) setTimeout(rec, Math.max(0, (at - ctx.currentTime) * 1000));
  else rec();
}
let RCN = null;
function recTrig(tr) {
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
  const s = tr.steps[((st % L) + L) % L];
  s.on = true;
  if (mt) s.lk.mt = mt;
  else delete s.lk.mt;
  paint();
  return s;
}
function putNote(tr, idx, tu, lv, key) {
  const s = tr.steps[idx],
    poly = vmax(tr.p) > 1,
    now = ctx.currentTime,
    add = poly && RCN && RCN.k === key && s.on && (key[0] !== "L" || now - RCN.t < 0.7);
  RCN = { k: key, t: now };
  if (add) {
    if ((tr.p.mach | 0) === 3 && tr.p.cchrom > 0) s.lk.slice = S.chs || 1;
    const all = [s.lk.tune, ...(s.lk.pn || [])];
    if (!all.includes(tu)) s.lk.pn = [...(s.lk.pn || []), tu];
    return;
  }
  s.on = true;
  s.lk.tune = tu;
  delete s.lk.pn;
  if (lv != null) s.lk.level = lv;
  if ((tr.p.mach | 0) === 3 && tr.p.cchrom > 0) s.lk.slice = S.chs || 1;
}
function recSlice(tr, sl) {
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
    s = tr.steps[ix];
  s.on = true;
  s.lk.slice = sl;
  delete s.lk.pn;
  if (mt) s.lk.mt = mt;
  else delete s.lk.mt;
  paint();
}
function chSel() {
  const tr = S.tracks[S.sel],
    on = (tr.p.mach | 0) === 3 && tr.p.cchrom > 0,
    k = on ? (S.chs || 1) - 1 : -1;
  [...$("chpads").children].forEach((b, i) => b.classList.toggle("sel", i === k));
  [...$("chgrid").children].forEach((b, i) => b.classList.toggle("sel", i === k));
}
function chopHit(i, vel) {
  init();
  ctx.resume();
  const ti = S.sel,
    tr = S.tracks[ti],
    C = cutsOf(tr, tr.p);
  if (!C || i < 0 || i >= C.length - 1) return;
  S.chs = i + 1;
  chSel();
  const ov = { slice: i + 1 };
  if (vel != null) ov.level = Math.max(0.01, Math.min(1, tr.p.level * vel));
  trig(ti, -1, ctx.currentTime + 0.005, 60 / $("bpm").value / 4, ov);
  S.chs = i + 1;
  const pb = [...$("chpads").children, ...$("chgrid").children];
  pb.forEach((b, k) => b.classList.toggle("on", k === i || k === i + C.length - 1));
  setTimeout(() => pb.forEach((b) => b.classList.remove("on")), 160);
  if (S.lock && S.ed !== null) {
    const st = tr.steps[S.ed];
    st.on = true;
    st.lk.slice = i + 1;
    paint();
  } else if (S.playing && S.rec) recSlice(tr, i + 1);
}
$("chpool").onclick = () => {
  init();
  const tr = S.tracks[S.sel],
    C = cutsOf(tr, tr.p);
  if (!C || !tr.buf) return;
  const n = C.length - 1,
    base = tr.buf,
    sr = base.sampleRate,
    pw = String(n).length;
  let added = 0;
  for (let i = 0; i < n; i++) {
    const st = ssv(tr.p.ss && tr.p.ss[i + 1]);
    let src;
    try {
      src = Math.abs(st[3] - 1) > 0.01 ? sxGet(base, tr, tr.p, i + 1, st[3], 0) : trimOf(base, C[i], C[i + 1]);
    } catch (e) {
      src = trimOf(base, C[i], C[i + 1]);
    }
    if (!src || src.length < 8) continue;
    const o = ctx.createBuffer(src.numberOfChannels, src.length, sr),
      f = Math.min(Math.floor(sr * 0.001), Math.floor(src.length / 4)),
      g = Math.min(2, st[1]);
    for (let c = 0; c < src.numberOfChannels; c++) {
      const a = src.getChannelData(c),
        d = o.getChannelData(c);
      for (let k = 0; k < a.length; k++) {
        let v = a[k] * g;
        if (k < f) v *= k / f;
        else if (k >= a.length - f) v *= (a.length - 1 - k) / f;
        d[k] = v;
      }
    }
    const before = POOL.length;
    addPool(
      o,
      (NAMES[S.sel] === ORIG[S.sel] ? capOf(S.sel) : NAMES[S.sel]).slice(0, 16) +
        " " +
        String(i + 1).padStart(pw, "0") +
        ".wav",
    );
    if (POOL.length > before) added++;
  }
  poolPaint();
  queueSave();
  $("pool").hidden = false;
  $("poolbtn").setAttribute("aria-pressed", "true");
  $("poolbtn").classList.add("on");
  S.msg = added
    ? "Added " +
      added +
      " slice" +
      (added === 1 ? "" : "s") +
      " to the sample pool. Stretch and volume edits are included. Pitch and pan are not."
    : "These slices are already in the pool.";
  paint();
};
S.sled = false;
S.slp = 0;
S.slstr = false;
$("slstr").onclick = () => {
  S.slstr = !S.slstr;
  if (S.slstr) S.sled = false;
  S.msg = S.slstr
    ? "Stretch is on. Drag the end handle of a slice left or right to time-stretch that slice. The slice points stay where they are. Turn Stretch off to move slice points again."
    : "";
  paint();
};
$("sled").onclick = () => {
  S.sled = !S.sled;
  if (S.sled) S.slstr = false;
  S.msg = S.sled
    ? "Edit slices is on. Drag up or down on a slice in the waveform. Tap a slice to hear it. Turn it off to move the view or edit slice points."
    : "";
  paint();
};
$("slpar").onchange = (e) => {
  S.slp = +e.target.value;
  scope();
  paint();
};
$("slrst").onclick = () => {
  const t = S.tracks[S.sel];
  if (S.sc) t["sc" + S.sc].ss = {};
  else t.p.ss = {};
  S.msg = "Every slice is back to normal pitch, volume and pan" + (S.sc ? " in scene " + S.sc : "") + ".";
  queueSave();
  paint();
};
$("cclear").onclick = () => {
  S.tracks[S.sel].p.mcut = [];
  S.msg = "Cleared the slice points.";
  queueSave();
  paint();
};
$("dbnc").onclick = () => {
  dsBounce();
};
$("mkbuf").onclick = async () => {
  init();
  const i = S.sel,
    t = S.tracks[i];
  if (t.buf) return;
  try {
    if (!t.sb) await bake(i);
    const b = t.sb;
    if (!b) throw 0;
    useBuf(b, NAMES[i] === ORIG[i] ? SND[i] : NAMES[i]);
    S.msg =
      "Turned " + TN(i) + " into a sample. Warp and Chop can use it now. Load another sample any time to replace it.";
  } catch (e) {
    S.msg = "Couldn’t turn this sound into a sample.";
  }
  paint();
};
function bigPads() {
  const box = $("chgrid"),
    tr = S.tracks[S.sel],
    C = cutsOf(tr, tr.p),
    n = C ? C.length - 1 : 0,
    key = S.sel + ":" + n;
  if (box.dataset.k === key) return;
  box.dataset.k = key;
  box.innerHTML = "";
  box.style.gridTemplateColumns = "repeat(" + Math.max(1, Math.min(8, Math.ceil(Math.sqrt(n * 1.6)))) + ",1fr)";
  $("chbig").style.setProperty("--c", COL[S.sel]);
  for (let i = 0; i < n; i++) {
    const b = document.createElement("button");
    b.textContent = i + 1;
    b.setAttribute("aria-label", "Slice " + (i + 1));
    b.onpointerdown = (e) => {
      e.preventDefault();
      chopHit(i);
    };
    box.appendChild(b);
  }
}
function bigSync() {
  const o = $("chbig");
  if (o.hidden) return;
  if ((S.tracks[S.sel].p.mach | 0) !== 3) {
    bigClose();
    return;
  }
  bigPads();
  $("chbn").textContent = TL(S.sel);
  $("chplay").classList.toggle("on", !!S.playing);
  {
    const b = $("chplay"),
      k = S.playing ? "s" : "p";
    if (b.dataset.k !== k) {
      b.dataset.k = k;
      b.innerHTML = S.playing
        ? `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.2" fill="currentColor"/></svg>`
        : `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 1.8v12.4L14 8z" fill="currentColor"/></svg>`;
      b.setAttribute("aria-label", S.playing ? "Stop" : "Play");
    }
  }
  $("chrec").classList.toggle("on", !!S.rec);
}
let WVH = null,
  KH = null;
function bigOpen() {
  const wv = document.querySelector(".wv");
  if (!WVH) {
    WVH = { p: wv.parentNode, n: wv.nextSibling };
    $("chbig").insertBefore(wv, document.querySelector("#chbig .chb"));
  }
  if (!KH) {
    KH = { p: K.parentNode, n: K.nextSibling, pg: PAGE };
    PAGE = "Machine";
    document.querySelector("#chbig .chb").insertBefore(K, $("chgrid"));
    buildK();
  }
  $("chbig").hidden = false;
  $("chgrid").dataset.k = "";
  bigSync();
  requestAnimationFrame(() => {
    scope();
  });
}
function bigClose() {
  const wv = document.querySelector(".wv");
  if (WVH) {
    WVH.p.insertBefore(wv, WVH.n && WVH.n.parentNode === WVH.p ? WVH.n : null);
    WVH = null;
  }
  if (KH) {
    KH.p.insertBefore(K, KH.n && KH.n.parentNode === KH.p ? KH.n : null);
    PAGE = KH.pg;
    KH = null;
    buildK();
  }
  $("chbig").hidden = true;
  paint();
  requestAnimationFrame(() => {
    scope();
  });
}
$("chexp").onclick = bigOpen;
$("chclose").onclick = bigClose;
$("chplay").onclick = togglePlay;
$("chrec").onclick = () => $("recmode").click();
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("chbig").hidden) bigClose();
});
function chPads() {
  const tr = S.tracks[S.sel],
    C = cutsOf(tr, tr.p),
    n = C ? C.length - 1 : 0,
    box = $("chpads"),
    key = S.sel + ":" + n + ":" + (tr.buf ? 1 : 0);
  if (box.dataset.k === key) return;
  box.dataset.k = key;
  box.innerHTML = "";
  box.style.setProperty("--c", COL[S.sel]);
  if (!n) {
    const d = document.createElement("div");
    d.className = "pe hint";
    d.textContent =
      "This track is a built-in sound. Open the Engine tab and press Use sound as sample, or load a sample.";
    box.appendChild(d);
    return;
  }
  for (let i = 0; i < n; i++) {
    const b = document.createElement("button");
    b.textContent = i + 1;
    b.setAttribute("aria-label", "Slice " + (i + 1));
    b.onpointerdown = (e) => {
      e.preventDefault();
      chopHit(i);
    };
    box.appendChild(b);
  }
}
function syncMachine() {
  const tr = S.tracks[S.sel],
    m = tr.p.mach | 0,
    was = S.chrom;
  {
    const mt = [...TB.children].find((b) => b.dataset.pg === "Machine");
    if (mt) {
      const dm = dmode(tr.p);
      if (dm > 0) mt.dataset.m = dm;
      else delete mt.dataset.m;
    }
  }
  S.chrom =
    (m === 0 && tr.p.kb > 0) ||
    m === 1 ||
    m === 4 ||
    m === 5 ||
    m === 6 ||
    m === 7 ||
    m === 8 ||
    (m === 3 && tr.p.cchrom > 0);
  $("dsrow").hidden = !(m === 5 && (PAGE === "Source" || PAGE === "Machine"));
  $("keys").hidden = !S.chrom;
  $("octrow").hidden = !S.chrom;
  $("arprow").hidden = !S.chrom;
  if (was && !S.chrom && typeof ARP !== "undefined" && ARP.on) {
    ARP.on = false;
    arpClear();
    arpUI();
  }
  $("chrom").classList.toggle("on", S.chrom);
  $("chwrap").hidden = m !== 3;
  $("chrom").hidden = m === 3 || m === 4 || m === 5 || m === 6 || m === 7 || m === 8;
  fmUi();
  pdUi();
  chUi();
  if (m === 3) {
    $("chpads").style.setProperty("--c", COL[S.sel]);
    chPads();
  }
  bigSync();
  if (m === 3) chSel();
  const mr = $("machrow");
  mr.hidden = !(PAGE === "Machine" && m >= 2 && m <= 3);
  $("chop").hidden = m !== 3 || !tr.buf;
  $("cclear").hidden = !(m === 3 && tr.buf && (tr.p.cmode | 0) === 2);
  $("sled").hidden = !(m === 3 && tr.buf);
  $("chpool").hidden = !(m === 3 && tr.buf);
  $("slstr").hidden = !(m === 3 && tr.buf);
  $("slstr").classList.toggle("on", !!S.slstr);
  $("slstr").setAttribute("aria-pressed", !!S.slstr);
  $("slpar").hidden = !(m === 3 && tr.buf && S.sled);
  $("slrst").hidden = !(m === 3 && tr.buf && (S.sled || S.slstr));
  $("sled").classList.toggle("on", !!S.sled);
  $("sled").setAttribute("aria-pressed", !!S.sled);
  $("slpar").value = String(S.slp | 0);
  {
    const b = S.sc ? tr["sc" + S.sc].ss || tr.p.ss || {} : tr.p.ss || {};
    $("slrst").disabled = !Object.keys(b).length;
  }
  $("mkbuf").hidden = !!tr.buf;
  {
    const e = $("sdbtn"),
      no = !tr.buf;
    e.classList.toggle("dim", no);
    e.setAttribute("aria-disabled", no ? "true" : "false");
    e.title = no
      ? "Load a sample to edit it. Built-in sounds have no sample to edit. Right-click the track and choose Load sample…"
      : "Open the sample editor: a big waveform to set where the sample starts, ends and loops";
  }
  $("chop").disabled = !cutsOf(tr, tr.p);
  if (!mr.hidden) {
    const bpm = +$("bpm").value || 112;
    let t = "";
    if (!tr.buf)
      t =
        (m === 2 ? "Warp" : "Chop") +
        " works on a sample, and this track is a built-in sound. Press Use sound as sample to turn it into one, or load a sample.";
    else if (m === 2) {
      const bars = WB[tr.p.wbars | 0],
        tr2 = trimR(tr.p),
        d = tr.buf.duration * (tr2[1] - tr2[0]);
      t =
        "The " +
        (tr2[0] > 0 || tr2[1] < 1 ? "trimmed part of the sample" : "whole sample") +
        " is stretched to " +
        bars +
        " bar" +
        (bars === 1 ? "" : "s") +
        " at " +
        bpm +
        " BPM. At " +
        bars +
        " bar" +
        (bars === 1 ? "" : "s") +
        " this " +
        d.toFixed(2) +
        " s sample was about " +
        Math.round((bars * 4 * 60) / d) +
        " BPM. Tune changes the pitch, not the speed.";
    } else {
      const C = cutsOf(tr, tr.p);
      t =
        (tr.p.cchrom > 0
          ? "Chromatic is on: the keys play slice " +
            Math.min(S.chs || 1, C.length - 1) +
            " at different pitches. Tap a pad to pick another slice. "
          : "") +
        (C.length - 1) +
        " slice" +
        (C.length === 2 ? "" : "s") +
        (tr.p.cmode === 2
          ? ". Tap the waveform to add a slice point, drag a point to move it, tap a point to remove it."
          : tr.p.cmode > 0
            ? " found. Raise Threshold for fewer, lower it for more."
            : ". Tap a pad to play one. With Rec on while playing, pads record onto the steps; in Lock mode they set the selected step.");
    }
    $("machinfo").textContent = t;
  }
}
function recNote(tr, tu, lv) {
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
    s = tr.steps[ix];
  putNote(tr, ix, tu, lv, S.sel + ":" + ix + ":" + S.loop);
  if (mt) s.lk.mt = mt;
  else delete s.lk.mt;
  if (MO.lastId != null && !tr.buf && tr.p.ahold > 0)
    GO.set(MO.lastId, { s, t: ctx.currentTime, pass: S.sel + ":" + ix + ":" + S.loop });
  paint();
}
const GO = new Map(),
  GP = new WeakMap();
function gateOff(id) {
  const o = GO.get(id);
  if (!o) return;
  GO.delete(id);
  const sd = 60 / $("bpm").value / 4,
    d = Math.max(0.1, Math.min(16, Math.round(((ctx.currentTime - o.t) / sd) * 100) / 100)),
    s = o.s;
  s.lk.gate = GP.get(s) === o.pass && s.lk.gate ? Math.max(s.lk.gate, d) : d;
  GP.set(s, o.pass);
  S.dirty = 1;
  paint();
}
function buildKeys() {
  const kb = $("keys");
  kb.innerHTML = "";
  let w = 0;
  for (let s = -12; s <= 12; s++) {
    const n = (s + 12) % 12,
      blk = [1, 3, 6, 8, 10].includes(n),
      b = document.createElement("button");
    b.setAttribute("aria-label", "Note " + NN[n]);
    if (blk) {
      b.className = "bk";
      b.style.left = "calc(" + (w * 100) / 15 + "% - 2%)";
    } else {
      b.className = "wk" + (s === 0 ? " root" : "");
      b.textContent = n === 0 ? "C" : "";
      w++;
    }
    b.onpointerdown = (e) => {
      e.preventDefault();
      const id = "k" + s + "_" + e.pointerId;
      PK.set(e.pointerId, id);
      noteOn(s + S.oct * 12, undefined, id);
    };
    kb.appendChild(b);
  }
  ksPaint();
}
function octSet(d) {
  S.oct = Math.max(-1, Math.min(1, S.oct + d));
  octUI();
  S.msg = "Octave " + (S.oct > 0 ? "+" : "") + S.oct;
  paint();
}
function octUI() {
  $("octv").textContent = "Octave " + (S.oct > 0 ? "+" : "") + S.oct;
  $("octd").disabled = S.oct <= -1;
  $("octu").disabled = S.oct >= 1;
}
$("kitsel").onchange = (e) => {
  const v = e.target.value;
  if (v) kitApply(v);
  else kitOpts();
};
$("kitundo").onclick = kitUndo;
$("kitsave").onclick = () => {
  kitNameOpen($("kitnm").hidden);
};
$("kitnm").onkeydown = (e) => {
  if (e.key === "Escape") {
    kitNameOpen(false);
    return;
  }
  if (e.key !== "Enter") return;
  const nm = $("kitnm").value.trim().slice(0, 24);
  if (!nm) return;
  pbStore();
  const bufs = S.tracks.map((t) => t.buf || null);
  KU.push({ id: "u:" + newId(), name: nm, bufs });
  if (pkOn(S.pat)) S.pkn[S.pat] = KU[KU.length - 1].id;
  kitNameOpen(false);
  kitOpts();
  kitSaveUser();
  S.msg = "Saved kit “" + nm + "”.";
  paint();
};
let KDT = 0;
$("kitdel").onclick = () => {
  const id = $("kitsel").value;
  if (!/^u:/.test(id)) return;
  if (!KDT) {
    $("kitdel").textContent = "Sure?";
    KDT = setTimeout(() => {
      KDT = 0;
      $("kitdel").textContent = "Delete kit";
    }, 3000);
    return;
  }
  clearTimeout(KDT);
  KDT = 0;
  $("kitdel").textContent = "Delete kit";
  KU = KU.filter((k) => k.id !== id);
  kitOpts();
  kitSaveUser();
  S.msg = "Deleted the kit.";
  paint();
};

async function fileOut(blob, fn, pid) {
  let dl = null;
  try {
    dl = window.claude && (await claude.use("downloads"));
  } catch (_) {}
  let fh = null;
  if (!dl && window.showSaveFilePicker) {
    try {
      fh = await showSaveFilePicker({
        id: pid,
        startIn: "documents",
        suggestedName: fn,
        types: [{ description: "Digibox file", accept: { "application/json": [".json"] } }],
      });
    } catch (e) {
      if (e && e.name === "AbortError") return "cancel";
      fh = null;
    }
  }
  if (fh) {
    const w = await fh.createWritable();
    await w.write(blob);
    await w.close();
    return fh.name;
  }
  if (dl) {
    await dl.save({ filename: fn, data: blob });
    return fn;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fn;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 2000);
  return fn;
}
$("kitexp").onclick = async () => {
  const id = $("kitsel").value,
    bs = id ? kitBufs(id) : null;
  if (!bs || !bs.some(Boolean)) return;
  try {
    const nm = kitName(id),
      o = {
        digiboxkit: 1,
        name: nm,
        bufs: bs.map((b) =>
          b
            ? {
                sr: b.sampleRate,
                n: BN.get(b) || undefined,
                ch: Array.from({ length: b.numberOfChannels }, (_, c) => encCh(b.getChannelData(c))),
              }
            : null,
        ),
      };
    const fn =
        (nm
          .replace(/[^\p{L}\p{N} ._-]/gu, "")
          .trim()
          .slice(0, 60) || "digibox-kit") + ".kit.json",
      r = await fileOut(new Blob([JSON.stringify(o)], { type: "application/json" }), fn, "digibox-kits");
    S.msg =
      r === "cancel"
        ? "Export cancelled."
        : "Saved the kit as " + r + ". Use Import kit in Digibox to add it on any project or device.";
  } catch (e) {
    S.msg = "Couldn\u2019t save the kit file.";
  }
  paint();
};
$("kitimp").onclick = () => $("kitfile").click();
$("kitfile").onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = "";
  let n = 0,
    bad = 0,
    last = "";
  for (const f of fs) {
    try {
      const o = JSON.parse(await f.text());
      if (!o.digiboxkit || !Array.isArray(o.bufs) || o.bufs.length !== 16) throw 0;
      const bufs = o.bufs.map((x) =>
        x && x.ch && x.ch.length ? desBuf({ sr: x.sr, n: x.n, ch: x.ch.map(decCh) }) : null,
      );
      if (!bufs.some(Boolean)) throw 0;
      let nm = String(o.name || f.name.replace(/\.kit\.json$|\.json$/i, "") || "Imported kit").slice(0, 24),
        base = nm,
        j = 2;
      while (KU.some((k) => k.name === nm)) nm = base.slice(0, 21) + " " + j++;
      KU.push({ id: "u:" + newId(), name: nm, bufs });
      n++;
      last = nm;
    } catch (err) {
      bad++;
    }
  }
  if (n) {
    kitOpts();
    kitSaveUser();
    $("kitsel").value = "";
  }
  S.msg = n
    ? (n === 1
        ? "Imported the kit \u201c" + last + "\u201d. Pick it in the Kit list to load it."
        : "Imported " + n + " kits. Pick one in the Kit list to load it.") +
      (bad ? " " + bad + " file" + (bad === 1 ? " was" : "s were") + " not a Digibox kit." : "")
    : "That doesn\u2019t look like a Digibox kit file.";
  paint();
};
kitLoadUser();
