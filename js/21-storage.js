/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 21-storage.js: Autosave, undo-safe loading, project files, Save state. */
const GD = { ...G };
let svT,
  loaded = false;

/* var, no value: Kits and Sounds call idb() before this line runs */

/* snapLite: everything in a project except the audio itself. snap: the whole project. */
function snapLite() {
  mcLfSettle();
  return {
    v: 1,
    name: $("pname").value,
    bpm: +$("bpm").value,
    G: { ...G },
    pat: S.pat,
    pats: S.pats,
    names: NAMES.slice(),
    cols: COL.slice(),
    song: S.song.map((x) => ({ ...x })),
    gon: !!S.gon,
    grep: !!S.grep,
    chain: S.chain ? S.chain.slice() : null,
    pm: pmNow(),
    pp: ppSer(),
    kn: { ...S.pkn },
    mmap: S.mmap,
    mc: mcSer(),
    xf: S.xf,
    gA: S.gA,
    gB: S.gB,
    prl: PR.ev,
    pri: PR.init,
    prp: PR.rep,
    tr: S.tracks.map((t) => ({
      p: t.p,
      scA: t.scA,
      scB: t.scB,
      sl: t.sl || 0,
      mg: t.mg | 0,
      mp: t.mp || "",
      nb: !!t.nb,
      mute: !!t.mute,
      solo: !!t.solo,
      buf: null,
    })),
  };
}
function snap() {
  return {
    ...snapLite(),
    ...(() => {
      pbStore();
      const P = packBufs(
        S.tracks.map((t) => t.base),
        S.pb,
        POOL,
      );
      return { ub: P.ub.map(serBuf), bi: P.bi, pbi: P.pbi, pool: P.pu };
    })(),
  };
}
function restore(d) {
  S.rec = false;
  $("bpm").value = d.bpm;
  $("pname").value = d.name || "";
  Object.assign(G, d.G);
  d.names.forEach((n, i) => (NAMES[i] = nmFix(n, i)));
  COL.forEach((_, i) => (COL[i] = (d.cols || ORC)[i] || ORC[i]));
  applyLook();
  sgLoad(d.song, d.gon, d.grep);
  S.chain = d.chain && d.chain.length > 1 ? d.chain.slice() : null;
  d.tr.forEach((x, i) => {
    const t = S.tracks[i];
    t.p = { ...DEF, ...x.p };
    if ((t.p.mach | 0) === 1) {
      t.p.mach = 0;
      t.p.kb = 1;
    }
    if (t.p.wpm === 1) {
      t.p.kb = 1;
    }
    delete t.p.wpm;
    if (x.sl > 0 && !("mach" in (x.p || {}))) {
      t.p.mach = 3;
      t.p.cmode = 0;
      t.p.cn = x.sl;
    }
    t.scA = { ...(x.scA || {}) };
    t.scB = { ...(x.scB || {}) };
    t.sl = 0;
    t.mg = x.mg | 0;
    t.mp = x.mp || "";
    t.nb = !!x.nb;
    t.mute = x.mute;
    t.solo = x.solo;
    t.buf = null;
    if (x.buf) {
      const b = new AudioBuffer({
        length: x.buf.ch[0].length,
        numberOfChannels: x.buf.ch.length,
        sampleRate: x.buf.sr,
      });
      x.buf.ch.forEach((c, k) => b.copyToChannel(c, k));
      t.buf = b;
    }
  });
  poolStop();
  if (d.ub) {
    const u = unpackBufs(d.ub, d.bi || [], d.pbi || {}, d.pool);
    S.tracks.forEach((t, i) => (t.base = u.bases[i] || null));
    S.pb = u.pb;
    POOL = u.pool;
  } else {
    S.tracks.forEach((t) => (t.base = t.buf));
    S.pb = {};
    POOL = (d.pool || [])
      .map((x) => {
        const b = x.ref != null ? S.tracks[x.ref] && S.tracks[x.ref].buf : desBuf(x.buf);
        return b ? { id: newId(), name: x.name, buf: b } : null;
      })
      .filter(Boolean);
  }
  pbEnter(d.pat);
  poolPaint();
  S.pats = d.pats;
  S.pm = pmLoad(d.pm, d.tr);
  ppLoad(d.pp);
  S.pkn = { ...(d.kn || {}) };
  if (d.mmap && d.mmap.length) {
    S.mmap = JSON.parse(JSON.stringify(d.mmap));
    try {
      localStorage.setItem("digibox.mmap", JSON.stringify(S.mmap));
    } catch (x) {}
  }
  mcLoad(d.mc, d.pat);
  S.pat = d.pat;
  S.xf = d.xf || 0;
  S.sc = null;
  S.gA = { ...(d.gA || {}) };
  S.gB = { ...(d.gB || {}) };
  PR.ev = Array.isArray(d.prl) ? d.prl : [];
  PR.init = d.pri || null;
  PR.rep = d.prp !== false;
  PR.go = false;
  PRO = {};
  xfUI();
  applyPat(d.pat);
  if (ctx) {
    fx();
    mkRev();
  }
}
/* ---- Autosave ----
   1. paint() calls queueSave() constantly, so svSig() decides whether anything really changed.
   2. Closing or hiding the page saves at once (svFlush) instead of waiting for the 0.9 s timer. It also leaves a small
      copy of the settings, without audio, in localStorage ("digibox.last") in case the browser stops the big save.
   Storage: "project2" holds the settings and lists its samples by id. Each sample is stored once under "s:"+id and is only
   written when it is new. Samples no project2 uses are deleted in the same transaction. "project" is the older format, with
   all audio inside. It is still read when there is nothing newer, and is left alone so an older Digibox can open it.
   3. Every save stamps a revision ("rev"). A tab whose revision is out of date must not save, or it would overwrite
      newer work from another tab. It shows #tabbar and lets the person choose. */
const SVTAB = Math.random().toString(36).slice(2, 10),
  SV = {
    n: 0,
    rev: null,
    sent: null,
    sig: null,
    dirty: false,
    busy: 0,
    conf: false,
    seen: null,
    odd: null,
    soon: false,
  };
const svMine = (r) => typeof r === "string" && r.startsWith(SVTAB + ":"),
  svOk = (r) => r == null || r === SV.rev || svMine(r);
function svSig() {
  pbStore();
  const o = { ...snapLite() },
    pb = {};
  for (const n in S.pb)
    if (Object.keys(S.pb[n]).length) pb[n] = Object.fromEntries(Object.entries(S.pb[n]).map(([t, b]) => [t, bufId(b)]));
  return JSON.stringify([o, S.tracks.map((t) => bufId(t.base)), pb, POOL.map((x) => [x.id, x.name, bufId(x.buf)])]);
}
function svMsg(t) {
  $("svs").textContent = t;
}
function svConflict(rev) {
  SV.seen = rev;
  SV.conf = true;
  clearTimeout(svT);
  svMsg("Not saving: changed in another tab");
  $("tabbar").hidden = false;
}
/* Every sample gets a lasting id the first time it is saved. Samples are never changed in place: an edit makes a new one. */
const SID = new WeakMap(),
  SVHAVE = new Set(),
  SVR = () => IDBKeyRange.bound("s:", "s:\uffff");
function sidOf(b) {
  let k = SID.get(b);
  if (!k) {
    k = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    SID.set(b, k);
  }
  return k;
}
/* The project as it is stored: sb = sample ids, sn = their names. bufs holds the audio, and is not part of what is written to project2. */
function svPack() {
  const lite = snapLite();
  pbStore();
  const P = packBufs(
      S.tracks.map((t) => t.base),
      S.pb,
      POOL,
    ),
    sb = P.ub.map(sidOf);
  return {
    d: { ...lite, fmt: 2, sb, sn: P.ub.map((b) => BN.get(b) || ""), bi: P.bi, pbi: P.pbi, pool: P.pu },
    bufs: new Map(P.ub.map((b, i) => [sb[i], b])),
  };
}
/* Writes the project. now=true skips the read first, because a closing page may never get the answer. Resolves false if another tab saved something newer. */
function svWrite(v, now) {
  const id = SVTAB + ":" + ++SV.n;
  let bad = null;
  SV.busy++;
  const run = (db) =>
    new Promise((res, rej) => {
      const t = db.transaction("kv", "readwrite"),
        o = t.objectStore("kv"),
        put = (have) => {
          SV.sent = id;
          for (const [k, b] of v.bufs) if (!have.has(k)) o.put(serBuf(b), "s:" + k);
          o.put({ ...v.d, rev: id }, "project2");
          o.put(id, "rev");
          lsSet("digibox.rev", id);
        };
      if (now) put(SVHAVE);
      else {
        const g = o.get("rev");
        g.onsuccess = () => {
          if (!svOk(g.result)) {
            bad = g.result;
            return;
          }
          const q = o.getAllKeys(SVR());
          q.onsuccess = () => {
            const have = new Set(q.result.map((k) => k.slice(2)));
            put(have);
            for (const k of have) if (!v.bufs.has(k)) o.delete("s:" + k);
          };
        };
      }
      t.oncomplete = () => {
        if (bad != null) {
          res(false);
          return;
        }
        SV.rev = id;
        if (!now) SVHAVE.clear();
        for (const k of v.bufs.keys()) SVHAVE.add(k);
        lsSet("digibox.last", null);
        res(true);
      };
      t.onerror = t.onabort = () => rej(t.error);
    });
  return (DBH ? run(DBH) : idb().then(run))
    .then((ok) => {
      if (!ok) svConflict(bad);
      return ok;
    })
    .finally(() => {
      SV.busy--;
    });
}
async function svSave() {
  const sg = svSig();
  SV.dirty = SV.soon = false;
  if (sg === SV.sig) {
    svMsg("Saved");
    return;
  }
  try {
    const ok = await svWrite(svPack(), false);
    if (ok) {
      SV.sig = sg;
      if (!SV.dirty) svMsg("Saved");
    }
  } catch (e) {
    svMsg("Couldn\u2019t save");
  }
}
function queueSave() {
  selSync();
  if (!loaded || SV.conf) return;
  clearTimeout(svT);
  SV.dirty = true;
  svMsg("Saving\u2026");
  svT = setTimeout(svSave, SV.soon ? 30 : 900);
}
function svFlush() {
  if (!loaded || SV.conf || !(SV.dirty || SV.busy)) return;
  clearTimeout(svT);
  const sg = svSig();
  SV.dirty = false;
  if (sg === SV.sig) {
    svMsg("Saved");
    return;
  }
  const other = lsGet("digibox.rev");
  if (!svOk(other) && other !== SV.odd) {
    svConflict(other);
    return;
  }
  lsSet("digibox.last", JSON.stringify({ on: [SV.rev, SV.sent], id: SVTAB + ":" + (SV.n + 1), d: snapLite() }));
  svWrite(svPack(), true)
    .then((ok) => {
      if (ok) {
        SV.sig = sg;
        if (!SV.dirty) svMsg("Saved");
      }
    })
    .catch(() => svMsg("Couldn\u2019t save"));
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) svFlush();
});
addEventListener("pagehide", svFlush);
addEventListener("storage", (e) => {
  if (e.key === "digibox.rev" && e.newValue && loaded && !svOk(e.newValue)) svConflict(e.newValue);
});
/* Reads the project and its revision together, then adds back settings from a save that was cut off. */
/* "digibox.last" means a closing page was still saving. Give that save up to 1.5 s to land before falling back to the small copy. */
async function svSettle() {
  try {
    for (let i = 0; i < 15; i++) {
      const l = JSON.parse(lsGet("digibox.last") || "null");
      if (!l || !l.id || (await dbGet("rev")) === l.id) return;
      await new Promise((r) => setTimeout(r, 100));
    }
  } catch (e) {}
}
async function svRead() {
  await svSettle();
  const db = await idb();
  const r = await new Promise((res, rej) => {
    const t = db.transaction("kv"),
      o = t.objectStore("kv"),
      r = { smp: {} };
    o.get("rev").onsuccess = (e) => {
      r.rev = e.target.result || null;
      o.get("project2").onsuccess = (e2) => {
        const n = e2.target.result;
        if (n && n.rev === r.rev) {
          r.d = n;
          n.sb.forEach((k) => {
            o.get("s:" + k).onsuccess = (x) => {
              r.smp[k] = x.target.result;
            };
          });
        } else
          o.get("project").onsuccess = (x) => {
            r.d = x.target.result;
            r.old = !!r.d;
          };
      };
    };
    t.oncomplete = () => res(r);
    t.onerror = t.onabort = () => rej(t.error);
  });
  let d = r.d,
    late = !!r.old,
    lost = 0;
  SVHAVE.clear();
  if (d && d.fmt === 2) {
    const ix = [];
    d.ub = [];
    d.sb.forEach((k, i) => {
      const x = r.smp[k];
      if (x) {
        ix[i] = d.ub.length;
        d.ub.push({ ...x, n: d.sn[i] || undefined, sid: k });
        SVHAVE.add(k);
      } else {
        ix[i] = -1;
        lost++;
      }
    });
    const m = (i) => (i < 0 ? -1 : ix[i]);
    d.bi = d.bi.map(m);
    for (const n in d.pbi)
      for (const t in d.pbi[n]) {
        const v = d.pbi[n][t],
          w = m(v);
        if (v >= 0 && w < 0) delete d.pbi[n][t];
        else d.pbi[n][t] = w;
      }
    d.pool = d.pool.map((x) => ({ ...x, u: m(x.u) }));
  }
  SV.rev = r.rev;
  try {
    const l = JSON.parse(lsGet("digibox.last") || "null");
    if (l && l.d && l.d.pats && l.on.includes(r.rev)) {
      d = { ...(d || { ub: [], bi: [], pbi: {}, pool: null }), ...l.d };
      late = true;
    }
  } catch (e) {}
  svAlign(r.rev);
  return { d, late, lost };
}
/* localStorage and the database can disagree at load: either a save was cut off, or another tab is saving right now. Look again shortly before deciding. */
function svAlign(rev) {
  const ls = lsGet("digibox.rev");
  if (ls === rev) return;
  if (ls == null) {
    lsSet("digibox.rev", rev);
    return;
  }
  SV.odd = ls;
  setTimeout(async () => {
    try {
      const now = await dbGet("rev");
      SV.odd = null;
      if (!svOk(now)) svConflict(now);
      else if (lsGet("digibox.rev") === ls) lsSet("digibox.rev", now || null);
    } catch (e) {}
  }, 1500);
}
$("tabload").onclick = async () => {
  try {
    if (S.playing) stop();
    const { d } = await svRead();
    if (!d || !d.pats) throw 0;
    restore(d);
    S.nq = null;
    S.ed = null;
    HS.u = [];
    HS.r = [];
    HS.cur = null;
    hbtn();
    SV.sig = svSig();
    SV.conf = false;
    SV.dirty = false;
    $("tabbar").hidden = true;
    S.msg = "Loaded the version from the other tab.";
    buildK();
    paint();
    if (S.mix) mixPaint();
  } catch (e) {
    $("tabt").textContent = "Couldn\u2019t load the other version. Try again.";
  }
};
$("tabkeep").onclick = () => {
  SV.rev = SV.seen;
  SV.sig = null;
  SV.conf = false;
  $("tabbar").hidden = true;
  S.msg = "Keeping this tab\u2019s version. The other tab will stop saving.";
  paint();
};
$("bpm").oninput = queueSave;
$("pname").oninput = queueSave;
let SNAP = null;
function memSnap() {
  mcLfSettle();
  pbStore();
  return {
    pb: Object.fromEntries(Object.entries(S.pb).map(([n, o]) => [n, { ...o }])),
    bpm: +$("bpm").value,
    G: { ...G },
    pat: S.pat,
    pats: JSON.parse(JSON.stringify(S.pats)),
    names: NAMES.slice(),
    cols: COL.slice(),
    song: S.song.map((x) => ({ ...x })),
    gon: !!S.gon,
    grep: !!S.grep,
    chain: S.chain ? S.chain.slice() : null,
    pm: pmNow(),
    pp: ppSer(),
    kn: { ...S.pkn },
    gA: { ...S.gA },
    gB: { ...S.gB },
    tr: S.tracks.map((t) => ({
      p: { ...t.p },
      scA: { ...t.scA },
      scB: { ...t.scB },
      sl: t.sl || 0,
      mg: t.mg | 0,
      mp: t.mp || "",
      nb: !!t.nb,
      mute: !!t.mute,
      solo: !!t.solo,
      base: t.base || null,
      buf: t.buf || null,
    })),
  };
}
function memRestore(d) {
  $("bpm").value = d.bpm;
  Object.assign(G, d.G);
  d.names.forEach((n, i) => (NAMES[i] = nmFix(n, i)));
  COL.forEach((_, i) => (COL[i] = (d.cols || ORC)[i] || ORC[i]));
  applyLook();
  sgLoad(d.song, d.gon, d.grep);
  S.chain = d.chain && d.chain.length > 1 ? d.chain.slice() : null;
  d.tr.forEach((x, i) => {
    const t = S.tracks[i];
    t.p = { ...DEF, ...x.p };
    t.scA = { ...(x.scA || {}) };
    t.scB = { ...(x.scB || {}) };
    t.sl = x.sl;
    t.mg = x.mg | 0;
    t.mp = x.mp || "";
    t.nb = !!x.nb;
    t.mute = x.mute;
    t.solo = x.solo;
    t.buf = x.buf;
    t.base = "base" in x ? x.base : x.buf;
  });
  S.pb = d.pb ? Object.fromEntries(Object.entries(d.pb).map(([n, o]) => [n, { ...o }])) : {};
  S.sc = null;
  S.gA = { ...(d.gA || {}) };
  S.gB = { ...(d.gB || {}) };
  xfUI();
  S.pats = JSON.parse(JSON.stringify(d.pats));
  S.pm = pmLoad(d.pm, d.tr);
  ppLoad(d.pp);
  S.pkn = { ...(d.kn || {}) };
  S.pat = d.pat;
  S.nq = null;
  applyPat(d.pat);
  S.lock = false;
  if (ctx) {
    fx();
    mkRev();
  }
  S.msg = "State recalled.";
}
const serBuf = (b) =>
    b
      ? {
          sr: b.sampleRate,
          n: BN.get(b) || undefined,
          ch: Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)),
        }
      : null,
  desBuf = (x) => {
    if (!x) return null;
    const b = new AudioBuffer({ length: x.ch[0].length, numberOfChannels: x.ch.length, sampleRate: x.sr });
    x.ch.forEach((c, k) => b.copyToChannel(c, k));
    if (x.n) BN.set(b, x.n);
    if (x.sid) SID.set(b, x.sid);
    return b;
  };
const fl = (id) => {
  const b = $(id);
  b.classList.remove("fbk");
  void b.offsetWidth;
  b.classList.add("fbk");
  clearTimeout(b._f);
  b._f = setTimeout(() => b.classList.remove("fbk"), 500);
};
$("ssave").onclick = () => {
  fl("ssave");
  SNAP = memSnap();
  $("srecall").disabled = false;
  S.msg = "State saved. Press Recall to return to it.";
  paint();
  dbSet(toDb(SNAP), "snapshot")
    .then(() => {
      S.msg = "State saved. It will still be here after a reload.";
      paint();
    })
    .catch(() => {
      S.msg = "State saved for this session only. Your browser wouldn’t store it.";
      paint();
    });
};
function toDb(s) {
  const P = packBufs(
    s.tr.map((x) => x.base || null),
    s.pb || {},
    s.tr.map((x) => ({ buf: x.buf })),
  );
  return {
    ...s,
    pb: null,
    tr: s.tr.map((x) => ({ ...x, base: null, buf: null })),
    ub: P.ub.map(serBuf),
    bi: P.bi,
    pbi: P.pbi,
    cu: P.pu.map((x) => x.u),
  };
}
function fromDb(d) {
  if (!d.ub)
    return {
      ...d,
      tr: d.tr.map((x) => {
        const b = desBuf(x.buf);
        return { ...x, buf: b, base: b };
      }),
    };
  const u = unpackBufs(d.ub, d.bi, d.pbi, []);
  return {
    ...d,
    pb: u.pb,
    tr: d.tr.map((x, i) => ({ ...x, base: u.bases[i], buf: d.cu[i] >= 0 ? u.U[d.cu[i]] : null })),
  };
}
function loadSnap() {
  dbGet("snapshot")
    .then((d) => {
      if (d && d.tr && d.pats && !SNAP) {
        SNAP = fromDb(d);
        $("srecall").disabled = false;
      }
    })
    .catch(() => {});
}
$("srecall").onclick = () => {
  if (!SNAP) return;
  fl("srecall");
  memRestore(SNAP);
  paint();
  if (S.mix && typeof mixPaint === "function") mixPaint();
  queueSave();
};
function newProj() {
  poolStop();
  S.rec = false;
  POOL = factoryPool();
  S.pb = {};
  S.pkn = {};
  S.tracks.forEach((t) => {
    t.base = null;
  });
  poolPaint();
  $("pname").value = "";
  S.pats = Array.from({ length: 16 }, blank);
  S.tracks.forEach((t, i) => {
    t.p = { ...DEF, ...PRE[i] };
    t.scA = {};
    t.scB = {};
    t.buf = null;
    t.sl = 0;
    t.mg = 0;
    t.mp = "";
    t.nb = false;
    t.mute = false;
    t.solo = false;
    NAMES[i] = ORIG[i];
    COL[i] = ORC[i];
  });
  applyLook();
  sgLoad([], false, true);
  S.chain = null;
  S.xf = 0;
  S.sc = null;
  S.gA = {};
  S.gB = {};
  mcLoad(null);
  PR.ev = [];
  PR.init = null;
  PR.go = false;
  PRO = {};
  xfUI();
  Object.assign(G, GD);
  $("bpm").value = 112;
  S.pm = pmLoad(null, []);
  ppLoad(null);
  S.psel = [];
  S.pat = 0;
  applyPat(0);
  if (ctx) {
    fx();
    mkRev();
  }
  recReset();
}
const b64 = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(s);
  },
  unb64 = (s) => {
    const r = atob(s),
      u = new Uint8Array(r.length);
    for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i);
    return u;
  };
const encCh = (c) => {
    const o = new Int16Array(c.length);
    for (let i = 0; i < c.length; i++) {
      const v = Math.max(-1, Math.min(1, c[i]));
      o[i] = v < 0 ? v * 32768 : v * 32767;
    }
    return b64(new Uint8Array(o.buffer));
  },
  decCh = (s) => {
    const u = unb64(s),
      i16 = new Int16Array(u.buffer, 0, u.length >> 1),
      o = new Float32Array(i16.length);
    for (let i = 0; i < o.length; i++) o[i] = i16[i] / (i16[i] < 0 ? 32768 : 32767);
    return o;
  };
function projFile() {
  const d = snap(),
    o = {
      digibox: 1,
      ...d,
      ub: d.ub.map((x) => ({ sr: x.sr, ch: x.ch.map(encCh) })),
      tr: d.tr.map((x) => ({ ...x, buf: x.buf ? { sr: x.buf.sr, ch: x.buf.ch.map(encCh) } : null })),
    };
  return {
    blob: new Blob([JSON.stringify(o)], { type: "application/json" }),
    fn:
      ($("pname")
        .value.replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 60) || "digibox-project") + ".json",
  };
}
$("psave").onclick = async () => {
  try {
    const { blob, fn } = projFile();
    let dl = null;
    try {
      dl = window.claude && (await claude.use("downloads"));
    } catch (_) {}
    let fh = null;
    if (!dl && window.showSaveFilePicker) {
      try {
        fh = await showSaveFilePicker({
          id: "digibox-projects",
          startIn: "documents",
          suggestedName: fn,
          types: [{ description: "Digibox project", accept: { "application/json": [".json"] } }],
        });
      } catch (e) {
        if (e && e.name === "AbortError") {
          S.msg = "Save cancelled.";
          paint();
          return;
        }
        fh = null;
      }
    }
    if (fh) {
      const w = await fh.createWritable();
      await w.write(blob);
      await w.close();
      S.msg = "Saved " + fh.name + ".";
    } else if (dl) {
      await dl.save({ filename: fn, data: blob });
      S.msg = "Project file saved.";
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fn;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 2000);
      S.msg = "Project file saved.";
    }
    paint();
  } catch (e) {
    S.msg =
      e && e.code === "declined"
        ? "Save cancelled."
        : e && e.code === "host_unavailable"
          ? "This app can’t save files. Open Digibox in a browser to save the project."
          : "Couldn’t save the project file.";
    paint();
  }
};
let SHF = null,
  SHT = 0;
$("pshare").onclick = async () => {
  const b = $("pshare");
  const done = () => {
    SHF = null;
    b.disabled = false;
    b.textContent = "Share";
  };
  try {
    if (!SHF) {
      b.disabled = true;
      b.textContent = "Preparing…";
      await new Promise((r) => setTimeout(r, 30));
      const { blob, fn } = projFile();
      SHF = new File([blob], fn, { type: "application/json" });
      b.disabled = false;
      b.textContent = "Share";
      clearTimeout(SHT);
      SHT = setTimeout(done, 90000);
    }
    const f = SHF;
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: f.name.replace(/\.json$/, ""), text: "Digibox project" });
        done();
        S.msg = "Shared “" + f.name + "”.";
      } catch (e) {
        if (e && e.name === "AbortError") {
          done();
          S.msg = "Share cancelled.";
        } else if (e && e.name === "NotAllowedError") {
          b.textContent = "Tap to send";
          S.msg = "Your project is ready. Tap Share again to send it.";
        } else throw e;
      }
    } else {
      let dl = null;
      try {
        dl = window.claude && (await claude.use("downloads"));
      } catch (_) {}
      if (dl) await dl.save({ filename: f.name, data: f });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f);
        a.download = f.name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 2000);
      }
      done();
      S.msg =
        "This browser can’t share files, so the project was saved as “" +
        f.name +
        "”. Send that file to anyone. They use Open file in Digibox.";
    }
    paint();
  } catch (e) {
    done();
    S.msg = "Couldn’t prepare the project to share.";
    paint();
  }
};
$("pload").onclick = () => $("pfile").click();
$("pfile").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!o.digibox || !o.pats || o.pats.length !== 16 || !o.tr || o.tr.length !== S.tracks.length) throw 0;
    o.tr = o.tr.map((x) => ({ ...x, buf: x.buf ? { sr: x.buf.sr, ch: x.buf.ch.map(decCh) } : null }));
    if (o.ub) o.ub = o.ub.map((x) => ({ sr: x.sr, ch: x.ch.map(decCh) }));
    else if (o.pool)
      o.pool = o.pool.map((x) => (x.buf ? { name: x.name, buf: { sr: x.buf.sr, ch: x.buf.ch.map(decCh) } } : x));
    restore(o);
    S.nq = null;
    S.ed = null;
    if (!o.name) {
      $("pname").value = f.name.replace(/\.json$/i, "");
    }
    S.msg = "Opened " + f.name + ".";
    paint();
    if (S.mix) mixPaint();
    queueSave();
  } catch (err) {
    S.msg = "That doesn’t look like a Digibox project file.";
    paint();
  }
};
let nw = 0;
$("newp").onclick = () => {
  if (!nw) {
    nw = 1;
    $("newp").textContent = "Clear all?";
    setTimeout(() => {
      nw = 0;
      $("newp").textContent = "New";
    }, 3000);
    return;
  }
  nw = 0;
  $("newp").textContent = "New";
  newProj();
  paint();
};
function loadSaved() {
  let late = false;
  svRead()
    .then((r) => {
      const d = r.d;
      if (d && d.v === 1 && d.pats && d.pats.length === 16) {
        if (!d.pool && !(d.ub && d.ub.length))
          ((d.pool = POOL.map((x) => ({ name: x.name, buf: serBuf(x.buf) }))), delete d.ub);
        restore(d);
        late = r.late;
        svMsg("Restored");
        if (r.lost)
          S.msg =
            r.lost +
            (r.lost === 1 ? " sample" : " samples") +
            " couldn\u2019t be read back from this browser\u2019s storage.";
      }
    })
    .catch(() => {
      svMsg("Saving unavailable");
    })
    .finally(() => {
      try {
        SV.sig = late ? null : svSig();
      } catch (e) {}
      loaded = true;
      paint();
    });
}
