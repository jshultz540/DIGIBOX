/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 13-sounds.js: The Sounds list: saved tracks. */
/* ---- Sounds: one track with all its settings, kept on this device ---- */
let SN = [],
  SNU = null,
  SNDT = 0;
async function sndStore() {
  try {
    await dbSet(
      SN.map((k) => ({ id: k.id, name: k.name, p: k.p, buf: serBuf(k.buf) })),
      "sounds",
    );
  } catch (e) {
    S.msg = "Couldn\u2019t store the sounds on this device.";
    paint();
  }
}
async function sndRestore() {
  try {
    const l = await dbGet("sounds");
    if (Array.isArray(l)) SN = l.map((k) => ({ id: k.id, name: k.name, p: k.p, buf: desBuf(k.buf) }));
  } catch (e) {}
  sndPaint();
}
const sndInfo = (k) => {
  const p = { ...DEF, ...k.p },
    m = (p.mach | 0) === 1 ? 0 : p.mach | 0,
    n = MNAME[m === 0 && p.kb > 0 ? 1 : m];
  return n + (k.buf ? " \u00b7 " + k.buf.duration.toFixed(2) + " s" : "");
};
function sndNew(nm) {
  nm = (nm || "Sound").slice(0, 24);
  let n = nm,
    j = 2;
  while (SN.some((k) => k.name === n)) n = nm.slice(0, 21) + " " + j++;
  return n;
}
function sndPaint() {
  const L = $("snlist");
  if (!L) return;
  const q = ($("sndq").value || "").trim().toLowerCase(),
    shown = SN.filter((k) => !q || k.name.toLowerCase().includes(q));
  L.innerHTML = "";
  if (!SN.length) L.innerHTML = '<div class="pe">No sounds yet. Pick a track, type a name and press Save sound.</div>';
  else if (!shown.length) L.innerHTML = '<div class="pe">No sound matches that filter.</div>';
  shown.forEach((k) => {
    const r = document.createElement("div");
    r.className = "pr";
    const n = document.createElement("span");
    n.className = "pn";
    n.textContent = k.name;
    n.title = "Tap to rename";
    n.style.cursor = "text";
    n.onclick = () => {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = k.name;
      inp.maxLength = 24;
      inp.className = "pn";
      inp.setAttribute("aria-label", "Rename sound");
      let done = false;
      const fin = (ok) => {
        if (done) return;
        done = true;
        const v = inp.value.trim().slice(0, 24);
        if (ok && v && v !== k.name) {
          k.name = v;
          sndStore();
        }
        sndPaint();
      };
      inp.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter") fin(true);
        else if (e.key === "Escape") fin(false);
      };
      inp.onblur = () => fin(true);
      n.replaceWith(inp);
      inp.focus();
      inp.select();
    };
    const d = document.createElement("span");
    d.className = "pd";
    d.textContent = sndInfo(k);
    const mb = (t, lab, fn) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = t;
      b.setAttribute("aria-label", lab + " " + k.name);
      b.onclick = fn;
      return b;
    };
    const del = mb("\u2715", "Delete", () => {
      if (SNDT !== k.id) {
        SNDT = k.id;
        del.textContent = "Sure?";
        setTimeout(() => {
          if (SNDT === k.id) {
            SNDT = 0;
            if (del.isConnected) del.textContent = "\u2715";
          }
        }, 3000);
        return;
      }
      SNDT = 0;
      SN = SN.filter((x) => x !== k);
      sndStore();
      sndPaint();
      S.msg = "Deleted the sound \u201c" + k.name + "\u201d.";
      paint();
    });
    const g = document.createElement("span");
    g.className = "sni";
    g.append(n, d);
    r.append(
      g,
      mb("\u25b6", "Play", () => sndPlay(k)),
      mb("Load", "Load", () => sndApply(k)),
      mb("Export", "Export", () => sndExport(k)),
      del,
    );
    L.appendChild(r);
  });
}
function sndPlay(k) {
  init();
  if (ctx.state === "suspended") ctx.resume();
  const t = S.tracks[S.sel],
    ob = t.buf;
  t.buf = k.buf;
  try {
    trig(S.sel, -1, ctx.currentTime + 0.01, 60 / $("bpm").value, { ...DEF, ...k.p });
  } catch (e) {
  } finally {
    t.buf = ob;
  }
}
function sndKeep(i, name) {
  const t = S.tracks[i];
  pbStore();
  const nm = sndNew(name || capOf(i) || NAMES[i]);
  SN.push({ id: newId(), name: nm, p: JSON.parse(JSON.stringify(t.p)), buf: t.buf || null });
  sndStore();
  sndPaint();
  S.msg =
    "Saved the sound \u201c" +
    nm +
    "\u201d from " +
    TN(i) +
    ". Open the Sounds bar to load it on any track, in any project on this device.";
  paint();
  return nm;
}
function sndSaveNow() {
  sndKeep(S.sel, $("sndnm").value.trim());
  $("sndnm").value = "";
}
$("tmsv").onclick = () => {
  if (TMI === null) return;
  sndKeep(TMI);
  fbk("tmsv", "Saved \u2713");
};
function sndApply(k) {
  init();
  const i = S.sel,
    t = S.tracks[i];
  pbStore();
  const pb = S.pb[S.pat] && S.pb[S.pat][i];
  SNU = { i, pat: S.pat, p: JSON.parse(JSON.stringify(t.p)), buf: t.buf, pb };
  for (const x of Object.keys(t.p)) delete t.p[x];
  Object.assign(t.p, JSON.parse(JSON.stringify({ ...DEF, ...k.p })));
  if ((t.p.mach | 0) === 1) {
    t.p.mach = 0;
    t.p.kb = 1;
  }
  delete t.p.wpm;
  t.buf = k.buf;
  t.sl = 0;
  if (!k.buf && t.base) (S.pb[S.pat] || (S.pb[S.pat] = {}))[i] = 0;
  if (ctx) fx();
  $("sndundo").hidden = false;
  S.msg =
    "Loaded the sound \u201c" + k.name + "\u201d on " + TN(i) + " in pattern " + PL[S.pat] + ". Steps are unchanged.";
  if (!S.playing) trig(i, -1, ctx.currentTime + 0.01, (60 / $("bpm").value / 4) * 2);
  S.dirty = 1;
  queueSave();
  buildK();
  syncMachine();
  renderWave();
  paint();
  if (typeof poolPaint === "function") poolPaint();
}
function sndUndo() {
  const u = SNU;
  if (!u) return;
  if (u.pat !== S.pat) {
    S.msg = "Go back to pattern " + PL[u.pat] + " to undo that load.";
    paint();
    return;
  }
  const t = S.tracks[u.i];
  for (const x of Object.keys(t.p)) delete t.p[x];
  Object.assign(t.p, u.p);
  const o = S.pb[u.pat] || (S.pb[u.pat] = {});
  if (u.pb === undefined) delete o[u.i];
  else o[u.i] = u.pb;
  pbEnter(S.pat);
  if (ctx) fx();
  SNU = null;
  $("sndundo").hidden = true;
  S.msg = "Put the previous sound back.";
  S.dirty = 1;
  queueSave();
  buildK();
  syncMachine();
  renderWave();
  paint();
  poolPaint();
}
async function sndExport(k) {
  try {
    const o = {
      digiboxsound: 1,
      name: k.name,
      p: k.p,
      buf: k.buf
        ? {
            sr: k.buf.sampleRate,
            n: BN.get(k.buf) || undefined,
            ch: Array.from({ length: k.buf.numberOfChannels }, (_, c) => encCh(k.buf.getChannelData(c))),
          }
        : null,
    };
    const fn =
        (k.name
          .replace(/[^\p{L}\p{N} ._-]/gu, "")
          .trim()
          .slice(0, 60) || "digibox-sound") + ".sound.json",
      r = await fileOut(new Blob([JSON.stringify(o)], { type: "application/json" }), fn, "digibox-sounds");
    S.msg =
      r === "cancel"
        ? "Export cancelled."
        : "Saved the sound as " + r + ". Use Import in the sound browser to add it on any project or device.";
  } catch (e) {
    S.msg = "Couldn\u2019t save the sound file.";
  }
  paint();
}
$("sndbtn").onclick = () => {
  const o = $("snds").hidden;
  $("snds").hidden = !o;
  $("sndbtn").setAttribute("aria-pressed", o);
  $("sndbtn").classList.toggle("on", o);
  if (o) {
    sndPaint();
    const t = S.tracks[S.sel];
    if (!$("sndnm").value) $("sndnm").placeholder = capOf(S.sel) || NAMES[S.sel] || "Sound name";
  }
};
$("sndsave").onclick = sndSaveNow;
$("sndnm").onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === "Enter") sndSaveNow();
};
$("sndq").oninput = sndPaint;
$("sndq").onkeydown = (e) => e.stopPropagation();
$("sndundo").onclick = sndUndo;
$("sndimp").onclick = () => $("sndfile").click();
$("sndfile").onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = "";
  let n = 0,
    bad = 0,
    last = "";
  for (const f of fs) {
    try {
      const o = JSON.parse(await f.text());
      if (!o.digiboxsound || !o.p || typeof o.p !== "object") throw 0;
      const b =
        o.buf && o.buf.ch && o.buf.ch.length ? desBuf({ sr: o.buf.sr, n: o.buf.n, ch: o.buf.ch.map(decCh) }) : null;
      const nm = sndNew(String(o.name || f.name.replace(/\.sound\.json$|\.json$/i, "") || "Sound"));
      SN.push({ id: newId(), name: nm, p: o.p, buf: b });
      n++;
      last = nm;
    } catch (err) {
      bad++;
    }
  }
  if (n) {
    sndStore();
    sndPaint();
    $("snds").hidden = false;
  }
  S.msg = n
    ? (n === 1 ? "Imported the sound \u201c" + last + "\u201d." : "Imported " + n + " sounds.") +
      (bad ? " " + bad + " file" + (bad === 1 ? " was" : "s were") + " not a Digibox sound." : "")
    : "That doesn\u2019t look like a Digibox sound file.";
  paint();
};
sndRestore();

$("kitbtn").onclick = () => {
  const o = $("kits").hidden;
  $("kits").hidden = !o;
  $("kitbtn").setAttribute("aria-pressed", o);
  $("kitbtn").classList.toggle("on", o);
  if (o) {
    kitOpts();
  }
};
{
  const K = "digibox.lib",
    sv = () => {
      try {
        localStorage.setItem(
          K,
          JSON.stringify({ pool: !$("pool").hidden, kits: !$("kits").hidden, snds: !$("snds").hidden }),
        );
      } catch (e) {}
    };
  ["poolbtn", "kitbtn", "sndbtn"].forEach((id) => $(id).addEventListener("click", () => setTimeout(sv, 0)));
  try {
    const o = JSON.parse(localStorage.getItem(K) || "{}");
    if (o.pool) $("poolbtn").click();
    if (o.kits) $("kitbtn").click();
    if (o.snds) $("sndbtn").click();
  } catch (e) {}
}
