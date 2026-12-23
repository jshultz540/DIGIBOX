/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 05-sequencer.js: The clock: tick(), song steps, swing, track direction, scene blending. */
/* Does a step play? c = its trig condition, l = which time round the loop this is, fl = is Fill on. */
function ok(c, l, fl) {
  if (c === "always") return true;
  if (c === "fill") return !!fl;
  if (c === "nofill") return !fl;
  if (/^\d+$/.test(c)) return Math.random() * 100 < +c;
  const [a, b] = c.split(":").map(Number);
  return l % b === a - 1;
}
let next = 0,
  q = [],
  timer;
var XC = { id: "off", on: false, d: 0.04, q: [], cnt: 0, last: 0, iv: [], bpm: 0, lock: 0, spp: 0 };
const SG = { i: 0, n: 0, start: false, key: "" };
function songStep() {
  const sg = S.song;
  if (!S.gon || !sg || !sg.length) return false;
  if (SG.start) {
    SG.start = false;
    SG.i = 0;
    SG.n = 0;
    if (((PR.ev.length && PR.rep) || PR.od === 1) && !PR.on && !PR.arm) PR.rs = 1;
    else {
      PR.go = false;
      PRO = {};
    }
  } else {
    SG.n++;
    if (SG.n >= sg[SG.i].loops) {
      SG.n = 0;
      SG.i++;
      if (SG.i >= sg.length) {
        if (S.grep) {
          SG.i = 0;
          if (PR.od === 2) prFinish();
          if ((PR.ev.length && PR.rep) || PR.od === 1) PR.rs = 1;
        } else return true;
      }
    }
  }
  const pt = sg[SG.i].pat;
  if (pt !== S.pat) {
    S.nq = null;
    applyPat(pt);
    S.dirty = 1;
  }
  if (PR.rs) {
    PR.rs = 0;
    prRestart();
  }
  return false;
}
function tick() {
  const sd = 60 / $("bpm").value / 4;
  fx();
  if (PR.on || PR.od === 2) prPoll();
  while (XC.on ? XC.q.length : next < ctx.currentTime + 0.12) {
    if (XC.on) next = XC.q.shift();
    const nqa = S.pos === 0 && S.nq !== null;
    if (nqa) {
      applyPat(S.nq);
      S.nq = null;
      S.dirty = 1;
    }
    if (S.pos === 0) PR.nx = next;
    if (S.pos === 0 && songStep()) {
      stop();
      return;
    }
    if (S.pos === 0) chStep(nqa);
    if (S.pos === 0 && LPR.wait) lpDown(next);
    if (S.pos === 0 && (PR.arm || PR.on)) prCycle(next);
    if (S.pos === 0 && PR.od === 2) prBase();
    if (PR.go && PR.rep && S.gon) prStep(S.ab - PR.base, next);
    const cyc = cycLen();
    if (S.pos >= cyc) S.pos = 0;
    const s = S.pos,
      so = s % 2 ? (SWR[G.swing | 0] / 100 - 0.5) * 2 * sd : 0;
    if (S.metro && s % 4 === 0) click(next, s % 16 === 0);
    S.tracks.forEach((tr, i) => {
      const L = tr.steps.length,
        sq = G.tind ? S.ab : s,
        j = stepIx(tr, sq),
        st = tr.steps[j],
        lp = G.tind ? Math.floor(sq / L) : S.loop * Math.ceil(cyc / L) + Math.floor(s / L);
      if (st.on && ok(st.cond, lp, fillOn()) && aud(i)) {
        const so2 = swOf(tr, s, sd),
          mt = st.lk.mt || 0,
          tt = mt ? Math.max(next + so2 + mt * sd, ctx.currentTime + 0.002) : next + so2;
        const end = next + sd,
          pat = S.pat,
          play = () => fireStep(i, j, tt, sd, ROLL, end, pat);
        if (!rptSkip(i, st, tt, play)) play();
      } else rollOn(i, sd, ROLL, next + sd, S.pat, aud(i));
    });
    rptClock(s, next, sd);
    q.push({ s, ab: S.ab, t: next + so });
    S.ab++;
    next += sd;
    S.pos = s + 1 >= cyc ? 0 : s + 1;
    if (S.pos === 0) S.loop++;
  }
}
/* ---- Ratchets ----
   lk.rt = hits per step (1 = 1/16, 1.5 = 1/16 triplet, 2 = 1/32 and so on), lk.rl = length in steps (1 if missing), lk.rv = 1 fade in, -1 fade out.
   A ratchet can last many steps, so it is not scheduled in one go. ROLL[track] is the one that is running. Each clock step plays the hits
   that fall inside it (rollTo). The next trig on the track, a pattern change, a mute or Stop ends it. The audio export does the same. */
let ROLL = {};
const ratHits = (lk) => (lk && lk.rt > 0 ? Math.max(1, Math.floor(lk.rt * (lk.rl || 1) + 1e-6)) : 1);
function rollTo(ti, R, end, sd) {
  const tr = S.tracks[ti],
    lk = R.lk,
    notes = lk.pn && vmax(tr.p) > 1 ? lk.pn : [],
    p = { ...tr.p, ...prO(ti), ...scMix(ti), ...lk };
  while (R.k < R.n && R.t < end - 1e-6) {
    const f = R.k / (R.n - 1),
      v = lk.rv > 0 ? 0.3 + 0.7 * f : lk.rv < 0 ? 1 - 0.7 * f : 1,
      ov = {
        rat: R.k + 1,
        level: p.level * v,
        legato: 0,
        gate: Math.min(lk.gate || p.gate || 0.5, 0.9 / lk.rt),
        mvel: p.mvel * v,
        mlen: Math.min(p.mlen, 0.9 / lk.rt),
      };
    trig(ti, R.j, R.t, sd, ov);
    notes.forEach((x) => trig(ti, R.j, R.t, sd, { ...ov, tune: x }));
    R.k++;
    R.t += sd / lk.rt;
  }
}
/* Plays step j at time t: its note, any extra notes (pn), and the start of its ratchet. RL holds the running ratchets, end is when this clock step ends. */
function fireStep(ti, j, t, sd, RL, end, pat) {
  const tr = S.tracks[ti],
    lk = tr.steps[j].lk,
    n = ratHits(lk);
  if (RL[ti]) rollTo(ti, RL[ti], t - 0.002, sd);
  RL[ti] = null;
  if (n < 2) {
    trig(ti, j, t, sd);
    if (lk.pn && vmax(tr.p) > 1) lk.pn.forEach((x) => trig(ti, j, t, sd, { tune: x }));
    return;
  }
  RL[ti] = { j, lk, n, k: 0, t, pat };
  rollTo(ti, RL[ti], end, sd);
}
/* A clock step with no new trig on this track: carry on with the running ratchet, or drop it. */
function rollOn(ti, sd, RL, end, pat, heard) {
  const R = RL[ti];
  if (!R) return;
  if (R.pat !== pat || !heard || R.k >= R.n) RL[ti] = null;
  else rollTo(ti, R, end, sd);
}
/* how late swing makes a track's step s, in seconds */
const swOf = (tr, s, sd) => (s % 2 ? ((tr.p.tswg > 0 ? tr.p.tsa : SWR[G.swing | 0]) / 100 - 0.5) * 2 * sd : 0);
/* Fill: on while the button, F or a mapped MIDI control is held. A quick tap latches it. S.fillR is a fill replayed from a recorded performance. */
S.fillH = new Set();
S.fillL = S.fillR = false;
const fillMe = () => S.fillH.size > 0 || S.fillL,
  fillOn = () => fillMe() || S.fillR;
function click(t, acc) {
  try {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = "square";
    o.frequency.value = acc ? 1900 : 1300;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(acc ? 0.22 : 0.14, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.06);
  } catch (e) {}
}
function stepIx(tr, s) {
  const L = tr.steps.length,
    d = tr.p.sdir | 0;
  if (d === 1) return L - 1 - (s % L);
  if (d === 2) {
    if (L < 2) return 0;
    const P = 2 * L - 2,
      k = s % P;
    return k < L ? k : P - k;
  }
  return s % L;
}
function cycLen() {
  let m = 1;
  S.tracks.forEach((t) => {
    if (t.steps.length > m) m = t.steps.length;
  });
  return m;
}
function elk0(tr) {
  const i = S.ed !== null ? S.ed : S.playing ? curIdx(tr) : null;
  return i !== null && tr.steps[i] ? tr.steps[i].lk : {};
}
function elk(tr) {
  return S.sc
    ? { ...tr["sc" + S.sc], ...elk0(tr) }
    : { ...prO(S.tracks.indexOf(tr)), ...(scMix(S.tracks.indexOf(tr)) || {}), ...elk0(tr) };
}
const OPT = new Set();
for (const pg in PG)
  PG[pg].forEach((a) => {
    if (a[6]) OPT.add(a[0]);
  });
const SSD = [0, 1, 0, 1],
  ssv = (v) => SSD.map((d, i) => (v && v[i]) ?? d);
function ssMix(a, b, x) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const u = ssv(a[k]),
      v = ssv(b[k]);
    o[k] = [0, 1, 2, 3].map((i) => u[i] + (v[i] - u[i]) * x);
  }
  return o;
}
function scMix(ti) {
  const tr = S.tracks[ti],
    A = tr.scA,
    B = tr.scB;
  let o = null;
  for (const k in A) if (k !== "mute" && k !== "ss") (o = o || {})[k] = 0;
  for (const k in B) if (k !== "mute" && k !== "ss") (o = o || {})[k] = 0;
  const hs = "ss" in A || "ss" in B,
    x = S.xf || 0;
  if (!o && !hs) return {};
  o = o || {};
  for (const k in o) {
    const a = k in A ? A[k] : tr.p[k],
      b = k in B ? B[k] : tr.p[k];
    o[k] = OPT.has(k) ? (x < 0.5 ? a : b) : a + (b - a) * x;
  }
  if (hs) o.ss = ssMix(A.ss || tr.p.ss || {}, B.ss || tr.p.ss || {}, x);
  return o;
}
function curIdx(tr) {
  return S.step == null ? null : stepIx(tr, G.tind ? S.sab : S.step);
}
