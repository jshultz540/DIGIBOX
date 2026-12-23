/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 25-history-seq-menus.js: Undo and redo, Seq page, 16 Lvl, tempo and track menus. */
const HS = { u: [], r: [], cur: null, t: 0 };
/* Undo history. Each entry is text: the ids of the samples it uses, "|", then the state as JSON. The samples themselves
   stay in HB while an entry (or the current state) needs them, so Undo can put a replaced sample back. */
const HB = new Map(),
  HBI = new WeakMap();
let HBN = 0;
function bufId(b) {
  if (!b) return 0;
  let n = HBI.get(b);
  if (!n) {
    n = ++HBN;
    HBI.set(b, n);
  }
  if (!HB.has(n)) HB.set(n, b);
  return n;
}
const hids = (s) => {
  const a = s.slice(0, s.indexOf("|"));
  return a ? a.split(",").map(Number) : [];
};
function hprune() {
  const size = (n) => {
      const b = HB.get(n);
      return b ? b.length * b.numberOfChannels * 4 : 0;
    },
    used = () => {
      const k = new Set();
      [...HS.u, ...HS.r, HS.cur].forEach((e) => {
        if (e) hids(e).forEach((n) => k.add(n));
      });
      return k;
    };
  let k = used();
  const total = () => [...k].reduce((a, n) => a + size(n), 0);
  while (HS.u.length > 1 && total() > 3e8) {
    HS.u.shift();
    k = used();
  }
  for (const n of [...HB.keys()]) if (!k.has(n)) HB.delete(n);
}
function hser() {
  pbStore();
  const ids = new Set(),
    id = (b) => {
      const n = bufId(b);
      if (n) ids.add(n);
      return n;
    },
    pb = {};
  for (const n in S.pb)
    if (Object.keys(S.pb[n]).length) pb[n] = Object.fromEntries(Object.entries(S.pb[n]).map(([t, b]) => [t, id(b)]));
  const js = JSON.stringify({
    bb: S.tracks.map((t) => id(t.base)),
    pb,
    kn: S.pkn,
    b: +$("bpm").value,
    G,
    pm: pmNow(),
    pp: ppSer(),
    nm: NAMES,
    cl: COL,
    sg: S.song,
    go: S.gon,
    gr: S.grep,
    ch: S.chain,
    pats: S.pats,
    tr: S.tracks.map((t) => ({ p: t.p, a: t.scA, b: t.scB, m: !!t.mute, s: !!t.solo, sl: t.sl || 0 })),
  });
  return [...ids].join() + "|" + js;
}
function recArm(on) {
  if (on) hist();
  hbtn();
}
function recReset() {
  hbtn();
}
function hbtn() {
  $("sdun").disabled = !HS.u.length;
  $("sdre").disabled = !HS.r.length;
  $("undo").disabled = !HS.u.length;
  $("redo").disabled = !HS.r.length;
  $("squndo").disabled = !HS.u.length;
  $("sqredo").disabled = !HS.r.length;
}
function hist() {
  if (!loaded) return;
  const s = hser();
  if (HS.cur === null) {
    HS.cur = s;
    return;
  }
  if (s === HS.cur) return;
  const now = Date.now();
  if (S.rec && S.playing) {
    if (!HS.rp) {
      HS.u.push(HS.cur);
      if (HS.u.length > 100) HS.u.shift();
      HS.rp = true;
    }
  } else {
    HS.rp = false;
    if (now - HS.t > (S.recK ? 3000 : 700)) {
      HS.u.push(HS.cur);
      if (HS.u.length > 100) HS.u.shift();
    }
  }
  HS.t = now;
  HS.cur = s;
  HS.r = [];
  hprune();
  hbtn();
}
function happly(s) {
  const d = JSON.parse(s.slice(s.indexOf("|") + 1));
  if (d.bb) {
    const B = (n) => (n ? HB.get(n) || null : null);
    S.tracks.forEach((t, i) => {
      t.base = B(d.bb[i]);
    });
    S.pb = {};
    for (const n in d.pb) S.pb[n] = Object.fromEntries(Object.entries(d.pb[n]).map(([t, x]) => [t, x ? B(x) : 0]));
    S.pkn = { ...(d.kn || {}) };
    pbEnter(S.pat);
  }
  $("bpm").value = d.b;
  if (d.nm) d.nm.forEach((n, i) => (NAMES[i] = nmFix(n, i)));
  if (d.cl) d.cl.forEach((c, i) => (COL[i] = c));
  applyLook();
  sgLoad(d.sg, d.go, d.gr);
  S.chain = d.ch && d.ch.length > 1 ? d.ch.slice() : null;
  Object.assign(G, d.G);
  S.pats = d.pats;
  if (d.pp) ppLoad(d.pp);
  S.tracks.forEach((t, i) => {
    const x = d.tr[i],
      q = d.pp && S.pp[S.pat] && S.pp[S.pat][i];
    t.p = q ? { ...DEF, ...q } : x.p;
    t.scA = x.a || {};
    t.scB = x.b || {};
    t.mute = x.m;
    t.solo = x.s;
    t.sl = x.sl;
  });
  S.nq = null;
  if (d.pm) {
    S.pm = d.pm.map((a) => a.slice());
    S.tracks.forEach((t, i) => (t.mute = !!S.pm[S.pat][i]));
  }
  applyPat(S.pat);
  if (ctx) fx();
  HS.cur = s;
  HS.t = 0;
  HS.rp = false;
  paint();
  hbtn();
}
function undo() {
  if (!HS.u.length) return;
  HS.r.push(HS.cur);
  happly(HS.u.pop());
}
function redo() {
  if (!HS.r.length) return;
  HS.u.push(HS.cur);
  happly(HS.r.pop());
}
$("sdcl").onclick = () => $("clearlk").onclick();
$("sdun").onclick = () => $("undo").onclick();
$("sdre").onclick = () => $("redo").onclick();
$("undo").onclick = () => {
  fl("undo");
  undo();
};
$("redo").onclick = () => {
  fl("redo");
  redo();
};
$("squndo").onclick = () => {
  fl("squndo");
  undo();
};
$("sqredo").onclick = () => {
  fl("sqredo");
  redo();
};
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "z") {
    e.preventDefault();
    e.shiftKey ? redo() : undo();
  } else if (k === "y") {
    e.preventDefault();
    redo();
  }
});
S.sv = false;
const SQ = { n: 0, cells: [], labels: [], cur: [], drag: null };
function sqN() {
  return S.sqlm ? Math.max(cycLen(), 32) : cycLen();
}
function sqBuild() {
  const g = $("sqgrid"),
    n = sqN();
  SQ.n = n;
  SQ.cells = [];
  SQ.labels = [];
  SQ.dirs = [];
  SQ.cur = [];
  g.innerHTML = "";
  g.style.gridTemplateColumns = "52px 22px repeat(" + n + ",minmax(" + (n > 16 ? 24 : 14) + "px,1fr))";
  const e = document.createElement("div");
  g.appendChild(e);
  g.appendChild(document.createElement("div"));
  for (let j = 0; j < n; j++) {
    const d = document.createElement("div");
    d.className = "sh";
    if (j % 4 === 0) d.textContent = j + 1;
    g.appendChild(d);
  }
  S.tracks.forEach((t, i) => {
    const l = document.createElement("button");
    l.className = "sl";
    l.style.setProperty("--c", COL[i]);
    l.dataset.t = i;
    g.appendChild(l);
    SQ.labels.push(l);
    {
      const q = document.createElement("button");
      q.className = "sdr";
      q.dataset.t = i;
      q.setAttribute("aria-label", TN(i) + " playhead direction");
      g.appendChild(q);
      SQ.dirs.push(q);
    }
    const row = [];
    for (let j = 0; j < n; j++) {
      const b = document.createElement("button");
      b.className = "sc" + ((j >> 2) & 1 ? " g" : "");
      b.style.setProperty("--c", COL[i]);
      b.dataset.t = i;
      b.dataset.j = j;
      b.setAttribute("aria-label", TN(i) + " step " + (j + 1));
      g.appendChild(b);
      row.push(b);
    }
    SQ.cells.push(row);
  });
}
function sqPaint() {
  if (SQ.n !== sqN() || !SQ.cells.length) sqBuild();
  $("sqgrid").classList.toggle("lm", !!S.sqlm);
  $("sqlen").classList.toggle("on", !!S.sqlm);
  {
    const all = !!S.msel && S.msel.length === S.tracks.length && S.msel.includes(S.sel);
    $("sqsel").classList.toggle("on", all);
    $("sqsel").setAttribute("aria-pressed", all ? "true" : "false");
  }
  euPaint();
  rndPaint();
  $("sqrecall").disabled = $("srecall").disabled;
  $("sqind").textContent = G.tind ? "Loop: Tracks" : "Loop: Pattern";
  $("sqind").classList.toggle("on", !!G.tind);
  $("sqind").setAttribute("aria-pressed", G.tind ? "true" : "false");
  $("sqlen").setAttribute("aria-pressed", S.sqlm ? "true" : "false");
  SQ.dirs.forEach((q, i) => {
    const d = S.tracks[i].p.sdir | 0;
    q.textContent = ["→", "←", "↔"][d];
    q.classList.toggle("alt", d > 0);
    q.style.setProperty("--c", COL[i]);
    q.title =
      ["Playhead runs forward", "Playhead runs backward", "Playhead bounces back and forth"][d] + ". Tap to change.";
  });
  SQ.labels.forEach((l, i) => {
    l.textContent = TN(i);
    l.title = TL(i);
    l.classList.toggle("sel", i === S.sel);
    {
      const ml = S.msel && S.msel.includes(S.sel) ? S.msel : [];
      l.classList.toggle("msel", (allOn() && !S.tracks[i].nb) || ml.includes(i));
    }
    l.classList.toggle("muted", trMuted(i));
    l.classList.toggle("solo", !!S.tracks[i].solo);
  });
  S.tracks.forEach((t, i) => {
    const L = t.steps.length,
      row = SQ.cells[i];
    for (let j = 0; j < SQ.n; j++) {
      const b = row[j],
        s = t.steps[j];
      b.classList.toggle("off", j >= L);
      b.classList.toggle("end", !!S.sqlm && j === L - 1);
      b.classList.toggle("on", !!(s && s.on));
      const ks = s ? lkKeys(s) : [],
        cd = s && s.cond !== "always" ? s.cond : "";
      b.classList.toggle("lk", ks.length > 0);
      b.classList.toggle("cd", !!cd);
      const cs = !cd ? "" : cd === "fill" ? "F" : cd === "nofill" ? "!F" : cd.indexOf(":") < 0 ? cd + "%" : cd;
      if (b.dataset.c !== cs) {
        if (cs) b.dataset.c = cs;
        else delete b.dataset.c;
      }
      ratMark(b, s);
      b.classList.toggle("ssel", !!s && selHas(i, j));
      const tt = [
        cs && "Condition: " + (cs === "F" ? "Fill only" : cs === "!F" ? "Not in a fill" : cs),
        s && ratHits(s.lk) > 1 && "Ratchet: " + ratHits(s.lk) + " hits",
        ks.length && "Locks: " + ks.join(", "),
      ]
        .filter(Boolean)
        .join(" · ");
      if (b.title !== tt) b.title = tt;
    }
  });
  $("sqgrid").classList.toggle("wide", ((SQ.cells[0] && SQ.cells[0][0].offsetWidth) || 0) >= 22);
  const sp = $("sqpat");
  if (!sp.options.length) for (let i = 0; i < 16; i++) sp.add(new Option("Pattern " + PL[i], i));
  sp.value = S.pat;
  $("sqinfo").textContent = S.nq !== null ? "Next: " + PL[S.nq] : "";
  $("sqmute").classList.toggle("on", !!S.mm);
  $("sqsolo").classList.toggle("on", !!S.so);
  $("sqh").textContent = SSEL.size
    ? S.msg + " Press Esc or tap a step without Shift to clear the selection."
    : S.so
      ? "Track solo is on. Tap a track name to solo or unsolo it. Soloed tracks play alone."
      : S.mm
        ? S.sc
          ? "Scene " + S.sc + " mute is on. Tap a track name to mute or unmute it in scene " + S.sc + "."
          : "Track mute is on. Tap a track name to mute or unmute it."
        : S.sqlm
          ? "Length mode is on. Drag along a track’s row to set where its pattern ends. The gold line marks the last step. Steps after it are dimmed. Turn Length off to edit steps again."
          : "Tap a step to toggle it. Drag across steps with a mouse to paint a row. Shift-click or Shift-drag selects steps to change together. Tap a track name to select it for the knobs. A white dot marks a step with parameter locks. A gold corner marks a condition (1:2, 50% and so on). Lines across a step show its ratchet hits. Hover or long-press a marked step to see the details. Steps past a track’s length are dimmed.";
  sqCur();
}
let LPK = false,
  TMI = null;
function applyLook() {
  const c = (i) => COL[i];
  [...T.children].forEach((b, i) => b.style.setProperty("--c", c(i)));
  [...MX.children].forEach((d, i) => d.style.setProperty("--c", c(i)));
  SQ.labels.forEach((l, i) => l.style.setProperty("--c", c(i)));
  SQ.cells.forEach((row, i) => row.forEach((b) => b.style.setProperty("--c", c(i))));
}

const LVS = [
    ["pitch", "Pitch"],
    ["level", "Level"],
    ["cut", "Cutoff", 0, 1],
    ["res", "Resonance", 0, 1],
    ["famt", "Filter env amount", -1, 1],
    ["pan", "Pan", -1, 1],
    ["ad", "Amp decay", 0, 1],
    ["ar", "Amp release", 0, 1.42],
    ["sd", "Delay send", 0, 1],
    ["sr", "Reverb send", 0, 1],
    ["dydec", "Drum decay", 0, 1],
    ["dytone", "Drum tone", 0, 1],
    ["spw", "Pulse width", 0.05, 0.95],
    ["last", "Last knob I moved"],
    ["slice", "Chop slice"],
  ],
  LV = { sp: "pitch", root: 0, sb: 0 };
S.lv = false;
S.lvi = null;
function lvRange() {
  const e = LVS.find((x) => x[0] === LV.sp);
  if (!e) return null;
  if (e[0] === "pitch" || e[0] === "level" || e[0] === "slice") return { k: e[0] };
  if (e[0] === "last") {
    const a = S.lastK && pgk(S.lastK);
    if (!a || a[7] || a[6]) return null;
    return { k: a[0], mn: +a[2], mx: +a[3], st: +a[4] || 0.01 };
  }
  return { k: e[0], mn: e[2], mx: e[3], st: 0.01 };
}
function lvVal(i) {
  const r = lvRange();
  if (!r || r.mn === undefined) return null;
  let v = r.mn + ((r.mx - r.mn) * i) / 15;
  v = Math.round(v / r.st) * r.st;
  return Math.max(r.mn, Math.min(r.mx, Math.round(v * 1e4) / 1e4));
}
function lvSn() {
  const tr = S.tracks[S.sel],
    C = cutsOf(tr, tr.p);
  return C ? C.length - 1 : 0;
}
function lvCap(i) {
  if (LV.sp === "slice") {
    const k = LV.sb + i;
    return k < lvSn() ? String(k + 1) : "–";
  }
  if (LV.sp === "pitch") {
    const n = LV.root + i;
    return (n > 0 ? "+" : "") + n;
  }
  if (LV.sp === "level") return Math.round(((i + 1) / 16) * 100) + "%";
  const v = lvVal(i);
  return v === null ? "–" : String(Math.round(v * 100) / 100);
}
function lvApply(s) {
  if (S.lv && LV.cur) Object.assign(s.lk, LV.cur);
}
/* what level pad i changes, as step locks, or null if it plays nothing */
function lvOv(i) {
  const tr = S.tracks[S.sel];
  if (LV.sp === "pitch")
    return (tr.p.mach | 0) === 4
      ? { mnote: Math.max(0, Math.min(127, tr.p.mnote + LV.root + i)) }
      : { tune: Math.max(-24, Math.min(24, tr.p.tune + LV.root + i)) };
  if (LV.sp === "slice") return LV.sb + i < lvSn() ? { slice: LV.sb + i + 1 } : null;
  if (LV.sp === "level") return { level: Math.max(0.01, Math.min(1, tr.p.level * Math.max(0.02, (i + 1) / 16))) };
  const r = lvRange();
  return r ? { [r.k]: lvVal(i) } : null;
}
function lvHit(i) {
  init();
  ctx.resume();
  S.lvi = i;
  const ti = S.sel,
    tr = S.tracks[ti],
    vel = MMVEL;
  if (LV.sp === "pitch") {
    note(LV.root + i, vel);
    LV.cur = { tune: Math.max(-24, Math.min(24, tr.p.tune + LV.root + i)) };
  } else if (LV.sp === "slice") {
    const k = LV.sb + i;
    if (k >= lvSn()) {
      S.msg = lvSn()
        ? "That pad has no slice. This sample has " + lvSn() + "."
        : "Slices need a Chop track with a sample.";
      paint();
      return;
    }
    chopHit(k, vel);
    LV.cur = { slice: k + 1 };
    S.msg = "Slice " + (k + 1);
  } else if (LV.sp === "level") {
    const lv = Math.max(0.02, (i + 1) / 16);
    note(0, lv);
    LV.cur = { level: Math.max(0.01, Math.min(1, tr.p.level * lv)) };
  } else {
    const r = lvRange();
    if (!r) {
      S.msg = "Move a knob first, then pick Last knob I moved. Global knobs can't be spread.";
      paint();
      return;
    }
    const v = lvVal(i),
      sd = 60 / $("bpm").value / 4;
    LV.cur = { [r.k]: v };
    trig(ti, -1, ctx.currentTime + 0.003, sd, { [r.k]: v });
    if (S.lock && S.ed !== null) {
      const s = tr.steps[S.ed];
      s.on = true;
      s.lk[r.k] = v;
    } else if (S.playing && S.rec) {
      const s = recTrig(tr);
      if (s) s.lk[r.k] = v;
    }
    S.msg = pLabel(r.k) + " " + Math.round(v * 100) / 100;
  }
  S.dirty = 1;
  paint();
}
function lvUi() {
  $("lvbtn").classList.toggle("on", S.lv);
  $("lvbtn").setAttribute("aria-pressed", S.lv ? "true" : "false");
  $("lvrow").hidden = !S.lv;
  $("lvrt").hidden = LV.sp !== "pitch";
  $("lvbkw").hidden = LV.sp !== "slice";
  const r = lvRange();
  $("lvh").textContent = S.lv
    ? LV.sp === "pitch"
      ? "Pad 1 to 16 play the track from " +
        (LV.root > 0 ? "+" : "") +
        LV.root +
        " to " +
        (LV.root + 15 > 0 ? "+" : "") +
        (LV.root + 15) +
        " semitones."
      : LV.sp === "level"
        ? "Pad 1 is soft and pad 16 is loud."
        : LV.sp === "slice"
          ? "Each pad plays one slice of the selected Chop track."
          : r
            ? "Pad 1 to 16 sweep " + pLabel(r.k) + " from low to high."
            : "Move a knob first."
    : "";
}
LVS.forEach(([k, n]) => $("lvsp").add(new Option(n, k)));
for (let n = -12; n <= 12; n++) $("lvroot").add(new Option((n > 0 ? "+" : "") + n, n, false, n === 0));
$("lvsp").onchange = (e) => {
  LV.sp = e.target.value;
  LV.cur = null;
  lvUi();
  paint();
};
$("lvbk").onchange = (e) => {
  LV.sb = +e.target.value;
  LV.cur = null;
  lvUi();
  paint();
};
$("lvroot").onchange = (e) => {
  LV.root = +e.target.value;
  lvUi();
  paint();
};
$("lvbtn").onclick = () => {
  S.lv = !S.lv;
  S.lvi = null;
  LV.cur = null;
  lvUi();
  S.msg = S.lv
    ? "16 Levels is on. The track pads now play the selected track at 16 settings. Turn it off to pick tracks again."
    : "16 Levels is off. The pads select tracks again.";
  paint();
};
{
  const st = document.createElement("style");
  st.textContent =
    ".tracks .tr.lv{border-style:dashed}.knobs.fm .kn select{padding-left:4px;padding-right:2px;font-size:12px}#fmrow{align-items:center;gap:12px}";
  document.head.appendChild(st);
}
function openTM(i, x, y) {
  tmxRst();
  TMI = i;
  const m = $("tmenu");
  $("tmh").textContent =
    tmGrp(i).length > 1
      ? tmGrp(i).length + " tracks selected · changes apply to all"
      : "Track " + (i + 1) + " · " + capOf(i);
  $("tmn").value = NAMES[i];
  $("tmg").value = S.tracks[i].mg | 0;
  $("tmnb").checked = !!S.tracks[i].nb;
  tmSw();
  $("tmps").disabled = !S.clipS;
  m.hidden = false;
  const w = m.offsetWidth,
    h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - h - 8, y + 12)) + "px";
}
function tmSw() {
  const sw = $("tsw");
  if (!sw.children.length)
    ORC.forEach((c, k) => {
      const b = document.createElement("button");
      b.style.background = c;
      b.setAttribute("aria-label", "Colour " + (k + 1));
      b.onclick = () => {
        if (TMI !== null) setCol(ORC[k]);
      };
      sw.appendChild(b);
    });
  [...sw.children].forEach((b, k) => b.classList.toggle("on", TMI !== null && COL[TMI].toLowerCase() === ORC[k]));
  if (TMI !== null) $("tmc").value = COL[TMI];
}
function tmGrp(i) {
  return S.msel && S.msel.length > 1 && S.msel.includes(i) ? S.msel.slice() : [i];
}
function setCol(c) {
  tmGrp(TMI).forEach((j) => {
    COL[j] = c;
  });
  applyLook();
  tmSw();
  queueSave();
  paint();
}
$("tmnb").onchange = (e) => {
  if (TMI === null) return;
  const v = e.target.checked,
    g = tmGrp(TMI);
  g.forEach((j) => {
    S.tracks[j].nb = v;
  });
  S.msg =
    (v ? "Bypassing Control All" : "Following Control All again") +
    " for " +
    (g.length > 1 ? g.length + " tracks" : TN(TMI)) +
    (v ? ". It won’t move with the others." : ".");
  queueSave();
  paint();
};
$("tmg").onchange = (e) => {
  if (TMI === null) return;
  const v = +e.target.value,
    g = tmGrp(TMI);
  g.forEach((j) => {
    S.tracks[j].mg = v;
  });
  S.msg =
    (v ? "Choke group " + v : "No choke group") +
    " for " +
    (g.length > 1 ? g.length + " tracks" : TN(TMI)) +
    (v ? ". Playing one cuts the others in the group." : ".");
  queueSave();
  paint();
};
$("tmn").oninput = (e) => {
  if (TMI === null) return;
  NAMES[TMI] = e.target.value.trim() || ORIG[TMI];
  queueSave();
  paint();
};
$("tmc").oninput = (e) => {
  if (TMI !== null) setCol(e.target.value);
};
$("tmr").onclick = () => {
  if (TMI === null) return;
  const g = tmGrp(TMI);
  g.forEach((j) => {
    NAMES[j] = ORIG[j];
    COL[j] = ORC[j];
  });
  $("tmn").value = ORIG[TMI];
  applyLook();
  tmSw();
  queueSave();
  paint();
};
let TMX = 0;
$("tmx").onclick = () => {
  if (TMI === null) return;
  if (!TMX) {
    $("tmx").textContent = "Tap again to reset everything";
    $("tmx").classList.add("danger");
    TMX = setTimeout(tmxRst, 3000);
    return;
  }
  const i = TMI;
  tmxRst();
  fullReset(i);
  $("tmenu").hidden = true;
  TMI = null;
};
function tmxRst() {
  clearTimeout(TMX);
  TMX = 0;
  $("tmx").textContent = "Reset track completely…";
  $("tmx").classList.remove("danger");
}
$("tmcp").onclick = () => {
  if (TMI === null) return;
  pbStore();
  const t = S.tracks[TMI];
  S.clipS = { p: { ...t.p }, scA: { ...t.scA }, scB: { ...t.scB }, buf: t.buf || null };
  fbk("tmcp", "Copied ✓");
  $("tmps").disabled = false;
  S.msg = "Copied the sound of " + TN(TMI) + " (parameters and sample, no steps).";
  paint();
};
$("tmps").onclick = () => {
  const c = S.clipS;
  if (TMI === null || !c) return;
  const i = TMI,
    t = S.tracks[i];
  t.p = { ...DEF, ...c.p };
  t.scA = { ...c.scA };
  t.scB = { ...c.scB };
  t.buf = c.buf;
  if (!c.buf && t.base && !pkOn(S.pat)) (S.pb[S.pat] || (S.pb[S.pat] = {}))[i] = 0;
  pbStore();
  if (ctx) fx();
  fbk("tmps", "Pasted ✓");
  S.msg = "Pasted the sound onto " + TN(i) + ". Its steps are unchanged.";
  S.dirty = 1;
  queueSave();
  if (S.sel === i) renderWave();
  paint();
};
$("tmld").onclick = () => {
  if (TMI === null) return;
  const i = TMI;
  tmxRst();
  $("tmenu").hidden = true;
  TMI = null;
  S.msel = [];
  S.sel = i;
  S.ed = null;
  paint();
  $("file").click();
};
$("tmd").onclick = () => {
  tmxRst();
  $("tmenu").hidden = true;
  TMI = null;
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("tmenu").hidden) {
    $("tmenu").hidden = true;
    TMI = null;
  }
});
addEventListener(
  "pointerdown",
  (e) => {
    const m = $("tmenu");
    if (!m.hidden && !m.contains(e.target))
      setTimeout(() => {
        m.hidden = true;
        TMI = null;
      }, 0);
  },
  true,
);
let NMI = null;
const MSZ = 24;
function nmStep() {
  return NMI && S.tracks[NMI.ti].steps[NMI.j];
}
/* every step the menu changes: the whole selection if the menu was opened on it, or just that step */
function nmAll() {
  if (!nmStep()) return [];
  return selHas(NMI.ti, NMI.j) ? selSteps() : [{ ti: NMI.ti, j: NMI.j, st: nmStep() }];
}
const nmEach = (fn) => {
  nmAll().forEach((x) => fn(x.st));
  nmDone();
};
$("nmc").onchange = (e) => nmEach((st) => (st.cond = e.target.value));
function openNM(ti, j, x, y) {
  if (!S.tracks[ti].steps[j]) return;
  $("tmenu").hidden = true;
  /* a step outside the selection is changed on its own */
  if (!selHas(ti, j) && selClear()) {
    S.msg = "";
    paint();
  }
  NMI = { ti, j };
  nmPaint();
  const m = $("nmenu");
  m.hidden = false;
  const w = m.offsetWidth,
    hh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y + 12)) + "px";
}
function nmPaint() {
  const st = nmStep();
  if (!st) return;
  {
    const c = $("nmc");
    if (!c.options.length)
      [
        ["always", "Always"],
        ["1:2", "1:2"],
        ["2:2", "2:2"],
        ["1:4", "1:4"],
        ["4:4", "4:4"],
        ["50", "50%"],
        ["75", "75%"],
        ["fill", "Fill only"],
        ["nofill", "Not in a fill"],
      ].forEach((o) => c.add(new Option(o[1], o[0])));
    condOpt(c, st.cond || "always");
    c.value = st.cond || "always";
    const pc = condPct(st.cond);
    if (document.activeElement !== $("nmch")) $("nmch").value = pc;
    $("nmcho").textContent = pc + "%";
  }
  $("nmrt").value = st.lk.rt || 0;
  {
    /* a recorded repeat can have a length that is not in the list */
    const sel = $("nmrl"),
      v = st.lk.rl || 1;
    [...sel.querySelectorAll("[data-cu]")].forEach((o) => o.remove());
    if (![...sel.options].some((o) => +o.value === v)) {
      const o = new Option(Math.round(v * 100) / 100 + " steps", v);
      o.dataset.cu = 1;
      sel.add(o);
    }
    sel.value = v;
    sel.disabled = !st.lk.rt;
    const n = ratHits(st.lk);
    $("nmrx").textContent = !st.lk.rt
      ? ""
      : n < 2
        ? "Only 1 hit fits. Pick a faster rate or a longer length."
        : n + " hits. The next step on this track cuts it off.";
  }
  $("nmrv").value = Math.sign(st.lk.rv || 0);
  $("nmrv").disabled = !(ratHits(st.lk) > 1);
  $("nmpa").disabled = !S.clipT;
  $("nmpa").title = S.clipT ? "Paste " + S.clipT.from + " here" : "Copy a step first";
  const v = Math.round((st.lk.mt || 0) * MSZ);
  $("nmon").textContent = st.on ? "Turn off" : "Turn on";
  const many = nmAll().length;
  $("nmh").textContent =
    many > 1
      ? many + " steps selected: changes apply to all"
      : TL(NMI.ti) + " · step " + (NMI.j + 1) + (st.on ? "" : " (step is off)");
  $("nmr").value = v;
  $("nmcl").disabled = !nmAll().some((x) => Object.keys(x.st.lk).some((k) => !LKEEP.has(k)));
  $("nmv").textContent =
    v === 0 ? "On the grid" : (v > 0 ? "Later by " : "Earlier by ") + Math.abs(v) + "/" + MSZ + " of a step";
}
const nmShift = (st, v) => {
  v = Math.max(-12, Math.min(12, v));
  if (v) st.lk.mt = v / MSZ;
  else delete st.lk.mt;
};
const nmSet = (v) => nmEach((st) => nmShift(st, v));
$("nml").onclick = () => nmEach((st) => nmShift(st, Math.round((st.lk.mt || 0) * MSZ) - 1));
$("nmp").onclick = () => nmEach((st) => nmShift(st, Math.round((st.lk.mt || 0) * MSZ) + 1));
$("nmch").oninput = (e) => nmEach((st) => (st.cond = PRB(+e.target.value)));
dblReset($("nmch"), () => 100);
$("nmr").oninput = (e) => nmSet(+e.target.value);
dblReset($("nmr"), () => 0);
dblReset($("xf"), () => 0);
$("nm0").onclick = () => nmSet(0);
/* Ratchet: rate, length and volume shape. 05-sequencer.js plays it. */
$("nmrt").onchange = (e) => {
  const n = +e.target.value;
  nmEach((st) => {
    if (n) {
      st.on = true;
      st.lk.rt = n;
      /* slow rates need more than one step to repeat at all */
      if (n < 2 && !st.lk.rl) st.lk.rl = 4;
    } else ["rt", "rl", "rv"].forEach((k) => delete st.lk[k]);
  });
};
$("nmrl").onchange = (e) =>
  nmEach((st) => {
    if (+e.target.value === 1) delete st.lk.rl;
    else st.lk.rl = +e.target.value;
  });
$("nmrv").onchange = (e) =>
  nmEach((st) => {
    if (+e.target.value) st.lk.rv = +e.target.value;
    else delete st.lk.rv;
  });
$("nmon").onclick = () => {
  const on = !nmStep().on;
  nmEach((st) => (st.on = on));
};
function nmDone() {
  /* the menu has changed every selected step itself, so Lock mode has nothing to copy */
  SSB = null;
  S.dirty = 1;
  queueSave();
  paint();
  nmPaint();
}
/* Copy and paste steps. The copy is kept until the page closes, and works on any track or pattern. dt and dj are the distance from the first one. */
$("nmcp").onclick = () => {
  const L = nmAll();
  if (!L.length) return;
  const t0 = Math.min(...L.map((x) => x.ti)),
    j0 = Math.min(...L.map((x) => x.j)),
    from = L.length > 1 ? L.length + " steps" : TL(NMI.ti) + " step " + (NMI.j + 1) + ", pattern " + PL[S.pat];
  S.clipT = {
    from,
    items: L.map((x) => ({
      dt: x.ti - t0,
      dj: x.j - j0,
      st: JSON.stringify({ on: x.st.on, cond: x.st.cond, lk: x.st.lk }),
    })),
  };
  S.msg = "Copied " + from + ". Right-click or hold another step to paste.";
  $("nmd").onclick();
  paint();
};
$("nmpa").onclick = () => {
  const L = nmAll(),
    C = S.clipT;
  if (!L.length || !C) return;
  let to = [];
  if (C.items.length === 1) to = L.map((x) => [x.st, C.items[0].st]);
  else {
    const t0 = Math.min(...L.map((x) => x.ti)),
      j0 = Math.min(...L.map((x) => x.j));
    to = C.items.map((c) => [(S.tracks[t0 + c.dt] || { steps: [] }).steps[j0 + c.dj], c.st]).filter((x) => x[0]);
  }
  to.forEach(([st, src]) => Object.assign(st, JSON.parse(src)));
  const lost = C.items.length > 1 ? C.items.length - to.length : 0;
  S.msg =
    "Pasted " +
    C.from +
    (C.items.length === 1 && L.length > 1 ? " onto " + L.length + " steps" : "") +
    (lost ? ", but " + lost + " didn\u2019t fit" : "") +
    ". Undo takes it back.";
  SSB = null;
  S.dirty = 1;
  $("nmd").onclick();
  queueSave();
  paint();
};
$("nmcl").onclick = () => {
  let n = 0;
  const L = nmAll();
  L.forEach(({ st }) =>
    Object.keys(st.lk).forEach((k) => {
      if (LKEEP.has(k)) return;
      delete st.lk[k];
      n++;
    }),
  );
  S.msg = n ? "Cleared " + n + " lock" + (n === 1 ? "" : "s") + "." : "There were no locks to clear.";
  nmDone();
};
$("nmd").onclick = () => {
  $("nmenu").hidden = true;
  NMI = null;
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("nmenu").hidden) {
    $("nmenu").hidden = true;
    NMI = null;
  }
});
addEventListener(
  "pointerdown",
  (e) => {
    const m = $("nmenu");
    if (!m.hidden && !m.contains(e.target))
      setTimeout(() => {
        m.hidden = true;
        NMI = null;
      }, 0);
  },
  true,
);
function muteTap(i) {
  toggleMute(i);
  const m = trMuted(i);
  msOthers(i).forEach((j) => {
    if (trMuted(j) !== m) toggleMute(j);
  });
  paint();
}
function soloTap(i) {
  const t = S.tracks[i];
  t.solo = !t.solo;
  msOthers(i).forEach((j) => (S.tracks[j].solo = t.solo));
  paint();
}
function labAct(i) {
  if (S.so) {
    soloTap(i);
    return;
  }
  if (S.mm) {
    muteTap(i);
    return;
  }
  if (S.sl && S.smT) {
    msToggle(i);
    return;
  }
  S.msel = [];
  S.sel = i;
  S.ed = null;
  S.msg = "";
  paint();
}
addEventListener("pointerup", () => {
  const p = SQ.lp;
  if (!p) return;
  SQ.lp = null;
  clearTimeout(p.t);
  if (!p.fired) labAct(p.i);
  else {
    LPK = true;
    setTimeout(() => (LPK = false), 60);
  }
});
addEventListener("pointermove", (e) => {
  const p = SQ.lp;
  if (p && !p.fired && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) {
    clearTimeout(p.t);
    SQ.lp = null;
  }
});
addEventListener("pointercancel", () => {
  if (SQ.lp) {
    clearTimeout(SQ.lp.t);
    SQ.lp = null;
  }
});
oncontextmenu_sq();
function oncontextmenu_sq() {
  $("sqgrid").addEventListener("contextmenu", (e) => {
    const l = e.target.closest(".sl");
    if (l) {
      e.preventDefault();
      openTM(+l.dataset.t, e.clientX, e.clientY);
    }
  });
}
S.song = [];
S.gon = false;
S.grep = true;
S.gv = false;
