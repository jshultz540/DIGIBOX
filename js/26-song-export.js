/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 26-song-export.js: Song page, stems and mix export. */
function sgLoad(sg, on, rep) {
  S.song = (sg || []).map((x) => ({
    pat: Math.max(0, Math.min(15, +x.pat || 0)),
    loops: Math.max(1, Math.min(99, +x.loops || 1)),
  }));
  S.gon = !!on;
  S.grep = rep !== false;
  if ($("sglist")) sgBuild();
}
function sgBuild() {
  try {
    prUI();
  } catch (_) {}
  const L = $("sglist");
  L.innerHTML = "";
  S.song.forEach((e, i) => {
    const d = document.createElement("div");
    d.className = "sgr";
    d.dataset.i = i;
    d.innerHTML =
      '<span class="sgn">' +
      (i + 1) +
      '</span><select class="sgp" aria-label="Pattern">' +
      [...PL]
        .map((c, k) => '<option value="' + k + '"' + (k === e.pat ? " selected" : "") + ">Pattern " + c + "</option>")
        .join("") +
      '</select><span class="lp"><span class="hint" style="margin:0">Loops</span><button class="btn lm" aria-label="Fewer loops">−</button><output>' +
      e.loops +
      '</output><button class="btn lpl" aria-label="More loops">+</button></span><span class="sgt"></span><button class="btn up" aria-label="Move up">↑</button><button class="btn dn" aria-label="Move down">↓</button><button class="btn rm" aria-label="Remove">✕</button>';
    L.appendChild(d);
  });
  $("sgon").classList.toggle("on", !!S.gon);
  $("songbtn").classList.toggle("sgact", !!(S.gon && S.song.length));
  $("songbtn").style.setProperty("--sgc", COL[S.sel]);
  $("sgon").setAttribute("aria-pressed", !!S.gon);
  $("sgrep").classList.toggle("on", !!S.grep);
  $("sgrep").setAttribute("aria-pressed", !!S.grep);
  $("sgh").textContent = S.song.length
    ? S.gon
      ? "Song mode is on. Play runs each pattern for its loops in order" +
        (S.grep ? " and starts over at the end." : " and stops at the end.")
      : "Turn on Song mode, then press Play."
    : "Add patterns to build a song. Each one plays for the number of loops you choose, then the next one starts.";
  SG.key = "";
  sgCur();
  xsrcPaint();
}
function xsrcPaint() {
  const s = $("xsrc"),
    cur = s.value,
    o = [];
  if (S.song.length) o.push(["song", "Song (" + S.song.length + " step" + (S.song.length > 1 ? "s" : "") + ")"]);
  if (S.chain) o.push(["chain", "Pattern chain " + S.chain.map((i) => PL[i]).join(" → ")]);
  o.push(["pat", "Current pattern " + PL[S.pat]]);
  const now = [...s.options].map((x) => x.value + "|" + x.text).join(),
    nw = o.map((x) => x.join("|")).join();
  if (now === nw) return;
  s.innerHTML = "";
  o.forEach(([v, t]) => s.add(new Option(t, v)));
  const pref = o.find((x) => x[0] === cur) ? cur : S.gon && S.song.length ? "song" : o[0][0];
  s.value = pref;
  $("xloops").value = pref === "pat" ? 4 : 1;
}
$("xsrc").onchange = () => {
  $("xloops").value = $("xsrc").value === "pat" ? 4 : 1;
};
const CRCT = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u) {
  let c = 0xffffffff;
  for (let i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipBlob(files) {
  const enc = new TextEncoder(),
    parts = [],
    cd = [];
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name),
      crc = crc32(f.data),
      sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, sz, true);
    lh.setUint32(22, sz, true);
    lh.setUint16(26, nm.length, true);
    lh.setUint16(28, 0, true);
    parts.push(lh, nm, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true);
    ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, sz, true);
    ch.setUint32(24, sz, true);
    ch.setUint16(28, nm.length, true);
    ch.setUint32(42, off, true);
    cd.push(ch, nm);
    off += 30 + nm.length + sz;
  }
  let cs = 0;
  cd.forEach((x) => (cs += x.byteLength || x.length));
  const ed = new DataView(new ArrayBuffer(22));
  ed.setUint32(0, 0x06054b50, true);
  ed.setUint16(8, files.length, true);
  ed.setUint16(10, files.length, true);
  ed.setUint32(12, cs, true);
  ed.setUint32(16, off, true);
  return new Blob([...parts, ...cd, ed], { type: "application/zip" });
}
function wavBytes(b, bits) {
  const n = b.length,
    ch = 2,
    by = bits === 32 ? 4 : 3,
    dl = n * ch * by,
    hl = bits === 32 ? 58 : 44,
    u = new Uint8Array(hl + dl),
    v = new DataView(u.buffer),
    w = (o, s) => {
      for (let i = 0; i < s.length; i++) u[o + i] = s.charCodeAt(i);
    };
  w(0, "RIFF");
  v.setUint32(4, hl - 8 + dl, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, bits === 32 ? 3 : 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, b.sampleRate, true);
  v.setUint32(28, b.sampleRate * ch * by, true);
  v.setUint16(32, ch * by, true);
  v.setUint16(34, bits, true);
  let p = 36;
  if (bits === 32) {
    w(36, "fact");
    v.setUint32(40, 4, true);
    v.setUint32(44, n, true);
    p = 48;
  }
  w(p, "data");
  v.setUint32(p + 4, dl, true);
  p += 8;
  const L = b.getChannelData(0),
    R = b.numberOfChannels > 1 ? b.getChannelData(1) : L;
  for (let i = 0; i < n; i++) {
    if (bits === 32) {
      v.setFloat32(p, L[i], true);
      v.setFloat32(p + 4, R[i], true);
      p += 8;
    } else {
      for (const s of [L[i], R[i]]) {
        const x = Math.round(Math.max(-1, Math.min(1, s)) * 8388607);
        v.setUint8(p, x & 255);
        v.setUint8(p + 1, (x >> 8) & 255);
        v.setUint8(p + 2, (x >> 16) & 255);
        p += 3;
      }
    }
  }
  return u;
}
async function buildStems(opt, prog) {
  const T = prTake(opt);
  PRT = T;
  const sv = prEnterG(T);
  try {
    return await buildStems0(opt, prog);
  } finally {
    PRT = null;
    prLeaveG(sv);
  }
}
async function buildMaster(opt, prog) {
  const T = prTake(opt);
  PRT = T;
  const sv = prEnterG(T);
  try {
    return await buildMaster0(opt, prog);
  } finally {
    PRT = null;
    prLeaveG(sv);
  }
}
function xCycles(src, N) {
  const out = [];
  if (src === "song") {
    for (let k = 0; k < N; k++)
      S.song.forEach((e) => {
        for (let l = 0; l < e.loops; l++) out.push(e.pat);
      });
  } else if (src === "chain" && S.chain) {
    for (let k = 0; k < N; k++) S.chain.forEach((p) => out.push(p));
  } else {
    for (let k = 0; k < N; k++) out.push(S.pat);
  }
  return out;
}
function xSched(ti, cycles, sd) {
  const tr = S.tracks[ti],
    saved = S.tracks.map((t) => t.steps),
    sbuf = tr.buf,
    pbk = tr.p,
    xk = S.xf,
    T = PRT;
  let n = 0,
    start = 0,
    loop = 0,
    ix = 0,
    pm = null,
    sol = null,
    ov = null,
    xf = 0,
    pb0 = 0,
    cp = 0,
    fl = false;
  const RL = {};
  const rst = () => {
    ix = 0;
    fl = false;
    pm = T.init && T.init.pm ? T.init.pm.map((a) => a.slice()) : S.pm.map((a) => a.slice());
    sol = S.tracks.map((t, i) => (T.init && T.init.m[i] ? !!T.init.m[i][1] : !!t.solo));
    ov = {};
    xf = T.init ? T.init.x : S.xf || 0;
    pb0 = start;
  };
  if (T) rst();
  try {
    for (const pat of cycles) {
      const arr = S.pats[pat],
        cyc = Math.max(...arr.map((a) => a.length));
      if (T && cp > 0 && cp % T.cpp === 0) rst();
      cp++;
      tr.steps = arr[ti];
      tr.buf = effBuf(ti, pat);
      if (S.pp[pat] && S.pp[pat][ti]) tr.p = { ...DEF, ...S.pp[pat][ti] };
      const muted = !T && !!(S.pm[pat] && S.pm[pat][ti]);
      if (!muted)
        for (let s = 0; s < cyc; s++) {
          if (T) {
            const a = start + s - pb0;
            while (ix < T.ev.length && T.ev[ix].t < a + 0.5) {
              const e = T.ev[ix++];
              if (e.k === "m") {
                const q = pm[pat] || (pm[pat] = S.tracks.map(() => false));
                q[e.i] = e.v;
              } else if (e.k === "s") sol[e.i] = e.v;
              else if (e.k === "p") {
                const o = ov[e.pat] || (ov[e.pat] = {});
                (o[e.i] || (o[e.i] = {}))[e.key] = e.v;
              } else if (e.k === "x") xf = e.v;
              else if (e.k === "f") fl = e.v;
            }
            const mu = !!(pm[pat] && pm[pat][ti]);
            if (mu || (sol.some(Boolean) && !sol[ti])) {
              RL[ti] = null;
              continue;
            }
            PRX = { [ti]: (ov[pat] && ov[pat][ti]) || null };
            S.xf = xf;
          }
          const L = tr.steps.length,
            sq = G.tind ? start + s : s,
            j = stepIx(tr, sq),
            st = tr.steps[j],
            lp = G.tind ? Math.floor(sq / L) : loop * Math.ceil(cyc / L) + Math.floor(s / L);
          if (st.on && ok(st.cond, lp, fl)) {
            const so = s % 2 ? ((tr.p.tswg > 0 ? tr.p.tsa : SWR[G.swing | 0]) / 100 - 0.5) * 2 * sd : 0,
              t = Math.max(0, (start + s) * sd + so + (st.lk.mt || 0) * sd);
            fireStep(ti, j, t, sd, RL, (start + s + 1) * sd, pat);
            n++;
          } else rollOn(ti, sd, RL, (start + s + 1) * sd, pat, true);
        }
      if (muted) {
        const r = tr.lastVo;
        if (r && r.lp && r.lv && r.end > start * sd) fadeV(r, start * sd, Math.max(0.006, Math.min(r.ar || 0, 0.5)));
      }
      start += cyc;
      loop++;
    }
    {
      const r = tr.lastVo;
      if (r && r.lp && r.lv && r.end > start * sd) fadeV(r, start * sd, Math.max(0.006, Math.min(r.ar || 0, 0.5)));
    }
  } finally {
    S.tracks.forEach((t, k) => (t.steps = saved[k]));
    tr.buf = sbuf;
    tr.p = pbk;
    S.xf = xk;
    PRX = null;
  }
  return n;
}
function xHas(ti, cycles) {
  if (PRT) return cycles.some((pat) => S.pats[pat][ti].some((s) => s.on));
  return cycles.some((pat) => !(S.pm[pat] && S.pm[pat][ti]) && S.pats[pat][ti].some((s) => s.on));
}
async function buildStems0(opt, prog) {
  init();
  pmNow();
  pbStore();
  ppNow();
  const sr = 44100,
    sd = 60 / $("bpm").value / 4,
    cycles = xCycles(opt.src, opt.loops);
  if (!cycles.length) throw new Error("Nothing to export.");
  let steps = 0;
  cycles.forEach((p) => (steps += Math.max(...S.pats[p].map((a) => a.length))));
  const dur = steps * sd + opt.tail,
    tracks = S.tracks.map((_, i) => i).filter((i) => xHas(i, cycles));
  if (!tracks.length) throw new Error("No tracks have any steps to export.");
  const mb = (tracks.length * dur * sr * 2 * (opt.bits === 32 ? 4 : 3)) / 1048576;
  if (mb > 1500)
    throw new Error("That export would be about " + Math.round(mb) + " MB. Try fewer loops or a shorter song.");
  const ir = revBuf(sr);
  const files = [],
    used = new Set();
  for (let k = 0; k < tracks.length; k++) {
    const ti = tracks[k];
    prog && prog(k, tracks.length, TN(ti));
    const off = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
    if (off.audioWorklet && WURL) {
      try {
        await off.audioWorklet.addModule(WURL);
        off.wk = 1;
      } catch (e) {}
    }
    const sv = [ctx, master, noise, dly, dfb, dtn, rev, cho, clf];
    try {
      ctx = off;
      master = off.createGain();
      master.gain.value = 0.8;
      master.connect(off.destination);
      noise = off.createBuffer(1, sr, sr);
      const nd = noise.getChannelData(0);
      for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
      dly = off.createDelay(2);
      dfb = off.createGain();
      dtn = off.createBiquadFilter();
      dtn.type = "lowpass";
      dlH(ctx);
      dly.connect(dtn);
      dtn.connect(dtn.h);
      dtn.h.connect(dfb);
      dfb.connect(dly);
      dtn.h.connect(rg("d"));
      dly.delayTime.value = dlyT(sd);
      dfb.gain.value = G.dfb;
      dtn.frequency.value = 400 * Math.pow(20, G.dtone);
      dtn.h.frequency.value = 20 * Math.pow(100, G.dlc || 0);
      rev = off.createConvolver();
      rev.buffer = ir;
      const rr = off.createGain();
      rr.gain.value = 0.8;
      rev.connect(rr);
      rr.connect(rg("r"));
      mkChorus();
      clf.forEach((c) => {
        c.l.frequency.value = (0.2 + G.crate * G.crate * 5) * c.m;
        c.g.gain.value = 0.0005 + G.cdep * 0.005;
      });
      S.tracks[ti].lastVo = null;
      S.tracks[ti].lastVoc = null;
      xSched(ti, cycles, sd);
    } finally {
      [ctx, master, noise, dly, dfb, dtn, rev, cho, clf] = sv;
    }
    const buf = await off.startRendering();
    let nm = ((ti + 1 < 10 ? "0" : "") + (ti + 1) + " " + (NAMES[ti] === ORIG[ti] ? capOf(ti) : NAMES[ti]))
      .replace(/[^\p{L}\p{N} ._-]/gu, "")
      .trim();
    while (used.has(nm)) nm += "_";
    used.add(nm);
    files.push({ name: nm + ".wav", data: wavBytes(buf, opt.bits) });
  }
  prog && prog(tracks.length, tracks.length, "");
  return zipBlob(files);
}
async function buildMaster0(opt, prog) {
  init();
  pmNow();
  pbStore();
  ppNow();
  const sr = 44100,
    sd = 60 / $("bpm").value / 4,
    cycles = xCycles(opt.src, opt.loops);
  if (!cycles.length) throw new Error("Nothing to export.");
  let steps = 0;
  cycles.forEach((p) => (steps += Math.max(...S.pats[p].map((a) => a.length))));
  const dur = steps * sd + opt.tail,
    tracks = S.tracks.map((_, i) => i).filter((i) => xHas(i, cycles));
  if (!tracks.length) throw new Error("No tracks have any steps to export.");
  const mb = (dur * sr * 2 * (opt.bits === 32 ? 4 : 3)) / 1048576;
  if (mb > 1500)
    throw new Error("That export would be about " + Math.round(mb) + " MB. Try fewer loops or a shorter song.");
  const ir = revBuf(sr);
  const off = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
  if (off.audioWorklet && WURL) {
    try {
      await off.audioWorklet.addModule(WURL);
      off.wk = 1;
    } catch (e) {}
  }
  const sv = [ctx, master, noise, dly, dfb, dtn, rev, cho, clf, MD, MF, MCP, MMK, MW, MVOL, ME, SCB, SCN, LFN, TP];
  try {
    ctx = off;
    SCB = null;
    SCN = null;
    LFN = null;
    master = off.createGain();
    master.gain.value = 0.8;
    MD = off.createGain();
    MF = off.createBiquadFilter();
    ME = [0, 1, 2, 3].map(() => off.createBiquadFilter());
    MCP = off.createDynamicsCompressor();
    MCP.knee.value = 30;
    MMK = off.createGain();
    MVOL = off.createGain();
    const sp = off.createChannelSplitter(2),
      mg = off.createChannelMerger(2),
      lim = off.createDynamicsCompressor();
    lim.threshold.value = -1;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.08;
    MW = { ll: off.createGain(), lr: off.createGain(), rl: off.createGain(), rr: off.createGain() };
    master.connect(MD);
    mdH(ctx, MF);
    mfH(ctx);
    MF.connect(MF.h);
    MF.h.connect(ME[0]);
    ME[0].connect(ME[1]);
    ME[1].connect(ME[2]);
    ME[2].connect(ME[3]);
    mkTape();
    MCP.connect(MMK);
    MMK.connect(sp);
    sp.connect(MW.ll, 0);
    sp.connect(MW.lr, 0);
    sp.connect(MW.rl, 1);
    sp.connect(MW.rr, 1);
    MW.ll.connect(mg, 0, 0);
    MW.rl.connect(mg, 0, 0);
    MW.rr.connect(mg, 0, 1);
    MW.lr.connect(mg, 0, 1);
    mg.connect(lim);
    lim.connect(MVOL);
    MVOL.connect(off.destination);
    scEns();
    mfx(true);
    noise = off.createBuffer(1, sr, sr);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
    dly = off.createDelay(2);
    dfb = off.createGain();
    dtn = off.createBiquadFilter();
    dtn.type = "lowpass";
    dlH(ctx);
    dly.connect(dtn);
    dtn.connect(dtn.h);
    dtn.h.connect(dfb);
    dfb.connect(dly);
    dtn.h.connect(rg("d"));
    dly.delayTime.value = dlyT(sd);
    dfb.gain.value = G.dfb;
    dtn.frequency.value = 400 * Math.pow(20, G.dtone);
    dtn.h.frequency.value = 20 * Math.pow(100, G.dlc || 0);
    rev = off.createConvolver();
    rev.buffer = ir;
    const rr = off.createGain();
    rr.gain.value = 0.8;
    rev.connect(rr);
    rr.connect(rg("r"));
    mkChorus();
    clf.forEach((c) => {
      c.l.frequency.value = (0.2 + G.crate * G.crate * 5) * c.m;
      c.g.gain.value = 0.0005 + G.cdep * 0.005;
    });
    tracks.forEach((ti, k) => {
      prog && prog("Scheduling " + TN(ti));
      S.tracks[ti].lastVo = null;
      S.tracks[ti].lastVoc = null;
      xSched(ti, cycles, sd);
    });
    prSched(off, cycles, sd, sr);
  } finally {
    [ctx, master, noise, dly, dfb, dtn, rev, cho, clf, MD, MF, MCP, MMK, MW, MVOL, ME, SCB, SCN, LFN, TP] = sv;
  }
  prog && prog("Rendering the mix…");
  const buf = await off.startRendering();
  prog && prog("Packing…");
  return new Blob([wavBytes(buf, opt.bits)], { type: "audio/wav" });
}
async function saveBlob(blob, fn) {
  let dl = null;
  try {
    dl = window.claude && (await claude.use("downloads"));
  } catch (_) {}
  if (dl) {
    await dl.save({ filename: fn, data: blob });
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
  }
}
$("xgo").onclick = async () => {
  const b = $("xgo"),
    st = $("xst");
  if (b.disabled) return;
  b.disabled = true;
  try {
    const blob = await buildStems(
      {
        src: $("xsrc").value,
        loops: Math.max(1, Math.min(32, +$("xloops").value || 1)),
        tail: +$("xtail").value,
        bits: +$("xfmt").value,
      },
      (k, n, nm) => {
        st.textContent = k < n ? "Rendering " + (k + 1) + " of " + n + ": " + nm : "Packing…";
      },
    );
    const fn =
      ($("pname")
        .value.replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 50) || "digibox") + " stems.zip";
    await saveBlob(blob, fn);
    st.textContent = "Saved " + fn + " (" + (blob.size / 1048576).toFixed(1) + " MB).";
  } catch (e) {
    st.textContent = "Export failed: " + ((e && e.message) || e);
  } finally {
    b.disabled = false;
  }
};
$("xmix").onclick = async () => {
  const b = $("xmix"),
    st = $("xst");
  if (b.disabled) return;
  b.disabled = true;
  $("xgo").disabled = true;
  try {
    const blob = await buildMaster(
      {
        src: $("xsrc").value,
        loops: Math.max(1, Math.min(32, +$("xloops").value || 1)),
        tail: +$("xtail").value,
        bits: +$("xfmt").value,
      },
      (t) => {
        st.textContent = t;
      },
    );
    const fn =
      ($("pname")
        .value.replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 50) || "digibox") + " mix.wav";
    await saveBlob(blob, fn);
    st.textContent = "Saved " + fn + " (" + (blob.size / 1048576).toFixed(1) + " MB).";
  } catch (e) {
    st.textContent = "Export failed: " + ((e && e.message) || e);
  } finally {
    b.disabled = false;
    $("xgo").disabled = false;
    try {
      fx();
    } catch (_) {}
  }
};
function sgCur() {
  const act = S.playing && S.gon && S.song.length,
    key = (S.playing ? 1 : 0) + "|" + S.pat + "|" + (act ? SG.i + ":" + SG.n : "-");
  if (key === SG.key) return;
  SG.key = key;
  {
    const n = $("sgnow");
    n.classList.toggle("idle", !S.playing);
    n.innerHTML =
      '<span class="pb">' +
      PL[S.pat] +
      "</span><span>" +
      (S.playing ? "Playing pattern " + PL[S.pat] : "Stopped. Pattern " + PL[S.pat] + " is selected.") +
      "<small>" +
      (act
        ? "Song step " + (SG.i + 1) + " of " + S.song.length + ", loop " + (SG.n + 1) + " of " + S.song[SG.i].loops
        : S.playing && S.gon
          ? "Song is empty"
          : S.playing
            ? "Song mode is off"
            : "") +
      "</small></span>";
  }
  [...$("sglist").children].forEach((d, i) => {
    const c = act && i === SG.i;
    d.classList.toggle("cur", !!c);
    d.querySelector(".sgt").textContent = c ? SG.n + 1 + "/" + S.song[i].loops : "";
  });
}
function sgChange() {
  queueSave();
  sgBuild();
  paint();
}
$("sgadd").onclick = () => {
  S.song.push({ pat: S.song.length ? S.song[S.song.length - 1].pat : S.pat, loops: 2 });
  sgChange();
};
$("sgclr").onclick = () => {
  S.song = [];
  sgChange();
};
$("prod").onclick = () => {
  if (PR.od) {
    prFinish();
    return;
  }
  if (PR.on || PR.arm) {
    S.msg = "Stop the recording first.";
    paint();
    return;
  }
  if (!S.song.length) {
    S.msg = "Overdub needs a Song. Record a performance first, or add patterns to the Song list.";
    paint();
    return;
  }
  PR.od = 1;
  PR.rep = true;
  S.gon = true;
  S.chain = null;
  S.msg = S.playing
    ? "Overdub armed. It starts when the song restarts from the top (Repeat must be on)."
    : "Overdub armed. Play starts the song from the top.";
  prUI();
  if (!S.playing) start();
  sgBuild();
  paint();
};
$("prrec").onclick = () => {
  if (PR.od) {
    S.msg = "Stop the overdub first.";
    paint();
    return;
  }
  if (PR.on || PR.arm) {
    prFinish();
    return;
  }
  PR.pre = prSnap();
  PR.arm = true;
  PR.gon = S.gon;
  S.gon = false;
  S.msg =
    "Song record armed. It starts at the next pattern start. Change patterns, mutes and knobs as you like, then press Stop recording.";
  prUI();
  if (!S.playing) start();
  paint();
};
$("prun").onclick = prUndo;
$("prre").onclick = prRedo;
$("prrep").onclick = () => {
  PR.rep = !PR.rep;
  if (!PR.rep) {
    PR.go = false;
    PRO = {};
  }
  prUI();
  queueSave();
};
$("prclr").onclick = () => {
  if (PR.on || PR.arm || PR.od) return;
  if (PR.ev.length) prPushU(prSnap());
  PR.ev = [];
  PR.init = null;
  PR.go = false;
  PRO = {};
  S.msg = "Cleared the recorded take.";
  prUI();
  queueSave();
  paint();
};
$("sgon").onclick = () => {
  S.gon = !S.gon;
  if (S.gon) S.chain = null;
  sgChange();
};
$("sgrep").onclick = () => {
  S.grep = !S.grep;
  sgChange();
};
$("sglist").addEventListener("change", (e) => {
  const d = e.target.closest(".sgr");
  if (d && e.target.classList.contains("sgp")) {
    S.song[+d.dataset.i].pat = +e.target.value;
    queueSave();
    paint();
  }
});
$("sglist").addEventListener("click", (e) => {
  const d = e.target.closest(".sgr"),
    b = e.target.closest("button");
  if (!d || !b) return;
  const i = +d.dataset.i,
    s = S.song;
  if (b.classList.contains("lm")) s[i].loops = Math.max(1, s[i].loops - 1);
  else if (b.classList.contains("lpl")) s[i].loops = Math.min(99, s[i].loops + 1);
  else if (b.classList.contains("up") && i > 0) [s[i - 1], s[i]] = [s[i], s[i - 1]];
  else if (b.classList.contains("dn") && i < s.length - 1) [s[i + 1], s[i]] = [s[i], s[i + 1]];
  else if (b.classList.contains("rm")) s.splice(i, 1);
  else return;
  sgChange();
});
function sqCur() {
  if (!S.sv || !SQ.cells.length) return;
  SQ.cur.forEach((b) => b.classList.remove("cur"));
  SQ.cur = [];
  if (!S.playing || S.step == null) return;
  S.tracks.forEach((t, i) => {
    const b = SQ.cells[i][stepIx(t, G.tind ? S.sab : S.step)];
    if (b) {
      b.classList.add("cur");
      SQ.cur.push(b);
    }
  });
}
(function () {
  const g = $("sqgrid");
  const set = (b, m) => {
    const t = +b.dataset.t,
      j = +b.dataset.j,
      s = S.tracks[t].steps[j];
    if (!s) return;
    s.on = !!m;
    if (!m) {
      s.lk = {};
      s.cond = "always";
    } else lvApply(s);
    b.classList.toggle("on", !!m);
    b.classList.remove("lk");
  };
  const lenAt = (t, x) => {
    const row = SQ.cells[t];
    let j = 0;
    for (let k = 0; k < row.length; k++) {
      if (row[k].getBoundingClientRect().left <= x) j = k;
      else break;
    }
    return j + 1;
  };
  const lenApply = (t, n) => {
    const G2 = S.msel && S.msel.length > 1 && S.msel.includes(t) ? S.msel : [t];
    let ch = 0;
    G2.forEach((i) => {
      const a = S.tracks[i].steps;
      if (a.length !== n) {
        setLen(a, n);
        ch = 1;
      }
    });
    if (!ch) return;
    S.dirty = 1;
    SQ.lmd = 1;
    sqPaint();
  };
  g.addEventListener("click", (e) => {
    const q = e.target.closest(".sdr");
    if (!q) return;
    const t = +q.dataset.t,
      p = S.tracks[t].p;
    p.sdir = ((p.sdir | 0) + 1) % 3;
    S.dirty = 1;
    queueSave();
    paint();
  });
  g.addEventListener("pointerdown", (e) => {
    if (S.sqlm) {
      const c = e.target.closest(".sc,.sl");
      if (!c) return;
      const t = +c.dataset.t;
      e.preventDefault();
      if (c.classList.contains("sl") && (e.shiftKey || e.ctrlKey || e.metaKey)) {
        msToggle(t);
        return;
      }
      SQ.ld = { t };
      if (S.sel !== t) {
        S.sel = t;
        S.ed = null;
        S.msg = "";
      }
      if (c.classList.contains("sc")) lenApply(t, lenAt(t, e.clientX));
      return;
    }
    const l = e.target.closest(".sl");
    if (l) {
      const li = +l.dataset.t;
      if (e.pointerType === "mouse") {
        if (e.button === 0) {
          if (e.shiftKey || e.ctrlKey || e.metaKey) msToggle(li);
          else labAct(li);
        }
        return;
      }
      SQ.lp = {
        i: li,
        x: e.clientX,
        y: e.clientY,
        t: setTimeout(() => {
          if (SQ.lp) {
            SQ.lp.fired = 1;
            openTM(li, SQ.lp.x, SQ.lp.y);
          }
        }, 500),
      };
      return;
    }
    const b = e.target.closest(".sc");
    if (!b) return;
    if (e.pointerType !== "mouse") {
      SQ.lp2 = {
        b,
        x: e.clientX,
        y: e.clientY,
        t: setTimeout(() => {
          if (SQ.lp2) {
            SQ.lp2.fired = 1;
            openNM(+b.dataset.t, +b.dataset.j, SQ.lp2.x, SQ.lp2.y);
          }
        }, 500),
      };
      return;
    }
    if (e.button !== 0) return;
    cellDown(b, true, e.shiftKey || e.ctrlKey || e.metaKey);
  });
  const cellDown = (b, mouse, pick) => {
    const t = +b.dataset.t,
      s = S.tracks[t].steps[+b.dataset.j];
    if (!s) return;
    if (pick || S.sl) {
      const want = !selHas(t, +b.dataset.j);
      selTap(t, +b.dataset.j, want);
      SQ.pick = mouse ? { want } : null;
      paint();
      return;
    }
    if (selClear()) {
      S.msg = "";
      SQ.dirty = 1;
    }
    const m = s.on ? 0 : 1;
    set(b, m);
    if (S.sel !== t) {
      S.sel = t;
      S.ed = null;
      S.msg = "";
    }
    SQ.drag = mouse ? { m, t } : null;
    SQ.dirty = 1;
    if (!SQ.drag) {
      SQ.dirty = 0;
      queueSave();
      paint();
    }
  };
  g.addEventListener("contextmenu", (e) => {
    const b = e.target.closest(".sc");
    if (b) {
      e.preventDefault();
      openNM(+b.dataset.t, +b.dataset.j, e.clientX, e.clientY);
    }
  });
  addEventListener("pointerup", () => {
    const p = SQ.lp2;
    if (!p) return;
    SQ.lp2 = null;
    clearTimeout(p.t);
    if (!p.fired) cellDown(p.b, false);
    else {
      LPK = true;
      setTimeout(() => (LPK = false), 60);
    }
  });
  addEventListener("pointermove", (e) => {
    const p = SQ.lp2;
    if (p && !p.fired && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) {
      clearTimeout(p.t);
      SQ.lp2 = null;
    }
  });
  addEventListener("pointermove", (e) => {
    if (SQ.ld) {
      e.preventDefault();
      lenApply(SQ.ld.t, lenAt(SQ.ld.t, e.clientX));
    }
  });
  addEventListener("pointerup", () => {
    if (SQ.ld) {
      SQ.ld = null;
      if (SQ.lmd) {
        SQ.lmd = 0;
        queueSave();
      }
      paint();
    }
  });
  /* Shift-drag: sweep over steps, on any track, to select or unselect them */
  g.addEventListener("pointermove", (e) => {
    if (!SQ.pick) return;
    const el = document.elementFromPoint(e.clientX, e.clientY),
      b = el && el.closest && el.closest("#sqgrid .sc");
    if (!b || selHas(+b.dataset.t, +b.dataset.j) === SQ.pick.want) return;
    selTap(+b.dataset.t, +b.dataset.j, SQ.pick.want);
    sqPaint();
  });
  ["pointerup", "pointercancel"].forEach((n) => addEventListener(n, () => (SQ.pick = null)));
  g.addEventListener("pointermove", (e) => {
    if (!SQ.drag) return;
    const b = document.elementFromPoint(e.clientX, e.clientY);
    if (b && b.classList && b.classList.contains("sc") && +b.dataset.t === SQ.drag.t) set(b, SQ.drag.m);
  });
  addEventListener("pointerup", () => {
    if (SQ.drag || SQ.dirty) {
      SQ.drag = null;
      SQ.dirty = 0;
      queueSave();
      paint();
    }
  });
  $("sqpat").onchange = (e) => {
    const i = +e.target.value;
    if (S.playing) {
      S.nq = i === S.pat || S.nq === i ? null : i;
    } else applyPat(i);
    paint();
  };
})();
{
  const p0 = paint;
  paint = function () {
    ppSync();
    p0();
    [...T.children].forEach((b, i) => {
      const g = S.tracks[i].mg | 0;
      if (g) b.dataset.mg = g;
      else delete b.dataset.mg;
    });
    if (MML.on) mmMark();
    if (S.sv) sqPaint();
    if (S.gv) sgCur();
    hist();
  };
}

/* MIDI learn */
S.mmap = [];
try {
  S.mmap = JSON.parse(localStorage.getItem("digibox.mmap") || "[]") || [];
} catch (x) {}
