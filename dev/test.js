/* Copyright (c) 2026 Joshua Shultz. All rights reserved. See LICENSE.txt. */
/* Automatic tests. They use a throwaway browser profile, so they never touch real projects.
   Setup once:  npm install playwright && npx playwright install chromium
   Run:         node dev/test.js            (or CHROME=/path/to/chrome node dev/test.js)
   Some only:   node dev/test.js ratchet */
const http = require("http"),
  fs = require("fs"),
  path = require("path"),
  root = path.join(__dirname, "..");
const { chromium } = require("playwright");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let slow = 0;
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
  setTimeout(
    () =>
      r
        .writeHead(200, { "content-type": TYPES[path.extname(f)] || "text/plain", "cache-control": "no-store" })
        .end(fs.readFileSync(f)),
    f.endsWith(".js") ? slow : 0,
  );
});
/* helpers that run inside the page */
const IN = `const wait=n=>new Promise(r=>setTimeout(r,n));init();
const tone=(s,f)=>{const b=ctx.createBuffer(2,44100*s,44100);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=Math.sin(i*f)*.5}return b};
const heard=()=>S.tracks[0].buf?+S.tracks[0].buf.getChannelData(0)[10].toFixed(3):0;
const load=(b,n)=>{S.sel=0;addPool(b,n);useBuf(b,n);paint()};`;
const run = (page, code) => page.evaluate(`(async()=>{${IN}${code}})()`);
const tests = {
  "loads without errors": async ({ open }) => {
    const p = await open();
    return (
      (await p.evaluate("S.tracks.length")) === 16 && !(await p.evaluate("document.body.classList.contains('boot')"))
    );
  },
  "loads without errors on a slow connection": async ({ open }) => {
    slow = 60;
    try {
      const p = await open(undefined, 6000);
      return !(await p.evaluate("document.body.classList.contains('boot')"));
    } finally {
      slow = 0;
    }
  },
  "plays the pattern": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `let n=0;const f=trig0;trig0=(...a)=>{n++;return f(...a)};start();await wait(2500);stop();return n>8&&S.step===null`,
    );
  },
  "saved kits and sounds come back": async ({ open }) => {
    let p = await open();
    await run(
      p,
      `await dbSet([{id:"u1",name:"K",bufs:Array(16).fill(serBuf(tone(.01,.1)))}],"kits");await dbSet([{id:"s1",name:"S",p:{...DEF},buf:serBuf(tone(.01,.1))}],"sounds")`,
    );
    p = await open();
    return p.evaluate("KU.length===1&&SN.length===1");
  },
  "an edit survives closing the tab straight away": async ({ open }) => {
    const p = await open();
    await p.evaluate("$('bpm').value=133;$('bpm').oninput()");
    await p.waitForTimeout(100);
    await p.close({ runBeforeUnload: true });
    return (await (await open()).evaluate("$('bpm').value")) === "133";
  },
  "a step edit writes no audio": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `load(tone(1,.03),"a");await wait(1500);let n=0;const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(String(k).startsWith("s:"))n++;return put.call(this,v,k)};S.tracks[3].steps[1].on=!S.tracks[3].steps[1].on;paint();await wait(1500);return n===0&&$("svs").textContent==="Saved"`,
    );
  },
  "a sample survives a reload, unused ones are cleaned up": async ({ open }) => {
    let p = await open();
    await run(
      p,
      `load(tone(1,.03),"a");addPool(tone(1,.05),"gone");await wait(800);POOL.pop();paint();await wait(1500)`,
    );
    p = await open();
    return run(
      p,
      `const db=await idb(),k=await new Promise(r=>{db.transaction("kv").objectStore("kv").getAllKeys().onsuccess=e=>r(e.target.result)});return heard()===.148&&k.filter(x=>x.startsWith("s:")).length===POOL.length`,
    );
  },
  "projects from the older storage format open": async ({ open }) => {
    let p = await open();
    await run(
      p,
      `load(tone(1,.03),"a");$("bpm").value=97;loaded=false;clearTimeout(svT);const o=snap(),db=await idb();await new Promise(r=>{const t=db.transaction("kv","readwrite"),s=t.objectStore("kv");s.clear();s.put(o,"project");t.oncomplete=r});localStorage.clear()`,
    );
    p = await open();
    return run(
      p,
      `await wait(1500);return heard()===.148&&$("bpm").value==="97"&&!!(await dbGet("project"))&&!!(await dbGet("project2"))`,
    );
  },
  "a second tab warns and does not overwrite": async ({ open }) => {
    const a = await open(),
      b = await open();
    if (await a.evaluate("!$('tabbar').hidden")) return "false alarm from opening a tab";
    await a.evaluate("$('bpm').value=140;$('bpm').oninput()");
    await a.waitForTimeout(1500);
    await b.evaluate("$('bpm').value=90;paint()");
    await b.waitForTimeout(1500);
    return (await b.evaluate("!$('tabbar').hidden")) && (await (await open()).evaluate("$('bpm').value")) === "140";
  },
  "undo and redo bring samples back": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `await wait(900);load(tone(1,.03),"a");await wait(900);load(tone(1,.07),"b");await wait(900);const r=[heard()];undo();r.push(heard());undo();r.push(heard());redo();redo();r.push(heard());return r.join()==="0.322,0.148,0,0.322"||r.join()`,
    );
  },
  "a project file round trip keeps samples": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `load(tone(1,.03),"a");const d=snap();newProj();if(heard()!==0)return "New did not clear";restore(d);return heard()===.148`,
    );
  },
  "ratchets: evenly spaced hits, volume shape, short notes": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `const tr=S.tracks[0],h=[];const f=trig;trig=(...a)=>h.push(a);const st=tr.steps[0];st.lk={rt:4,rv:1,gate:2};fireStep(0,0,1,.2,{},1.2,0);trig=f;
      const t=h.map(x=>+x[2].toFixed(3)).join(),v=h.map(x=>x[4].level);
      return t==="1,1.05,1.1,1.15"&&v[0]<v[3]&&Math.abs(v[3]-tr.p.level)<1e-9&&h[0][4].gate<.25||t+" "+v`,
    );
  },
  "ratchets last their length, live and exported alike, and the next step cuts them": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `newProj();$("bpm").value=150;const sd=.1,s=S.tracks[0].steps;s[0].on=true;s[0].lk={rt:1.5,rl:4};s[8].on=true;s[8].lk={rt:2,rl:8};s[10].on=true;paint();
      const f=trig0;let h=[];trig0=(ti,si,t,...a)=>{if(ti===0&&si>=0)h.push(t);return f(ti,si,t,...a)};
      start();await wait(1500);stop();const L=h.map(x=>x-h[0]).filter(x=>x<1.55).map(x=>+(x/sd).toFixed(2));h=[];
      await buildMaster({src:"pat",loops:1,tail:0,bits:32},()=>{});const X=h.map(x=>+(x/sd).toFixed(2));trig0=f;
      const want=[0,.67,1.33,2,2.67,3.33,8,8.5,9,9.5,10].join();return X.join()===want&&L.join()===want||L+" | "+X`,
    );
  },
  "Fill repeats a held pad on the beat, and stops when let go": async ({ open }) => {
    const p = await open();
    await run(
      p,
      `newProj();$("bpm").value=150;RPT.q=RPQ.findIndex(r=>r[0]==="1/16T");window.H=[];const f=trig;trig=(ti,si,t,...a)=>{if(!(ctx instanceof OfflineAudioContext)&&ti===5)H.push(t);return f(ti,si,t,...a)};paint();start();await wait(300)`,
    );
    await p.keyboard.down("f");
    const b = await p.locator("#tracks .tr").nth(5).boundingBox();
    await p.mouse.move(b.x + 9, b.y + 9);
    await p.mouse.down();
    await p.waitForTimeout(900);
    await p.mouse.up();
    const r = await run(
      p,
      `const n=H.length;await wait(300);const c=[...RPT.clock].filter(x=>x[0]%2===0).pop()[1],g=.1*2/3,off=H.map(t=>Math.abs((t-c.t)/g-Math.round((t-c.t)/g)));return n>=11&&n<=15&&H.length===n&&Math.max(...off.slice(1))<.02&&S.sel===5&&$("tmenu").hidden||JSON.stringify([n,H.length,Math.max(...off)])`,
    );
    await p.keyboard.up("f");
    return r;
  },
  "Fill repeats when stopped, and a pad without Fill plays once": async ({ open }) => {
    const p = await open();
    await run(
      p,
      `newProj();RPT.q=6;window.H=[];const f=trig;trig=(...a)=>{!(ctx instanceof OfflineAudioContext)&&H.push(a[2]);return f(...a)}`,
    );
    const pad = p.locator("#tracks .tr").nth(2),
      b = await pad.boundingBox();
    const hold = async (ms) => {
      await p.evaluate("H.length=0");
      await p.mouse.move(b.x + 9, b.y + 9);
      await p.mouse.down();
      await p.waitForTimeout(ms);
      await p.mouse.up();
      return p.evaluate("H.length");
    };
    const once = await hold(500);
    await p.click("#fillbtn");
    const many = await hold(500);
    return (once === 1 && many >= 7 && many <= 10) || once + " / " + many;
  },
  "a recorded repeat plays back the same, at every rate": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `const bad=[],f=trig0;for(let q=0;q<RPQ.length;q++){newProj();$("bpm").value=150;G.swing=2;RPT.q=q;paint();let h=[];trig0=(ti,si,t,...a)=>{if(!(ctx instanceof OfflineAudioContext)&&ti===3)h.push(t);return f(ti,si,t,...a)};
        S.rec=true;S.fillL=true;start();await wait(150);padDown(3,"x");T.children[3].dispatchEvent(new MouseEvent("click",{detail:0}));const c0=()=>RPT.clock.get(16);await wait(20);RPT.zero=RPT.clock.get(0).t;while(!c0()||ctx.currentTime<c0().t+.02)await wait(3);padUp("x");S.fillL=false;fillUi();S.rec=false;
        await wait(1500);stop();const z=RPT.zero,y=z+1.6,pick=(o)=>h.map(t=>+((t-o)/.1).toFixed(2)).filter(x=>x>1.05&&x<15.98),A=pick(z).slice(1),B=pick(y).slice(1);trig0=f;
        const ok=A.length>1&&A.every(a=>B.some(b=>Math.abs(a-b)<.06))&&B.length===A.length;if(!ok)bad.push(RPQ[q][0]+" live "+A+" back "+B)}return bad.length===0||bad.join(" ## ")`,
    );
  },
  "16 Levels pads repeat their own value": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `newProj();S.sel=4;S.lv=true;LV.sp="pitch";LV.root=0;RPT.q=6;S.fillL=true;fillUi();paint();const h=[],f=trig;trig=(...a)=>{!(ctx instanceof OfflineAudioContext)&&h.push(a);return f(...a)};padDown(7,"x");T.children[7].dispatchEvent(new MouseEvent("click",{detail:0}));await wait(300);padUp("x");trig=f;return h.length>3&&h.every(a=>a[0]===4&&a[4].tune===S.tracks[4].p.tune+7)||JSON.stringify(h.map(a=>[a[0],a[4]]))`,
    );
  },
  "ratchets sound on every engine and in an export": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `newProj();S.tracks[0].steps[0].on=true;const peaks=async()=>{const b=await buildMaster({src:"pat",loops:1,tail:0,bits:32},()=>{}),a=await b.arrayBuffer(),v=new DataView(a);let i=12;while(v.getUint32(i,false)!==0x64617461)i+=8+v.getUint32(i+4,true);return new Float32Array(a.slice(i+8,i+8+v.getUint32(i+4,true)))};
      const energy=(x,s0,s1)=>{let e=0;for(let i=Math.floor(s0*44100)*2;i<s1*88200;i++)e+=x[i]*x[i];return e};const sd=60/112/4,bad=[];
      for(const m of [0,5,6,7,8]){S.tracks[0].p.mach=m;S.tracks[0].p.ad=.05;S.tracks[0].p.ar=.02;S.tracks[0].steps[0].lk={};const a=await peaks();S.tracks[0].steps[0].lk={rt:4};const b=await peaks();if(!(energy(b,sd*.75,sd)>energy(a,sd*.75,sd)*1.2)||b.some(x=>!isFinite(x)))bad.push(m+":"+energy(a,sd*.75,sd)+"/"+energy(b,sd*.75,sd))}
      return bad.length===0||bad.join()`,
    );
  },
  "Stop silences the rest of a ratchet": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `$("bpm").value=40;newProj();$("bpm").value=40;S.tracks[0].steps[0].on=true;S.tracks[0].steps[0].lk={rt:8};start();await wait(130);const w=S.tracks[0].allV.filter(x=>x.t0>ctx.currentTime);stop();return w.length>2&&w.every(x=>x.lv.gain.value===0)||w.length`,
    );
  },
  "Fill plays fill steps only while it is on": async ({ open }) => {
    const p = await open();
    const r = await run(
      p,
      `newProj();$("bpm").value=240;const s=S.tracks[0].steps;s.forEach((x,i)=>{x.on=true;x.cond=i%2?"fill":"nofill"});let h=[];const f=trig0;trig0=(ti,si,...a)=>{if(si>=0)h.push(si%2);return f(ti,si,...a)};paint();start();await wait(700);const off=h.slice();window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyF"}));await wait(300);h.length=0;await wait(700);const on=h.slice();window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyF"}));const after=fillOn();stop();return off.length>3&&on.length>3&&off.every(x=>x===0)&&on.every(x=>x===1)&&!after||JSON.stringify([off,on,after])`,
    );
    if (r !== true) return r;
    await p.click("#fillbtn");
    const latched = await p.evaluate("fillOn()&&$('fillbtn').classList.contains('on')");
    await p.click("#fillbtn");
    return latched && !(await p.evaluate("fillOn()"));
  },
  "a recorded performance replays and exports fills": async ({ open }) => {
    const p = await open();
    return run(
      p,
      `newProj();S.tracks[0].steps.forEach(x=>{x.on=true;x.cond="fill"});paint();$("bpm").value=240;PR.arm=true;start();await wait(400);fillDown("t");await wait(700);fillUp("t",true);await wait(500);stop();await wait(200);const f=PR.ev.filter(e=>e.k==="f");let n=0;const g=trig0;trig0=(...a)=>{n++;return g(...a)};S.gon=true;PR.rep=true;S.grep=false;start();await wait(1500);stop();return f.length===2&&f[0].v&&!f[1].v&&n>2&&n<16||JSON.stringify([f,n])`,
    );
  },
  "copy and paste a step from the right-click menu": async ({ open }) => {
    const p = await open();
    await run(
      p,
      `newProj();Object.assign(S.tracks[0].steps[2],{on:true,cond:"1:2",lk:{cut:.4,rt:3,rv:-1,mt:.25}});paint()`,
    );
    const st = p.locator("#grid .st");
    await st.nth(2).click({ button: "right" });
    if (await p.locator("#nmpa").isEnabled()) return "Paste was on before a copy";
    await p.click("#nmcp");
    await p.locator("#tracks .tr").nth(4).click();
    await st.nth(7).click({ button: "right" });
    await p.click("#nmpa");
    return p.evaluate(
      `(()=>{const a=S.tracks[0].steps[2],b=S.tracks[4].steps[7],same=JSON.stringify(a)===JSON.stringify(b);b.lk.cut=.9;return same&&a.lk.cut===.4})()`,
    );
  },
  "Shift-click selects steps and the menu changes them all": async ({ open }) => {
    const p = await open(),
      st = p.locator("#grid .st"),
      sh = { modifiers: ["Shift"] };
    await run(p, `newProj();[1,4,7].forEach(j=>S.tracks[0].steps[j].on=true);S.tracks[0].steps[9].on=true;paint()`);
    for (const j of [1, 4, 7]) await st.nth(j).click(sh);
    if ((await p.locator(".st.ssel").count()) !== 3 || !(await p.evaluate("S.tracks[0].steps[1].on")))
      return "selecting changed the steps";
    await st.nth(4).click({ button: "right" });
    await p.selectOption("#nmc", "fill");
    await p.selectOption("#nmrt", "3");
    await p.click("#nmp");
    const r = await p.evaluate(
      "S.tracks[0].steps.map((s,j)=>s.cond==='fill'&&s.lk.rt===3&&s.lk.mt>0?j:-1).filter(j=>j>=0).join()+'|'+S.tracks[0].steps[9].cond",
    );
    await p.click("#nmd");
    await p.selectOption("#cond", "1:2");
    const card = await p.evaluate("S.tracks[0].steps.filter(s=>s.cond==='1:2').length+'|'+$('stl').textContent");
    await st.nth(9).click({ button: "right" });
    await p.selectOption("#nmc", "2:2");
    await p.click("#nmd");
    const one = await p.evaluate("S.tracks[0].steps.filter(s=>s.cond==='2:2').length+'|'+SSEL.size");
    return (r === "1,4,7|always" && card === "3|3 steps" && one === "1|0") || [r, card, one].join(" / ");
  },
  "Sel taps select steps, and Esc, a plain tap or Sel off clears them": async ({ open }) => {
    const p = await open(),
      st = p.locator("#grid .st"),
      n = () => p.evaluate("SSEL.size");
    await p.evaluate("newProj();paint()");
    const r = [];
    await p.click("#selmode");
    await st.nth(0).click();
    await st.nth(3).click();
    r.push(await n(), await p.evaluate("S.tracks[0].steps.some(s=>s.on)"));
    await p.keyboard.press("Escape");
    r.push(await n());
    await st.nth(5).click();
    await p.click("#selmode");
    r.push(await n());
    await st.nth(5).click({ modifiers: ["Shift"] });
    await st.nth(6).click();
    r.push(await n(), await p.evaluate("S.tracks[0].steps[6].on"));
    await st.nth(5).click({ modifiers: ["Shift"] });
    await p.locator("#tracks .tr").nth(2).click();
    r.push(await n());
    return r.join() === "2,false,0,0,0,true,0" || r.join();
  },
  "Lock mode sets the same lock on every selected step, and Undo is exact": async ({ open }) => {
    const p = await open(),
      st = p.locator("#grid .st");
    await run(p, `newProj();S.tracks[0].steps[2].lk={cut:.2,res:.3};paint();await wait(900)`);
    await p.click("#lockmode");
    await st.nth(2).click();
    for (const j of [5, 8]) await st.nth(j).click({ modifiers: ["Shift"] });
    return run(
      p,
      `await wait(900);const L=()=>[2,5,8].map(j=>JSON.stringify(S.tracks[0].steps[j].lk)).join(" ");const a=L();knobInput("cut",.7);paint();await wait(900);const b=L();undo();await wait(100);const c=L();
      return a==='{"cut":0.2,"res":0.3} {} {}'&&b==='{"cut":0.7,"res":0.3} {"cut":0.7} {"cut":0.7}'&&c===a||[a,b,c].join(" / ")`,
    );
  },
  "Seq page: Shift-drag selects across tracks, copy and paste keep the shape": async ({ open }) => {
    const p = await open(),
      cell = (t, j) => p.locator(`#sqgrid .sc[data-t="${t}"][data-j="${j}"]`);
    await run(
      p,
      `newProj();S.tracks[1].steps[2].on=true;S.tracks[2].steps[3].on=true;S.tracks[2].steps[3].cond="1:4";paint()`,
    );
    await p.click("#seqbtn");
    await p.keyboard.down("Shift");
    const a = await cell(1, 2).boundingBox(),
      b = await cell(2, 3).boundingBox();
    await p.mouse.move(a.x + 5, a.y + 5);
    await p.mouse.down();
    await p.mouse.move(b.x + 5, b.y + 5, { steps: 6 });
    await p.mouse.up();
    await p.keyboard.up("Shift");
    const n = await p.evaluate("[selHas(1,2),selHas(2,3)].join()");
    await cell(2, 3).click({ button: "right" });
    await p.click("#nmcp");
    await cell(6, 9).click({ button: "right" });
    await p.click("#nmpa");
    const r = await p.evaluate(
      "[S.tracks[6].steps[9].on,S.tracks[7].steps[10].on,S.tracks[7].steps[10].cond,S.tracks[1].steps[2].on].join()",
    );
    return (n === "true,true" && r === "true,true,1:4,true") || n + " / " + r;
  },
  "one copied step pastes onto a whole selection": async ({ open }) => {
    const p = await open(),
      st = p.locator("#grid .st");
    await run(p, `newProj();Object.assign(S.tracks[0].steps[0],{on:true,cond:"fill",lk:{rt:2}});paint()`);
    await st.nth(0).click({ button: "right" });
    await p.click("#nmcp");
    for (const j of [3, 6, 12]) await st.nth(j).click({ modifiers: ["Shift"] });
    await st.nth(6).click({ button: "right" });
    await p.click("#nmpa");
    return (await p.evaluate("S.tracks[0].steps.filter(s=>s.on&&s.cond==='fill'&&s.lk.rt===2).length")) === 4;
  },
  "Fill sits with the pads on a desktop and by Rec on a phone": async ({ open }) => {
    const a = await open(),
      b = await open({ width: 390, height: 844 });
    return (
      (await a.evaluate("$('fillbtn').closest('#tkc')!==null")) &&
      (await b.evaluate("$('fillbtn').closest('#pgrp')!==null"))
    );
  },
  "phone: all steps on the first screen, nothing sideways": async ({ open }) => {
    for (const [w, h] of [
      [360, 640],
      [390, 844],
      [430, 932],
    ]) {
      const p = await open({ width: w, height: h });
      const r = await p.evaluate(
        "({w:document.documentElement.scrollWidth,b:document.querySelector('#grid').getBoundingClientRect().bottom,s:$('scope').getBoundingClientRect().bottom,l:$('lpb').getBoundingClientRect().top})",
      );
      if (r.w > w || r.b > h || r.l < r.s) return w + ": " + JSON.stringify(r);
      await p.close();
    }
    return true;
  },
};
(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  let bad = 0;
  for (const file of ["index.html", "dist/digibox.html"]) {
    if (!fs.existsSync(path.join(root, file))) continue;
    console.log("\n" + file);
    for (const [name, fn] of Object.entries(tests)) {
      if (process.argv[2] && !name.includes(process.argv[2])) continue;
      const c = await browser.newContext({ viewport: { width: 1280, height: 900 } }),
        errors = [];
      const open = async (size, ms = 2500) => {
        const p = await c.newPage();
        if (size) await p.setViewportSize(size);
        p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(`http://localhost:${server.address().port}/${file}`);
        await p.waitForTimeout(ms);
        return p;
      };
      let r;
      try {
        r = await fn({ open });
      } catch (e) {
        r = e.message.split("\n")[0];
      }
      const ok = r === true && !errors.length;
      if (!ok) bad++;
      console.log((ok ? "  ok    " : "  FAIL  ") + name + (ok ? "" : "  -> " + [r, ...errors].join(" | ")));
      await c.close();
    }
  }
  await browser.close();
  server.close();
  console.log(bad ? "\n" + bad + " failed" : "\nAll passed");
  process.exit(bad ? 1 : 0);
})();
