/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 28-knob-motion-random.js: Knobs that follow LFOs, Random. */
/* knob sliders follow their LFO and Mod Env while a note sounds (display only) */
const KMV = { raf: 0, drag: null };
const KMS = { 15: [50, 50], 1: [12, 48], 2: [0.8028, 0.8028], 4: [1, 1], 5: [0.8028, 0.8028], 7: [1, 1] };
function kmVal(tr, key, dst, p, tau, base) {
  const a0 = pgk(key);
  if (!a0 || a0[6]) return null;
  const lo = +a0[2],
    hi = +a0[3],
    sc = KMS[dst] || [1, 1];
  let add = 0,
    mul = 1,
    has = 0;
  [1, 2].forEach((n) =>
    ["", "2", "3"].forEach((x) => {
      if ((p["l" + n + "d" + x] | 0) !== dst) return;
      const a = +p["l" + n + "a" + x] || 0;
      if (!(a > 0)) return;
      has = 1;
      const sy = p["l" + n + "y"] | 0,
        f = sy > 0 ? (+$("bpm").value || 112) / 60 / SYB[sy] : 0.1 + p["l" + n + "s"] * p["l" + n + "s"] * 30,
        v = lfoVal(p["l" + n + "w"] | 0, tau * f);
      if (dst === 3) mul *= 1 - a / 2 + (a / 2) * v;
      else add += a * v * sc[0];
    }),
  );
  if ((p.met | 0) === dst && Math.abs(+p.mem) > 0.001) {
    has = 1;
    const am = +p.mem,
      sy = [6, 7, 8].includes(p.mach | 0),
      ev = vcv(tm(p.mea), tm(p.med), p.mes ?? 0.5, tm(p.mer), 0, 0, 1, tau, sy ? holdT(tr, p) : 0, false);
    if (dst === 3) mul *= am > 0 ? 1 - am + am * ev : 1 + am * ev;
    else add += am * ev * sc[1];
  }
  if (!has) return null;
  const v = dst === 3 ? base * Math.max(0, mul) : base + add;
  return Math.max(lo, Math.min(hi, v));
}
function kmReset() {
  let any = 0;
  document.querySelectorAll("#knobs .kn").forEach((kn) => {
    if (kn.dataset.km) {
      any = 1;
      delete kn.dataset.km;
      const m = kn.querySelector(".kmk");
      if (m) m.style.display = "none";
    }
  });
  if (any && typeof knobPaint === "function") knobPaint();
}
function kmTick() {
  KMV.raf = 0;
  if (!S.playing || !ctx || S.mix || S.sv || S.gv || S.lock || S.sc) {
    kmReset();
    return;
  }
  const tr = S.tracks[S.sel],
    now = ctx.currentTime;
  phPrune(now);
  let e = null;
  for (const x of PH) if (x.ti === S.sel && x.t <= now && (!e || x.t > e.t)) e = x;
  const live = !!e && now - e.t < voiceDur(tr, e.p),
    tau = live ? now - e.t : 0;
  document.querySelectorAll("#knobs .kn").forEach((kn) => {
    const key = kn.id.slice(2),
      dst = MDST[key],
      inp = kn.querySelector("input[type=range]");
    if (!inp || dst === undefined) return;
    const lkm = elk0(tr),
      base = key in lkm ? lkm[key] : tr.p[key];
    const v = live && KMV.drag !== inp ? kmVal(tr, key, dst, e.p, tau, base) : null;
    let mk = kn.querySelector(".kmk");
    if (v === null) {
      if (kn.dataset.km) {
        delete kn.dataset.km;
        inp.value = base;
        if (mk) mk.style.display = "none";
      }
      return;
    }
    kn.dataset.km = 1;
    inp.value = v;
    if (!mk) {
      mk = document.createElement("i");
      mk.className = "kmk";
      kn.appendChild(mk);
    }
    const lo = +inp.min,
      hi = +inp.max,
      nb = (base - lo) / (hi - lo || 1);
    mk.style.display = "block";
    mk.style.left = inp.offsetLeft + 8 + (inp.offsetWidth - 16) * Math.max(0, Math.min(1, nb)) + "px";
    mk.style.top = inp.offsetTop + inp.offsetHeight / 2 - 8 + "px";
  });
  KMV.raf = requestAnimationFrame(kmTick);
}
setInterval(() => {
  kmKick();
}, 120);
function kmKick() {
  if (!KMV.raf && S.playing && typeof ctx !== "undefined" && ctx) KMV.raf = requestAnimationFrame(kmTick);
}
addEventListener(
  "pointerdown",
  (e) => {
    const i = e.target.closest && e.target.closest("#knobs input[type=range]");
    if (i) KMV.drag = i;
  },
  true,
);
["pointerup", "pointercancel", "blur"].forEach((ev) =>
  addEventListener(ev, () => {
    KMV.drag = null;
  }),
);

/* ---- Random ---- */
const RNS = [
    ["Chromatic", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
    ["Major", [0, 2, 4, 5, 7, 9, 11]],
    ["Minor", [0, 2, 3, 5, 7, 8, 10]],
    ["Dorian", [0, 2, 3, 5, 7, 9, 10]],
    ["Major pentatonic", [0, 2, 4, 7, 9]],
    ["Minor pentatonic", [0, 3, 5, 7, 10]],
    ["Whole tone", [0, 2, 4, 6, 8, 10]],
  ],
  RNK = [
    ["cut", "Cutoff"],
    ["res", "Resonance"],
    ["famt", "Filter amount"],
    ["ad", "Decay"],
    ["sd", "Delay send"],
    ["sr", "Reverb send"],
    ["start", "Sample start"],
    ["fine", "Fine tune"],
  ];
var KSC = null;
function ksSnap(sm) {
  if (!KSC) return sm;
  const set = RNS[KSC.sc][1];
  if (!KSC.snap || KSC.sc === 0) return sm;
  const p = (((sm - KSC.ky) % 12) + 12) % 12;
  if (set.includes(p)) return sm;
  for (let d = 1; d <= 6; d++) {
    if (set.includes((((p - d) % 12) + 12) % 12)) return sm - d;
    if (set.includes((p + d) % 12)) return sm + d;
  }
  return sm;
}
function ksPaint() {
  if (!KSC) return;
  const set = RNS[KSC.sc][1];
  [...$("keys").children].forEach((b, i) => {
    const p = (((i - 12 - KSC.ky) % 12) + 12) % 12;
    b.classList.toggle("oos", KSC.sc > 0 && !set.includes(p));
    b.classList.toggle("tn", KSC.sc > 0 && p === 0);
  });
  $("ksnap").setAttribute("aria-pressed", KSC.snap ? "true" : "false");
  $("ksnap").classList.toggle("on", KSC.snap && KSC.sc > 0);
  $("kkey").value = KSC.ky;
  $("ksc").value = KSC.sc;
}
KSC = { ky: 0, sc: 0, snap: true };
{
  const k = $("kkey"),
    c = $("ksc");
  ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"].forEach((n, i) => k.add(new Option(n, i)));
  RNS.forEach((x, i) => c.add(new Option(x[0], i)));
  k.onchange = () => {
    KSC.ky = +k.value;
    ksPaint();
  };
  c.onchange = () => {
    KSC.sc = +c.value;
    ksPaint();
  };
  $("ksnap").onclick = () => {
    KSC.snap = !KSC.snap;
    ksPaint();
  };
}
S.rnd = false;
S.rs = { w: "trig", am: { trig: 50, pitch: 100, level: 40, pan: 50, knob: 40 }, rg: 12, sc: 0, ky: -1, k: "cut" };
{
  const sc = $("rndsc"),
    kk = $("rndk");
  RNS.forEach((x, i) => sc.add(new Option(x[0], i)));
  {
    const ky = $("rndky");
    ky.add(new Option("Track note", -1));
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"].forEach((n, i) => ky.add(new Option(n, i)));
  }
  RNK.forEach((x) => kk.add(new Option(x[1], x[0])));
}
const rndIds = () => (S.msel && S.msel.length > 1 && S.msel.includes(S.sel) ? S.msel : [S.sel]);
function rndPaint() {
  const R = S.rs,
    open = S.rnd;
  $("rndrow").hidden = !open;
  $("sqrnd").classList.toggle("on", !!open);
  $("sqrnd").setAttribute("aria-pressed", open ? "true" : "false");
  if (!open) return;
  const n = rndIds().length;
  $("rndn").textContent = "Random · " + (n > 1 ? n + " tracks" : TN(S.sel));
  $("rndw").value = R.w;
  $("rndkl").hidden = R.w !== "knob";
  $("rndrl").hidden = R.w !== "pitch";
  $("rndsl").hidden = R.w !== "pitch";
  $("rndyl").hidden = R.w !== "pitch";
  $("rndky").value = R.ky;
  $("rndal").textContent = R.w === "trig" ? "Density" : R.w === "pitch" ? "Chance" : "Spread";
  if (document.activeElement !== $("rnda")) $("rnda").value = R.am[R.w];
  $("rndao").textContent = R.am[R.w] + "%";
  if (document.activeElement !== $("rndrg")) $("rndrg").value = R.rg;
  $("rndro").textContent = R.rg;
  $("rndsc").value = R.sc;
  $("rndk").value = R.k;
  $("rndcl").hidden = R.w === "trig";
  $("rndx").textContent =
    R.w === "trig"
      ? "Each step turns on with this chance. Steps that turn off keep their locks."
      : R.w === "pitch"
        ? "Steps that are on get a note from the scale, up to Range semitones above or below the track's Tune. Key sets the scale's root: Track note uses the track's own pitch, and C to B treat the sample's original pitch as C. Chance is how many steps change."
        : R.w === "knob"
          ? "Each step that is on gets its own value, spread around the knob's current setting."
          : "Each step that is on gets its own value, spread around the track's current setting.";
}
function rndRoll() {
  const R = S.rs,
    ids = rndIds();
  let on = 0,
    tot = 0,
    ch = 0;
  const a = R.am[R.w] / 100;
  ids.forEach((i) => {
    const t = S.tracks[i];
    if (!t) return;
    const p = t.p,
      st = t.steps;
    if (R.w === "trig") {
      st.forEach((s) => {
        s.on = Math.random() < a;
        tot++;
        if (s.on) on++;
      });
      return;
    }
    st.forEach((s) => {
      if (!s.on) return;
      tot++;
      s.lk = s.lk || {};
      if (R.w === "pitch") {
        const mi = (p.mach | 0) === 4,
          key = mi ? "mnote" : "tune",
          base = mi ? +p.mnote || 60 : +p.tune || 0,
          lo = mi ? 0 : -24,
          hi = mi ? 127 : 24,
          set = RNS[R.sc][1],
          root = R.ky < 0 ? ((Math.round(base) % 12) + 12) % 12 : R.ky,
          c = [];
        for (let d = -R.rg; d <= R.rg; d++)
          if (set.includes((((Math.round(base) + d - root) % 12) + 12) % 12)) c.push(d);
        if (Math.random() < a && c.length) {
          const d = c[Math.floor(Math.random() * c.length)],
            nv = Math.max(lo, Math.min(hi, base + d));
          if (mi && s.lk.mpn && s.lk.mpn.length) {
            const was = s.lk.mnote != null ? s.lk.mnote : base;
            s.lk.mpn = s.lk.mpn.map((x) => Math.max(0, Math.min(127, x + nv - was)));
          }
          s.lk[key] = nv;
          ch++;
        } else delete s.lk[key];
        delete s.lk.pn;
        return;
      }
      const key = R.w === "knob" ? R.k : R.w,
        A = pgk(key),
        mn = A ? +A[2] : 0,
        mx = A ? +A[3] : 1,
        base = +p[key] || 0,
        sp = ((mx - mn) * a) / 2,
        v = base + (Math.random() * 2 - 1) * sp,
        stp = A && +A[4] > 0 ? +A[4] : 0.01,
        q = Math.round(Math.max(mn, Math.min(mx, v)) / stp) * stp;
      s.lk[key] = +q.toFixed(4);
      ch++;
    });
  });
  S.dirty = 1;
  S.msg =
    R.w === "trig"
      ? "Rolled trigs on " +
        (ids.length > 1 ? ids.length + " tracks" : TN(S.sel)) +
        ": " +
        on +
        " of " +
        tot +
        " steps on. Undo goes back."
      : "Rolled " +
        R.w +
        (R.w === "knob" ? " (" + RNK.find((x) => x[0] === R.k)[1] + ")" : "") +
        " on " +
        (ids.length > 1 ? ids.length + " tracks" : TN(S.sel)) +
        ": " +
        (R.w === "pitch" ? ch + " of " + tot + " steps changed" : tot + " steps") +
        ". Undo goes back.";
  queueSave();
  paint();
}
function rndClear() {
  const R = S.rs,
    ids = rndIds();
  const key = R.w === "pitch" ? null : R.w === "knob" ? R.k : R.w;
  let n = 0;
  ids.forEach((i) => {
    const t = S.tracks[i];
    if (!t) return;
    t.steps.forEach((s) => {
      if (!s.lk) return;
      const ks =
        R.w === "pitch" ? [(t.p.mach | 0) === 4 ? "mnote" : "tune", "pn", (t.p.mach | 0) === 4 ? "mpn" : "pn"] : [key];
      ks.forEach((k) => {
        if (k in s.lk) {
          delete s.lk[k];
          n++;
        }
      });
    });
  });
  S.dirty = 1;
  S.msg = n
    ? "Cleared " + n + " lock" + (n === 1 ? "" : "s") + ". Undo goes back."
    : "There were no such locks to clear.";
  queueSave();
  paint();
}
$("sqrnd").onclick = () => {
  S.rnd = !S.rnd;
  paint();
};
$("rndw").onchange = (e) => {
  S.rs.w = e.target.value;
  paint();
};
$("rndk").onchange = (e) => {
  S.rs.k = e.target.value;
  paint();
};
$("rndsc").onchange = (e) => {
  S.rs.sc = +e.target.value;
  paint();
};
$("rndky").onchange = (e) => {
  S.rs.ky = +e.target.value;
  paint();
};
$("rnda").oninput = (e) => {
  S.rs.am[S.rs.w] = +e.target.value;
  paint();
};
$("rndrg").oninput = (e) => {
  S.rs.rg = +e.target.value;
  paint();
};
const DPIP = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
function dieSvg(n) {
  const c = [0, 7, 12, 17];
  return (
    '<svg viewBox="0 0 24 24" width="100%" height="100%"><rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>' +
    DPIP[n]
      .map(
        (k) =>
          '<circle cx="' +
          c[((k - 1) % 3) + 1] +
          '" cy="' +
          c[Math.floor((k - 1) / 3) + 1] +
          '" r="1.9" fill="currentColor"/>',
      )
      .join("") +
    "</svg>"
  );
}
function rndAnim() {
  const b = $("rndgo"),
    ds = b.querySelectorAll(".die");
  let last = [0, 0];
  const face = () =>
    ds.forEach((d, i) => {
      let n;
      do n = 1 + Math.floor(Math.random() * 6);
      while (n === last[i]);
      last[i] = n;
      d.innerHTML = dieSvg(n);
    });
  b.classList.remove("rolling");
  void b.offsetWidth;
  b.classList.add("rolling");
  clearInterval(b._t);
  let k = 0;
  face();
  b._t = setInterval(() => {
    face();
    if (++k >= 6) {
      clearInterval(b._t);
      b.classList.remove("rolling");
    }
  }, 95);
}
{
  const ds = $("rndgo").querySelectorAll(".die");
  ds[0].innerHTML = dieSvg(5);
  ds[1].innerHTML = dieSvg(2);
}
$("rndgo").onclick = () => {
  rndAnim();
  rndRoll();
};
$("rndcl").onclick = rndClear;
