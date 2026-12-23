/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 24-scenes-performance.js: Scenes, crossfader, Record performance. */
const GSK = (() => {
  const s = new Set();
  ["Master", "Master FX"].forEach((pg) =>
    (PG[pg] || []).forEach((a) => {
      if (a[7] && !/^(rtype|rsz|rdamp|rpre|dsync|dfeel|dms|dtime)$/.test(a[0])) s.add(a[0]);
    }),
  );
  return s;
})();
function gScStore(k, v) {
  if (!S.sc || !GSK.has(k)) return;
  const o = S.sc === "A" ? S.gA : S.gB,
    p = S.sc === "A" ? S.gB : S.gA;
  if (!(k in p)) p[k] = G[k];
  o[k] = v;
}
function xfMix() {
  const ks = Object.keys({ ...S.gA, ...S.gB });
  if (!ks.length) return null;
  const x = S.xf || 0;
  let sw = 0;
  ks.forEach((k) => {
    const a = k in S.gA ? S.gA[k] : G[k],
      b = k in S.gB ? S.gB[k] : G[k],
      v = OPT.has(k) ? (x < 0.5 ? a : b) : a + (b - a) * x;
    if (G[k] !== v) {
      if (OPT.has(k)) sw = 1;
      G[k] = v;
    }
  });
  return sw;
}
function xfG() {
  const sw = xfMix();
  if (sw === null) return;
  if (ctx) fx();
  if (sw) buildK();
  else if (typeof knobPaint === "function" && (PAGE === "Master" || PAGE === "Master FX")) knobPaint();
}

/* Song record: captures pattern changes (as Song rows) and mutes, solos, knob moves, master knobs and the crossfader as a replayable take */
const PR = {
  hu: [],
  hr: [],
  pre: null,
  od: 0,
  nw: [],
  lat: {},
  nx: 0,
  bt: 0,
  arm: false,
  on: false,
  rep: true,
  go: false,
  ev: [],
  init: null,
  t0: null,
  sd: 0.125,
  rows: [],
  base: 0,
  ix: 0,
  mb: null,
  pb: null,
  gb: null,
  xb: 0,
  gon: false,
  lp: 0,
};
let PRO = {},
  PRX = null,
  PRT = null;
const prO = (ti) => (PRX ? PRX[ti] || {} : (PRO[S.pat] && PRO[S.pat][ti]) || {});
const prPrim = (v) => typeof v === "number" || typeof v === "string" || typeof v === "boolean";
function prBase() {
  PR.mb = S.tracks.map((t) => [!!t.mute, !!t.solo]);
  PR.pb = S.tracks.map((t) => {
    const o = {};
    for (const k in t.p) if (prPrim(t.p[k])) o[k] = t.p[k];
    return o;
  });
  PR.gb = {};
  GSK.forEach((k) => {
    PR.gb[k] = G[k];
  });
  PR.xb = S.xf || 0;
  PR.cb = [0, 1, 2, 3].map((n) => mc(n).v);
}
const prLane = (e) =>
  e.k === "f"
    ? "f"
    : e.k === "p"
      ? "p:" + e.pat + ":" + e.i + ":" + e.key
      : e.k === "m" || e.k === "s"
        ? e.k + ":" + e.i
        : e.k === "g"
          ? "g:" + e.key
          : e.k === "c"
            ? "c:" + e.n
            : "x";
function prPoll(force) {
  if (!ctx || PR.t0 == null || !PR.mb) return;
  const n = performance.now();
  if (!force && n - PR.lp < 50) return;
  PR.lp = n;
  const t = Math.max(0, (ctx.currentTime - PR.t0) / PR.sd),
    pat = S.pat,
    ev = {
      push: (e) => {
        (PR.od === 2 ? PR.nw : PR.ev).push(e);
        if (PR.od === 2) {
          const l = prLane(e);
          if (PR.lat[l] === undefined) PR.lat[l] = e.t;
          if (e.k === "p") {
            const o = PRO[e.pat] || (PRO[e.pat] = {});
            (o[e.i] || (o[e.i] = {}))[e.key] = e.v;
          }
        }
      },
    };
  S.tracks.forEach((tr, i) => {
    const b = PR.mb[i];
    if (!!tr.mute !== b[0]) {
      ev.push({ t, k: "m", i, v: !!tr.mute });
      b[0] = !!tr.mute;
    }
    if (!!tr.solo !== b[1]) {
      ev.push({ t, k: "s", i, v: !!tr.solo });
      b[1] = !!tr.solo;
    }
    const pb = PR.pb[i];
    for (const k in tr.p) {
      const v = tr.p[k];
      if (prPrim(v) && pb[k] !== v) {
        ev.push({ t, k: "p", i, pat, key: k, v });
        pb[k] = v;
      }
    }
  });
  if ((S.xf || 0) !== PR.xb) {
    ev.push({ t, k: "x", v: S.xf || 0 });
    PR.xb = S.xf || 0;
  }
  if (fillMe() !== !!PR.fb) {
    PR.fb = fillMe();
    ev.push({ t, k: "f", v: PR.fb });
  }
  if (PR.cb)
    for (let n = 0; n < 4; n++) {
      const v = mc(n).v;
      if (v !== PR.cb[n]) {
        ev.push({ t, k: "c", n, v });
        PR.cb[n] = v;
      }
    }
  GSK.forEach((k) => {
    if (G[k] !== PR.gb[k]) {
      PR.gb[k] = G[k];
      if (!(k in S.gA) && !(k in S.gB)) ev.push({ t, k: "g", key: k, v: G[k] });
    }
  });
}
const prInit = () => (
  mcLfSettle(),
  {
    pp: ppSer(),
    pm: pmNow(),
    m: S.tracks.map((x) => [!!x.mute, !!x.solo]),
    g: Object.fromEntries([...GSK].map((k) => [k, G[k]])),
    x: S.xf || 0,
    c: mcSnap(),
  }
);
function prCycle(t) {
  if (PR.arm && !PR.on) {
    PR.arm = false;
    PR.on = true;
    PR.fb = false;
    PR.t0 = t;
    PR.sd = 60 / $("bpm").value / 4;
    PR.ev = [];
    PR.rows = [];
    PR.init = prInit();
    PRO = {};
    PR.go = false;
  }
  if (PR.on) {
    prBase();
    const r = PR.rows,
      l = r[r.length - 1];
    if (l && l.pat === S.pat) l.loops++;
    else r.push({ pat: S.pat, loops: 1 });
    prUI();
  }
}
const prSnap = () => ({
  ev: PR.ev.slice(),
  init: PR.init,
  song: S.song.map((x) => ({ ...x })),
  gon: !!S.gon,
  grep: !!S.grep,
});
function prPushU(s) {
  PR.hu.push(s);
  if (PR.hu.length > 20) PR.hu.shift();
  PR.hr = [];
}
function prLoadSnap(s) {
  PR.ev = s.ev.slice();
  PR.init = s.init;
  sgLoad(s.song, s.gon, s.grep);
  PR.go = false;
  PRO = {};
  SG.start = true;
  queueSave();
  prUI();
  paint();
}
function prUndo() {
  if (PR.on || PR.arm || PR.od) {
    S.msg = "Stop recording first.";
    paint();
    return;
  }
  if (!PR.hu.length) return;
  PR.hr.push(prSnap());
  prLoadSnap(PR.hu.pop());
  S.msg = "Undid the last take change.";
}
function prRedo() {
  if (PR.on || PR.arm || PR.od) {
    S.msg = "Stop recording first.";
    paint();
    return;
  }
  if (!PR.hr.length) return;
  PR.hu.push(prSnap());
  prLoadSnap(PR.hr.pop());
  S.msg = "Redid the take change.";
}
function prFinishOd() {
  const was = PR.od === 2;
  if (was) prPoll(true);
  PR.od = 0;
  if (was) {
    const nw = PR.nw,
      lat = PR.lat;
    if (nw.length) prPushU(prSnap());
    PR.ev = PR.ev
      .filter((e) => !(lat[prLane(e)] !== undefined && e.t >= lat[prLane(e)] - 0.01))
      .concat(nw)
      .sort((a, b) => a.t - b.t);
    PR.nw = [];
    PR.lat = {};
    prRevert();
    S.msg = nw.length
      ? "Overdub saved: " + nw.length + " new move" + (nw.length === 1 ? "" : "s") + " added to the take."
      : "Overdub finished. Nothing new was played.";
    queueSave();
  } else S.msg = "Overdub cancelled.";
  prUI();
  paint();
}
function prFinish() {
  if (PR.od) {
    prFinishOd();
    return;
  }
  if (!PR.on && !PR.arm) return;
  const was = PR.on;
  if (was) prPoll(true);
  PR.arm = false;
  PR.on = false;
  S.gon = PR.gon;
  if (was) prRevert();
  if (was && PR.pre) {
    prPushU(PR.pre);
  }
  PR.pre = null;
  if (was && PR.rows.length) {
    PR.ev.sort((a, b) => a.t - b.t);
    sgLoad(
      PR.rows.map((r) => ({ pat: r.pat, loops: Math.min(99, r.loops) })),
      true,
      S.grep,
    );
    SG.start = true;
    S.msg =
      "Recorded " +
      PR.rows.length +
      " song row" +
      (PR.rows.length === 1 ? "" : "s") +
      " and " +
      PR.ev.length +
      " performance move" +
      (PR.ev.length === 1 ? "" : "s") +
      ". Song mode is on and the take replays with it.";
    queueSave();
  } else if (was) S.msg = "Nothing was recorded.";
  else S.msg = "Song record cancelled.";
  prUI();
  paint();
}
function prRevert() {
  const I = PR.init;
  if (!I) return;
  if (I.pp) {
    ppLoad(I.pp);
    S.tracks.forEach((t, i) => {
      const c = S.pp[S.pat] && S.pp[S.pat][i];
      if (c) t.p = { ...DEF, ...c };
    });
    ppRebase();
  }
  if (I.pm) {
    S.pm = I.pm.map((a) => a.slice());
    const m = S.pm[S.pat] || [];
    S.tracks.forEach((t, i) => {
      t.mute = !!m[i];
    });
  }
  S.tracks.forEach((t, i) => {
    if (I.m[i]) t.solo = I.m[i][1];
  });
  Object.assign(G, I.g);
  S.xf = I.x;
  xfUI();
  if (I.c) mcRestorePos(I.c);
  if (ctx) fx();
  buildK();
}
function prRestart() {
  S.fillR = false;
  PR.ix = 0;
  PRO = {};
  PR.base = S.ab;
  PR.go = true;
  PR.lat = {};
  if (PR.od === 1 && !PR.init) PR.init = prInit();
  const I = PR.init;
  if (I) {
    if (I.pm) {
      S.pm = I.pm.map((a) => a.slice());
      const m = S.pm[S.pat] || [];
      S.tracks.forEach((t, i) => {
        t.mute = !!m[i];
      });
    }
    S.tracks.forEach((t, i) => {
      if (I.m[i]) t.solo = I.m[i][1];
    });
    Object.assign(G, I.g);
    S.xf = I.x;
    xfUI();
    if (I.c) mcRestorePos(I.c);
    if (ctx) fx();
  }
  if (PR.od === 1) {
    PR.od = 2;
    PR.fb = false;
    PR.nw = [];
    PR.t0 = PR.nx;
    PR.sd = 60 / $("bpm").value / 4;
    prBase();
    prUI();
  }
}
function prStep(a, next) {
  const ev = PR.ev;
  let ch = 0,
    gx = [];
  while (PR.ix < ev.length && ev[PR.ix].t < a + 0.5) {
    const e = ev[PR.ix++];
    if (PR.od === 2 && PR.lat[prLane(e)] !== undefined) continue;
    if (e.k === "m") {
      S.tracks[e.i].mute = e.v;
      if (PR.od === 2 && PR.mb) PR.mb[e.i][0] = e.v;
      ch = 1;
    } else if (e.k === "s") {
      S.tracks[e.i].solo = e.v;
      if (PR.od === 2 && PR.mb) PR.mb[e.i][1] = e.v;
      ch = 1;
    } else if (e.k === "p") {
      const o = (PRO[e.pat] = PRO[e.pat] || {});
      (o[e.i] = o[e.i] || {})[e.key] = e.v;
      ch = 1;
    } else if (e.k === "f") {
      S.fillR = e.v;
      fillUi();
    } else if (e.k === "c") {
      mcSetPos(e.n, e.v, { rp: 1, write: false });
      if (PR.od === 2 && PR.cb) PR.cb[e.n] = e.v;
      ch = 1;
    } else gx.push(e);
  }
  if (gx.length)
    setTimeout(
      () => {
        if (!PR.go) return;
        gx.forEach((e) => {
          if (PR.od === 2 && PR.lat[prLane(e)] !== undefined) return;
          if (e.k === "x") {
            S.xf = e.v;
            if (PR.od === 2) PR.xb = e.v;
          } else {
            G[e.key] = e.v;
            if (PR.od === 2 && PR.gb) PR.gb[e.key] = e.v;
          }
        });
        if (gx.some((e) => e.k === "x")) xfUI();
        if (ctx) fx();
        if (gx.some((e) => e.k === "g" && OPT.has(e.key))) buildK();
        else if (typeof knobPaint === "function") knobPaint();
      },
      Math.max(0, (next - ctx.currentTime) * 1000),
    );
  if (ch) paint();
}
function prTake(opt) {
  if (!(opt && opt.src === "song" && S.song.length && PR.ev.length && PR.rep && PR.init)) return null;
  return { ev: PR.ev.slice().sort((a, b) => a.t - b.t), init: PR.init, cpp: S.song.reduce((s, e) => s + e.loops, 0) };
}
function prEnterG(T) {
  const sv = { g: {}, x: S.xf };
  GSK.forEach((k) => {
    sv.g[k] = G[k];
  });
  if (T && T.init) {
    Object.assign(G, T.init.g);
    S.xf = T.init.x;
    xfMix();
  }
  return sv;
}
function prLeaveG(sv) {
  Object.assign(G, sv.g);
  S.xf = sv.x;
  xfMix();
}
function prSched(off, cycles, sd, sr) {
  const T = PRT;
  if (!T) return;
  const OFF = [off, master, noise, dly, dfb, dtn, rev, cho, clf, MD, MF, MCP, MMK, MW, MVOL, ME, SCB, SCN, LFN, TP],
    get = () => [ctx, master, noise, dly, dfb, dtn, rev, cho, clf, MD, MF, MCP, MMK, MW, MVOL, ME, SCB, SCN, LFN, TP],
    set = (a) => {
      [ctx, master, noise, dly, dfb, dtn, rev, cho, clf, MD, MF, MCP, MMK, MW, MVOL, ME, SCB, SCN, LFN, TP] = a;
    },
    B = new Map(),
    add = (sec, fn) => {
      const q = Math.max(1, Math.ceil((sec * sr) / 128));
      if (!B.has(q)) B.set(q, []);
      B.get(q).push(fn);
    };
  const bases = [];
  let st = 0;
  for (let c = 0; c < cycles.length; c++) {
    if (c % T.cpp === 0) bases.push(st);
    st += Math.max(...S.pats[cycles[c]].map((a) => a.length));
  }
  bases.forEach((base, k) => {
    if (k > 0)
      add(base * sd, () => {
        Object.assign(G, T.init.g);
        S.xf = T.init.x;
      });
    T.ev.forEach((e) => {
      const sec = (base + Math.round(e.t * 4) / 4) * sd;
      if (e.k === "g")
        add(sec, () => {
          G[e.key] = e.v;
        });
      else if (e.k === "x")
        add(sec, () => {
          S.xf = e.v;
        });
    });
  });
  [...B.keys()]
    .sort((a, b) => a - b)
    .forEach((q) => {
      const fns = B.get(q);
      off
        .suspend((q * 128) / sr)
        .then(() => {
          const cur = get();
          set(OFF);
          try {
            fns.forEach((f) => f());
            xfMix();
            fx();
          } finally {
            set(cur);
          }
          off.resume();
        })
        .catch(() => {});
    });
}
function prUI() {
  const r = $("prrec");
  if (!r) return;
  $("prun").disabled = !PR.hu.length;
  $("prre").disabled = !PR.hr.length;
  $("prod").textContent = PR.od === 2 ? "■ Stop overdub" : PR.od === 1 ? "Overdub armed…" : "Overdub";
  $("prod").classList.toggle("on", !!PR.od);
  $("prod").setAttribute("aria-pressed", !!PR.od);
  r.textContent = PR.on ? "■ Stop recording" : PR.arm ? "Armed…" : "● Record performance";
  r.classList.toggle("on", PR.on || PR.arm);
  r.setAttribute("aria-pressed", PR.on || PR.arm);
  $("prrep").classList.toggle("on", PR.rep);
  $("prrep").setAttribute("aria-pressed", PR.rep);
  $("prinf").textContent =
    PR.od === 2
      ? "Overdubbing… touch anything to add it to the take"
      : PR.od === 1
        ? "Overdub starts when the song starts from the top"
        : PR.on
          ? "Recording… " + PR.rows.length + " pattern cycle" + (PR.rows.length === 1 ? "" : "s") + " so far"
          : PR.arm
            ? "Waiting for the next pattern start"
            : PR.ev.length
              ? "Take: " + PR.ev.length + " moves"
              : "No take recorded";
}
function xfUI() {
  xfG();
  $("xf").value = S.xf;
  [
    ["A", "scA"],
    ["B", "scB"],
  ].forEach(([n, id]) => {
    $(id).classList.toggle("on", S.sc === n);
    $(id).setAttribute("aria-pressed", S.sc === n);
  });
}
["A", "B"].forEach((n) => {
  $("sc" + n).onclick = () => {
    if (LPK) return;
    S.sc = S.sc === n ? null : n;
    if (S.sc) S.xf = n === "A" ? 0 : 1;
    xfUI();
    S.msg = S.sc
      ? "Scene " +
        n +
        ": knob moves are stored in scene " +
        n +
        " for this track. The fader sits on " +
        n +
        "." +
        (PAGE === "Master" || PAGE === "Master FX" ? " Master knobs are stored in the scene too." : "")
      : "";
    queueSave();
    paint();
  };
});
let XW = 0;
$("xf").oninput = (e) => {
  S.xf = +e.target.value;
  const was = S.sc;
  S.sc = null;
  xfUI();
  queueSave();
  if (was) {
    S.msg = "";
    paint();
  } else {
    [...T.children].forEach((b, i) => b.classList.toggle("muted", trMuted(i)));
    if (!S.mix && !S.sv && !S.gv) {
      follow(true);
      if (!XW)
        XW = setTimeout(() => {
          XW = 0;
          renderWave();
        }, 120);
    }
  }
};
function openXF(x, y) {
  const m = $("xfmenu"),
    n = S.tracks.filter((t) => Object.keys(t.scA).length || Object.keys(t.scB).length).length;
  $("xfca").textContent = n ? "Clear all tracks (" + n + ")" : "Clear all tracks";
  m.hidden = false;
  const w = m.offsetWidth,
    hh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - hh - 8, y + 12)) + "px";
}
["xf", "scA", "scB", "scClr"].forEach((id) => lpAttach($(id), 0, (i, x, y) => openXF(x, y)));
$("xfcm").onclick = () => {
  S.gA = {};
  S.gB = {};
  S.msg = "Cleared the master FX scenes.";
  $("xfmenu").hidden = true;
  queueSave();
  paint();
};
$("xfcl").onclick = () => {
  $("scClr").click();
  $("xfmenu").hidden = true;
};
$("xfca").onclick = () => {
  S.tracks.forEach((t) => {
    t.scA = {};
    t.scB = {};
  });
  S.sc = null;
  S.xf = 0;
  xfUI();
  S.msg = "Cleared the scenes on every track and put the crossfader back on A.";
  S.dirty = 1;
  queueSave();
  if (S.sel !== undefined && !S.mix && !S.sv && !S.gv) renderWave();
  paint();
  $("xfmenu").hidden = true;
};
$("xfd").onclick = () => {
  $("xfmenu").hidden = true;
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("xfmenu").hidden) $("xfmenu").hidden = true;
});
addEventListener(
  "pointerdown",
  (e) => {
    const m = $("xfmenu");
    if (!m.hidden && !m.contains(e.target))
      setTimeout(() => {
        m.hidden = true;
      }, 0);
  },
  true,
);
$("scClr").onclick = () => {
  if (LPK) return;
  const t = S.tracks[S.sel];
  t.scA = {};
  t.scB = {};
  S.msg = "Cleared the scenes on " + TN(S.sel) + ".";
  queueSave();
  paint();
};
