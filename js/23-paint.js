/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 23-paint.js: Track length tools, knobPaint(), paint(): redraws the main page. */
function paintCur() {
  const tr0 = S.tracks[S.sel],
    c = curIdx(tr0);
  if (S.playing && S.ed === null && c !== null && tr0.steps[c] && tr0.steps[c].on) {
    const w = tr0.steps[c].lk.smp ? c : null;
    if (
      (w === null) !== (S.wst == null) ||
      (w !== null &&
        POOL.find((x) => x.id === tr0.steps[c].lk.smp) !==
          POOL.find((x) => x.id === (tr0.steps[S.wst] || { lk: {} }).lk.smp))
    ) {
      S.wst = w;
      if (!S.mix && !S.sv && !S.gv) renderWave();
    }
  }
  if (S.follow && S.playing && c !== null && Math.floor(c / 16) !== S.pg) {
    S.pg = Math.floor(c / 16);
    paint();
    return;
  }
  [...G2.children].forEach((b, i) => b.classList.toggle("cur", c !== null && S.pg * 16 + i === c));
}
function setLen(a, n) {
  n = Math.max(1, Math.min(64, Math.round(n) || 16));
  if (a.length > n) {
    a.hid = a.slice(n).concat(a.hid || []);
    a.length = n;
  } else while (a.length < n) a.push(a.hid && a.hid.length ? a.hid.shift() : { on: false, cond: "always", lk: {} });
}
function lenDouble() {
  const tr = S.tracks[S.sel],
    a = tr.steps,
    L = a.length;
  if (L >= 64) return;
  const n = Math.min(64, L * 2);
  a.hid = [];
  setLen(a, n);
  for (let j = L; j < n; j++) a[j] = JSON.parse(JSON.stringify(a[j - L]));
  S.msg = "Doubled " + TN(S.sel) + " to " + n + " steps. The first " + L + " steps were copied into the new half.";
  S.dirty = 1;
  queueSave();
  paint();
}
function sqTargets() {
  return S.msel && S.msel.length > 1 && S.msel.includes(S.sel) ? S.msel.slice() : [S.sel];
}
function lenDoubleSel() {
  const T = sqTargets();
  let c = 0,
    m = 0;
  T.forEach((i) => {
    const a = S.tracks[i].steps,
      L = a.length;
    if (L >= 64) {
      m++;
      return;
    }
    const n = Math.min(64, L * 2);
    a.hid = [];
    setLen(a, n);
    for (let j = L; j < n; j++) a[j] = JSON.parse(JSON.stringify(a[j - L]));
    c++;
  });
  S.msg = c
    ? "Doubled " +
      (T.length === 1 ? TN(T[0]) : c + " tracks") +
      " and copied the steps into the new half." +
      (m ? " " + m + " already at 64 steps stayed as " + (m === 1 ? "it is" : "they are") + "." : "")
    : (T.length === 1 ? TN(T[0]) + " is" : "Every selected track is") + " already at 64 steps.";
  S.dirty = 1;
  queueSave();
  paint();
}
function sqSelAll() {
  const all = S.msel && S.msel.length === S.tracks.length;
  S.msel = all ? [] : S.tracks.map((_, i) => i);
  S.msg = all ? "" : "All tracks selected. Double doubles every track; knobs and faders now change them all together.";
  paint();
}
function lenSet(n, all) {
  const tr = S.tracks[S.sel];
  if (all) S.tracks.forEach((t) => setLen(t.steps, n));
  else setLen(tr.steps, n);
  S.dirty = 1;
  paint();
}
(function () {
  const P = $("pgs");
  for (let k = 0; k < 4; k++) {
    const b = document.createElement("button");
    b.className = "btn";
    b.textContent = k * 16 + 1 + "–" + (k * 16 + 16);
    b.onclick = () => {
      S.pg = k;
      S.follow = false;
      paint();
    };
    P.appendChild(b);
  }
  const f = document.createElement("button");
  f.className = "btn";
  f.id = "pgfol";
  f.textContent = "Follow";
  f.title = "Show the bank that is playing";
  f.onclick = () => {
    S.follow = !S.follow;
    paint();
  };
  P.appendChild(f);
  $("len").onchange = (e) => lenSet(+e.target.value);
  $("lenm").onclick = () => lenSet(S.tracks[S.sel].steps.length - 8);
  $("lenp").onclick = () => lenSet(S.tracks[S.sel].steps.length + 8);
  $("lenall").onclick = () => lenSet(S.tracks[S.sel].steps.length, true);
  $("dbl").onclick = lenDouble;
  $("sqdbl").onclick = () => {
    fl("sqdbl");
    lenDoubleSel();
  };
  $("sqsel").onclick = sqSelAll;
})();
function knobPaint() {
  const tr = S.tracks[S.sel],
    lkm = elk0(tr),
    scd = S.sc ? tr["sc" + S.sc] : scMix(S.sel) || {};
  PG[PAGE].forEach(([k, l, mn, mx, sp, df, op, g]) => {
    if (!$("k_" + k)) return;
    const lk = !g && k in lkm,
      v = g ? G[k] : lk ? lkm[k] : k in scd ? scd[k] : tr.p[k];
    $("k_" + k).classList.toggle("scened", !g && (k in tr.scA || k in tr.scB));
    $("i_" + k).value = v;
    if (!op)
      $("o_" + k).textContent =
        mx <= 1 && mn > -2 ? Math.round(v * 100) : (v > 0 && mn < 0 ? "+" : "") + (+v).toFixed(sp < 1 ? 2 : 0);
    $("k_" + k).classList.toggle("locked", !!lk);
    if (k === "mnote") $("o_mnote").textContent = mNN(v);
    if (k === "dtime") $("o_dtime").textContent = dnote();
    if (/^me[1-4]p$/.test(k)) {
      const f = 20 * Math.pow(1000, v);
      $("o_" + k).textContent = f >= 1000 ? (f / 1000).toFixed(2) + "k" : Math.round(f);
    } else if (/^me[1-4]g$/.test(k)) $("o_" + k).textContent = (v > 0 ? "+" : "") + (+v).toFixed(1);
  });
  [1, 2].forEach((n) => {
    const el = $("k_l" + n + "s");
    if (el) el.style.opacity = ((elk(tr)["l" + n + "y"] ?? tr.p["l" + n + "y"]) | 0) > 0 ? 0.4 : 1;
  });
}
let FSIG = "";
function follow(force) {
  if (S.mix || (S.ed !== null && !force)) return;
  const sig = JSON.stringify(elk(S.tracks[S.sel])) + S.sel + PAGE;
  if (sig === FSIG && !force) return;
  FSIG = sig;
  knobPaint();
  scope();
}
function paint() {
  selCheck();
  mcSync();
  kmKick();
  if (!S.playing || S.ed !== null) S.wst = null;
  if (typeof poolPaint === "function" && typeof S !== "undefined") poolSync();
  if (!S.mix && !S.sv && !S.gv) renderWave();
  const tr = S.tracks[S.sel],
    c = COL[S.sel],
    st = S.ed !== null ? tr.steps[S.ed] : null;
  const msl = S.msel && S.msel.includes(S.sel) ? S.msel : [];
  [...T.children].forEach((b, i) => {
    b.classList.toggle("msel", (allOn() && !S.tracks[i].nb) || msl.includes(i));
    b.classList.toggle("muted", trMuted(i));
    b.classList.toggle("soloed", !!S.tracks[i].solo);
    b.classList.toggle("sdim", S.tracks.some((x) => x.solo) && !S.tracks[i].solo);
    b.classList.toggle("sel", S.lv ? i === S.lvi : i === S.sel);
    b.classList.toggle("lv", !!S.lv);
    trLbl(b, i, 1);
    {
      const mm = dmode(S.tracks[i].p);
      if (mm > 0) b.dataset.m = mm;
      else delete b.dataset.m;
    }
    b.title = TL(i) + " (" + MNAME[dmode(S.tracks[i].p)] + ")";
  });
  G2.style.setProperty("--c", c);
  TB.style.setProperty("--c", c);
  $("logo").style.color = c;
  K.style.setProperty("--cur", c);
  {
    const L = tr.steps.length;
    S.pg = Math.max(0, Math.min(S.pg, Math.ceil(L / 16) - 1));
    if (S.ed !== null && S.ed >= L) S.ed = null;
    [...G2.children].forEach((b, i) => {
      const j = S.pg * 16 + i,
        s = tr.steps[j];
      b.style.visibility = s ? "visible" : "hidden";
      b.textContent = j + 1;
      b.setAttribute("aria-label", "Step " + (j + 1));
      if (!s) return;
      b.classList.toggle("on", s.on);
      b.classList.toggle("lk", lkKeys(s).length > 0 || s.cond !== "always");
      ratMark(b, s);
      b.classList.toggle("ssel", selHas(S.sel, j));
      b.setAttribute("aria-label", "Step " + (j + 1) + (selHas(S.sel, j) ? ", selected" : ""));
      b.classList.toggle("ed", S.ed === j);
    });
    if (document.activeElement !== $("len")) $("len").value = L;
    $("dbl").disabled = L >= 64;
    $("pgs").style.display = L > 16 ? "flex" : "none";
    $("viewc").style.display = L > 16 ? "" : "none";
    [...$("pgs").children].forEach((b, k) => {
      if (k < 4) {
        b.style.display = k * 16 < L ? "" : "none";
        b.classList.toggle("on", k === S.pg);
      } else b.classList.toggle("on", S.follow);
    });
    paintCur();
  }
  $("lockmode").classList.toggle("on", S.lock);
  {
    const sh = $("lockmode").querySelector("path");
    if (sh) sh.setAttribute("d", S.lock ? "M5.2 8V5.2a2.8 2.8 0 0 1 5.6 0V8" : "M5.2 8V3.7a2.8 2.8 0 0 1 5.6 0v.9");
  }
  $("recmode").classList.toggle("on", !!S.rec);
  T.classList.toggle("recarm", !!S.rec && !S.sl && !S.so && !S.mm && !allOn());
  $("metro").classList.toggle("on", !!S.metro);
  $("allmode").classList.toggle("on", !!S.all);
  $("allmode").setAttribute("aria-pressed", S.all ? "true" : "false");
  $("songbtn").classList.toggle("sgact", !!(S.gon && S.song.length));
  $("songbtn").style.setProperty("--sgc", COL[S.sel]);
  $("qon").classList.toggle("on", !!G.qon);
  $("swing").value = G.swing | 0;
  $("swing").classList.toggle("on", (G.swing | 0) > 0);
  $("qon").setAttribute("aria-pressed", !!G.qon);
  $("qg").value = G.qg | 0;
  $("qg").disabled = !G.qon;
  $("metro").setAttribute("aria-pressed", !!S.metro);
  $("clrauto").disabled = !S.lastK;
  if (S.lastK) $("clrauto").textContent = "Clear " + pLabel(S.lastK) + " on all steps";
  $("mutemode").classList.toggle("on", !!S.mm);
  $("selmode").classList.toggle("on", !!S.sl);
  {
    const g = $("ptgrpb");
    if (g) {
      g.classList.toggle("on", !!S.pgm);
      g.setAttribute("aria-pressed", !!S.pgm);
    }
  }
  $("selmode").setAttribute("aria-pressed", !!S.sl);
  $("mxsel").classList.toggle("on", !!S.sl);
  $("mxsel").setAttribute("aria-pressed", !!S.sl);
  $("solomode").classList.toggle("on", !!S.so);
  if (typeof PXO !== "undefined" && PXO) pxPaint();
  if (typeof patCur === "function") patCur();
  syncMachine();
  $("keys").style.setProperty("--c", c);
  const sc = cardSteps()[0];
  condOpt($("cond"), sc ? sc.cond : "always");
  $("cond").value = sc ? sc.cond : "always";
  $("cond").disabled = !sc;
  {
    const pc = sc ? condPct(sc.cond) : 100;
    if (document.activeElement !== $("prob")) $("prob").value = pc;
    $("probo").textContent = pc + "%";
    $("prob").disabled = !sc;
  }
  {
    $("clearlk").disabled = !lkClr(tr, true);
    $("stl").textContent =
      SSEL.size > 1 ? SSEL.size + " steps" : sc ? "Step " + ((SSEL.size ? selSteps()[0].j : S.ed) + 1) : "Step";
    $("stepc").classList.toggle("nostep", !sc);
    $("clearlk").title =
      "Clear every lock on this track in this pattern. Trigs, notes and note lengths stay. To clear one step, right-click it.";
  }
  if (K.dataset.m !== machSig(tr)) buildK();
  knobPaint();
  $("hint").textContent =
    S.msg ||
    (S.sl && !S.so && !S.mm
      ? "Select is on. Tapping a track selects it without playing it. Turn Sel off to hear tracks when you tap them."
      : S.so
        ? "Track solo is on. Tap a track to solo or unsolo it. Soloed tracks play alone."
        : S.mm
          ? S.sc
            ? "Scene " +
              S.sc +
              " mute is on. Tap a track to mute or unmute it in scene " +
              S.sc +
              ". The fader fades between the scenes."
            : "Track mute is on. Tap a track to mute or unmute it."
          : PAGE === "Master"
            ? "Drag the yellow threshold line on the meter up or down to set the compressor threshold."
            : PAGE === "FX" && S.eq
              ? "EQ: drag a dot to set its frequency and gain. Scroll the wheel or pinch with two fingers to change its width (Q)."
              : S.lock
                ? st
                  ? "Editing step " +
                    (S.ed + 1) +
                    ". Knobs now change this step only. Dots mark steps with locks or conditions."
                  : "Lock is on. Tap a step to edit it."
                : TL(S.sel) +
                  (tr.buf ? " (your sample)" : "") +
                  (tr.steps.length > 16
                    ? " · steps " +
                      (S.pg * 16 + 1) +
                      "–" +
                      Math.min(tr.steps.length, S.pg * 16 + 16) +
                      " of " +
                      tr.steps.length
                    : "") +
                  ". Drop an audio file on the waveform to load it. More gestures are in the ? help.");
  {
    const a = S.msgAct,
      hb = $("hintact"),
      on = !!(a && S.msg === a.msg);
    hb.hidden = !on;
    if (on) hb.textContent = a.label;
  }
  vwPaint();
  scope();
  patPaint();
  if (S.mix) mixPaint();
  queueSave();
}
{
  let tp = [];
  $("tap").onclick = () => {
    const n = performance.now();
    if (tp.length && n - tp[tp.length - 1] > 2000) tp = [];
    tp.push(n);
    if (tp.length > 8) tp.shift();
    if (tp.length >= 2) {
      const iv = (tp[tp.length - 1] - tp[0]) / (tp.length - 1),
        b = Math.max(40, Math.min(240, Math.round(60000 / iv)));
      $("bpm").value = b;
      $("bpm").dispatchEvent(new Event("input", { bubbles: true }));
      $("bpm").dispatchEvent(new Event("change", { bubbles: true }));
    }
  };
}
{
  const bp = $("bpm"),
    setB = (v) => {
      v = Math.max(40, Math.min(240, Math.round(v)));
      if (+bp.value !== v) {
        bp.value = v;
        bp.dispatchEvent(new Event("input", { bubbles: true }));
        bp.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
  const mk = (el, bubble) => {
    let d = null;
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", (e) => {
      el._tm = 0;
      d = { y: e.clientY, v: +bp.value || 112, m: 0, id: e.pointerId };
    });
    el.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dy = d.y - e.clientY;
      if (!d.m && Math.abs(dy) < 6) return;
      if (!d.m) {
        d.m = 1;
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {}
        if (document.activeElement === bp) bp.blur();
        el.classList.add("tdrag");
      }
      e.preventDefault();
      setB(d.v + dy / (e.shiftKey ? 12 : 4));
    });
    const up = (e) => {
      if (!d) return;
      const m = d.m;
      d = null;
      el.classList.remove("tdrag");
      if (m) {
        el._tm = performance.now();
      }
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener(
      "click",
      (e) => {
        if (el._tm && performance.now() - el._tm < 400) {
          e.stopImmediatePropagation();
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true,
    );
    bubble && 0;
  };
  mk($("tmbtn"));
  mk(bp);
  bp.title = "Tempo (BPM). Drag up or down to change it, or tap to type.";
  $("tmbtn").title = "Tempo, swing, metronome and quantize. Drag up or down on it to change the tempo.";
}
{
  const M = $("tpmenu"),
    B = $("tmbtn"),
    shut = () => {
      M.hidden = true;
      B.setAttribute("aria-expanded", "false");
    },
    lab = () => {
      $("tml").textContent =
        "♩ " + ($("bpm").value || "") + (typeof xcLocked === "function" && xcLocked() ? " EXT" : "");
    };
  B.onclick = (e) => {
    e.stopPropagation();
    $("menu").hidden = true;
    $("menubtn").setAttribute("aria-expanded", "false");
    M.hidden = !M.hidden;
    B.setAttribute("aria-expanded", M.hidden ? "false" : "true");
  };
  M.addEventListener("click", (e) => e.stopPropagation());
  addEventListener("click", shut);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") shut();
  });
  $("menubtn").addEventListener("click", shut);
  $("bpm").addEventListener("input", lab);
  $("bpm").addEventListener("change", lab);
  setInterval(lab, 700);
}
{
  const M = $("menu"),
    B = $("menubtn"),
    shut = () => {
      M.hidden = true;
      B.setAttribute("aria-expanded", "false");
    };
  B.onclick = (e) => {
    e.stopPropagation();
    M.hidden = !M.hidden;
    B.setAttribute("aria-expanded", M.hidden ? "false" : "true");
  };
  M.addEventListener("click", (e) => e.stopPropagation());
  addEventListener("click", shut);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") shut();
  });
  $("pload").addEventListener("click", () => setTimeout(shut, 0));
}
S.xf = 0;
S.sc = null;
S.gA = {};
S.gB = {};
