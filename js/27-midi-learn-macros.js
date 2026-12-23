/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 27-midi-learn-macros.js: MIDI learn, macros, macro LFO. */
const MML = { on: false, w: null },
  MMB = [
    "play",
    "stopbtn",
    "qtrk",
    "recmode",
    "fillbtn",
    "mutemode",
    "solomode",
    "selmode",
    "allmode",
    "lockmode",
    "undo",
    "redo",
    "metro",
  ],
  MMX = { fd: "level", pn: "pan", sdv: "sd", srv: "sr" },
  MMR = { level: [0, 1], pan: [-1, 1], sd: [0, 1], sr: [0, 1] },
  MMP = new Map(),
  MMV = {};
let MMVEL;
const mmSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function mmSave() {
  try {
    localStorage.setItem("digibox.mmap", JSON.stringify(S.mmap));
  } catch (x) {}
  queueSave();
}
function mmTarget(el) {
  if (!el || !el.closest) return null;
  {
    const mm = el.closest("#mcrow .mcm");
    if (mm && el.closest(".mcs")) return { t: "mc", n: +mm.dataset.n };
  }
  {
    const pb = el.closest("#tracks .tr");
    if (pb) return { t: "p", i: [...T.children].indexOf(pb) };
  }
  const kn = el.closest("#knobs .kn");
  if (kn && kn.id.startsWith("k_")) return { t: "k", key: kn.id.slice(2) };
  const ch = el.closest("#mixer .ch");
  if (ch) {
    const c = [...ch.classList],
      inp = el.closest("input");
    if (inp)
      for (const k in MMX)
        if (inp.classList.contains(k)) return { t: "m", i: [...MX.children].indexOf(ch), key: MMX[k] };
  }
  if (el.closest("#xf")) return { t: "x" };
  const b = el.closest("button");
  if (b && MMB.includes(b.id)) return { t: "b", id: b.id };
  return null;
}
function mmName(t) {
  if (t.t === "mc") return "Macro " + (t.n + 1);
  if (t.t === "k") return pLabel(t.key);
  if (t.t === "m")
    return "Track " + (t.i + 1) + " " + { level: "volume", pan: "pan", sd: "delay send", sr: "reverb send" }[t.key];
  if (t.t === "x") return "Crossfader";
  if (t.t === "p") return "Track " + (t.i + 1) + " pad";
  return ($(t.id).textContent || "").trim() || t.id;
}
function mmEls(t) {
  if (t.t === "mc") {
    const e = document.querySelector('#mcrow .mcm[data-n="' + t.n + '"] .mcs');
    return e ? [e] : [];
  }
  if (t.t === "k") {
    const e = $("k_" + t.key);
    return e ? [e] : [];
  }
  if (t.t === "m") {
    const ch = MX.children[t.i];
    if (!ch) return [];
    const c = Object.keys(MMX).find((k) => MMX[k] === t.key);
    return [ch.querySelector("." + c)];
  }
  if (t.t === "x") return [$("xf")];
  if (t.t === "p") return [T.children[t.i]];
  return [$(t.id)];
}
function mmMark() {
  document.querySelectorAll(".mapd,.mapw").forEach((e) => e.classList.remove("mapd", "mapw"));
  if (!MML.on) return;
  S.mmap.forEach((m) => mmEls(m.t).forEach((e) => e && e.classList.add("mapd")));
  if (MML.w) mmEls(MML.w).forEach((e) => e && e.classList.add("mapw"));
}
function mmText() {
  $("midit").textContent = MML.w
    ? "Now move a knob, fader or press a key for “" + mmName(MML.w) + "”."
    : "Click a control, then move a knob or press a key on your controller. " +
      S.mmap.length +
      " mapped. Right-click a mapped control to remove it.";
}
async function mmOn(on) {
  if (on && S.kc) kcSet(false);
  MML.on = on;
  MML.w = null;
  document.body.classList.toggle("midilearn", on);
  $("midibar").hidden = !on;
  if (on) {
    if (await midiInit()) {
      if (MID === "off") {
        MID = "all";
        try {
          localStorage.setItem("digibox.midi", "all");
        } catch (x) {}
      }
      midiList();
    }
    mmText();
  }
  mmMark();
}
$("midil").onclick = () => mmOn(!MML.on);
$("midid").onclick = () => mmOn(false);
$("midiclr").onclick = () => {
  S.mmap = [];
  MML.w = null;
  mmSave();
  mmText();
  mmMark();
  S.msg = "All MIDI mappings removed.";
  paint();
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && MML.on) {
    if (MML.w) {
      MML.w = null;
      mmText();
      mmMark();
    } else mmOn(false);
  }
});
function mmPick(e) {
  if (!MML.on || (e.target.closest && e.target.closest("#midibar"))) return;
  const t = mmTarget(e.target);
  if (!t) return;
  if (e.type === "contextmenu") {
    const k = S.mmap.length;
    S.mmap = S.mmap.filter((m) => !mmSame(m.t, t));
    e.preventDefault();
    e.stopPropagation();
    if (S.mmap.length !== k) {
      mmSave();
      S.msg = "Removed the MIDI mapping for " + mmName(t) + ".";
      mmText();
      mmMark();
      paint();
    }
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  if (e.type !== "pointerdown") return;
  MML.w = t;
  mmText();
  mmMark();
}
["pointerdown", "mousedown", "click", "contextmenu"].forEach((ev) => addEventListener(ev, mmPick, true));
function mmHandle(d) {
  const s = d[0] & 0xf0,
    ch = d[0] & 15;
  const isCC = s === 0xb0,
    isN = s === 0x90 || s === 0x80;
  if (!isCC && !isN) return false;
  const src = { k: isCC ? "cc" : "n", n: d[1], ch };
  const on = isCC ? d[2] >= 64 : s === 0x90 && d[2] > 0;
  if (MML.on && MML.w) {
    const t = MML.w;
    if (t.t === "b" || t.t === "p" ? isCC || (s === 0x90 && d[2] > 0) : isCC) {
      S.mmap = S.mmap.filter((m) => !mmSame(m.t, t) && !mmSame(m.s, src));
      S.mmap.push({ s: src, t, rel: t.t === "b" || t.t === "p" ? 0 : +$("midirel").value });
      MML.w = null;
      mmSave();
      S.msg = "Mapped " + mmName(t) + " to " + (isCC ? "CC " + d[1] : "note " + d[1]) + ".";
      mmText();
      mmMark();
      paint();
      return true;
    }
    return true;
  }
  const m = S.mmap.find((x) => mmSame(x.s, src));
  if (!m) return false;
  if (m.t.t === "b" || m.t.t === "p") {
    const key = src.k + src.n + "_" + ch;
    const was = MMV[key];
    MMV[key] = on;
    if (m.t.id === "fillbtn") {
      if (on !== !!was) on ? fillDown("midi") : fillUp("midi");
      return true;
    }
    if (on && !was) {
      init();
      ctx && ctx.resume();
      MMVEL = isCC ? undefined : d[2] / 127;
      if (m.t.t === "p") padDown(m.t.i, "m" + key);
      try {
        (m.t.t === "p" ? T.children[m.t.i] : $(m.t.id)).click();
      } finally {
        MMVEL = undefined;
      }
    } else if (!on) padUp("m" + key);
    return true;
  }
  if (!isCC) return true;
  MMP.set(JSON.stringify(m.t), { m, v: d[2] });
  if (!mmRaf) mmRaf = requestAnimationFrame(mmFlush);
  return true;
}
let mmRaf = 0;
function mmFlush() {
  mmRaf = 0;
  let any = 0;
  MMP.forEach(({ m, v }) => {
    any = 1;
    const t = m.t;
    let nv;
    if (t.t === "k") {
      const a = pgk(t.key);
      if (!a) return;
      const [, , mn, mx, sp, df, op] = a;
      if (m.rel) {
        const cur = kget(S.tracks[S.sel], t.key, "k") || 0;
        const dl = v < 64 ? v : v - 128;
        nv = op ? cur + dl : cur + dl * Math.max(+sp || 0, ((mx - mn) / 127) * 2);
      } else nv = op ? Math.round((v / 127) * (op.length - 1)) : +mn + ((+mx - +mn) * v) / 127;
      const lo = +mn,
        hi = op ? op.length - 1 : +mx;
      nv = Math.max(lo, Math.min(hi, nv));
      if (!op) {
        const st = +sp || 0.01;
        nv = Math.round((nv - lo) / st) * st + lo;
        nv = Math.round(nv * 1e6) / 1e6;
        nv = Math.max(lo, Math.min(hi, nv));
      } else nv = Math.round(nv);
      knobInput(t.key, nv);
    } else if (t.t === "m") {
      const [lo, hi] = MMR[t.key],
        tr = S.tracks[t.i];
      if (!tr) return;
      let x = m.rel ? tr.p[t.key] + (((v < 64 ? v : v - 128) * (hi - lo)) / 127) * 2 : lo + ((hi - lo) * v) / 127;
      x = Math.max(lo, Math.min(hi, Math.round(x * 100) / 100));
      const o = tr.p[t.key];
      tr.p[t.key] = x;
      if (allOn()) relApply(t.i, t.key, o, x, lo, hi, 0, "p");
      else msOthers(t.i).forEach((j) => (S.tracks[j].p[t.key] = x));
      paint();
    } else if (t.t === "x") {
      let x = m.rel ? S.xf + ((v < 64 ? v : v - 128) / 127) * 2 : v / 127;
      x = Math.max(0, Math.min(1, Math.round(x * 100) / 100));
      const f = $("xf");
      f.value = x;
      f.dispatchEvent(new Event("input"));
    } else if (t.t === "mc") {
      mcSetPos(t.n, m.rel ? mc(t.n).v + ((v < 64 ? v : v - 128) / 127) * 2 : v / 127);
    }
  });
  MMP.clear();
}

/* ---- Macros ---- */
const MCLBL = { level: "Volume", pan: "Pan", sd: "Delay send", sr: "Reverb send" },
  MCA = { n: -1, sv: null },
  MCPN = { n: 0 };
const mcCopy = (o) => JSON.parse(JSON.stringify(o));

const mc = (n) => S.mcG[n];
function mcSer() {
  const g = mcCopy(S.mcG);
  g.forEach((m) => {
    delete m.o;
  });
  return { v: 2, G: g, nm: S.mcNm.slice() };
}
function mcLoad(d, pat) {
  const ok = (a) => a && Array.isArray(a.L),
    emp = () => ({ v: 0, u: 0, L: [] });
  const pick = (n) => {
    if (!d) return emp();
    if (d.v === 2) return ok(d.G && d.G[n]) ? d.G[n] : emp();
    if (d.lk && d.lk[n] && d.G && ok(d.G[n])) return d.G[n];
    if (Array.isArray(d.P)) {
      const at = (q) => {
        const a = d.P[q];
        return Array.isArray(a) && ok(a[n]) ? a[n] : null;
      };
      const f = at(pat);
      if (f && f.L.length) return f;
      for (let q = 0; q < 16; q++) {
        const a = at(q);
        if (a && a.L.length) return a;
      }
      if (f) return f;
    }
    return d.G && ok(d.G[n]) ? d.G[n] : emp();
  };
  S.mcG = [0, 1, 2, 3].map((n) => mcCopy(pick(n)));
  S.mcNm = [0, 1, 2, 3].map((n) => (d && d.nm && typeof d.nm[n] === "string" ? d.nm[n] : ""));
}
function mcSnap() {
  return { G: S.mcG.map((m) => m.v) };
}
function mcRestorePos(c) {
  if (!c || !c.G) return;
  c.G.forEach((v, n) => {
    if (S.mcG[n]) {
      S.mcG[n].v = v;
      S.mcG[n].o = 0;
    }
  });
  S.mcG.forEach((m) =>
    m.L.forEach((l) => {
      l.rp = {};
      l.rp[S.pat] = m.v;
    }),
  );
  mcSync();
}
function mcRng(l) {
  const a = pgk(l.key);
  if (a) {
    const [, , mn, mx, sp, df, op] = a;
    return op ? { lo: 0, hi: op.length - 1, sp: 1, op: 1 } : { lo: +mn, hi: +mx, sp: +sp || 0.01 };
  }
  const r = MMR[l.key];
  return r ? { lo: r[0], hi: r[1], sp: 0.01 } : null;
}
const mcGn = (l) => (l.g !== undefined ? l.g : (l.b === undefined ? 1 : l.b) - (l.a === undefined ? 0 : l.a));
function mcQ(r, x) {
  let v = Math.max(r.lo, Math.min(r.hi, x));
  if (r.op || r.sp >= 1) v = Math.round(v);
  else {
    v = Math.round((v - r.lo) / r.sp) * r.sp + r.lo;
    v = Math.round(v * 1e6) / 1e6;
  }
  return Math.max(r.lo, Math.min(r.hi, v));
}
function mcRun(list, old, opt) {
  opt = opt || {};
  let g = 0,
    rev = 0,
    bk = 0,
    any = 0,
    gx = 0;
  list.forEach((n) => {
    const m = mc(n),
      e = mcE(m);
    m.L.forEach((l) => {
      const r = mcRng(l);
      if (!r) return;
      if (opt.lfo && (r.op || (l.t === "g" && /^(rsz|rtype|rdamp|rpre|dsync|cmp)$/.test(l.key)))) return;
      const pat = S.pat;
      l.rp = l.rp || {};
      let ref = l.rp[pat];
      if (ref === undefined) ref = old === undefined ? e : old;
      const d = e - ref;
      l.rp[pat] = e;
      if (!d) return;
      let tr = null,
        cur;
      if (l.t === "g") cur = G[l.key];
      else {
        tr = S.tracks[l.i];
        if (!tr) return;
        cur = tr.p[l.key];
      }
      if (typeof cur !== "number") return;
      let x = l.w !== undefined && l.x !== undefined && cur === l.w ? l.x : cur;
      x += d * mcGn(l) * (r.hi - r.lo);
      l.x = x;
      const v = mcQ(r, x);
      l.w = v;
      if (v === cur) return;
      any = 1;
      if (l.t === "g") {
        gScStore(l.key, v);
        G[l.key] = v;
        g = 1;
        if (!/^(mflt|mres|mdrv|mvol)$/.test(l.key)) gx = 1;
        if (!opt.lfo) {
          if (l.key === "dsync" || l.key === "cmp") bk = 1;
          if (/^(rsz|rtype|rdamp|rpre)$/.test(l.key)) rev = 1;
        }
        if (opt.lfo && PR.gb) PR.gb[l.key] = v;
      } else {
        tr.p[l.key] = v;
        if (!opt.lfo) {
          if (r.op && l.i === S.sel) bk = 1;
          if (l.key === "lstart" || l.key === "lend" || l.key === "ldir") lpLive(tr);
        } else {
          if (PR.pb && PR.pb[l.i]) PR.pb[l.i][l.key] = v;
          if (PPB && PPB[l.i]) PPB[l.i][l.key] = v;
        }
      }
    });
  });
  if (g && ctx) {
    if (gx || !opt.lfo) fx();
    else mfx();
  }
  if (rev && ctx) mkRev();
  if (bk) buildK();
  return any;
}
function mcSetPos(n, x, o) {
  o = o || {};
  const m = mc(n),
    old = mcE(m);
  x = Math.max(0, Math.min(1, Math.round(x * 1000) / 1000));
  m.v = x;
  let a = 0;
  if (o.write !== false) a = mcRun([n], old);
  else {
    const e = mcE(m);
    m.L.forEach((l) => {
      (l.rp = l.rp || {})[S.pat] = e;
    });
  }
  if (a) {
    queueSave();
    paint();
  } else {
    if (!o.rp) queueSave();
    mcSync();
  }
}
function mcLockApply() {
  if (!S.mcG.some((m) => m.L.length)) return;
  if (PR.go && PR.od !== 2) return;
  let a = 0;
  [0, 1, 2, 3].forEach((n) => {
    if (S.mcG[n].L.length && mcRun([n])) a = 1;
  });
  if (a && typeof ctx !== "undefined" && ctx) fx();
}

function mcName(n) {
  return S.mcNm[n] || String(n + 1);
}
function mcLabel(l) {
  if (l.t === "g") return "Master · " + pLabel(l.key);
  const nm = NAMES[l.i] || String(l.i + 1),
    cp = capOf(l.i);
  return (
    (/^\d+$/.test(nm) ? "Track " + nm : nm) +
    (cp ? " " + cp : "") +
    " · " +
    (MCLBL[l.key] && !pgk(l.key) ? MCLBL[l.key] : pLabel(l.key))
  );
}
function mcSync() {
  if (!S.mcG) return;
  const row = $("mcrow");
  if (!row) return;
  row.querySelectorAll(".mcm").forEach((el) => {
    const n = +el.dataset.n,
      m = mc(n),
      sl = el.querySelector(".mcs"),
      b = el.querySelector(".mcb");
    if (+sl.value !== mcDisp(m, n)) sl.value = mcDisp(m, n);
    const t = mcName(n) + (m.lf && m.lf.on && m.lf.d > 0 ? "~" : ""),
      c = m.L.length;
    if (b.dataset.s !== t + "|" + c) {
      b.dataset.s = t + "|" + c;
      b.innerHTML = "";
      b.append(t);
      if (c) {
        const sm = document.createElement("small");
        sm.textContent = "·" + c;
        b.append(sm);
      }
    }
    b.title = "Open macro " + (n + 1) + ": " + (c ? c + " linked" : "nothing linked yet");
    sl.setAttribute("aria-label", "Macro " + (n + 1) + (S.mcNm[n] ? " " + S.mcNm[n] : ""));
  });
  if (MCA.n >= 0) mcMark();
  mcTickUI();
  mcLfKick();
}
{
  const g = $("mcg");
  for (let n = 0; n < 4; n++) {
    const d = document.createElement("div");
    d.className = "mcm";
    d.dataset.n = n;
    d.innerHTML =
      '<button class="btn mcb" type="button"></button><span class="mcw"><input class="mcs" type="range" min="0" max="1" step="0.001" value="0"><i class="mce"></i></span>';
    const sl = d.querySelector(".mcs");
    sl.oninput = () => {
      if (!MCL.hold[n]) mcGrab(n);
      mcSetPos(n, +sl.value);
      if (!MCL.ptr[n]) {
        clearTimeout(MCL.rt[n]);
        MCL.rt[n] = setTimeout(() => mcRelease(n), 700);
      }
    };
    sl.addEventListener("pointerdown", () => {
      MCL.ptr[n] = 1;
      mcGrab(n);
    });
    dblReset(sl, () => 0);
    d.querySelector(".mcb").onclick = () => mcPanel(n);
    g.appendChild(d);
  }
  let sh = false;
  try {
    sh = localStorage.getItem("digibox.mcshut") === "1";
  } catch (x) {}
  const sf = () => {
    $("mcrow").classList.toggle("shut", sh);
    $("mctog").textContent = sh ? "Macros ▸" : "Macros ▾";
    $("mctog").setAttribute("aria-expanded", !sh);
  };
  sf();
  $("mctog").onclick = () => {
    sh = !sh;
    try {
      localStorage.setItem("digibox.mcshut", sh ? "1" : "0");
    } catch (x) {}
    sf();
  };
}
const MCL = { raf: 0, pl: false, t0: 0, hold: [0, 0, 0, 0], ptr: [0, 0, 0, 0], rt: [0, 0, 0, 0], ph: [] };
const mcLf = (m) => m.lf || (m.lf = { on: 0, w: 0, y: 3, s: 0.3, d: 0.5 });
const mcE = (m) => m.v + (m.o || 0);
const mcLfOn = () => S.mcG.some((m) => m.lf && m.lf.on && m.lf.d > 0 && m.L.length);
setInterval(() => {
  mcLfKick();
}, 250);
function mcLfKick() {
  if (!MCL.raf && typeof ctx !== "undefined" && ctx && (mcLfOn() || S.mcG.some((m) => m.o)))
    MCL.raf = requestAnimationFrame(mcLfTick);
}
const mcDisp = (m, n) => (MCL.hold[n] ? m.v : Math.max(0, Math.min(1, mcE(m))));
function mcTickUI() {
  document.querySelectorAll("#mcg .mcm").forEach((el) => {
    const n = +el.dataset.n,
      m = S.mcG[n],
      t = el.querySelector(".mce"),
      sl = el.querySelector(".mcs");
    if (!t || !m) return;
    const on = !!(m.lf && m.lf.on && m.lf.d > 0 && m.L.length);
    t.style.display = on ? "block" : "none";
    if (on) t.style.left = "calc(8px + (100% - 16px) * " + Math.max(0, Math.min(1, m.v)) + ")";
    const dv = mcDisp(m, n);
    if (+sl.value !== dv) sl.value = dv;
  });
}
function mcGrab(n) {
  const m = S.mcG[n];
  if (MCL.hold[n]) return;
  MCL.hold[n] = 1;
  clearTimeout(MCL.rt[n]);
  const e = mcE(m);
  if (m.o) {
    m.o = 0;
    m.v = Math.max(0, Math.min(1, Math.round(e * 1000) / 1000));
    m.L.forEach((l) => {
      (l.rp = l.rp || {})[S.pat] = e;
    });
    mcRun([n], undefined, { lfo: 1 });
    if (typeof knobPaint === "function") knobPaint();
  }
}
function mcRelease(n) {
  if (!MCL.hold[n]) return;
  MCL.hold[n] = 0;
  MCL.ph[n] = typeof ctx !== "undefined" && ctx ? ctx.currentTime : null;
  mcLfKick();
  mcTickUI();
}
function mcLfSettle() {
  const ch = [];
  S.mcG.forEach((m, n) => {
    if (m.o) {
      m.o = 0;
      ch.push(n);
    }
  });
  if (ch.length) {
    mcRun(ch, undefined, { lfo: 1 });
    mcTickUI();
  }
}
function mcLfTick() {
  MCL.raf = 0;
  if (!ctx || !(mcLfOn() || S.mcG.some((m) => m.o))) return;
  const pl = !!S.playing;
  if (pl && !MCL.pl) {
    MCL.t0 = ctx.currentTime;
    MCL.ph = [];
  }
  const was = MCL.pl;
  MCL.pl = pl;
  const ch = [];
  S.mcG.forEach((m, n) => {
    const f = m.lf;
    let o = 0;
    if (pl && f && f.on && f.d > 0 && m.L.length && !MCL.hold[n]) {
      const t = ctx.currentTime - (MCL.ph[n] != null ? MCL.ph[n] : MCL.t0),
        ph = f.y > 0 ? (t * (+$("bpm").value || 112)) / 60 / SYB[f.y] : t * (0.1 + f.s * f.s * 30);
      o = Math.round(lfoVal(f.w | 0, ph) * f.d * 1000) / 1000;
    }
    if (o !== (m.o || 0)) {
      m.o = o;
      ch.push(n);
    }
  });
  if (ch.length) {
    if (mcRun(ch, undefined, { lfo: 1 }) && typeof knobPaint === "function") knobPaint();
    mcTickUI();
  }
  if (was && !pl) queueSave();
  mcLfKick();
}
["pointerup", "pointercancel", "blur"].forEach((ev) =>
  addEventListener(ev, () => {
    for (let n = 0; n < 4; n++)
      if (MCL.ptr[n]) {
        MCL.ptr[n] = 0;
        mcRelease(n);
      }
  }),
);
function mcPanel(n) {
  MCPN.n = n;
  const m = mc(n),
    p = $("mcpanel");
  p.hidden = false;
  p.innerHTML =
    '<div class="mph"><b>Macro ' +
    (n + 1) +
    '</b><input type="text" id="mcnm" maxlength="12" placeholder="Name (optional)" aria-label="Macro name"><button class="btn" id="mcx" aria-label="Close">✕</button></div><div class="mph"><button class="btn" id="mcas" title="Touch knobs and faders to link them to this macro. Touch again to unlink.">Assign knobs</button><button class="btn" id="mccl">Clear links</button></div><div class="hint" style="margin:0">Moving the macro moves each linked knob from where it is now. Amount is how far it travels.</div><div class="hint" style="margin:0">Macros are the same in every pattern. Switching patterns carries the macro\u2019s movement over to that pattern\u2019s linked knobs.</div><div class="mlf"><div class="mr"><b>LFO</b><button class="btn" id="mlon" aria-pressed="false" title="Move this macro up and down on its own while the sequencer plays">Off</button><label>Wave <select id="mlw"></select></label><label>Rate <select id="mly"></select></label></div><div class="mr"><label id="mlsl">Speed <input type="range" id="mls" min="0" max="1" step="0.01"><output id="mlst"></output></label><label>Depth <input type="range" id="mld" min="0" max="100" step="1"><output id="mldt"></output></label></div><div class="hint" style="margin:0">The LFO moves the macro up and down around where its slider is, while the sequencer plays. Depth is how far. It moves every linked knob, on any track or the master, at screen speed, so it suits slow sweeps. When you stop, everything returns to the slider.</div></div><div id="mcls"></div>';
  const ls = $("mcls");
  if (!m.L.length) {
    ls.innerHTML =
      '<div class="hint" style="margin:0">Nothing linked. Press Assign knobs, then touch the knobs you want this macro to move. On a computer you can also right-click a knob.</div>';
  }
  m.L.forEach((l, ix) => {
    const d = document.createElement("div");
    d.className = "mlk";
    const gn = mcGn(l),
      fm = (v) => (v > 0 ? "+" : "") + Math.round(v * 100) + "%";
    d.innerHTML =
      '<div class="mr"><span class="mt" style="flex:1"></span><button class="btn mfl" title="Run this knob the other way: the macro going up moves it down">Flip</button><button class="btn mrm" aria-label="Unlink" title="Unlink this knob">✕</button></div><div class="mr"><label title="How far this knob moves when the macro goes from 0 to 100%. 100% is the knob\u2019s whole range.">Amount <input type="range" class="ma" min="-100" max="100" step="1" value="' +
      Math.round(gn * 100) +
      '"><output>' +
      fm(gn) +
      "</output></label></div>";
    d.querySelector(".mt").textContent = mcLabel(l);
    d.querySelector(".ma").oninput = (e) => {
      l.g = +e.target.value / 100;
      e.target.nextElementSibling.textContent = fm(l.g);
      queueSave();
    };
    d.querySelector(".mfl").onclick = () => {
      l.g = -mcGn(l);
      queueSave();
      mcPanel(n);
    };
    d.querySelector(".mrm").onclick = () => {
      m.L.splice(ix, 1);
      queueSave();
      mcSync();
      mcPanel(n);
    };
    ls.appendChild(d);
  });
  const nm = $("mcnm");
  nm.value = S.mcNm[n];
  nm.oninput = () => {
    S.mcNm[n] = nm.value.trim();
    queueSave();
    mcSync();
  };
  $("mcx").onclick = () => {
    p.hidden = true;
  };
  $("mccl").onclick = () => {
    m.L.length = 0;
    queueSave();
    mcSync();
    mcPanel(n);
  };
  $("mcas").onclick = () => mcAssignOn(n);
  {
    const f = mcLf(m),
      W = ["Sine", "Tri", "Square", "Saw"],
      ui = () => {
        $("mlon").textContent = f.on ? "On" : "Off";
        $("mlon").classList.toggle("on", !!f.on);
        $("mlon").setAttribute("aria-pressed", !!f.on);
        $("mlsl").style.display = f.y > 0 ? "none" : "";
        $("mlst").textContent = (0.1 + f.s * f.s * 30).toFixed(1) + " Hz";
        $("mldt").textContent = Math.round(f.d * 100) + "%";
      };
    $("mlw").innerHTML = W.map((x, i) => '<option value="' + i + '">' + x + "</option>").join("");
    $("mly").innerHTML = SYN.map((x, i) => '<option value="' + i + '">' + x + "</option>").join("");
    $("mlw").value = f.w | 0;
    $("mly").value = f.y | 0;
    $("mls").value = f.s;
    $("mld").value = Math.round(f.d * 100);
    ui();
    const ch = () => {
      ui();
      queueSave();
      mcSync();
    };
    $("mlon").onclick = () => {
      f.on = f.on ? 0 : 1;
      ch();
    };
    $("mlw").onchange = (e) => {
      f.w = +e.target.value;
      ch();
    };
    $("mly").onchange = (e) => {
      f.y = +e.target.value;
      ch();
    };
    $("mls").oninput = (e) => {
      f.s = +e.target.value;
      ch();
    };
    $("mld").oninput = (e) => {
      f.d = +e.target.value / 100;
      ch();
    };
  }
}
function mcBarText() {
  if (MCA.n < 0) return;
  const c = mc(MCA.n).L.length;
  $("mcbt").textContent =
    "Macro " + (MCA.n + 1) + ": touch a knob or fader to link it. Touch it again to unlink. " + c + " linked.";
}
function mcAssignOn(n) {
  if (S.kc) kcSet(false);
  $("mcpanel").hidden = true;
  $("mcmenu").hidden = true;
  MCA.n = n;
  MCA.sv = null;
  document.body.classList.add("mcassign");
  $("mcbar").hidden = false;
  mcBarText();
  mcMark();
}
function mcAssignOff() {
  const n = MCA.n;
  MCA.n = -1;
  MCA.sv = null;
  document.body.classList.remove("mcassign");
  $("mcbar").hidden = true;
  mcMark();
  if (n >= 0) mcPanel(n);
}
function mcTargetOf(el) {
  if (!el || !el.closest) return null;
  const kn = el.closest("#knobs .kn");
  if (kn && kn.id.startsWith("k_")) {
    const key = kn.id.slice(2),
      a = pgk(key);
    if (!a || MCX.has(key)) return null;
    return a[7] ? { t: "g", key } : { t: "p", i: S.sel, key };
  }
  const ch = el.closest("#mixer .ch"),
    inp = el.closest("#mixer .ch input");
  if (ch && inp)
    for (const k in MMX) if (inp.classList.contains(k)) return { t: "p", i: [...MX.children].indexOf(ch), key: MMX[k] };
  return null;
}
const MCX = new Set(["mach"]);
const mcSame = (x, l) => x.t === l.t && x.key === l.key && (l.t === "g" || x.i === l.i);
function mcToggleLink(n, l) {
  const m = mc(n),
    ix = m.L.findIndex((x) => mcSame(x, l));
  if (ix >= 0) {
    m.L.splice(ix, 1);
    return false;
  }
  const o = { t: l.t, key: l.key, g: 1, rp: {} };
  o.rp[S.pat] = m.v;
  if (l.t !== "g") o.i = l.i;
  m.L.push(o);
  return true;
}
function mcMark() {
  document.querySelectorAll(".mcl1").forEach((e) => e.classList.remove("mcl1"));
  if (MCA.n < 0) return;
  mc(MCA.n).L.forEach((l) => {
    if (l.t === "g" || l.i === S.sel) {
      const e = $("k_" + l.key);
      if ((e && l.t === "g") || (e && l.i === S.sel)) e.classList.add("mcl1");
    }
    if (l.t === "p") {
      const ch = MX.children[l.i];
      if (ch) {
        const c = Object.keys(MMX).find((k) => MMX[k] === l.key);
        const e = c && ch.querySelector("." + c);
        if (e) e.classList.add("mcl1");
      }
    }
  });
}
["pointerdown", "mousedown", "click"].forEach((ev) =>
  addEventListener(
    ev,
    (e) => {
      if (MCA.n < 0) return;
      if (e.target.closest && e.target.closest("#mcbar,#mcpanel,#mcmenu")) return;
      const l = mcTargetOf(e.target);
      if (!l) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.type !== "pointerdown") return;
      const inp = e.target.closest("input,select");
      MCA.sv = inp ? { el: inp, v: inp.value } : null;
      const on = mcToggleLink(MCA.n, l);
      S.msg = (on ? "Linked " : "Unlinked ") + mcLabel(l) + (on ? " to Macro " : " from Macro ") + (MCA.n + 1) + ".";
      queueSave();
      mcBarText();
      mcSync();
      mcMark();
      paint();
    },
    true,
  ),
);
["input", "change"].forEach((ev) =>
  addEventListener(
    ev,
    (e) => {
      if (MCA.n < 0 || !MCA.sv || e.target !== MCA.sv.el) return;
      e.stopImmediatePropagation();
      e.target.value = MCA.sv.v;
    },
    true,
  ),
);
$("mcdone").onclick = mcAssignOff;
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (MCA.n >= 0) {
    mcAssignOff();
    e.preventDefault();
  } else if (!$("mcmenu").hidden) $("mcmenu").hidden = true;
  else if (!$("mcpanel").hidden) $("mcpanel").hidden = true;
});
const MDST = {
  tune: 1,
  cut: 2,
  level: 3,
  pan: 4,
  cut2: 5,
  res: 7,
  spw: 8,
  sl1: 9,
  sl2: 10,
  sl3: 11,
  opl1: 9,
  opl2: 10,
  opl3: 11,
  snz: 12,
  opl4: 12,
  pdsw: 9,
  pdpl: 10,
  pdsb: 11,
  pdnz: 12,
  pdpw: 8,
  fmam: 13,
  fmfb: 14,
  fine: 15,
};
const mcSlots = (n) => ["", "2", "3"].map((x) => ({ d: "l" + n + "d" + x, a: "l" + n + "a" + x }));
function mcModInfo(l) {
  if (l.t !== "p" || !(l.key in MDST) || !S.tracks[l.i]) return null;
  const tr = S.tracks[l.i],
    dst = MDST[l.key],
    r = [];
  [1, 2].forEach((n) => {
    const sl = mcSlots(n),
      has = sl.find((x) => (tr.p[x.d] | 0) === dst),
      free = sl.find((x) => !(tr.p[x.d] | 0));
    r.push({ name: "LFO " + n, on: !!has, full: !has && !free });
  });
  const cur = tr.p.met | 0;
  r.push({ name: "Mod Env", on: cur === dst, rep: cur > 0 && cur !== dst ? DST[cur] : "" });
  return r;
}
function mcModToggle(l, k) {
  const tr = S.tracks[l.i],
    dst = MDST[l.key],
    lab = pLabel(l.key);
  let msg;
  if (k < 2) {
    const n = k + 1,
      sl = mcSlots(n),
      has = sl.find((x) => (tr.p[x.d] | 0) === dst);
    if (has) {
      tr.p[has.d] = 0;
      tr.p[has.a] = 0;
      msg = lab + " is no longer an LFO " + n + " target.";
    } else {
      const f = sl.find((x) => !(tr.p[x.d] | 0));
      if (!f) return;
      tr.p[f.d] = dst;
      if (!(+tr.p[f.a] > 0)) tr.p[f.a] = 0.25;
      msg = lab + " is now an LFO " + n + " target. Set Wave, Speed and Depth on the Mod tab.";
    }
  } else {
    if ((tr.p.met | 0) === dst) {
      tr.p.met = 0;
      msg = lab + " is no longer the Mod Env target.";
    } else {
      tr.p.met = dst;
      if (!(Math.abs(+tr.p.mem) > 0)) tr.p.mem = 0.5;
      msg = lab + " is now the Mod Env target. Shape it on the Mod tab.";
    }
  }
  if (l.i === S.sel) buildK();
  S.msg = msg;
  queueSave();
  paint();
}
function mcOpenMenu(l, cx, cy) {
  const mn = $("mcmenu");
  mn.innerHTML = "";
  const mk = (c, t) => {
    const d = document.createElement("div");
    d.className = c;
    d.style.margin = "0";
    d.textContent = t;
    mn.appendChild(d);
  };
  mk("hint", mcLabel(l));
  [0, 1, 2, 3].forEach((n) => {
    const on = mc(n).L.some((x) => mcSame(x, l)),
      b = document.createElement("button");
    b.className = "btn" + (on ? " on" : "");
    b.textContent = (on ? "Unlink from Macro " : "Link to Macro ") + (n + 1);
    b.onclick = () => {
      mcToggleLink(n, l);
      mn.hidden = true;
      queueSave();
      mcSync();
      S.msg = (on ? "Unlinked from" : "Linked to") + " Macro " + (n + 1) + ".";
      paint();
    };
    mn.appendChild(b);
  });
  const mi = mcModInfo(l);
  if (mi) {
    mk("hint", "Modulate this knob");
    mi.forEach((x, k) => {
      const b = document.createElement("button");
      b.className = "btn" + (x.on ? " on" : "");
      b.textContent = x.on
        ? "Remove from " + x.name
        : x.full
          ? x.name + " is full"
          : x.rep
            ? "Assign to " + x.name + " (replaces " + x.rep + ")"
            : "Assign to " + x.name;
      b.disabled = !!x.full;
      b.onclick = () => {
        mn.hidden = true;
        mcModToggle(l, k);
      };
      mn.appendChild(b);
    });
  } else if (l.t === "p") mk("hint", "No LFO or Mod Env target for this knob.");
  mn.hidden = false;
  mn.style.left = Math.max(6, Math.min(innerWidth - 230, cx)) + "px";
  mn.style.top = Math.max(6, Math.min(innerHeight - mn.offsetHeight - 8, cy)) + "px";
}
addEventListener("contextmenu", (e) => {
  if (MML.on || MCA.n >= 0) return;
  const l = mcTargetOf(e.target);
  if (!l) return;
  e.preventDefault();
  mcOpenMenu(l, e.clientX, e.clientY);
});
{
  let tm = 0,
    x0 = 0,
    y0 = 0;
  const cancel = () => {
    clearTimeout(tm);
    tm = 0;
  };
  addEventListener(
    "pointerdown",
    (e) => {
      cancel();
      if (e.pointerType === "mouse" || MML.on || MCA.n >= 0) return;
      const lb = e.target.closest && e.target.closest("#knobs .kn label");
      if (!lb) return;
      const l = mcTargetOf(lb);
      if (!l) return;
      x0 = e.clientX;
      y0 = e.clientY;
      tm = setTimeout(() => {
        tm = 0;
        mcOpenMenu(l, x0, y0);
      }, 550);
    },
    true,
  );
  addEventListener(
    "pointermove",
    (e) => {
      if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel();
    },
    true,
  );
  ["pointerup", "pointercancel"].forEach((ev) => addEventListener(ev, cancel, true));
}
addEventListener(
  "pointerdown",
  (e) => {
    const mn = $("mcmenu");
    if (!mn.hidden && !(e.target.closest && e.target.closest("#mcmenu"))) mn.hidden = true;
  },
  true,
);
