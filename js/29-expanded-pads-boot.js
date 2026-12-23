/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 29-expanded-pads-boot.js: Full-screen pads, then start-up. */
/* ---- expanded track pads ---- */
var PXO = false,
  PXH = null,
  PXK = false,
  PXP = false,
  PXPH = null;
try {
  PXK = localStorage.getItem("digibox.pxk") === "1";
  PXP = localStorage.getItem("digibox.pxp") === "1";
} catch (_) {}
{
  const G = $("pxgrid");
  for (let i = 0; i < 16; i++) {
    const b = document.createElement("button");
    b.className = "tr";
    b.type = "button";
    b.style.setProperty("--c", COL[i]);
    const hit = () => {
        b.classList.add("pxp");
        const t = T.children[i];
        if (t) t.click();
      },
      up = () => b.classList.remove("pxp");
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (e.pointerType !== "mouse" || e.button === 0) padDown(i, "p" + e.pointerId);
      hit();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((n) => b.addEventListener(n, up));
    b.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
        e.preventDefault();
        hit();
      }
    });
    b.addEventListener("keyup", (e) => {
      if (e.key === "Enter" || e.key === " ") up();
    });
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    G.appendChild(b);
  }
}
const PXB = [
  ["pxmute", "mutemode"],
  ["pxsolo", "solomode"],
  ["pxsel", "selmode"],
  ["pxlv", "lvbtn"],
  ["pxplay", "play"],
  ["pxstop", "stopbtn"],
  ["pxrec", "recmode"],
  ["pxqon", "qon"],
  ["pxurec", "undo"],
];
function patCur() {
  if (typeof SQP === "undefined") return;
  const on = !!S.playing && S.step != null,
    cyc = cycLen(),
    v = on ? Math.min(1, ((S.step % cyc) + 1) / cyc) : 0;
  [PB, SQP].forEach((R) => {
    [...R.children].forEach((b) => {
      if (b.classList.contains("on")) b.style.setProperty("--pp", v);
    });
  });
}
function pxCur() {
  if (!PXO) return;
  const g = $("pxgrid"),
    on = !!S.playing && S.step != null;
  g.classList.toggle("ph", on);
  if (!on) return;
  S.tracks.forEach((t, i) => {
    const b = g.children[i];
    if (!b) return;
    const j = curIdx(t),
      L = t.steps.length;
    b.style.setProperty("--ph", j == null ? 0 : (j + 1) / L);
  });
}
function pxPaint() {
  pxCur();
  $("pxqon").textContent = "Quant " + QG[G.qg | 0][0];
  $("pxqon").title = "Quantize recording on or off. Right-click or hold to choose the grid (" + QG[G.qg | 0][0] + ").";
  const LN = S.tracks.map((t) => t.steps.length),
    CN = {};
  LN.forEach((n) => (CN[n] = (CN[n] || 0) + 1));
  const MD = +Object.keys(CN).sort((a, b) => CN[b] - CN[a] || a - b)[0];
  [...$("pxgrid").children].forEach((b, i) => {
    const t = T.children[i];
    if (!t) return;
    if (LN[i] !== MD) b.dataset.len = LN[i];
    else delete b.dataset.len;
    ["sel", "muted", "soloed", "sdim", "msel", "lv"].forEach((c) => b.classList.toggle(c, t.classList.contains(c)));
    if (t.dataset.m) b.dataset.m = t.dataset.m;
    else delete b.dataset.m;
    if (b.innerHTML !== t.innerHTML) b.innerHTML = t.innerHTML;
    b.title = t.title;
  });
  $("padx").classList.toggle("pxk", PXK);
  $("pxpat").classList.toggle("on", PXP);
  $("pxpat").setAttribute("aria-pressed", PXP ? "true" : "false");
  $("pxpl").textContent = $("plabel").textContent;
  $("pxkb").classList.toggle("on", PXK);
  $("pxkb").setAttribute("aria-pressed", PXK ? "true" : "false");
  PXB.forEach(([a, o]) => {
    const x = $(a),
      y = $(o);
    x.className = y.className;
    x.disabled = y.disabled;
    x.setAttribute("aria-pressed", y.getAttribute("aria-pressed") ?? (y.classList.contains("on") ? "true" : "false"));
    if (x.dataset.i) {
      x.setAttribute("aria-label", y.getAttribute("aria-label") || "");
      if (x.innerHTML !== y.innerHTML) x.innerHTML = y.innerHTML;
    }
  });
}
const PXM = [];
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement,
  fsReq = () => {
    const d = document.documentElement;
    return d.requestFullscreen || d.webkitRequestFullscreen;
  },
  fsExit = () => document.exitFullscreen || document.webkitExitFullscreen;
function pxFsUi() {
  const b = $("fsbtn");
  b.hidden = !fsReq();
  b.setAttribute("aria-pressed", fsEl() ? "true" : "false");
  b.classList.toggle("on", !!fsEl());
}
$("fsbtn").onclick = () => {
  try {
    if (fsEl()) {
      const x = fsExit();
      x && x.call(document);
    } else {
      const r = fsReq();
      if (r) {
        const p = r.call(document.documentElement);
        p && p.catch && p.catch(() => {});
      }
    }
  } catch (_) {}
};
["fullscreenchange", "webkitfullscreenchange"].forEach((n) => document.addEventListener(n, pxFsUi));
function pxMove(on) {
  if (on) {
    ["octrow", "keys", "arprow"].forEach((id) => {
      const el = $(id),
        ph = document.createComment("");
      el.before(ph);
      $("pxkeys").appendChild(el);
      PXM.push([el, ph]);
    });
  } else
    PXM.splice(0)
      .reverse()
      .forEach(([el, ph]) => ph.replaceWith(el));
}
function pxOpen(on) {
  if (on === PXO) return;
  PXO = on;
  if (!on) pxqm.hidden = true;
  pxMove(on);
  pxPats();
  $("padx").hidden = !on;
  document.body.style.overflow = on ? "hidden" : "";
  $("pxbtn").setAttribute("aria-pressed", on ? "true" : "false");
  const lr = $("lvrow");
  if (on) {
    PXH = { p: lr.parentNode, n: lr.nextSibling };
    $("pxlvc").appendChild(lr);
    pxPaint();
    $("pxclose").focus();
  } else if (PXH) {
    PXH.p.insertBefore(lr, PXH.n);
    PXH = null;
    $("pxbtn").focus();
  }
}
function pxPats() {
  const on = PXO && PXP,
    pb = $("pats"),
    c = $("pxpc");
  if (on && !PXPH) {
    PXPH = document.createComment("");
    pb.before(PXPH);
    c.appendChild(pb);
    c.hidden = false;
  } else if (!on && PXPH) {
    PXPH.replaceWith(pb);
    PXPH = null;
    c.hidden = true;
  }
}
new MutationObserver(() => {
  if (PXO) $("pxpl").textContent = $("plabel").textContent;
}).observe($("plabel"), { childList: true, characterData: true, subtree: true });
$("pxpat").onclick = () => {
  PXP = !PXP;
  try {
    localStorage.setItem("digibox.pxp", PXP ? "1" : "0");
  } catch (_) {}
  pxPats();
  pxPaint();
};
$("pxkb").onclick = () => {
  PXK = !PXK;
  try {
    localStorage.setItem("digibox.pxk", PXK ? "1" : "0");
  } catch (_) {}
  pxPaint();
};
$("pxbtn").onclick = () => pxOpen(!PXO);
$("pxclose").onclick = () => pxOpen(false);
PXB.forEach(([a, o]) => {
  $(a).onclick = () => {
    if (LPK) return;
    $(o).click();
  };
});
const pxqm = document.createElement("div");
pxqm.id = "pxqm";
pxqm.hidden = true;
pxqm.setAttribute("role", "menu");
pxqm.setAttribute("aria-label", "Quantize grid");
$("padx").appendChild(pxqm);
function pxqClose() {
  pxqm.hidden = true;
}
function pxqOpen() {
  pxqm.innerHTML = "";
  const hd = document.createElement("div");
  hd.className = "tmh";
  hd.textContent = "Quantize grid";
  pxqm.appendChild(hd);
  QG.forEach(([n], i) => {
    const b = document.createElement("button");
    b.className = "btn" + ((G.qg | 0) === i ? " on" : "");
    b.textContent = n + " note" + (n.endsWith("T") ? " (triplet)" : "");
    b.onclick = (e) => {
      e.stopPropagation();
      G.qg = i;
      S.msg = "Quantize grid set to " + n + ".";
      $("qg").value = i;
      paint();
      pxqClose();
    };
    pxqm.appendChild(b);
  });
  pxqm.hidden = false;
  const r = $("pxqon").getBoundingClientRect();
  pxqm.style.left = Math.max(8, Math.min(r.left, innerWidth - pxqm.offsetWidth - 8)) + "px";
  pxqm.style.top = Math.min(r.bottom + 6, innerHeight - pxqm.offsetHeight - 8) + "px";
}
lpAttach($("pxqon"), 0, () => pxqOpen());
addEventListener(
  "pointerdown",
  (e) => {
    if (!pxqm.hidden && !pxqm.contains(e.target)) pxqClose();
  },
  true,
);
["qon", "undo"].forEach((id) =>
  new MutationObserver(() => {
    if (PXO) pxPaint();
  }).observe($(id), { attributes: true }),
);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && PXO) {
    if (!pxqm.hidden) pxqClose();
    else pxOpen(false);
  }
});

pxFsUi();
buildK();
buildKeys();
buildMix();
paint();
loadSaved();
loadSnap();
(async () => {
  for (let i = 0; i < S.tracks.length; i++) {
    try {
      await bake(i);
    } catch (e) {}
  }
  paint();
})();
requestAnimationFrame(frame);

bootDone();
document.body.classList.remove("boot");
