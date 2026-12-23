/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 20-patterns.js: Patterns A to P: copy, paste, group, chain. */
const PB = $("pats"),
  PL = "ABCDEFGHIJKLMNOP",
  blank = () =>
    Array.from({ length: 16 }, () => Array.from({ length: N }, () => ({ on: false, cond: "always", lk: {} })));
S.pats = Array.from({ length: 16 }, (_, n) => (n ? blank() : S.tracks.map((t) => t.steps)));
S.pat = 0;
S.nq = null;
S.clip = null;
S.pm = Array.from({ length: 16 }, () => S.tracks.map(() => false));
function pmLoad(pm, tr) {
  return Array.from({ length: 16 }, (_, n) =>
    S.tracks.map((_, i) => (pm && pm[n] ? !!pm[n][i] : pm ? false : !!(tr && tr[i] && tr[i].mute))),
  );
}
function pmNow() {
  S.pm[S.pat] = S.tracks.map((t) => !!t.mute);
  return S.pm.map((a) => a.slice());
}
S.pp = [];
S.mcG = [0, 1, 2, 3].map(() => ({ v: 0, u: 0, L: [] }));
S.mcNm = ["", "", "", ""];
function ppNow() {
  S.pp[S.pat] = S.tracks.map((t) => ({ ...t.p }));
  return S.pp;
}
function ppSer() {
  ppNow();
  return Array.from({ length: 16 }, (_, n) => (S.pp[n] ? S.pp[n].map((o) => ({ ...o })) : null));
}
S.psel = [];
let PPB = null;
function pgOn() {
  return S.psel.length > 1 && S.psel.includes(S.pat);
}
let MUB = null;
function ppRebase() {
  PPB = S.tracks.map((t) => ({ ...t.p }));
  MUB = S.tracks.map((t) => !!t.mute);
}
function ppSync() {
  if (!PPB) return ppRebase();
  if (pgOn()) {
    S.tracks.forEach((t, i) => {
      if (!!t.mute !== MUB[i])
        S.psel.forEach((n) => {
          if (n !== S.pat && S.pm[n]) S.pm[n][i] = !!t.mute;
        });
    });
  }
  if (pgOn() && S.xf) {
    let any = 0;
    S.tracks.forEach((t, i) => {
      const o = PPB[i];
      for (const k in t.p) if (t.p[k] !== o[k]) any = 1;
    });
    if (any)
      S.msg =
        "The Scenes slider is not at A, so this change is not shared with the other selected patterns. Move it back to A.";
  }
  if (pgOn() && !S.xf) {
    const oth = S.psel.filter((n) => n !== S.pat);
    S.tracks.forEach((t, i) => {
      const o = PPB[i];
      let ch = null;
      for (const k in t.p) if (t.p[k] !== o[k]) (ch || (ch = {}))[k] = t.p[k];
      if (!ch) return;
      oth.forEach((n) => {
        if (!S.pp[n]) S.pp[n] = PPB.map((x) => ({ ...x }));
        Object.assign(S.pp[n][i], ch);
      });
      try {
        const k0 = Object.keys(ch)[0];
        S.msg = "Applied " + pLabel(k0) + " to patterns " + S.psel.map((n) => PL[n]).join(", ") + ".";
      } catch (e) {}
    });
  }
  ppRebase();
}
function ptToggle(i) {
  let m = pgOn() ? S.psel.slice() : [S.pat];
  if (i === S.pat) {
    if (m.length > 1) {
      S.psel = [];
      S.msg = "Pattern selection cleared.";
    } else S.msg = "Tap other patterns to select them together.";
    return;
  }
  const k = m.indexOf(i);
  if (k >= 0) m.splice(k, 1);
  else m.push(i);
  m.sort((a, b) => a - b);
  S.psel = m.length > 1 ? m : [];
  S.msg = S.psel.length
    ? "Patterns " +
      S.psel.map((n) => PL[n]).join(", ") +
      " selected. Parameter changes apply to all of them. Tap a pattern with Sel off to go back to one."
    : "Pattern selection cleared.";
}
function ppLoad(a) {
  S.pp = Array.from({ length: 16 }, (_, n) => (a && a[n] ? a[n].map((o) => ({ ...o })) : null));
}
function applyPat(n) {
  const mcSw = n !== S.pat;
  if (mcSw && S.mcG.some((m) => m.o)) mcLfSettle();
  pbStore();
  if (n !== S.pat) {
    ppNow();
    if (S.pp[n])
      S.tracks.forEach((t, i) => {
        t.p = { ...DEF, ...S.pp[n][i] };
      });
    if (ctx) fx();
    S.pm[S.pat] = S.tracks.map((t) => !!t.mute);
    const m = S.pm[n] || [];
    S.tracks.forEach((t, i) => (t.mute = !!m[i]));
    S.dance = n % 3;
    S.rkc = 1;
  }
  if (!S.psel.includes(n)) S.psel = [];
  S.pat = n;
  pbEnter(n);
  S.tracks.forEach((t, i) => (t.steps = S.pats[n][i]));
  S.ed = null;
  S.msg = "";
  if (mcSw) mcLockApply();
  ppRebase();
}
function put(n, json) {
  const P = JSON.parse(json);
  S.pats[n].forEach((a, i) => a.splice(0, a.length, ...P[i]));
}
for (let i = 0; i < 16; i++) {
  const b = document.createElement("button");
  b.className = "pt";
  b.textContent = PL[i];
  b.setAttribute("aria-label", "Pattern " + PL[i]);
  b.title = "Click to select pattern, drag to chain patterns";
  b.onclick = (e) => {
    if (CHX) return;
    if (S.pgm || (S.sl && S.smP) || (e && e.shiftKey)) {
      ptToggle(i);
      paint();
      return;
    }
    S.psel = [];
    S.chain = null;
    if (S.playing) {
      S.nq = i === S.pat || S.nq === i ? null : i;
    } else applyPat(i);
    paint();
  };
  PB.appendChild(b);
}
const fbk = (id, txt, ok = 1) => {
  const b = $(id),
    o = b._o || (b._o = b.textContent);
  clearTimeout(b._t);
  b.style.minWidth = b.offsetWidth + "px";
  b.textContent = txt;
  b.classList.remove("fbk", "fbn");
  void b.offsetWidth;
  b.classList.add(ok ? "fbk" : "fbn");
  b._t = setTimeout(() => {
    b.textContent = o;
    b.classList.remove("fbk", "fbn");
    b.style.minWidth = "";
  }, 1000);
};
$("pcopy").onclick = () => {
  fbk("pcopy", "Copied ✓");
  pbStore();
  S.clipB = S.tracks.map((t) => t.buf);
  S.clipPk = pkOn(S.pat);
  S.clipKn = S.pkn[S.pat] || null;
  S.clipP = S.tracks.map((t) => ({ ...t.p }));
  S.clip = JSON.stringify(S.pats[S.pat]);
  S.msg = "Copied pattern " + PL[S.pat] + ".";
  paint();
};
$("ppaste").onclick = () => {
  if (S.clip) {
    fbk("ppaste", "Pasted ✓");
    put(S.pat, S.clip);
    if (S.clipP) {
      S.tracks.forEach((t, i) => {
        t.p = { ...DEF, ...S.clipP[i] };
      });
      if (ctx) fx();
      ppRebase();
    }
    if (S.clipB) {
      if (S.clipPk || pkOn(S.pat)) {
        S.pb[S.pat] = {};
        S.clipB.forEach((b, i) => {
          S.pb[S.pat][i] = b || 0;
        });
        if (S.clipKn) S.pkn[S.pat] = S.clipKn;
        else delete S.pkn[S.pat];
        pbEnter(S.pat);
        renderWave();
      } else
        S.clipB.forEach((b, i) => {
          if (b) S.tracks[i].buf = b;
        });
    }
    pbStore();
    S.ed = null;
    S.msg = "Pasted into pattern " + PL[S.pat] + ".";
  } else {
    S.msg = "Copy a pattern first.";
    fbk("ppaste", "Copy first", 0);
  }
  paint();
};
$("mxssave").onclick = () => {
  $("ssave").click();
  fl("mxssave");
  $("mxrecall").disabled = false;
  $("sqrecall").disabled = false;
};
$("mxrecall").onclick = () => {
  if ($("srecall").disabled) return;
  $("srecall").click();
  fl("mxrecall");
};
$("sqssave").onclick = () => {
  $("ssave").click();
  fl("sqssave");
  $("sqrecall").disabled = false;
};
$("sqrecall").onclick = () => {
  if ($("srecall").disabled) return;
  $("srecall").click();
  fl("sqrecall");
};
$("sqcopy").onclick = () => {
  $("pcopy").click();
  fbk("sqcopy", "Copied ✓");
};
$("sqpaste").onclick = () => {
  if (S.clip) fbk("sqpaste", "Pasted ✓");
  $("ppaste").click();
  if (!S.clip) fbk("sqpaste", "Copy first", 0);
};
function quantTrack() {
  const ids = S.msel && S.msel.length > 1 && S.msel.includes(S.sel) ? S.msel : [S.sel];
  let n = 0;
  ids.forEach((i) => {
    const tr = S.tracks[i];
    if (!tr) return;
    tr.steps.forEach((s) => {
      if (s.on && s.lk && s.lk.mt) {
        delete s.lk.mt;
        n++;
      }
    });
  });
  S.dirty = 1;
  S.msg = n
    ? "Quantized " +
      n +
      " trig" +
      (n === 1 ? "" : "s") +
      " on " +
      (ids.length > 1 ? ids.length + " tracks" : "track " + (S.sel + 1)) +
      "."
    : "Already on the grid.";
  paint();
}
$("qtrk").onclick = () => {
  fbk("qtrk", "Quantized ✓");
  quantTrack();
};
$("pclear").onclick = () => {
  fbk("pclear", "Cleared ✓");
  S.pats[S.pat].forEach((a) =>
    a.forEach((s) => {
      s.on = false;
      s.cond = "always";
      s.lk = {};
    }),
  );
  S.ed = null;
  S.msg = "Cleared pattern " + PL[S.pat] + ".";
  paint();
};
function patDouble(n) {
  const P = S.pats[n];
  let M = 1;
  P.forEach((a) => {
    if (a.length > M) M = a.length;
  });
  if (M >= 64) return 0;
  const T = Math.min(64, M * 2);
  P.forEach((a) => {
    const L = a.length,
      old = a.slice();
    a.hid = [];
    setLen(a, T);
    for (let q = L; q < T; q++) a[q] = JSON.parse(JSON.stringify(old[(q % M) % L]));
  });
  return T;
}
$("ptgrpb").onclick = () => {
  S.pgm = !S.pgm;
  if (!S.pgm) S.psel = [];
  S.msg = S.pgm
    ? "Group is on. Tap patterns to add or remove them. Knob changes apply to every pattern in the group. Press Group again to finish."
    : "Group is off.";
  paint();
};
$("pdouble").onclick = () => {
  const T = patDouble(S.pat);
  S.ed = null;
  if (!T) {
    fbk("pdouble", "Max 64", 0);
    S.msg = "Pattern " + PL[S.pat] + " is already at the 64 step maximum.";
    paint();
    return;
  }
  fbk("pdouble", "Doubled ✓");
  S.dirty = 1;
  queueSave();
  S.msg =
    "Doubled pattern " +
    PL[S.pat] +
    " to " +
    T +
    " steps. The new half repeats the first half, so it sounds the same until you change it.";
  paint();
};
function ptMenu(i, cx, cy) {
  const mn = $("mcmenu");
  mn.innerHTML = "";
  const h = document.createElement("div");
  h.className = "hint";
  h.style.margin = "0";
  h.textContent = "Pattern " + PL[i];
  mn.appendChild(h);
  [
    ["Copy", "pcopy"],
    ["Paste", "ppaste"],
    ["Clear", "pclear"],
    ["Double", "pdouble"],
  ].forEach(([t, id]) => {
    const b = document.createElement("button");
    b.className = "btn";
    b.textContent = t;
    if (id === "ppaste" && !S.clip) b.disabled = true;
    b.onclick = () => {
      mn.hidden = true;
      if (i !== S.pat) applyPat(i);
      $(id).click();
    };
    mn.appendChild(b);
  });
  mn.hidden = false;
  mn.style.left = Math.max(6, Math.min(innerWidth - 230, cx)) + "px";
  mn.style.top = Math.max(6, Math.min(innerHeight - mn.offsetHeight - 8, cy)) + "px";
}
function ptOf(t) {
  const b = t && t.closest && t.closest("#pats .pt,#sqpats .pt");
  return b ? [...b.parentNode.children].indexOf(b) : -1;
}
addEventListener("contextmenu", (e) => {
  if (MML.on || MCA.n >= 0) return;
  const i = ptOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  ptMenu(i, e.clientX, e.clientY);
});
{
  let tm = 0,
    x0 = 0,
    y0 = 0,
    lp = 0;
  const cancel = () => {
    clearTimeout(tm);
    tm = 0;
  };
  addEventListener(
    "pointerdown",
    (e) => {
      cancel();
      if (e.pointerType === "mouse" || MML.on || MCA.n >= 0) return;
      const i = ptOf(e.target);
      if (i < 0) return;
      x0 = e.clientX;
      y0 = e.clientY;
      tm = setTimeout(() => {
        tm = 0;
        lp = Date.now();
        CH.d = null;
        ptMenu(i, x0, y0);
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
  addEventListener(
    "click",
    (e) => {
      if (Date.now() - lp < 900 && ptOf(e.target) >= 0) {
        e.stopPropagation();
        e.preventDefault();
        lp = 0;
      }
    },
    true,
  );
}
function kitSync() {
  const s = $("kitsel");
  if (!s) return;
  const v = kitCur();
  if (s.value !== v) {
    s.value = v;
    if (s.value !== v) s.value = "";
  }
  $("kitdel").disabled = !/^u:/.test(s.value);
  {
    const bs = s.value && s.value !== "f:synth" && s.value !== "f:dsyn" ? kitBufs(s.value) : null;
    $("kitexp").disabled = !(bs && bs.some(Boolean));
  }
}
function patPaint() {
  kitSync();
  const ch = S.chain;
  [...PB.children].forEach((b, i) => {
    b.classList.toggle("chain", !!ch && ch.includes(i));
    b.classList.toggle("on", i === S.pat);
    b.classList.toggle("psel", pgOn() && S.psel.includes(i));
    b.classList.toggle("q", S.nq === i);
    b.classList.toggle(
      "has",
      S.pats[i].some((t) => t.some((s) => s.on)),
    );
  });
  sqpSync();
  $("plabel").textContent = ch
    ? "Chain " + (ch.length > 5 ? PL[ch[0]] + " → … → " + PL[ch[ch.length - 1]] : ch.map((i) => PL[i]).join(" → "))
    : (pgOn() ? "Patterns " + S.psel.map((n) => PL[n]).join("+") : "Pattern " + PL[S.pat]) +
      (S.nq !== null ? " → " + PL[S.nq] : "");
}
S.chain = null;
let CHX = false;
const CH = { start: false, d: null };
function chRange(a, b) {
  const r = [],
    st = a <= b ? 1 : -1;
  for (let i = a; ; i += st) {
    r.push(i);
    if (i === b) break;
  }
  return r;
}
function chStep(skip) {
  const c = S.chain;
  if (!c || c.length < 2 || S.gon) return;
  if (CH.start) {
    CH.start = false;
    if (!c.includes(S.pat)) {
      applyPat(c[0]);
      S.dirty = 1;
    }
    return;
  }
  if (skip) return;
  const k = c.indexOf(S.pat),
    nx = k < 0 ? c[0] : c[(k + 1) % c.length];
  if (nx !== S.pat) {
    applyPat(nx);
    S.dirty = 1;
  }
}
function chPreview(d) {
  const rg = d ? chRange(d.a, d.b) : S.chain || [];
  [...PB.children].forEach((b, i) => b.classList.toggle("chain", rg.length > 1 && rg.includes(i)));
  sqpSync();
}
PB.style.touchAction = "pan-y";
const SQP = $("sqpats");
for (let i = 0; i < 16; i++) {
  const b = document.createElement("button");
  b.className = "pt";
  b.textContent = PL[i];
  b.setAttribute("aria-label", "Pattern " + PL[i]);
  b.title = "Click to select pattern, drag to chain patterns";
  b.onclick = (e) => PB.children[i].onclick(e);
  SQP.appendChild(b);
}
function sqpSync() {
  [...PB.children].forEach((b, i) => {
    if (SQP.children[i]) SQP.children[i].className = b.className;
  });
}
SQP.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".pt");
  if (!b || (e.pointerType === "mouse" && e.button !== 0)) return;
  const i = [...SQP.children].indexOf(b);
  CH.d = { a: i, b: i, moved: false, id: e.pointerId };
});
PB.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".pt");
  if (!b || (e.pointerType === "mouse" && e.button !== 0)) return;
  const i = [...PB.children].indexOf(b);
  CH.d = { a: i, b: i, moved: false, id: e.pointerId };
});
addEventListener("pointermove", (e) => {
  const d = CH.d;
  if (!d || e.pointerId !== d.id) return;
  const el = document.elementFromPoint(e.clientX, e.clientY),
    b = el && el.closest && el.closest(".pt");
  if (!b || (b.parentNode !== PB && b.parentNode !== SQP)) return;
  const i = [...b.parentNode.children].indexOf(b);
  if (i !== d.b) {
    d.b = i;
    if (i !== d.a) d.moved = true;
    chPreview(d);
  }
});
addEventListener("pointerup", (e) => {
  const d = CH.d;
  if (!d || e.pointerId !== d.id) return;
  CH.d = null;
  if (d.moved && d.a !== d.b) {
    S.chain = chRange(d.a, d.b);
    S.gon = false;
    if (!S.playing) applyPat(S.chain[0]);
    CHX = true;
    setTimeout(() => (CHX = false), 80);
    queueSave();
    sgSync();
    paint();
  } else if (d.moved) {
    CHX = true;
    setTimeout(() => (CHX = false), 80);
    chPreview(null);
  }
});
addEventListener("pointercancel", () => {
  if (CH.d) {
    CH.d = null;
    chPreview(null);
  }
});
function sgSync() {
  if (S.gv) sgBuild();
}
