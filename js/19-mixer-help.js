/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 19-mixer-help.js: Mixer channels, mute and solo, views, help. */
const MX = $("mixer");
S.mix = false;
function bulkAll() {
  return allOn() || (S.msel && S.msel.length === S.tracks.length && S.msel.includes(S.sel));
}
function bulkSkip(i) {
  return allOn() && !!S.tracks[i].nb;
}
function bulkMute() {
  if (!bulkAll()) return false;
  const am = S.tracks.every((_, i) => bulkSkip(i) || trMuted(i));
  S.tracks.forEach((_, i) => {
    if (!bulkSkip(i) && trMuted(i) === am) toggleMute(i);
  });
  S.msg = am ? "Unmuted all tracks." : "Muted all tracks.";
  queueSave();
  paint();
  return true;
}
function bulkSolo() {
  if (!bulkAll()) return false;
  const as = S.tracks.every((t, i) => bulkSkip(i) || t.solo);
  S.tracks.forEach((t, i) => {
    if (!bulkSkip(i)) t.solo = !as;
  });
  S.msg = as ? "Cleared solo on all tracks." : "Soloed all tracks.";
  queueSave();
  paint();
  return true;
}
function toggleMute(i) {
  const t = S.tracks[i];
  if (S.sc) {
    const d = t["sc" + S.sc];
    d.mute = ("mute" in d ? d.mute : t.mute ? 1 : 0) ? 0 : 1;
  } else if (scMute(i)) {
    const eff = trMuted(i);
    delete t.scA.mute;
    delete t.scB.mute;
    t.mute = !eff;
    S.msg = "Cleared the scene A/B mute on " + TN(i) + " so Mute works normally.";
  } else t.mute = !t.mute;
}
const scMute = (i) => {
  const t = S.tracks[i];
  return "mute" in t.scA || "mute" in t.scB;
};
function scG(i) {
  const t = S.tracks[i];
  if (!scMute(i)) return 1;
  const a = "mute" in t.scA ? t.scA.mute : t.mute ? 1 : 0,
    b = "mute" in t.scB ? t.scB.mute : t.mute ? 1 : 0,
    x = S.xf || 0;
  return (1 - a) * (1 - x) + (1 - b) * x;
}
function trMuted(i) {
  const t = S.tracks[i];
  if (S.sc) {
    const d = t["sc" + S.sc];
    return !!("mute" in d ? d.mute : t.mute);
  }
  return scMute(i) ? scG(i) < 0.5 : !!t.mute;
}
const aud = (i) => {
  const t = S.tracks[i];
  return (scMute(i) ? scG(i) > 0.002 : !t.mute) && (!S.tracks.some((x) => x.solo) || t.solo);
};
function buildMix() {
  MX.innerHTML = "";
  buildBus();
  S.tracks.forEach((t, i) => {
    const d = document.createElement("div"),
      q = (s) => d.querySelector(s);
    d.className = "ch";
    d.style.setProperty("--c", COL[i]);
    d.innerHTML =
      '<div class="no">' +
      (i + 1) +
      '</div><button class="nm"></button><div class="cap">PAN</div><input class="pn" type="range" min="-1" max="1" step=".01" aria-label="Pan"><output class="po"></output><div class="sx"><div class="cap">DLY</div><input class="sdv" type="range" min="0" max="1" step=".01" aria-label="Delay send"><output class="sdo"></output><div class="cap">REV</div><input class="srv" type="range" min="0" max="1" step=".01" aria-label="Reverb send"><output class="sro"></output></div><div class="cap">VOL</div><div class="fw"><input class="fd" type="range" min="0" max="1" step=".01" aria-label="Volume"><i class="vm"><em><b></b><u></u></em></i></div><output class="vo"></output><div class="ms"><button class="m" aria-label="Mute">M</button><button class="s" aria-label="Solo">S</button><button class="e" aria-label="EQ" title="Open the EQ for this track. Shift-click turns it on or off">EQ</button></div>';
    q(".e").onclick = (e) => {
      if (e && (e.shiftKey || e.ctrlKey || e.metaKey)) {
        const v = t.p.eqon === 0 ? 1 : 0;
        [i, ...msOthers(i)].forEach((j) => {
          S.tracks[j].p.eqon = v;
        });
        S.dirty = 1;
        queueSave();
        paint();
        return;
      }
      S.msel = [];
      S.sel = i;
      S.ed = null;
      S.msg = "";
      showView("main");
      PAGE = "FX";
      S.eq = 1;
      S.fxv = "";
      buildK();
      paint();
      vwPaint();
      scope();
    };
    lpAttach(q(".nm"), i);
    q(".nm").onclick = (e) => {
      if (LPK) return;
      if ((e && (e.shiftKey || e.ctrlKey || e.metaKey)) || (S.sl && S.smT)) {
        msToggle(i);
        return;
      }
      S.msel = [];
      S.sel = i;
      S.ed = null;
      S.msg = "";
      paint();
    };
    q(".pn").oninput = (e) => {
      const o = t.p.pan,
        v = +e.target.value;
      t.p.pan = v;
      if (allOn()) relApply(i, "pan", o, v, -1, 1, 0, "p");
      else msOthers(i).forEach((j) => (S.tracks[j].p.pan = v));
      paint();
    };
    const dbl = (el, fn) => {
        let lt = 0;
        el.addEventListener("pointerup", () => {
          const n = performance.now();
          if (n - lt < 350) {
            lt = 0;
            fn();
          } else lt = n;
        });
      },
      dp = () => {
        const d0 = { ...DEF, ...PRE[i] };
        return d0;
      };
    dbl(q(".pn"), () => {
      t.p.pan = dp().pan || 0;
      msOthers(i).forEach((j) => (S.tracks[j].p.pan = { ...DEF, ...PRE[j] }.pan || 0));
      paint();
    });
    dbl(q(".fd"), () => {
      t.p.level = dp().level;
      msOthers(i).forEach((j) => (S.tracks[j].p.level = { ...DEF, ...PRE[j] }.level));
      paint();
    });
    q(".sdv").oninput = (e) => {
      const o = t.p.sd || 0,
        v = +e.target.value;
      t.p.sd = v;
      if (allOn()) relApply(i, "sd", o, v, 0, 1, 0, "p");
      else msOthers(i).forEach((j) => (S.tracks[j].p.sd = v));
      paint();
    };
    q(".srv").oninput = (e) => {
      const o = t.p.sr || 0,
        v = +e.target.value;
      t.p.sr = v;
      if (allOn()) relApply(i, "sr", o, v, 0, 1, 0, "p");
      else msOthers(i).forEach((j) => (S.tracks[j].p.sr = v));
      paint();
    };
    dbl(q(".sdv"), () => {
      t.p.sd = dp().sd || 0;
      paint();
    });
    dbl(q(".srv"), () => {
      t.p.sr = dp().sr || 0;
      paint();
    });
    q(".fd").title = "Double-tap to reset the volume";
    q(".pn").title = "Double-tap to centre";
    q(".fd").oninput = (e) => {
      const o = t.p.level,
        v = +e.target.value;
      t.p.level = v;
      if (allOn()) relApply(i, "level", o, v, 0, 1, 0, "p");
      else msOthers(i).forEach((j) => (S.tracks[j].p.level = v));
      paint();
    };
    q(".m").onclick = () => {
      toggleMute(i);
      const m = trMuted(i);
      msOthers(i).forEach((j) => {
        if (trMuted(j) !== m) toggleMute(j);
      });
      paint();
    };
    q(".s").onclick = () => {
      t.solo = !t.solo;
      msOthers(i).forEach((j) => (S.tracks[j].solo = t.solo));
      paint();
    };
    MX.appendChild(d);
  });
}
function mixPaint() {
  busPaint();
  {
    const n = S.msel && S.msel.length > 1 && S.msel.includes(S.sel) ? S.msel.length : 0;
    $("mixh").textContent = n
      ? n +
        " channels selected. Volume, pan, sends, Mute and Solo change on all of them. Click a name without Shift to go back to one."
      : "Tip: Shift-click channel names to select several, then one control changes them all. More in the ? help.";
  }
  $("mxrecall").disabled = $("srecall").disabled;
  MX.classList.toggle("sends", !!S.msd);
  $("mixsends").classList.toggle("on", !!S.msd);
  $("mixsends").setAttribute("aria-pressed", S.msd ? "true" : "false");
  [...MX.children].forEach((d, i) => {
    const t = S.tracks[i],
      q = (s) => d.querySelector(s),
      pn = t.p.pan;
    {
      const el = q(".nm");
      if (NAMES[i] === ORIG[i]) el.textContent = capOf(i);
      else trLbl(el, i);
    }
    d.classList.toggle("sel", i === S.sel);
    d.classList.toggle(
      "msel",
      (allOn() && !t.nb) || !!(S.msel && S.msel.length > 1 && S.msel.includes(S.sel) && S.msel.includes(i)),
    );
    q(".pn").value = pn;
    q(".po").textContent = Math.abs(pn) < 0.02 ? "C" : (pn < 0 ? "L" : "R") + Math.round(Math.abs(pn) * 100);
    q(".sdv").value = t.p.sd || 0;
    q(".srv").value = t.p.sr || 0;
    q(".sdo").textContent = Math.round((t.p.sd || 0) * 100);
    q(".sro").textContent = Math.round((t.p.sr || 0) * 100);
    q(".fd").value = t.p.level;
    q(".vo").textContent = Math.round(t.p.level * 100);
    {
      const eo = t.p.eqon !== 0,
        act = eo && ["e1g", "e2g", "e3g", "e4g"].some((k) => +t.p[k]),
        b = q(".e");
      b.classList.toggle("on", act);
      b.classList.toggle("off", !eo);
      b.setAttribute("aria-pressed", act ? "true" : "false");
      b.title = !eo
        ? "EQ is off. Shift-click turns it on"
        : act
          ? "EQ is on. Click to open it, shift-click to turn it off"
          : "Open this track's EQ. Shift-click turns it on or off";
    }
    q(".m").classList.toggle("on", !!t.mute);
    q(".s").classList.toggle("on", !!t.solo);
    q(".m").setAttribute("aria-pressed", !!t.mute);
    q(".s").setAttribute("aria-pressed", !!t.solo);
    const so = S.tracks.some((x) => x.solo);
    d.classList.toggle("dim", !!t.mute || (so && !t.solo));
    d.classList.toggle("fold", !!S.fold && !t.steps.some((x) => x.on));
    q(".nm").title = TL(i);
  });
}
function smBtn(v) {
  const b = $("smpbtn");
  if (!b) return;
  const x = v !== "main";
  b.textContent = x ? "✕" : "Sample";
  b.setAttribute("aria-label", x ? "Back to the main screen" : "Sample");
  b.title = x ? "Back to the main screen" : "Record audio into Digibox from a mic, line in or a browser tab";
}
function showView(v) {
  smBtn(v);
  {
    const m = $("mcmenu");
    if (m) m.hidden = true;
  }
  S.mix = v === "mix";
  S.sv = v === "seq";
  S.gv = v === "song";
  $("mixrow").hidden = !S.mix;
  $("mixer").hidden = !S.mix;
  mxVis();
  $("seqv").hidden = !S.sv;
  $("songv").hidden = !S.gv;
  $("seq").hidden = v !== "main";
  $("mixbtn").classList.toggle("on", S.mix);
  $("seqbtn").classList.toggle("on", S.sv);
  $("songbtn").classList.toggle("on", S.gv);
  if (S.gv) sgBuild();
  placePlay();
  paint();
}
function helpOpen(o) {
  const e = $("help");
  e.hidden = !o;
  $("helpbtn").setAttribute("aria-expanded", o ? "true" : "false");
  if (o) $("helpx").focus();
  else $("helpbtn").focus();
}
$("helpbtn").onclick = () => helpOpen($("help").hidden);
(function () {
  const H = $("help"),
    sc = H.querySelector(".hs"),
    nav = H.querySelector(".hn"),
    q = $("hsearch"),
    ds = [...sc.querySelectorAll("details")],
    byId = (id) => $("h-" + id);
  let searched = false;
  const setAct = (id) => nav.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.h === id));
  const goTo = (d) => {
    sc.scrollTop += d.getBoundingClientRect().top - sc.getBoundingClientRect().top;
  };
  const hClear = () => {
    sc.querySelectorAll("mark.hl").forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
    sc.normalize();
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hMark = (li, terms) => {
    const re = new RegExp("(" + terms.map(esc).join("|") + ")", "gi"),
      w = document.createTreeWalker(li, NodeFilter.SHOW_TEXT),
      ns = [];
    while (w.nextNode()) ns.push(w.currentNode);
    ns.forEach((n) => {
      const s = n.nodeValue;
      re.lastIndex = 0;
      if (!re.test(s)) return;
      re.lastIndex = 0;
      const f = document.createDocumentFragment();
      let p = 0,
        m;
      while ((m = re.exec(s))) {
        f.append(s.slice(p, m.index));
        const k = document.createElement("mark");
        k.className = "hl";
        k.textContent = m[0];
        f.append(k);
        p = m.index + m[0].length;
      }
      f.append(s.slice(p));
      n.replaceWith(f);
    });
  };
  const allUi = () => {
    $("hall").textContent = ds.filter((d) => !d.hidden).every((d) => d.open) ? "Collapse all" : "Expand all";
  };
  function filt() {
    const terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    hClear();
    let any = false;
    ds.forEach((d) => {
      let n = 0;
      [...d.querySelectorAll(":scope > ul > li")].forEach((li) => {
        const t = li.textContent.toLowerCase(),
          ok = terms.every((w) => t.includes(w));
        li.hidden = !ok;
        if (ok) {
          n++;
          if (terms.length) hMark(li, terms);
        }
      });
      d.hidden = terms.length > 0 && n === 0;
      if (terms.length && n) d.open = true;
      if (n) any = true;
    });
    $("hnone").hidden = !terms.length || any;
    nav.querySelectorAll("button").forEach((b) => {
      b.hidden = byId(b.dataset.h).hidden;
    });
    if (terms.length) searched = true;
    else if (searched) {
      searched = false;
      ds.forEach((d) => (d.open = d.id === "h-quick"));
      setAct("");
    }
    allUi();
  }
  q.addEventListener("input", filt);
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-h]");
    if (!b) return;
    if (q.value) {
      q.value = "";
      filt();
    }
    const d = byId(b.dataset.h);
    ds.forEach((x) => (x.open = x === d));
    setAct(b.dataset.h);
    allUi();
    goTo(d);
  });
  $("hall").onclick = () => {
    const open = $("hall").textContent === "Expand all";
    ds.forEach((d) => {
      if (!d.hidden) d.open = open;
    });
    setAct("");
    allUi();
  };
  ds.forEach((d) => d.addEventListener("toggle", allUi));
  allUi();
})();
$("helpx").onclick = () => helpOpen(false);
$("help").addEventListener("pointerdown", (e) => {
  if (e.target === $("help")) helpOpen(false);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("help").hidden) helpOpen(false);
});
function placePlay() {
  $("mixhd").hidden = !S.mix;
  const off = S.gv || S.sv || S.mix,
    g = $("pgrp"),
    sed = $("sed");
  if (sed && !sed.hidden) {
    const t = $("sdtr");
    if (g.parentNode !== t) t.appendChild(g);
    $("recmode").style.visibility = "";
    $("recmode").style.order = "";
    g.style.marginLeft = "0";
    return;
  }
  $("recmode").style.visibility = off ? "hidden" : "";
  $("recmode").style.order = off ? 1 : "";
  if (off) {
    const s = $("smpbtn");
    if (g.nextSibling !== s) s.parentNode.insertBefore(g, s);
    g.style.marginLeft = "auto";
  } else {
    const t = $("tpm");
    if (g.parentNode !== t) t.appendChild(g);
    g.style.marginLeft = "0";
  }
}
placePlay();
$("mbtog").onclick = () => {
  S.mb = S.mb ? 0 : 1;
  try {
    localStorage.setItem("digibox.mb", S.mb ? "1" : "0");
  } catch (e) {}
  mxVis();
};
$("mxcm").onclick = () => {
  S.cm = S.cm ? 0 : 1;
  try {
    localStorage.setItem("digibox.cm", S.cm ? "1" : "0");
  } catch (e) {}
  mxVis();
};
$("mxfold").onclick = () => {
  S.fold = S.fold ? 0 : 1;
  try {
    localStorage.setItem("digibox.fold", S.fold ? "1" : "0");
  } catch (e) {}
  mxVis();
  mixPaint();
};
$("mxsb").onclick = () => {
  S.mxs = S.mxs ? 0 : 1;
  mxVis();
};
$("mixsends").onclick = () => {
  S.msd = !S.msd;
  mixPaint();
};
$("mixbtn").onclick = () => showView(S.mix ? "main" : "mix");
$("seqbtn").onclick = () => showView(S.sv ? "main" : "seq");
$("songbtn").onclick = () => showView(S.gv ? "main" : "song");
