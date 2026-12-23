/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 04-voices.js: AudioWorklets, envelopes, voice stealing, choke, trig(): what happens when a step or pad plays. */
const SCC = `class D extends AudioWorkletProcessor{static get parameterDescriptors(){const k=(n,d)=>({name:n,defaultValue:d,automationRate:"k-rate"});return[k("th",0),k("ra",1),k("at",.003),k("re",.25),k("on",0)]}
constructor(){super();this.e=-90;this.n=0;this.m=0}
process(i,o,p){const a=i[0]||[],s=i[1]||[],y=o[0],L=y[0].length,th=p.th[0],ra=p.ra[0],on=p.on[0]>0,ca=1-Math.exp(-1/(Math.max(.0005,p.at[0])*sampleRate)),cr=1-Math.exp(-1/(Math.max(.005,p.re[0])*sampleRate)),sl=1-1/Math.max(1,ra);let e=this.e;
for(let n=0;n<L;n++){let g=1;if(on){let v=0;for(let c=0;c<s.length;c++){const x=Math.abs(s[c][n]);if(x>v)v=x}const d=20*Math.log10(v+1e-9);e+=(d-e)*(d>e?ca:cr);const ov=e-th;let r=0;if(ov>3)r=ov*sl;else if(ov>-3)r=sl*(ov+3)*(ov+3)/12;if(r>this.m)this.m=r;g=Math.pow(10,-r/20)}
for(let c=0;c<y.length;c++)y[c][n]=a[c]?a[c][n]*g:0}
this.e=e;this.n+=L;if(this.n>=2048){this.port.postMessage(on?this.m:0);this.n=0;this.m=0}return true}}registerProcessor("scc",D)`;
const LFC = `;class E extends AudioWorkletProcessor{static get parameterDescriptors(){const k=(n,d)=>({name:n,defaultValue:d,automationRate:"k-rate"});return[k("on",0),k("mix",.8),k("rate",10000),k("bits",8),k("tone",5000),k("nz",.15),k("wow",.2),k("drv",.3)]}
constructor(){super();this.h=[0,0];this.c=0;this.l1=[0,0];this.l2=[0,0];this.hp=[0,0];this.hx=[0,0];this.b=[new Float32Array(8192),new Float32Array(8192)];this.w=0;this.t=0;this.cr=0;this.pl=1;this.dr=0}
process(i,o,p){const a=i[0]||[],y=o[0],L=y[0].length;if(!(p.on[0]>0)){for(let c=0;c<y.length;c++){const s=a[c]||a[0];if(s)y[c].set(s);else y[c].fill(0)}return true}
const mix=p.mix[0],rt=Math.min(1,p.rate[0]/sampleRate),q=Math.pow(2,Math.max(2,p.bits[0])-1),kt=1-Math.exp(-6.2832*(20000*Math.pow(Math.max(1,p.tone[0])/20000,mix))/sampleRate),kh=1-Math.exp(-6.2832*(70*mix)/sampleRate),nz=p.nz[0],wow=p.wow[0],g=1+p.drv[0]*4,gn=1/g,B=200,M=8191,pp=nz*14/sampleRate,sr=sampleRate;
for(let n=0;n<L;n++){this.t+=1/sr;this.dr+=((Math.random()*2-1)-this.dr)*.0003;const dl=B+wow*(120*Math.sin(6.2832*.55*this.t)+10*Math.sin(6.2832*5.3*this.t)+90*this.dr);this.c+=rt;const hit=this.c>=1;if(hit)this.c-=1;
if(Math.random()<pp){this.cr=(.3+Math.random()*.7)*nz;this.pl=Math.random()<.5?-1:1}
for(let c=0;c<y.length;c++){const x0=(a[c]||a[0]||[])[n]||0,bf=this.b[c];bf[this.w]=x0;
const rd=(d)=>{let r=this.w-d;if(r<0)r+=8192;const i0=Math.floor(r),f=r-i0,j=(i0+1)&M;return bf[i0&M]*(1-f)+bf[j]*f},dry=rd(dl);let x=dry;
x=Math.tanh(x*g)*gn;if(hit)this.h[c]=x;x=this.h[c];x=Math.round(x*q)/q;
this.l1[c]+=(x-this.l1[c])*kt;this.l2[c]+=(this.l1[c]-this.l2[c])*kt;x=this.l2[c];
this.hp[c]+=(x-this.hp[c])*kh;x-=this.hp[c];
x+=(Math.random()*2-1)*nz*.012+this.cr*this.pl*(c?.8:1);
y[c][n]=dry*(1-mix)+x*mix}
this.cr*=.88;this.w=(this.w+1)&M}return true}}registerProcessor("lofi",E)`;
const WCODE =
  'class C extends AudioWorkletProcessor{constructor(o){super();const q=o.processorOptions;this.f=q.f;this.l=q.lim;this.n=0;this.c=0;this.h=0}process(i,o){const a=i[0][0],y=o[0][0];this.n+=128;if(!a||!y)return this.n<this.l;let c=this.c,h=this.h;for(let n=0;n<y.length;n++){if(c<=0){h=a[n];c+=this.f}c-=1;y[n]=h}this.c=c;this.h=h;return this.n<this.l}}registerProcessor("crush",C);' +
  SCC +
  LFC;
let WURL = "";
try {
  WURL = URL.createObjectURL(new Blob([WCODE], { type: "text/javascript" }));
} catch (e) {}
const CR = {},
  AC = {},
  AF = [(x) => Math.tanh(3 * x + 0.12)];
const mkc = (f) => {
  const a = new Float32Array(2049),
    z = f(0);
  for (let i = 0; i < 2049; i++) a[i] = f(i / 1024 - 1) - z;
  return a;
};
const ampc = (m) => AC[m] || (AC[m] = mkc(AF[m]));
const crv = (b) => {
  if (CR[b]) return CR[b];
  const L = Math.pow(2, b),
    a = new Float32Array(8193);
  for (let i = 0; i < 8193; i++) {
    const x = i / 4096 - 1;
    a[i] = ((Math.min(L - 1, Math.floor(((x + 1) / 2) * L)) + 0.5) / L) * 2 - 1;
  }
  return (CR[b] = a);
};
function vcv(a, d, s, r, gate, base, peak, tau, hd = 0, ex = false) {
  const sus = base + (peak - base) * s,
    dd = Math.max(d, 1e-4),
    rr = Math.max(r, 1e-4);
  if (tau < a) return base + (peak - base) * (a > 0 ? tau / a : 1);
  if (tau < a + dd) return peak - (peak - sus) * ((tau - a) / dd);
  if (tau < a + dd + hd) return sus;
  if (tau < a + dd + hd + rr) {
    const x = (tau - a - dd - hd) / rr;
    return ex ? base + (sus - base) * Math.pow(1 - x, 3) : sus - (sus - base) * x;
  }
  return base;
}
function envc(ap, t, dur, ts, rev, a, d, s, r, gate, base, peak, hd = 0, ex = false) {
  const N = 512,
    c = new Float32Array(N),
    rem = Math.max(0.01, dur - ts);
  for (let i = 0; i < N; i++) {
    const x = ts + (i / (N - 1)) * rem;
    c[i] = vcv(a, d, s, r, gate, base, peak, rev ? dur - x : x, hd, ex);
  }
  ap.setValueCurveAtTime(c, t, rem);
}
const RELC = (() => {
  const n = 48,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.pow(1 - i / (n - 1), 3);
  return c;
})();
function relTo(ap, T, rr, from, base) {
  if (rr < 0.004) {
    ap.linearRampToValueAtTime(base, T + rr);
    return;
  }
  const c = new Float32Array(RELC.length);
  for (let i = 0; i < c.length; i++) c[i] = base + (from - base) * RELC[i];
  ap.setValueCurveAtTime(c, T + 0.0003, rr - 0.0003);
}
function adsr(ap, t, a, d, s, r, gate, base, peak, hd = 0, ex = false) {
  const sus = base + (peak - base) * s,
    dd = Math.max(d, 1e-4),
    rr = Math.max(r, 1e-4);
  ap.setValueAtTime(base, t);
  ap.linearRampToValueAtTime(peak, t + a);
  ap.linearRampToValueAtTime(sus, t + a + dd);
  if (hd > 0) ap.linearRampToValueAtTime(sus, t + a + dd + hd);
  if (ex) relTo(ap, t + a + dd + hd, rr, sus, base);
  else ap.linearRampToValueAtTime(base, t + a + dd + hd + rr);
}
function src(ti, t, dur, k, out, V) {
  const O = (ty, f1, f2, a = 1, dt = 0) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = ty;
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.setTargetAtTime(f2, t, 0.03);
    o.detune.value = dt;
    g.gain.value = a;
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur);
    V.d.push(o.detune);
  };
  const Z = (ft, fq, a = 1) => {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = ft;
    f.frequency.value = fq;
    g.gain.value = a;
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
  };
  switch (ti) {
    case 0:
      O("sine", 170 * k, 42 * k);
      Z("lowpass", 900, 0.15);
      break;
    case 1:
      O("triangle", 190 * k, 120 * k, 0.6);
      Z("highpass", 1500 * k, 0.8);
      break;
    case 2:
      Z("bandpass", 1400 * k, 1.4);
      break;
    case 3:
    case 4:
      Z("highpass", 7000 * k, 0.7);
      break;
    case 5:
      O("sine", 260 * k, 90 * k);
      break;
    case 6:
      O("square", 800 * k, 500 * k, 0.4);
      Z("bandpass", 2500 * k, 0.5);
      break;
    case 7:
      O("square", 540 * k, 0, 0.5);
      O("square", 800 * k, 0, 0.5);
      break;
    case 8:
      O("sine", 2500 * k, 2300 * k);
      break;
    case 9:
      O("sine", 340 * k, 250 * k);
      break;
    case 10:
      Z("bandpass", 6000 * k, 1);
      break;
    case 11:
      Z("bandpass", 3500 * k, 0.9);
      Z("highpass", 6000 * k, 0.4);
      break;
    case 12:
      O("sawtooth", 55 * k, 0, 0.8);
      O("square", 27.5 * k, 0, 0.6);
      break;
    case 13:
      [1, 1.5, 2].forEach((r, i) => O("sawtooth", 220 * k * r, 0, 0.3, (i - 1) * 9));
      break;
    case 14:
      O("triangle", 330 * k, 0, 0.7);
      O("square", 660 * k, 0, 0.2);
      break;
    default:
      [-12, 0, 12].forEach((c) => O("sawtooth", 220 * k, 0, 0.3, c));
      O("sine", 110 * k, 0, 0.4);
  }
}
const vmax = (p) => ((p.mach | 0) === 3 ? (p.nv | 0) + 1 : p.voice > 0 ? 1 : 99);
function fadeV(o, t, r, eq) {
  r = r || 0.006;
  const g = o.lv.gain,
    rt = !!ctx && !(ctx instanceof OfflineAudioContext);
  if (rt) t = Math.max(t, ctx.currentTime + 0.004);
  let v0 = o.v;
  if (rt) {
    try {
      const cv = g.value;
      if (isFinite(cv) && cv >= 0 && cv < v0) v0 = cv;
    } catch (_) {}
  }
  try {
    g.cancelScheduledValues(t);
    g.setValueAtTime(v0, t);
    if (r >= 0.02) {
      const c = new Float32Array(RELC.length);
      for (let i = 0; i < c.length; i++)
        c[i] = v0 * (eq ? Math.sqrt(Math.max(0, 1 - Math.pow(i / (c.length - 1), 2))) : RELC[i]);
      g.setValueCurveAtTime(c, t + 0.0003, r - 0.0003);
    } else g.linearRampToValueAtTime(0, t + r);
  } catch (e) {}
  if (o.lp) {
    o.end = Math.min(o.end, t + r + 0.03);
    const V = o.V;
    if (V && V.st)
      V.st.forEach((x) => {
        try {
          x.stop(t + r + 0.03);
        } catch (_) {}
      });
  }
}
function xfade(oar, atk) {
  const c = Math.min(atk, 3),
    r = Math.max(0.025, Math.min(Math.max(oar, atk), Math.max(0.5, c)));
  return { r, eq: atk > 0.03 && Math.abs(r - c) < 1e-6 };
}
function killTr(tr, soft, xf, lead) {
  if (!ctx || ctx instanceof OfflineAudioContext) return;
  const now = ctx.currentTime;
  (tr.allV || []).forEach((x) => {
    if (x.end > now) {
      const X = soft ? xfade(x.lp ? x.ar || 0 : 0, xf || 0) : null;
      fadeV(x, now + (lead || 0.005), X ? X.r : undefined, X && X.eq);
    }
  });
  tr.allV = [];
}
function choke(ti, t) {
  const g = S.tracks[ti].mg | 0;
  if (!g) return;
  const off = ctx instanceof OfflineAudioContext;
  S.tracks.forEach((o, j) => {
    if (j === ti || (o.mg | 0) !== g) return;
    const L = off ? [o.lastVo].concat(o.lastVos || []) : o.allV || [];
    L.forEach((x) => {
      if (x && x.lv && x.end > t && x.t0 < t) fadeV(x, t);
    });
  });
}
function monoCut(tr, lv, t, dur, p) {
  const LS = lpSus(tr, p),
    ar = tm(p.ar),
    ENT = {
      lv,
      v: lv.gain.value,
      end: t + dur,
      t0: t,
      lp: LS || lpHd(tr, p),
      hid: lpHd(tr, p) ? p.hid : undefined,
      ar,
      rat: p.rat,
    };
  if (!(ctx instanceof OfflineAudioContext)) {
    const A = (tr.allV || []).filter((x) => x.end > ctx.currentTime);
    A.push(ENT);
    tr.allV = A;
  }
  const K = ctx instanceof OfflineAudioContext ? "lastVo" : "lastV",
    o = tr[K],
    n = LS ? 1 : vmax(p),
    CUT = p.rtm > 0 && p.loop > 0 && (p.mach | 0) < 3 && !LS;
  if (CUT) {
    const C = (tr[K + "c"] || []).filter((x) => x.end > t && !x.cut);
    C.forEach((x) => {
      x.cut = 1;
      if (x.t0 < t) fadeV(x, t, 0.02);
    });
    tr[K + "c"] = [ENT];
    if (!(ctx instanceof OfflineAudioContext)) {
      const ti = S.tracks.indexOf(tr);
      PH.forEach((e) => {
        if (e.ti === ti && e.t < t && e.xt == null) e.xt = t;
      });
    }
    if (o && o.t0 < t && o.end > t && !o.cut) {
      o.cut = 1;
      fadeV(o, t, 0.02);
    }
    tr[K] = ENT;
    return;
  }
  tr[K + "c"] = [];
  if (n !== 1 && o && o.lp && o.t0 < t && o.end > t) {
    const X = xfade(ar, tm(p.aa));
    fadeV(o, t, X.r, X.eq);
  }
  if (n === 1) {
    if (o && o.t0 < t && o.end > t)
      if (o.lp) {
        const X = xfade(o.ar || 0, tm(p.aa));
        fadeV(o, t, X.r, X.eq);
      } else fadeV(o, t, 0);
  } else if (n < 99) {
    const L = (tr[K + "s"] || []).filter((x) => x.end > t && !x.cut);
    while (L.length >= n) {
      const x = L.shift();
      x.cut = 1;
      if (x.t0 < t) fadeV(x, t);
    }
    tr[K + "s"] = L;
    L.push({ lv, v: lv.gain.value, t0: t, end: t + dur });
  }
  tr[K] = ENT;
}
let MTAB = null;
function machHit() {
  if (!MTAB || !MTAB.isConnected)
    MTAB = [...document.querySelectorAll("#tabs button")].find((b) => b.dataset.pg === "Machine");
  const b = MTAB;
  if (!b) return;
  b.classList.remove("hit");
  void b.offsetWidth;
  b.classList.add("hit");
  setTimeout(() => b.classList.remove("hit"), 400);
}
function flashTr(ti, t) {
  setTimeout(
    () => {
      if (ti === S.sel) machHit();
      [T.children[ti], MX.children[ti], $("pxgrid").children[ti]].forEach((b) => {
        if (!b) return;
        b.classList.add("fl");
        setTimeout(() => b.classList.remove("fl"), 110);
      });
    },
    Math.max(0, (t - ctx.currentTime) * 1000),
  );
}
const SXC = new WeakMap();
function sxGet(base, tr, pq, sl, st, tune) {
  const C = base === tr.buf ? cutsOf(tr, pq) : cutsOf({ buf: base, cc: tr.cc }, pq);
  if (!C || sl < 1 || sl >= C.length) return null;
  const lo = C[sl - 1],
    hi = C[sl],
    sub = trimOf(base, lo, hi),
    k = Math.pow(2, tune / 12),
    ratio = st * k;
  if (Math.abs(ratio - 1) < 0.002) return sub;
  const gms = Math.max(8, Math.min(20 + (+pq.wgr || 0) * 130, (sub.duration * 1000) / 3)),
    key = lo.toFixed(4) + "|" + hi.toFixed(4) + "|" + ratio.toFixed(4) + "|" + Math.round(gms);
  let m = SXC.get(base);
  if (!m) {
    m = new Map();
    SXC.set(base, m);
  }
  let r = m.get(key);
  if (!r) {
    r = wsola(sub, ratio, gms);
    m.set(key, r);
    if (m.size > 64) m.delete(m.keys().next().value);
  }
  return r;
}
function chordX(ti, si, t, sd, ov) {
  const tr = S.tracks[ti];
  if (!CHM.includes(tr.p.mach | 0)) return false;
  const p = { ...tr.p, ...prO(ti), ...scMix(ti), ...((tr.steps[si] || {}).lk || {}), ...(ov || {}) },
    ci = p.chd | 0;
  if (ci < 1 || vmax(p) < 2) return false;
  const ch = PDC[Math.min(PDC.length - 1, ci)],
    sk = (+p.chs || 0) * 0.05,
    lv = p.level / Math.sqrt(ch.length);
  ch.forEach((semi, ni) => {
    const o = { ...(ov || {}), chd: 0, tune: p.tune + semi, level: lv };
    if (ov && ov.live != null && ni > 0) o.live = ov.live + "~" + ni;
    trig(ti, si, t + ni * sk, sd, o);
  });
  return true;
}
function trig(ti, si, t, sd, ov) {
  if ((S.tracks[ti].p.mach | 0) === 4) return midiTrig(ti, si, t, sd, ov);
  if (chordX(ti, si, t, sd, ov)) return;
  const tr0 = S.tracks[ti],
    lk0 = (tr0.steps[si] || {}).lk || {},
    lid = lk0.smp,
    lp = lid && typeof POOL !== "undefined" ? POOL.find((x) => x.id === lid) : null;
  let nb = lp && lp.buf !== tr0.buf ? lp.buf : null;
  const base = nb || tr0.buf;
  let sxs = null;
  if ((tr0.p.mach | 0) === 3) {
    const pq = { ...tr0.p, ...scMix(ti), ...lk0, ...(ov || {}) },
      sl = pq.slice | 0,
      v = sl > 0 && pq.ss && pq.ss[sl];
    if (v) {
      const w = ssv(v);
      ov = {
        ...(ov || {}),
        tune: pq.tune + w[0],
        level: Math.min(2, pq.level * w[1]),
        pan: Math.max(-1, Math.min(1, pq.pan + w[2])),
      };
      if (Math.abs(w[3] - 1) > 0.01 && base) {
        try {
          const sb2 = sxGet(base, tr0, pq, sl, w[3], ov.tune + (pq.fine || 0) / 100);
          if (sb2) {
            nb = sb2;
            sxs = { sl, st: w[3] };
            ov = { ...ov, mach: 0, slice: 0 };
          }
        } catch (_) {}
      }
    }
  }
  if (base) {
    const pe = { ...tr0.p, ...scMix(ti), ...lk0, ...(ov || {}) };
    if ((pe.mach | 0) === 2) {
      try {
        nb = warpGet(base, pe);
      } catch (_) {}
    }
  }
  if (!nb || nb === tr0.buf) return trig0(ti, si, t, sd, ov);
  const ob = tr0.buf;
  tr0.buf = nb;
  try {
    const r = trig0(ti, si, t, sd, ov);
    if (sxs && !(ctx instanceof OfflineAudioContext) && PH.length) {
      const e = PH[PH.length - 1];
      if (e && e.ti === ti) e.p = { ...e.p, mach: 3, slice: sxs.sl, tune: -12 * Math.log2(sxs.st) };
    }
    return r;
  } finally {
    tr0.buf = ob;
  }
}
function modRoute(l, d, a, MC, env) {
  const { V, FD, FD2, trem, pan } = MC;
  if (d >= 6) {
    MSD(d, MC).forEach((x) => {
      const g2 = ctx.createGain();
      g2.gain.value = a * x.k;
      l.connect(g2);
      g2.connect(x.p);
    });
    return;
  }
  const g = ctx.createGain();
  l.connect(g);
  if (d === 1) {
    g.gain.value = a * 1200 * (env ? 4 : 1);
    V.d.forEach((x) => g.connect(x));
  } else if (d === 2) {
    g.gain.value = a * 9600;
    FD.forEach((x) => g.connect(x));
  } else if (d === 5) {
    g.gain.value = a * 9600;
    FD2.forEach((x) => g.connect(x));
  } else if (d === 3) {
    if (env) {
      trem.gain.value -= Math.max(0, a);
      g.gain.value = a;
    } else {
      trem.gain.value = 1 - a / 2;
      g.gain.value = a / 2;
    }
    g.connect(trem.gain);
  } else {
    g.gain.value = a;
    g.connect(pan.pan);
  }
}
function trig0(ti, si, t, sd, ov) {
  const tr = S.tracks[ti],
    p = LPF({ ...tr.p, ...prO(ti), ...scMix(ti), ...(tr.steps[si] || {}).lk, ...ov }),
    k = Math.pow(2, (p.tune + (p.fine || 0) / 100) / 12);
  {
    p.tune += (p.fine || 0) / 100;
    const lg = ((tr.steps[si] || {}).lk || {}).gate;
    p.lgate = ov && ov.rat ? ov.gate : lg > 0 ? lg : ov && ov.gate > 0 ? ov.gate : 0;
  }
  if (!(ctx instanceof OfflineAudioContext)) {
    PH.push({ ti, t, p, lp: lpSus(tr, p) || lpHd(tr, p) });
    flashTr(ti, t);
  }
  if (p.legato > 0 && vmax(p) === 1) {
    const o = tr[ctx instanceof OfflineAudioContext ? "lastVo" : "lastV"];
    if (o && o.V && o.V.d0 && !o.rel && o.t0 < t && o.end > t + 0.01) {
      o.V.d.forEach((x, i) => {
        try {
          const v = o.V.d0[i] + (p.tune - o.tune) * 100;
          if (p.glide > 0) x.setTargetAtTime(v, t, p.glide / 3000);
          else x.setValueAtTime(v, t);
        } catch (e) {}
      });
      return;
    }
  }
  const ds = (p.mach | 0) === 5,
    ms = (p.mach | 0) === 6,
    fm = (p.mach | 0) === 7,
    pd = (p.mach | 0) === 8,
    sy = ms || fm || pd,
    dl = ds ? dsLen(p) : 0,
    aa = tm(p.aa),
    ad = ds ? 0.001 : tm(p.ad),
    ar = tm(p.ar),
    gate = aa + ad,
    dur = ds ? aa + ad + dl + ar + 0.05 : voiceDur(tr, p),
    V = { d: [], o: [], st: [] },
    LS = lpSus(tr, p);
  const flt = ctx.createBiquadFilter(),
    vca = ctx.createGain(),
    trem = ctx.createGain(),
    pan = ctx.createStereoPanner(),
    lv = ctx.createGain();
  flt.type = ["lowpass", "highpass", "bandpass"][p.ftype | 0];
  flt.frequency.value = 20 * Math.pow(1000, p.cut) * (sy ? Math.pow(k, p.skt ?? 0) : 1);
  flt.Q.value = 0.5 + p.res * 14;
  const f24 = p.fslope > 0,
    f2 = f24 ? ctx.createBiquadFilter() : null;
  if (f24) {
    f2.type = flt.type;
    f2.frequency.value = flt.frequency.value;
    flt.Q.value = f2.Q.value = Math.sqrt(0.5 + p.res * 14);
  }
  const FD = f24 ? [flt.detune, f2.detune] : [flt.detune],
    f2on = (p.ftype2 | 0) > 0,
    g2 = f2on ? ctx.createBiquadFilter() : null;
  if (f2on) {
    g2.type = ["lowpass", "highpass", "bandpass"][(p.ftype2 | 0) - 1];
    g2.frequency.value = 20 * Math.pow(1000, p.cut2);
    g2.Q.value = 0.5 + p.res2 * 14;
  }
  const FD2 = f2on ? [g2.detune] : [];
  pan.pan.value = p.pan;
  lv.gain.value = p.level * (ctx instanceof OfflineAudioContext ? 1 : scG(ti));
  monoCut(tr, lv, t, dur, p);
  choke(ti, t);
  const eg = ctx.createGain();
  {
    const fo = f24 ? f2 : flt;
    if (f24) flt.connect(f2);
    if (f2on) {
      fo.connect(g2);
      g2.connect(vca);
    } else fo.connect(vca);
  }
  vca.connect(eg);
  eg.connect(trem);
  let tl = trem;
  if (p.rate < 1 && ctx.wk) {
    const f = 1 + Math.pow(1 - p.rate, 2) * 60,
      c = new AudioWorkletNode(ctx, "crush", {
        outputChannelCount: [1],
        processorOptions: { f, lim: (dur + Math.max(0, t - ctx.currentTime) + 0.3) * ctx.sampleRate },
      });
    tl.connect(c);
    tl = c;
  }
  if (p.bits < 16) {
    const w = ctx.createWaveShaper();
    w.curve = crv(Math.max(1, Math.round(p.bits)));
    tl.connect(w);
    tl = w;
  }
  if (p.drive > 0.01) {
    const hp = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      w = ctx.createWaveShaper(),
      tn = ctx.createBiquadFilter(),
      md = ctx.createBiquadFilter(),
      o = ctx.createGain();
    hp.type = "highpass";
    hp.frequency.value = 90;
    const dv = p.drive * 0.5;
    g.gain.value = 1 + dv * dv * 6 + dv * 1.5;
    w.curve = ampc(0);
    w.oversample = "4x";
    tn.type = "lowpass";
    tn.frequency.value = 800 * Math.pow(12, p.tone);
    md.type = "peaking";
    md.frequency.value = 1600;
    md.gain.value = 4;
    md.Q.value = 0.8;
    o.gain.value = 1 / (1 + dv * 1.2);
    tl.connect(hp);
    hp.connect(g);
    g.connect(w);
    w.connect(tn);
    tn.connect(md);
    md.connect(o);
    tl = o;
  }
  [1, 2, 3, 4].forEach((n) => {
    const g = p["e" + n + "g"];
    if (p.eqon > 0 && Math.abs(g) > 0.05) {
      const f = ctx.createBiquadFilter();
      f.type = n !== 2 && p["e" + n + "t"] > 0 ? (n === 1 ? "lowshelf" : "highshelf") : "peaking";
      f.frequency.value = p["e" + n + "f"];
      f.gain.value = g;
      f.Q.value = p["e" + n + "q"];
      tl.connect(f);
      tl = f;
    }
  });
  tl.connect(pan);
  pan.connect(lv);
  if (G.cmp > 0 && (G.csc | 0) === ti + 1 && (scEns(), SCN && SCB && SCB.context === ctx)) {
    lv.connect(SCB);
    scDuck(t, p);
  } else lv.connect(master);
  if (S.cm && !(ctx instanceof OfflineAudioContext)) {
    try {
      lv.connect(chAn(ti));
    } catch (_) {}
  }
  if (SD.open && SD.ti === ti) {
    sdAn();
    lv.connect(SDAN);
  }
  [
    [p.sd, dly],
    [p.sr, rev],
    [p.sc, cho],
  ].forEach(([a, n]) => {
    if (a > 0) {
      const g = ctx.createGain();
      g.gain.value = a;
      (p.sfm > 0 ? lv : pan).connect(g);
      g.connect(n);
    }
  });
  let bk = false,
    ts = 0,
    rem = dur,
    cut = 0;
  if (!ds && !sy && (tr.buf || (tr.sb && (p.dir > 0 || p.loop > 0 || p.start > 0 || (p.end != null && p.end < 1))))) {
    bk = !tr.buf;
    const s = ctx.createBufferSource(),
      R = regn(tr, p),
      rv = p.dir > 0;
    s.buffer = rv ? getRev(tr) : sb(tr);
    s.playbackRate.value = k;
    s.connect(flt);
    V.d.push(s.detune);
    const lp = lpOn(R, p, rv);
    ts = bk ? (R.st * R.Le) / k : 0;
    rem = Math.max(0.01, dur - ts);
    const o = rv ? (bk ? R.D - R.a - R.Le + R.st * R.Le : R.D - R.a - R.en * R.Le) : R.a + R.st * R.Le,
      ln = R.Le * (R.en - R.st);
    if (!lp && R.en < 1) cut = ln / k;
    s.start(t, o);
    s.stop(t + Math.min(ln / k, bk ? rem : dur));
    V.st.push(s);
    if (lp) {
      const md = Math.max(0, Math.min(2, p.ldir | 0)),
        la = rv ? R.D - R.le : R.ls,
        lb = rv ? R.D - R.ls : R.le,
        s2 = ctx.createBufferSource();
      s2.buffer = md > 0 ? lpBuf(s.buffer, la, lb, md) : s.buffer;
      s2.playbackRate.value = k;
      s2.connect(flt);
      V.d.push(s2.detune);
      s2.loop = true;
      let lg = null;
      if (md > 0) {
        lg = ctx.createGain();
        s2.disconnect();
        s2.connect(lg);
        lg.connect(flt);
      } else {
        s2.loopStart = la;
        s2.loopEnd = lb;
      }
      V.lpn = { s: s2, rv, buf: s.buffer, md, g: lg, dst: flt, k };
      const t2 = t + ln / k;
      if (t2 < t + (bk ? rem : dur)) {
        s2.start(t2, md > 0 ? 0 : s2.loopStart);
        s2.stop(t + (bk ? rem : dur));
        V.st.push(s2);
      }
    }
  } else if (ds) dsyn(p, t, dur, k, flt, V);
  else if (ms) {
    const u = msUse(p);
    V.pwm = u.has(8);
    V.lm = [9, 10, 11, 12].some((x) => u.has(x));
    msyn(p, t, dur, k, flt, V);
  } else if (fm) {
    const u = msUse(p);
    V.fbu = u.has(14);
    fmsyn(p, t, dur, k, flt, V, holdT(tr, p), gate);
  } else if (pd) {
    const u = msUse(p);
    V.pwm = u.has(8);
    V.lm = [9, 10, 11, 12].some((x) => u.has(x));
    padsyn(p, t, dur, k, flt, V);
  } else src(ti, t, dur, k, flt, V);
  if (cut > 0) {
    const c2 = Math.max(0.006, cut);
    eg.gain.setValueAtTime(1, t + Math.max(0, c2 - 0.005));
    eg.gain.linearRampToValueAtTime(0, t + c2);
  }
  if (bk && (p.dir > 0 || ts > 0)) {
    const rv2 = p.dir > 0;
    envc(vca.gain, t, dur, ts, rv2, aa, ad, p.asus ?? 0.5, ar, gate, 0, 1, holdT(tr, p), true);
    FD.forEach((x) => envc(x, t, dur, ts, rv2, tm(p.fa), tm(p.fd), p.fsus ?? 0.5, tm(p.fr), gate, 0, p.famt * 9600));
    FD2.forEach((x) => envc(x, t, dur, ts, rv2, tm(p.fa2), tm(p.fd2), 0.5, tm(p.fr2), gate, 0, p.famt2 * 9600));
  } else {
    adsr(vca.gain, t, aa, LS ? 0 : ad, ds || LS ? 1 : (p.asus ?? 0.5), ar, gate, 0, 1, ds ? dl : holdT(tr, p), true);
    FD.forEach((x) =>
      adsr(x, t, tm(p.fa), tm(p.fd), p.fsus ?? 0.5, tm(p.fr), gate, 0, p.famt * 9600, sy ? holdT(tr, p) : 0),
    );
    FD2.forEach((x) =>
      adsr(x, t, tm(p.fa2), tm(p.fd2), 0.5, tm(p.fr2), gate, 0, p.famt2 * 9600, sy ? holdT(tr, p) : 0),
    );
  }
  const MC = { V, FD, FD2, QP: f24 ? [flt.Q, f2.Q] : [flt.Q], trem, pan };
  if (sy) msMod(p, t, dur, V, MC, tr);
  [1, 2].forEach((n) => {
    const sl = ["", "2", "3"]
      .map((x) => [p["l" + n + "d" + x] | 0, +p["l" + n + "a" + x] || 0])
      .filter((s) => s[0] && s[1]);
    if (!sl.length) return;
    const l = ctx.createOscillator();
    l.type = WT[p["l" + n + "w"] | 0];
    {
      const sy = p["l" + n + "y"] | 0;
      l.frequency.value =
        sy > 0 ? (+$("bpm").value || 112) / 60 / SYB[sy] : 0.1 + p["l" + n + "s"] * p["l" + n + "s"] * 30;
    }
    sl.forEach(([d, a]) => modRoute(l, d, a, MC, false));
    l.start(t);
    l.stop(t + dur);
    V.st.push(l);
  });
  {
    const md = p.met | 0,
      am = +p.mem || 0;
    if (md > 0 && Math.abs(am) > 0.001) {
      const cs = ctx.createConstantSource(),
        eg2 = ctx.createGain();
      cs.offset.value = 1;
      eg2.gain.value = 0;
      cs.connect(eg2);
      if (bk && (p.dir > 0 || ts > 0))
        envc(eg2.gain, t, dur, ts, p.dir > 0, tm(p.mea), tm(p.med), p.mes ?? 0.5, tm(p.mer), gate, 0, 1);
      else adsr(eg2.gain, t, tm(p.mea), tm(p.med), p.mes ?? 0.5, tm(p.mer), gate, 0, 1, sy ? holdT(tr, p) : 0);
      modRoute(eg2, md, am, MC, true);
      cs.start(t);
      cs.stop(t + dur);
      V.st.push(cs);
    }
  }
  {
    const r = tr[ctx instanceof OfflineAudioContext ? "lastVo" : "lastV"];
    if (r && r.lv === lv) {
      r.V = V;
      r.tune = p.tune;
      V.d0 = V.d.map((x) => x.value);
    }
    const ea = (tr.allV || [])[(tr.allV || []).length - 1];
    if (ea && ea.lv === lv) ea.V = V;
  }
  if (sy && p.live != null && !(ctx instanceof OfflineAudioContext)) {
    const ov0 = LIVE.get(p.live);
    if (ov0) liveRel(ov0, t);
    LIVE.set(p.live, { vca, V, FD, FD2, ar: tm(p.ar), fr: tm(p.fr), tr, ti, lv });
  }
}
