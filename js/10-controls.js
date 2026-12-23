/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 10-controls.js: Knobs, tabs, multi-select, step menu, buildK(), Euclid, conditions. */
/* UI */

const MICON = [
  '<g fill="#000"><rect x="2" y="5" width="19" height="5.5" rx="1.2"/><polygon points="5,10.5 12,10.5 10.2,20.5 6.4,20.5"/><rect x="18.5" y="3.6" width="2" height="1.6"/></g><path d="M12.6 10.5v2.6c0 1 .8 1.8 1.8 1.8h1.6" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round"/>',
  '<path d="M3 18.5a9 9 0 0 1 18 0M6.6 18.5a5.4 5.4 0 0 1 10.8 0M10.2 18.5a1.8 1.8 0 0 1 3.6 0" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/>',
  '<path fill="#000" fill-rule="evenodd" d="M12 1.5c3.2 2.6 4.8 6.3 4.8 10.5v4H7.2v-4c0-4.2 1.6-7.9 4.8-10.5zM12 7.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM7.2 12.5 3.6 16v3.4l3.6-1.6zM16.8 12.5l3.6 3.5v3.4l-3.6-1.6zM9.6 17.5h4.8L12 22.5z"/>',
  '<g transform="rotate(-42 12 12)" fill="#000"><path d="M9.4 10.6h11.4c1.1 0 2 .6 2.5 1.4-.5.8-1.4 1.4-2.5 1.4H9.4z"/><rect x="7.3" y="8.6" width="2" height="6.8" rx="1"/><rect x=".4" y="10.6" width="6.4" height="2.8" rx="1.2"/></g>',
  '<circle cx="12" cy="11.5" r="8.6" fill="none" stroke="#000" stroke-width="2"/><g fill="#000"><circle cx="6.2" cy="11.5" r="1.5"/><circle cx="8" cy="7" r="1.5"/><circle cx="12" cy="5.4" r="1.5"/><circle cx="16" cy="7" r="1.5"/><circle cx="17.8" cy="11.5" r="1.5"/></g><rect x="10.4" y="14.6" width="3.2" height="3.6" rx=".7" fill="#000"/>',
  '<ellipse cx="12" cy="8" rx="8" ry="3.2" fill="none" stroke="#000" stroke-width="2"/><path d="M4 8v8c0 1.8 3.6 3.2 8 3.2s8-1.4 8-3.2V8" fill="none" stroke="#000" stroke-width="2"/>',
  '<path d="M2.5 17.5L8.5 6.5V17.5L14.5 6.5V17.5L20.5 6.5" fill="none" stroke="#000" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>',
  '<path d="M2 12q2.2-3 3.6 0t3.6 0 3.6 0 3.6 0 3.6 0" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/><path d="M2 12q2.2-10 3.6 0t3.6 0 3.6 0 3.6 0 3.6 0" fill="none" stroke="#000" stroke-width="1.4" stroke-linecap="round" opacity=".7" transform="translate(0 0)"/>',
  '<g fill="#000"><rect x="2.5" y="4" width="19" height="3.6" rx="1.8"/><rect x="2.5" y="10.2" width="19" height="3.6" rx="1.8" opacity=".75"/><rect x="2.5" y="16.4" width="19" height="3.6" rx="1.8" opacity=".5"/></g>',
];
const dmode = (p) => {
  const m = p.mach | 0;
  return m === 0 && p.kb > 0 ? 1 : m;
};
const MNAME = [
  "One shot",
  "One shot + keys",
  "Warp",
  "Chop",
  "MIDI",
  "Drum synth",
  "Mono synth",
  "FM synth",
  "Pad synth",
];
{
  const st = document.createElement("style");
  st.textContent =
    MICON.map((s, i) => {
      const u =
        'url("data:image/svg+xml,' +
        encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' + s + "</svg>") +
        '")';
      return (
        '.tr[data-m="' +
        i +
        '"]::before,#tabs [data-pg="Machine"][data-m="' +
        i +
        '"]::before{-webkit-mask-image:' +
        u +
        ";mask-image:" +
        u +
        "}"
      );
    }).join("") +
    '.tr{position:relative}.tr[data-m]::before{content:"";position:absolute;left:3px;bottom:3px;width:12px;height:12px;background:var(--c);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:contain;mask-size:contain;pointer-events:none}.tr.sel[data-m]::before{background:#10171b}#tabs [data-pg="Machine"][data-m]::before{content:"";display:inline-block;width:15px;height:15px;margin-right:6px;vertical-align:-2px;background:currentColor;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:contain;mask-size:contain}';
  document.head.appendChild(st);
}
const T = $("tracks"),
  G2 = $("grid"),
  K = $("knobs"),
  TB = $("tabs");
let PAGE = "Source";
const allOn = () => !!(S.all || S.alt);
const kget = (t, k, ctx) => {
  if (ctx === "k") {
    if (S.lock && S.ed !== null) {
      const l = t.steps[S.ed];
      if (l && k in l.lk) return l.lk[k];
    } else if (S.sc) {
      const d = t["sc" + S.sc];
      if (k in d) return d[k];
    }
  }
  const v = t.p[k];
  return typeof v === "number" ? v : 0;
};
const kset = (t, k, v, ctx) => {
  if (ctx === "k" && S.lock && S.ed !== null) {
    if (t.steps[S.ed]) t.steps[S.ed].lk[k] = v;
  } else if (ctx === "k" && S.sc) t["sc" + S.sc][k] = v;
  else t.p[k] = v;
};
function relApply(sel, k, old, v, mn, mx, sp, ctx) {
  const d = v - old;
  if (!d) return;
  if (S.tracks[sel] && S.tracks[sel].nb) return;
  S.tracks.forEach((t, j) => {
    if (j === sel || t.nb) return;
    let nv = Math.max(mn, Math.min(mx, kget(t, k, ctx) + d));
    if (sp >= 1) nv = Math.round(nv);
    kset(t, k, nv, ctx);
  });
}
function msOthers(i) {
  return S.msel && S.msel.length > 1 && S.msel.includes(i) ? S.msel.filter((j) => j !== i) : [];
}
function msTargets() {
  return S.msel && S.msel.length > 1 && S.msel.includes(S.sel)
    ? S.msel.filter((j) => j !== S.sel).map((j) => S.tracks[j])
    : [];
}
function msApply(k, v) {
  msTargets().forEach((t2) => {
    if (S.lock && S.ed !== null) {
      if (t2.steps[S.ed]) t2.steps[S.ed].lk[k] = v;
    } else if (S.sc) t2["sc" + S.sc][k] = v;
    else t2.p[k] = v;
  });
}
function msToggle(i) {
  let m = S.msel && S.msel.includes(S.sel) ? S.msel.slice() : [S.sel];
  const k = m.indexOf(i);
  if (k >= 0) {
    if (m.length > 1) m.splice(k, 1);
  } else m.push(i);
  S.msel = m.length > 1 ? m : [];
  if (S.msel.length) {
    S.sel = S.msel.includes(i) ? i : S.msel[S.msel.length - 1];
    S.ed = null;
    S.msg =
      "Selected " +
      S.msel.length +
      " tracks. Knob changes apply to all of them. Click a track without Shift to go back to one.";
  } else S.msg = "";
  paint();
}
NAMES.forEach((n, i) => {
  const b = document.createElement("button");
  b.className = "tr";
  b.style.setProperty("--c", COL[i]);
  b.textContent = n;
  b.title = "Tap to select. Shift-click (or Ctrl/Cmd-click) to select several tracks and edit them together.";
  lpAttach(b, i);
  const padHit = (e) => {
    if (LPK) return;
    if (S.lv) {
      const ov = lvOv(i);
      if (ov && rptTake(i, ov)) {
        init();
        ctx.resume();
        S.lvi = i;
        LV.cur = ov;
        paint();
      } else lvHit(i);
      return;
    }
    if (S.so) {
      soloTap(i);
      return;
    }
    if (S.mm) {
      muteTap(i);
      return;
    }
    if ((e && (e.shiftKey || e.ctrlKey || e.metaKey)) || (S.sl && S.smT)) {
      msToggle(i);
      return;
    }
    S.msel = [];
    S.sel = i;
    S.ed = null;
    S.msg = "";
    paint();
    init();
    ctx.resume();
    if (!S.sl && !rptTake(i)) {
      trig(i, -1, ctx.currentTime + 0.01, 60 / $("bpm").value / 4);
      if (S.rec && S.playing && !allOn()) recTrig(S.tracks[i]);
    }
  };
  b.onpointerdown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    padDown(i, "p" + e.pointerId);
    padHit(e);
  };
  b.onclick = (e) => {
    if (e.detail > 0) return;
    padHit(e);
  };
  b.ondragover = (e) => {
    e.preventDefault();
    b.classList.add("drop");
  };
  b.ondragleave = () => b.classList.remove("drop");
  b.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    b.classList.remove("drop");
    S.sel = i;
    S.ed = null;
    loadFile(e.dataTransfer.files[0]);
  };
  T.appendChild(b);
});
S.pg = 0;
/* ---- Selected steps ----
   SSEL holds "track:step" for steps picked with Shift or Sel, on the main page or the Seq page. The step menu, the Step card and Lock mode change
   all of them. The selection belongs to one pattern, and the main page only keeps steps of the track it shows. */
const SSEL = new Set();
let SSP = 0,
  SSB = null;
const selHas = (ti, j) => SSEL.has(ti + ":" + j);
function selClear() {
  if (!SSEL.size) return false;
  SSEL.clear();
  SSB = null;
  return true;
}
function selSteps() {
  return [...SSEL]
    .map((k) => {
      const [ti, j] = k.split(":").map(Number);
      return { ti, j, st: S.tracks[ti].steps[j] };
    })
    .filter((x) => x.st)
    .sort((a, b) => a.ti - b.ti || a.j - b.j);
}
function selTap(ti, j, want) {
  const k = ti + ":" + j,
    add = want === undefined ? !SSEL.has(k) : want;
  if (!S.tracks[ti].steps[j]) return;
  /* in Lock mode the step being edited is the first of the selection */
  if (S.lock && S.ed !== null && !SSEL.size) SSEL.add(S.sel + ":" + S.ed);
  SSP = S.pat;
  add ? SSEL.add(k) : SSEL.delete(k);
  if (S.lock && ti === S.sel && !S.sv) {
    if (add) {
      S.tracks[ti].steps[j].on = true;
      S.ed = j;
    } else if (S.ed === j) {
      const o = selSteps().find((x) => x.ti === ti);
      S.ed = o ? o.j : null;
    }
  }
  const n = SSEL.size;
  S.msg = !n
    ? ""
    : (n === 1 ? "1 step" : n + " steps") +
      " selected. " +
      (S.lock && !S.sv ? "Knobs change all of them. " : "") +
      "Right-click or hold a selected step to change them all.";
}
/* drops a selection that no longer fits what is on screen */
function selCheck() {
  if (SSEL.size && (SSP !== S.pat || (!S.sv && selSteps().some((x) => x.ti !== S.sel)))) selClear();
}
/* Lock mode: copies what a knob just changed on the edited step to the other selected steps. */
function selSync() {
  const on = S.lock && S.ed !== null && SSEL.size > 1 && selHas(S.sel, S.ed) && !(S.rec && S.playing);
  const st = on && S.tracks[S.sel].steps[S.ed];
  if (!st) {
    SSB = null;
    return;
  }
  if (SSB && SSB.st === st) {
    const old = SSB.lk;
    for (const k of new Set([...Object.keys(old), ...Object.keys(st.lk)])) {
      const v = JSON.stringify(st.lk[k]);
      if (v === old[k]) continue;
      selSteps().forEach((x) => {
        if (x.st === st) return;
        if (v === undefined) delete x.st.lk[k];
        else x.st.lk[k] = JSON.parse(v);
      });
    }
  }
  SSB = { st, lk: Object.fromEntries(Object.entries(st.lk).map(([k, v]) => [k, JSON.stringify(v)])) };
}
/* the steps the Step card changes */
const cardSteps = () =>
  SSEL.size ? selSteps().map((x) => x.st) : S.ed !== null ? [S.tracks[S.sel].steps[S.ed]].filter(Boolean) : [];
addEventListener(
  "keydown",
  (e) => {
    if (e.key !== "Escape" || !SSEL.size || !$("nmenu").hidden) return;
    selClear();
    S.msg = "";
    paint();
  },
  true,
);
for (let i = 0; i < 16; i++) {
  const b = document.createElement("button");
  b.className = "st";
  b.textContent = i + 1;
  b.setAttribute("aria-label", "Step " + (i + 1));
  lpAttach(b, i, (k, x, y) => openNM(S.sel, S.pg * 16 + k, x, y));
  b.onclick = (e) => {
    if (LPK) return;
    const j = S.pg * 16 + i,
      st = S.tracks[S.sel].steps[j];
    if (!st) return;
    if (S.sl || e.shiftKey || e.ctrlKey || e.metaKey) {
      selTap(S.sel, j);
      paint();
      return;
    }
    if (selClear()) S.msg = "";
    if (S.lock) {
      S.ed = S.ed === j ? null : j;
      if (S.ed !== null) st.on = true;
    } else {
      st.on = !st.on;
      if (!st.on) {
        st.lk = {};
        st.cond = "always";
      } else lvApply(st);
      if (S.ed === j) S.ed = null;
    }
    paint();
  };
  G2.appendChild(b);
}
let PREVP = "Source";
const isLfo = (n) => n === "LFO 1" || n === "LFO 2",
  isMod = (n) => n === "LFO 1" || n === "LFO 2" || n === "Mod Env";
["Source", "Machine", "Amp", "Filter", "LFO 1", "FX", "Master FX", "Master"].forEach((n) => {
  const b = document.createElement("button");
  b.className = "btn";
  b.dataset.pg = n;
  b.textContent = n === "LFO 1" ? "Mod" : n === "Master FX" ? "Send FX" : n === "Machine" ? "Engine" : n;
  b.onclick = () => {
    if (S.kc) {
      kcSet(false);
      if (n === PAGE || (n === "Filter" && PAGE === "Filter 2") || (n === "LFO 1" && isMod(PAGE))) return;
    }
    if (n === "Master FX") {
      PAGE = "Master FX";
      S.eq = 0;
      if (!S.fxv) S.fxv = "delay";
    } else if (n === "Filter") {
      PAGE = PAGE === "Filter" ? "Filter 2" : "Filter";
    } else if (n === "LFO 1") {
      PAGE = PAGE === "LFO 1" ? "LFO 2" : PAGE === "LFO 2" ? "Mod Env" : "LFO 1";
    } else PAGE = n;
    buildK();
    paint();
  };
  TB.appendChild(b);
});
const VW = document.createElement("button");
VW.className = "btn";
VW.id = "vw";
VW.style.marginLeft = "auto";
VW.onclick = () => {
  S.view = S.view === "sample" ? "sound" : "sample";
  paint();
};
TB.appendChild(VW);
S.cc = false;
try {
  S.cc = localStorage.getItem("digibox.cc") === "1";
} catch (_) {}
function ccSet(c, save) {
  S.cc = !!c;
  document.body.classList.toggle("ccol", S.cc);
  const b = $("cctog");
  b.setAttribute("aria-expanded", S.cc ? "false" : "true");
  b.classList.toggle("open", !S.cc);
  b.textContent = "Step and track tools";
  if (save !== false)
    try {
      localStorage.setItem("digibox.cc", S.cc ? "1" : "0");
    } catch (_) {}
}
$("cctog").onclick = () => ccSet(!S.cc);
ccSet(S.cc, false);
S.kc = false;
try {
  S.kc = localStorage.getItem("digibox.kc") === "1";
} catch (_) {}
const KCB = document.createElement("button");
KCB.className = "btn";
KCB.id = "kcol";
KCB.type = "button";
TB.appendChild(KCB);
function kcSet(c, save) {
  S.kc = !!c;
  document.body.classList.toggle("kcol", S.kc);
  KCB.setAttribute("aria-expanded", S.kc ? "false" : "true");
  KCB.setAttribute("aria-label", S.kc ? "Show the knobs" : "Hide the knobs");
  KCB.title = S.kc ? "Show the knobs" : "Hide the knobs to bring the keyboard and the rest of the page up";
  KCB.innerHTML =
    '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="' +
    (S.kc ? "M3.5 6l4.5 4.5L12.5 6" : "M3.5 10l4.5-4.5L12.5 10") +
    '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (save !== false)
    try {
      localStorage.setItem("digibox.kc", S.kc ? "1" : "0");
    } catch (_) {}
}
KCB.onclick = () => kcSet(!S.kc);
kcSet(S.kc, false);
const RV = $("rvb"),
  LP = $("lpb");
function flip(k) {
  const tr = S.tracks[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null,
    cur = (st && k in st.lk ? st.lk[k] : tr.p[k]) > 0 ? 1 : 0;
  if (st) st.lk[k] = 1 - cur;
  else tr.p[k] = 1 - cur;
  if (k === "loop" && !st && cur === 1) lpKillTr(tr);
  paint();
}
RV.onclick = () => flip("dir");
LP.onclick = () => flip("loop");
$("ldb").onclick = () => {
  const tr = S.tracks[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null,
    cur = (st && "ldir" in st.lk ? st.lk.ldir : tr.p.ldir) | 0,
    nx = (cur + 1) % 3;
  if (st) st.lk.ldir = nx;
  else {
    tr.p.ldir = nx;
    lpLive(tr);
  }
  paint();
};
$("lhb").onclick = () => {
  const tr = S.tracks[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null,
    was = (st && "lhold" in st.lk ? st.lk.lhold : tr.p.lhold) > 0;
  flip("lhold");
  if (was && !st) lpKillTr(tr);
};
$("orb").onclick = () => {
  S.view = S.view === "sample" ? "sound" : "sample";
  paint();
};
$("eqon").onclick = () => flip("eqon");
$("eqs").onclick = () => {
  if (S.eqb === 1 || S.eqb === 4) flip("e" + EQK[S.eqb - 1] + "t");
};
$("eqb").onclick = () => {
  S.eq = S.eq ? 0 : 1;
  if (S.eq) S.fxv = "";
  vwPaint();
  scope();
};
[
  ["fxd", "delay"],
  ["fxr", "rev"],
  ["fxc", "cho"],
].forEach(
  ([i, k]) =>
    ($(i).onclick = () => {
      S.fxv = S.fxv === k ? "" : k;
      if (S.fxv) S.eq = 0;
      vwPaint();
      scope();
    }),
);
$("ave").onclick = () => {
  S.av = S.av ? 0 : 1;
  vwPaint();
  scope();
};
$("fvf").onclick = () => {
  S.fv = S.fv.f ? { f: 0, e: 0 } : { f: 1, e: 0 };
  vwPaint();
  scope();
};
$("fve").onclick = () => {
  S.fv = S.fv.e ? { f: 0, e: 0 } : { f: 0, e: 1 };
  vwPaint();
  scope();
};
function eqPaint() {
  const tr = S.tracks[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null,
    on = (st && "eqon" in st.lk ? st.lk.eqon : tr.p.eqon) > 0;
  $("eqon").classList.toggle("on", on);
  $("eqon").textContent = on ? "EQ on" : "EQ off";
  $("eqon").setAttribute("aria-pressed", on ? "true" : "false");
}
function rvPaint() {
  eqPaint();
  const tr = S.tracks[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null,
    g = (k) => (st && k in st.lk ? st.lk[k] : tr.p[k]);
  {
    const tr = S.tracks[S.sel],
      st = S.ed !== null ? tr.steps[S.ed] : null,
      v = (st && "ldir" in st.lk ? st.lk.ldir : tr.p.ldir) | 0;
    $("ldb").textContent = "Dir: " + ["Fwd", "Rev", "Ping"][v];
    $("ldb").classList.toggle("on", v > 0);
  }
  [
    [RV, "dir"],
    [LP, "loop"],
    [$("lhb"), "lhold"],
  ].forEach(([el, k]) => {
    const on = g(k) > 0;
    el.classList.toggle("on", on);
    el.setAttribute("aria-pressed", on ? "true" : "false");
  });
  {
    const lo = g("loop") > 0;
    [$("ldb"), $("lhb")].forEach((e) => {
      if (!e.dataset.t0) e.dataset.t0 = e.title;
      e.disabled = !lo;
      e.title = lo ? e.dataset.t0 : "Turn Loop on first to use this";
    });
  }
}
function vwPaint() {
  rvPaint();
  mvPaint();
  $("wvs").style.display = PAGE === "Source" && (S.tracks[S.sel].p.mach | 0) <= 3 ? "" : "none";
  $("wvf").style.display = PAGE === "Filter" || PAGE === "Filter 2" ? "" : "none";
  $("wva").style.display = PAGE === "Amp" ? "" : "none";
  $("wvq").style.display = FXP() ? "" : "none";
  ["eqon", "eqb"].forEach((i) => ($(i).style.display = PAGE === "Master FX" ? "none" : ""));
  $("eqb").classList.toggle("on", !!S.eq);
  if (!S.eq) $("eqs").style.display = "none";
  [
    ["fxd", "delay"],
    ["fxr", "rev"],
    ["fxc", "cho"],
  ].forEach(([i, k]) => {
    $(i).classList.toggle("on", S.fxv === k && !S.eq);
    $(i).setAttribute("aria-pressed", S.fxv === k && !S.eq ? "true" : "false");
  });
  $("eqb").setAttribute("aria-pressed", S.eq ? "true" : "false");
  $("ave").classList.toggle("on", !!S.av);
  $("ave").setAttribute("aria-pressed", S.av ? "true" : "false");
  [
    ["fvf", "f"],
    ["fve", "e"],
  ].forEach(([i, k]) => {
    $(i).classList.toggle("on", !!S.fv[k]);
    $(i).setAttribute("aria-pressed", S.fv[k] ? "true" : "false");
  });
  VW.hidden = true;
  $("orb").classList.toggle("on", S.view === "sample");
  $("orb").setAttribute("aria-pressed", S.view === "sample" ? "true" : "false");
  VW.textContent = S.view === "sample" ? "Show whole sound" : "Original";
}
const MV = {
  tstart: [2, 3],
  tend: [2, 3],
  wbars: [2],
  wgr: [2],
  cmode: [3],
  cn: [3],
  cthr: [3],
  cgap: [3],
  slice: [3],
  nv: [3],
  cchrom: [3],
};
const lfoVis = (k) => true;
const sfxVis = (k) => (G.dsync > 0 ? k !== "dtime" && k !== "dfeel" : k !== "dms");
function machVis(k, tr) {
  if (!(k in MV)) return true;
  if (!MV[k].includes(tr.p.mach | 0)) return false;
  if (k === "cn") return !(tr.p.cmode > 0);
  if (k === "cthr" || k === "cgap") return tr.p.cmode === 1;
  return true;
}
const machSig = (tr) =>
  PAGE === "Machine" || PAGE === "Source" || (tr.p.mach | 0) === 4 || (tr.p.mach | 0) === 5
    ? S.sel + ":" + (tr.p.mach | 0) + ":" + (tr.p.cmode | 0) + ":" + PAGE
    : "";
TB.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && b.dataset.pg === "Machine") machHit();
});
function dblReset(el, get) {
  let lt = 0;
  el.addEventListener("pointerup", () => {
    const n = performance.now();
    if (n - lt < 350) {
      lt = 0;
      const v = get();
      if (v === undefined || typeof v !== "number") return;
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else lt = n;
  });
}
let PGKc = null;
const pgk = (k) => {
  if (!PGKc) {
    PGKc = {};
    for (const pg in PG)
      PG[pg].forEach((a) => {
        if (!PGKc[a[0]]) PGKc[a[0]] = a;
      });
  }
  return PGKc[k];
};
function knobInput(k, v) {
  const a = pgk(k);
  if (!a) return;
  const [, , mn, mx, sp, df, op, g] = a;
  const oldv = kget(S.tracks[S.sel], k, "k"),
    relOK = allOn() && !g && !op && k !== "mach";
  if (FXP()) fxAuto(k);
  if (k === "cmode" && v === 2 && !S.lock && !S.sc) {
    const tr = S.tracks[S.sel];
    if (!(tr.p.mcut && tr.p.mcut.length)) {
      const C = tr.buf ? cutsOf(tr, tr.p) : null;
      tr.p.mcut = C ? C.slice(1, -1) : [];
    }
  }
  if (k === "mach") {
    S.tracks[S.sel].p.mach = v;
    buildK();
    S.msg = [
      "One shot plays the sample once from start to end. Turn on Chromatic keys to play it at different pitches from a keyboard.",
      "One shot plays the sample once from start to end.",
      "Warp stretches the sample to the chosen length at the project tempo.",
      "Chop slices the sample. Tap a pad to play a slice.",
      "MIDI: this track sends notes to an outside synth or drum machine. Open Source to choose the port, channel and note data.",
      "Drum synth: this track makes a synthesized drum sound. Open Source to choose the drum type and shape it.",
      "Mono synth: three oscillators into the Filter page, with glide and legato. Set the oscillators on Source, then shape it with Amp, Filter and the LFOs.",
      "FM synth: four operators that modulate each other. Pick an algorithm and set each operator\u2019s ratio, level and envelope on Source. Use Starting sound for a preset.",
      "Pad synth: a polyphonic pad in the style of a Juno or Prophet. Every trig plays a chord of detuned saws, a pulse with PWM and a sub oscillator. Open Source to shape it, then use Amp and Filter for the slow attack and the sweep.",
    ][v];
    if (v === 6 && (oldv | 0) !== 6) Object.assign(S.tracks[S.sel].p, MSPRE);
    if (v === 7 && (oldv | 0) !== 7) fmApply(0);
    if (v === 8 && (oldv | 0) !== 8) pdApply(0);
    queueSave();
  } else if (g) {
    gScStore(k, v);
    G[k] = v;
    fx();
    if (k === "dsync" || k === "cmp") buildK();
    if ((k === "rsz" || k === "rtype" || k === "rdamp" || k === "rpre") && ctx) mkRev();
  } else {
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
    if (relOK) relApply(S.sel, k, oldv, v, +mn, +mx, +sp, "k");
    else msApply(k, v);
    S.lastK = k;
  }
  if (k === "voice" || k === "legato" || k === "dytype" || /^l[12]d[23]?$/.test(k)) buildK();
  paint();
}
var FXH = {},
  FXGRP = {
    dsync: "Delay",
    dtime: "Delay",
    dfeel: "Delay",
    dms: "Delay",
    dfb: "Delay",
    dtone: "Delay",
    dlc: "Delay",
    dret: "Delay",
    rret: "Reverb",
    cret: "Chorus",
    rtype: "Reverb",
    rsz: "Reverb",
    rdamp: "Reverb",
    rpre: "Reverb",
    crate: "Chorus",
    cdep: "Chorus",
  };
const KGM = {
  Source: {
    tune: "Pitch and level",
    fine: "Pitch and level",
    level: "Pitch and level",
    pan: "Pitch and level",
    voice: "Voice and swing",
    legato: "Voice and swing",
    glide: "Voice and swing",
    rtm: "Voice and swing",
    tswg: "Voice and swing",
    tsa: "Voice and swing",
    chd: "Voice and swing",
    chs: "Voice and swing",
    start: "Sample and loop",
    end: "Sample and loop",
    lstart: "Sample and loop",
    lend: "Sample and loop",
    lhold: "Sample and loop",
    ldir: "Sample and loop",
    ltime: "Sample and loop",
  },
  Filter: {
    ftype: "Filter",
    fslope: "Filter",
    cut: "Filter",
    res: "Filter",
    famt: "Filter",
    fa: "Filter envelope",
    fd: "Filter envelope",
    fsus: "Filter envelope",
    fr: "Filter envelope",
  },
  "Filter 2": {
    ftype2: "Filter 2",
    cut2: "Filter 2",
    res2: "Filter 2",
    famt2: "Filter 2",
    fa2: "Filter 2 envelope",
    fd2: "Filter 2 envelope",
    fr2: "Filter 2 envelope",
  },
  FX: {
    sd: "Sends",
    sr: "Sends",
    sc: "Sends",
    sfm: "Sends",
    bits: "Character",
    rate: "Character",
    drive: "Character",
    tone: "Character",
  },
};
function kgName(k) {
  if (PAGE === "Master FX") return FXGRP[k] || null;
  const m = KGM[PAGE];
  if (!m || !m[k]) return null;
  if (PAGE === "Source") {
    const mc = S.tracks[S.sel].p.mach | 0;
    if (mc === 4 || mc === 6 || mc === 7 || mc === 8) return null;
  }
  return m[k];
}
function fxHost(k) {
  const n = kgName(k);
  if (!n) return K;
  if (!FXH[n]) {
    const g = document.createElement("div");
    g.className = "fxg" + (PAGE === "Master FX" ? "" : " tg");
    g.dataset.g = n;
    g.innerHTML = '<div class="fxgh">' + n + '</div><div class="fxgk"></div>';
    K.appendChild(g);
    FXH[n] = g.querySelector(".fxgk");
  }
  return FXH[n];
}
function buildK() {
  K.innerHTML = "";
  FXH = {};
  K.dataset.m = machSig(S.tracks[S.sel]);
  [...TB.children].forEach((b) => {
    if (b.dataset.pg === "LFO 1") {
      b.textContent = isMod(PAGE) ? PAGE : "Mod";
      b.classList.toggle("on", isMod(PAGE));
    } else if (b.dataset.pg === "Filter") {
      b.textContent = PAGE === "Filter 2" ? "Filter 2" : "Filter";
      b.classList.toggle("on", PAGE === "Filter" || PAGE === "Filter 2");
    } else b.classList.toggle("on", b.dataset.pg === PAGE);
  });
  if ((S.tracks[S.sel].p.mach | 0) === 4 && !["Source", "Machine", "Master FX", "Master"].includes(PAGE)) {
    const d = document.createElement("div");
    d.className = "hint";
    d.style.gridColumn = "1/-1";
    d.textContent =
      "A MIDI track sends notes to an outside device, so this page isn't used. Open Source to set the port, channel and note data.";
    K.appendChild(d);
    return;
  }
  PG[PAGE].filter(
    (a) =>
      mdVis(a[0], S.tracks[S.sel]) &&
      (PAGE !== "Machine" || machVis(a[0], S.tracks[S.sel])) &&
      (PAGE !== "Master FX" || sfxVis(a[0])) &&
      ((a[0] !== "legato" && a[0] !== "glide") || vmax(S.tracks[S.sel].p) === 1) &&
      (a[0] !== "glide" || S.tracks[S.sel].p.legato > 0) &&
      lfoVis(a[0]) &&
      (PAGE !== "Master" || mvKey(a[0])) &&
      (PAGE !== "Master" || G.cmp > 0 || !/^(cth|cratio|catk|crel|cmk|csc)$/.test(a[0])),
  ).forEach(([k, l, mn, mx, sp, df, op, g]) => {
    l = dsL(k, l);
    const d = document.createElement("div");
    d.className = "kn";
    d.id = "k_" + k;
    d.innerHTML =
      `<label for="i_${k}">${l} <output id="o_${k}"></output></label>` +
      (op
        ? `<select id="i_${k}">${op.map((x, i) => `<option value="${i}">${x}</option>`).join("")}</select>`
        : `<input id="i_${k}" type="range" min="${mn}" max="${mx}" step="${sp}">`);
    if (k === "mach") {
      const o1 = d.querySelector('option[value="1"]');
      if (o1) o1.remove();
    }
    d.querySelector("input,select").oninput = (e) => knobInput(k, +e.target.value);
    const rg = d.querySelector("input[type=range]");
    if (rg) dblReset(rg, () => (g ? df : { ...DEF, ...PRE[S.sel] }[k]));
    fxHost(k).appendChild(d);
  });
  {
    const mc = S.tracks[S.sel].p.mach | 0,
      sy = (mc === 6 || mc === 7 || mc === 8) && PAGE === "Source",
      fy = mc === 7 && sy,
      py = mc === 8 && sy,
      nr = window.matchMedia && matchMedia("(max-width:640px)").matches;
    K.classList.toggle("fm", !!fy);
    K.style.gridTemplateColumns = sy
      ? fy
        ? nr
          ? "repeat(3,minmax(0,1fr))"
          : "repeat(6,minmax(0,1fr))"
        : "repeat(4,minmax(0,1fr))"
      : "";
    if (sy)
      (fy
        ? ["gate", "opr1", "opr2", "opr3", "opr4", "xwv", "xvl", "xat", "xed"]
        : py
          ? ["legato", "gate", "pdch", "pdsw", "pdpw", "pdst", "xwv", "xvl", "xat", "xed"]
          : ["legato", "gate", "sw1", "sw2", "sw3", "xwv", "xvl", "xat", "xed"]
      ).forEach((k) => {
        const e = $("k_" + k);
        if (e) e.style.gridColumnStart = "1";
      });
  }
  moPortUI();
}
function recW(k, v) {
  if (!(S.rec && S.playing)) return;
  const tr = S.tracks[S.sel],
    i = curIdx(tr);
  if (i === null) return;
  tr.steps[i].lk[k] = v;
  S.recK = { k, v };
}
function recFill() {
  moFill();
  if (!(S.rec && S.playing && S.recK)) return;
  const tr = S.tracks[S.sel],
    i = curIdx(tr);
  if (i === null) return;
  tr.steps[i].lk[S.recK.k] = S.recK.v;
  S.dirty = 1;
}
const pLabel = (k) => {
  for (const pg in PG) {
    const a = PG[pg].find((x) => x[0] === k);
    if (a) return a[1];
  }
  return k;
};
["pointerup", "pointercancel", "blur"].forEach((ev) =>
  addEventListener(ev, () => {
    S.recK = null;
  }),
);
$("recmode").onclick = () => {
  S.rec = !S.rec;
  S.recK = null;
  recArm(S.rec);
  S.msg = S.rec
    ? "Rec is on. While the pattern plays, tapping a track records a trig, and moving a knob records it onto the steps. Hold a knob to fill each step it passes."
    : "";
  paint();
};
$("clrauto").onclick = () => {
  const k = S.lastK;
  if (!k) return;
  const tr = S.tracks[S.sel];
  tr.steps.forEach((s) => {
    delete s.lk[k];
  });
  S.msg = "Cleared " + pLabel(k) + " automation on " + TN(S.sel) + ".";
  paint();
};
SWL.forEach((n, i) => $("swing").add(new Option(i ? n.replace("%", "") : "Off", i)));
$("swing").onchange = (e) => {
  G.swing = +e.target.value;
  S.msg = G.swing ? "Swing is " + SWL[G.swing] + ". Every second 16th note is delayed." : "Swing is off.";
  paint();
};
QG.forEach(([n], i) => $("qg").add(new Option(n, i)));
$("qon").onclick = () => {
  G.qon = G.qon ? 0 : 1;
  S.msg = G.qon
    ? "Quantize is on. Notes you play while recording snap to the " + QG[G.qg | 0][0] + " grid."
    : "Quantize is off. Notes you record keep your exact timing.";
  paint();
};
$("qg").onchange = (e) => {
  G.qg = +e.target.value;
  S.msg = "Quantize grid set to " + QG[G.qg][0] + ".";
  paint();
};
$("metro").onclick = () => {
  S.metro = !S.metro;
  paint();
};
$("lockmode").onclick = () => {
  S.lock = !S.lock;
  S.ed = null;
  paint();
};
$("mutemode").onclick = () => {
  if (bulkMute()) return;
  S.mm = !S.mm;
  if (S.mm) S.so = S.sl = false;
  paint();
};
$("solomode").onclick = () => {
  if (bulkSolo()) return;
  S.so = !S.so;
  if (S.so) S.mm = S.sl = false;
  paint();
};
addEventListener("keydown", (e) => {
  if (e.key === "Alt" && !S.alt) {
    S.alt = 1;
    paint();
    if (S.mix) mixPaint();
  }
});
addEventListener("keyup", (e) => {
  if (e.key === "Alt" && S.alt) {
    S.alt = 0;
    paint();
    if (S.mix) mixPaint();
  }
});
addEventListener("blur", () => {
  if (S.alt) {
    S.alt = 0;
    paint();
    if (S.mix) mixPaint();
  }
});
$("allmode").onclick = () => {
  S.all = !S.all;
  S.msg = S.all
    ? "Control All is on. A knob, fader or pan now moves that setting on every track by the same amount. Hold Alt for the same thing without latching it."
    : "";
  paint();
  if (S.mix) mixPaint();
};
S.smT = false;
S.smP = true;
const selTog = () => {
  if (LPK) return;
  S.sl = !S.sl;
  if (!S.sl) selClear();
  if (S.sl) S.mm = S.so = false;
  paint();
  if (S.mix) mixPaint();
};
$("selmode").onclick = selTog;
$("mxsel").onclick = selTog;
function openSL(x, y) {
  $("slmt").checked = !!S.smT;
  $("slmp").checked = !!S.smP;
  const m = $("slmenu");
  m.hidden = false;
  const w = m.offsetWidth,
    hh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y + 12)) + "px";
}
lpAttach($("selmode"), 0, (i, x, y) => openSL(x, y));
lpAttach($("mxsel"), 0, (i, x, y) => openSL(x, y));
$("slmt").onchange = (e) => {
  S.smT = e.target.checked;
  if (S.smT && !S.sl) {
    S.sl = true;
    S.mm = S.so = false;
  }
  S.msg = S.smT ? "Multi-select tracks is on. With Sel on, tap tracks to add or remove them." : "";
  paint();
  if (S.mix) mixPaint();
};
$("slmp").onchange = (e) => {
  S.smP = e.target.checked;
  if (!S.smP && S.psel.length) S.psel = [];
  paint();
};
$("slclr").onclick = () => {
  S.msel = [];
  S.psel = [];
  S.msg = "Selection cleared.";
  paint();
  if (S.mix) mixPaint();
  $("slmenu").hidden = true;
};
$("sld").onclick = () => {
  $("slmenu").hidden = true;
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("slmenu").hidden) $("slmenu").hidden = true;
});
addEventListener(
  "pointerdown",
  (e) => {
    const m = $("slmenu");
    if (!m.hidden && !m.contains(e.target))
      setTimeout(() => {
        m.hidden = true;
      }, 0);
  },
  true,
);
(function () {
  const M = $("plmenu"),
    N = $("pln"),
    shut = () => {
      M.hidden = true;
    },
    apply = (n) => {
      n = Math.max(1, Math.min(64, Math.round(+n) || 16));
      lenSet(n, true);
      S.msg = "Pattern length set to " + n + " steps for every track.";
      queueSave();
      shut();
      paint();
    };
  [8, 16, 24, 32, 48, 64].forEach((n) => {
    const b = document.createElement("button");
    b.className = "btn";
    b.textContent = n;
    b.onclick = () => apply(n);
    $("plq").appendChild(b);
  });
  $("plset").onclick = () => apply(N.value);
  N.addEventListener("keydown", (e) => {
    if (e.key === "Enter") apply(N.value);
  });
  const open = (i, x, y) => {
    N.value = cycLen();
    M.hidden = false;
    const w = M.offsetWidth,
      hh = M.offsetHeight;
    M.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
    M.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y)) + "px";
    setTimeout(() => {
      N.focus();
      N.select();
    }, 0);
  };
  lpAttach($("sqind"), 0, open);
  addEventListener("pointerdown", (e) => {
    if (!M.hidden && !M.contains(e.target)) shut();
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !M.hidden) shut();
  });
})();
function euPat(k, n, r) {
  const a = Array(n).fill(0);
  if (k <= 0) return a;
  if (k >= n) return a.fill(1);
  const b = a.map((_, i) => ((i * k) % n < k ? 1 : 0));
  return b.map((_, j) => b[(j - (r % n) + n) % n]);
}
function euApply() {
  const t = S.tracks[S.sel],
    L = t.steps.length,
    e = t.eu || (t.eu = { h: t.steps.filter((s) => s.on).length, r: 0 });
  e.h = Math.min(e.h, L);
  e.r = Math.min(e.r, L - 1);
  const P = euPat(e.h, L, e.r);
  t.steps.forEach((s, j) => {
    s.on = !!P[j];
  });
  S.dirty = 1;
  queueSave();
  paint();
}
function euPaint() {
  const open = S.euc;
  $("eucrow").hidden = !open;
  $("sqeuc").classList.toggle("on", !!open);
  $("sqeuc").setAttribute("aria-pressed", open ? "true" : "false");
  if (!open) return;
  const t = S.tracks[S.sel],
    L = t.steps.length;
  if (!t.eu) t.eu = { h: t.steps.filter((s) => s.on).length, r: 0 };
  const e = t.eu;
  e.h = Math.min(e.h, L);
  e.r = Math.min(e.r, L - 1);
  $("eucn").textContent = "Euclid · " + TN(S.sel);
  if (document.activeElement !== $("eucs")) $("eucs").value = L;
  $("euch").max = L;
  $("euch").value = e.h;
  $("eucro").textContent = e.h;
  $("eucr").max = Math.max(0, L - 1);
  $("eucr").value = e.r;
  $("eucho").textContent = e.h;
  $("eucro").textContent = e.r;
  $("eucx").textContent =
    "Hits spread evenly over " + L + " steps. Steps you turn off keep their locks and conditions.";
}
$("sqeuc").onclick = () => {
  S.euc = !S.euc;
  if (S.euc) {
    const t = S.tracks[S.sel];
    t.eu = { h: t.steps.filter((s) => s.on).length, r: 0 };
  }
  paint();
};
$("euch").oninput = (e) => {
  const t = S.tracks[S.sel];
  t.eu = t.eu || { h: 0, r: 0 };
  t.eu.h = +e.target.value;
  euApply();
};
$("eucr").oninput = (e) => {
  const t = S.tracks[S.sel];
  t.eu = t.eu || { h: 0, r: 0 };
  t.eu.r = +e.target.value;
  euApply();
};
$("eucs").onchange = (e) => {
  const t = S.tracks[S.sel];
  setLen(t.steps, +e.target.value);
  euApply();
};
$("sqind").onclick = () => {
  G.tind = G.tind ? 0 : 1;
  S.msg = G.tind
    ? "Loop: Tracks. Each track now loops on its own length, even when the pattern loops."
    : "Loop: Pattern. Every track restarts when the pattern loops.";
  S.dirty = 1;
  queueSave();
  paint();
};
$("sqlen").onclick = () => {
  S.sqlm = !S.sqlm;
  paint();
};
$("sqmute").onclick = () => {
  if (bulkMute()) return;
  S.mm = !S.mm;
  if (S.mm) S.so = S.sl = false;
  paint();
};
$("sqsolo").onclick = () => {
  if (bulkSolo()) return;
  S.so = !S.so;
  if (S.so) S.mm = S.sl = false;
  paint();
};
const PRB = (v) => (v >= 100 ? "always" : String(Math.max(0, Math.round(v)))),
  condPct = (c) => (/^\d+$/.test(c || "") ? +c : 100);
function condOpt(sel, c) {
  [...sel.querySelectorAll("option[data-cu]")].forEach((o) => o.remove());
  if (c && ![...sel.options].some((o) => o.value === c)) {
    const o = new Option(/^\d+$/.test(c) ? c + "%" : c, c);
    o.dataset.cu = 1;
    sel.add(o);
  }
}
$("cond").onchange = (e) => {
  cardSteps().forEach((st) => (st.cond = e.target.value));
  S.dirty = 1;
  queueSave();
  paint();
};
$("prob").oninput = (e) => {
  cardSteps().forEach((st) => (st.cond = PRB(+e.target.value)));
  S.dirty = 1;
  queueSave();
  paint();
};
dblReset($("prob"), () => 100);
$("clrtrk").onclick = () => {
  fbk("clrtrk", "Cleared ✓");
  S.tracks[S.sel].steps.forEach((s) => {
    s.on = false;
    s.cond = "always";
    s.lk = {};
  });
  S.ed = null;
  S.msg = "Cleared " + TN(S.sel) + " in pattern " + PL[S.pat] + ".";
  paint();
};
var LKEEP = new Set(["rt", "rl", "rv", "gate", "mt", "slice", "smp", "mnote", "mvel", "mlen", "mpn", "pn"]);
/* the locks a step shows a dot for: a ratchet has its own mark */
const lkKeys = (s) => Object.keys(s.lk).filter((k) => k !== "rt" && k !== "rl" && k !== "rv");
/* marks a step button with its number of ratchet hits */
function ratMark(b, s) {
  const n = s && s.on && ratHits(s.lk) > 1 ? ratHits(s.lk) : 0,
    k = n ? n + "|" + s.lk.rt : "";
  if ((b._rt || "") === k) return;
  b._rt = k;
  b.classList.toggle("rt", n > 0);
  if (n) {
    b.dataset.rt = n;
    b.style.setProperty("--rt", s.lk.rt);
  } else delete b.dataset.rt;
}
function lkClr(tr, dry) {
  const keep = new Set(LKEEP);
  if ([1, 4, 5, 6, 7, 8].includes(tr.p.mach | 0)) {
    keep.add("tune");
    keep.add("level");
  }
  let n = 0;
  tr.steps.forEach((s) => {
    for (const k of Object.keys(s.lk || {}))
      if (!keep.has(k)) {
        n++;
        if (!dry) delete s.lk[k];
      }
  });
  return n;
}
$("clearlk").onclick = () => {
  const tr = S.tracks[S.sel];
  const n = lkClr(tr);
  S.msg = n
    ? "Cleared " +
      n +
      " lock" +
      (n === 1 ? "" : "s") +
      " on " +
      TN(S.sel) +
      " in pattern " +
      PL[S.pat] +
      ". Trigs, notes and note lengths were kept."
    : "There are no locks to clear on " + TN(S.sel) + ".";
  paint();
};
$("hintact").onclick = () => {
  const a = S.msgAct;
  S.msgAct = null;
  $("hintact").hidden = true;
  if (a) a.fn();
};
$("reset").onclick = () => {
  fbk("reset", "Reset ✓");
  const i = S.sel,
    t = S.tracks[i];
  t.p = { ...DEF, ...PRE[i] };
  t.scA = {};
  t.scB = {};
  applyLook();
  S.msg =
    "Reset the parameters on " + TN(i) + " to defaults. Steps and automation are untouched; use Clear track for those.";
  queueSave();
  paint();
};
