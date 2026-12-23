/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* 00-basics.js: Database access and long-press menus, which other files use while they load. */
/* BOOT is done when every file has loaded. dbGet waits for it, so stored data never arrives while functions are still missing. */
let bootDone;
const BOOT = new Promise((r) => (bootDone = r));
/* The open database connection. It stays open so a save can start at once when the page is being closed. */
var DBP, DBH;
function idb() {
  return (
    DBP ||
    (DBP = new Promise((res, rej) => {
      const r = indexedDB.open("digibox", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => {
        const d = r.result,
          drop = () => {
            DBP = null;
            DBH = null;
          };
        DBH = d;
        d.onclose = drop;
        d.onversionchange = () => {
          d.close();
          drop();
        };
        res(d);
      };
      r.onerror = () => {
        DBP = null;
        rej(r.error);
      };
    }))
  );
}

async function dbSet(v, k = "project") {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction("kv", "readwrite");
    t.objectStore("kv").put(v, k);
    t.oncomplete = res;
    t.onerror = () => rej(t.error);
  });
}

async function dbGet(k = "project") {
  await BOOT;
  const db = await idb();
  return new Promise((res, rej) => {
    const r = db.transaction("kv").objectStore("kv").get(k);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function lpAttach(el, i, open) {
  open = open || ((...a) => openTM(...a));
  let tm = 0,
    x0 = 0,
    y0 = 0;
  /* holding a track pad repeats it while Fill is on, so it must not open the menu */
  const repeating = () => el.parentNode === T && HOLD.size > 0 && fillMe();
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (S.lv && el.parentNode === T) return;
    if (repeating()) return;
    open(i, e.clientX, e.clientY);
  });
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    if (S.lv && el.parentNode === T) return;
    x0 = e.clientX;
    y0 = e.clientY;
    clearTimeout(tm);
    tm = setTimeout(() => {
      tm = 0;
      if (repeating()) return;
      LPK = true;
      open(i, x0, y0);
    }, 500);
  });
  const cancel = () => {
    clearTimeout(tm);
    tm = 0;
  };
  el.addEventListener("pointermove", (e) => {
    if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) cancel();
  });
  el.addEventListener("pointerup", () => {
    cancel();
    if (LPK) setTimeout(() => (LPK = false), 60);
  });
  el.addEventListener("pointercancel", cancel);
}

/* localStorage that never throws */
const lsGet = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  lsSet = (k, v) => {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  };
