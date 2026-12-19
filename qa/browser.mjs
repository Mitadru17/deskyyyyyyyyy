import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const out = process.env.QA_OUT || path.join(os.tmpdir(),"neon-qa-evidence");
const kit = process.env.QA_PLAYWRIGHT;
const installed = kit ? import(kit) : import("playwright").catch(()=>import("/opt/codex/cua_node/lib/node_modules/playwright/index.mjs"));
const { chromium } = await installed;
const types = { html:"text/html", css:"text/css", js:"text/javascript", mjs:"text/javascript", webp:"image/webp", png:"image/png", jpg:"image/jpeg", svg:"image/svg+xml", json:"application/json", woff2:"font/woff2", ico:"image/x-icon" };
const serve = !process.env.GAME_URL && createServer(async(req,res) => {
  try {
    const p = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    const f = path.resolve(root, "."+(p === "/" ? "/index.html" : p));
    if(!f.startsWith(root+path.sep)) return res.writeHead(403).end();
    const s = await fs.stat(f);
    if(!s.isFile()) return res.writeHead(404).end();
    res.writeHead(200,{"content-type":types[f.split(".").pop()]||"application/octet-stream","content-length":s.size});
    createReadStream(f).pipe(res);
  } catch { res.writeHead(404).end(); }
});
if(serve) await new Promise(r => serve.listen(0,"127.0.0.1",r));
const u = new URL(process.env.GAME_URL || ("http://127.0.0.1:"+serve.address().port));
u.searchParams.set("qa", "1");

await fs.mkdir(out, {recursive:true});
const browser = await chromium.launch({headless:true, executablePath:process.env.QA_CHROMIUM || undefined, args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
const errors = [], results = [];
const check = async(name, fn) => {
  try { await fn(); results.push({name,status:"pass"}); console.log("PASS",name); }
  catch(err) { results.push({name,status:"FAIL",error:String(err?.stack||err)}); console.error("FAIL",name,err?.stack||err); }
};
const view = async(name,box,isMobile=false,extra={}) => {
  const c = await browser.newContext({viewport:box, deviceScaleFactor:1, isMobile, hasTouch:isMobile, ...extra});
  const p = await c.newPage();
  p.setDefaultTimeout(4500);
  p.on("pageerror", e => errors.push(name+" JS: "+e.message));
  p.on("response", r => {
    if(r.url().startsWith(u.origin) && r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(name+" network: "+r.status()+" "+r.url());
  });
  const res = await p.goto(u.href,{waitUntil:"load",timeout:15000});
  assert.ok(res.ok(), "game document failed to load: "+res.status());
  return {c,p};
};
const image = (p,name) => p.screenshot({path:path.join(out,name+".png"),animations:"disabled"});
const snapshot = p => p.evaluate(() => {
  let hook=window.__gameQA;
  if(typeof hook==="function") return hook();
  return hook?.snapshot?.() ?? window.game?.snapshot?.() ?? null;
});
const wait = (p,ms) => p.waitForTimeout(ms);
const clickFirst = async (options) => {
  for (const item of options) if (await item.first().isVisible()) { await item.first().click(); return true; }
  return false;
};
const buttons = (p,name) => p.getByRole("button",{name});
const go = async p => {
  const was = await snapshot(p);
  await clickFirst([p.locator('[data-action="start"], #start, #start-btn, #play'),buttons(p,/start|play|begin|deploy|new game|enter/i)]);
  await p.locator("canvas").first().waitFor({state:"visible"});
  const next = await snapshot(p);
  if (next && (was?.state === "menu" || next.state === "menu"))
    assert.ok(["playing", "running"].includes(next.state), "expected playing after Start, got "+next.state);
};
const canv = async p => {
  const m = await p.locator("canvas").first().evaluate(c => {
    const r=c.getBoundingClientRect(), cc=c.getContext("2d");
    let count=0,s=new Set();
    if(cc) {
      const d=cc.getImageData(0,0,c.width,c.height).data;
      for(let i=0;i<d.length;i+=4*29) { if(d[i+3])count++; s.add(d[i]+":"+d[i+1]+":"+d[i+2]+":"+d[i+3]); if(s.size>=256)break; }
    }
    return {w:r.width,h:r.height,l:r.x,t:r.y,px:c.width,py:c.height,colors:s.size,count};
  });
  assert.ok(m.w>100&&m.h>100&&m.px>100&&m.py>100, "canvas dimensions too small: "+JSON.stringify(m));
  assert.ok(m.colors>12&&m.count>100,"canvas looks blank: "+JSON.stringify(m));
  return m;
};
const geometry = p => p.evaluate(() => {
  const cand=[...document.querySelectorAll("canvas, [data-game-screen], #game, #stage")];
  const values=cand.map(el=>{const b=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,x:b.x,y:b.y,w:b.width,h:b.height,transform:getComputedStyle(el).transform};});
  const overflow= { x:document.documentElement.scrollWidth-window.innerWidth,y:document.documentElement.scrollHeight-window.innerHeight };
  return {values,overflow,w:innerWidth,h:innerHeight};
});
const touchControl = async (p,dir) => {
  const tests=[
    p.locator('[data-hold="'+dir+'"],[data-control="'+dir+'"],[data-input="'+dir+'"],[data-key="'+dir+'"],[data-action="'+dir+'"]'),
    buttons(p,{left:/move left|^left$|←|◀|‹/i,right:/move right|^right$|→|▶|›/i,jump:/jump|^up$|↑|⤒/i,dash:/dash|boost|⚡/i}[dir]),
  ];
  for (let t of tests) if(await t.first().isVisible()) return t.first().boundingBox();
  return null;
};
const touchHold = async (cdp, points, delay) => {
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points.map((p,i)=>({x:p.x+p.width/2,y:p.y+p.height/2,id:i,radiusX:5,radiusY:5}))});
  await new Promise(r=>setTimeout(r,delay));
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
};
const touchSeq = async(cdp, steps) => {
  let old=[];
  for(const {points,ms} of steps){
    const now=points.map(({r,id})=>({x:r.x+r.width/2,y:r.y+r.height/2,id,radiusX:4,radiusY:4}));
    const type=now.length>old.length?"touchStart":now.length<old.length?"touchEnd":"touchMove";
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:now});
    if(ms) await new Promise(r=>setTimeout(r,ms));
    old=now;
  }
  if(old.length) await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
};
let desktop,mobile,landscape,locked;
try {
  await check("Desktop loads, starts, draws and accepts keyboard input",async()=>{
    desktop = await view("desktop",{width:1440,height:900});
    const {p}=desktop;
    await image(p,"desktop-start");
    await go(p);
    await wait(p,280);
    await canv(p);
    const a=await snapshot(p);
    await p.keyboard.down("ArrowRight");
    await wait(p,280);
    const b=await snapshot(p);
    await p.keyboard.up("ArrowRight");
    if(a?.player&&b?.player) assert.ok(b.player.x>a.player.x+15,"ArrowRight didn't move the player");
    await p.keyboard.down("Space");
    await wait(p,105);
    const j=await snapshot(p);
    await p.keyboard.up("Space");
    if(b?.player&&j?.player) assert.ok((j.player.y<b.player.y-10)||j.player.vy < -30,"Space did not lift the player");
    await image(p,"desktop-playing");
  });
  await check("Keyboard pause and resume",async()=>{
    assert.ok(desktop,"desktop prerequisite");
    const {p}=desktop;
    await p.keyboard.press("Escape");
    await wait(p,100);
    const s=await snapshot(p);
    const resume=buttons(p,/resume|continue/i);
    assert.ok(s?.state==="paused" || await resume.count()>0 || await p.getByText(/paused/i).first().isVisible(),"Pause not discoverable after Escape");
    const clicked=await clickFirst([resume]);
    if(!clicked) await p.keyboard.press("Escape");
    await wait(p,100);
    const after=await snapshot(p);
    if(after) assert.notEqual(after.state,"paused","resume did not clear pause");
  });
  await check("iPhone-sized portrait loads and native touch steers the character",async()=>{
    mobile=await view("portrait",{width:390,height:844},true);
    const {c,p}=mobile;
    await image(p,"portrait-start");
    await go(p);
    await wait(p,170);
    await canv(p);
    const before=await snapshot(p);
    const right=await touchControl(p,"right");
    const jump=await touchControl(p,"jump");
    const dash=await touchControl(p,"dash");
    assert.ok(right&&jump&&dash,"mobile Right / Jump / Dash controls not all available");
    const cdp=await c.newCDPSession(p);
    await touchHold(cdp,[right],280);
    const after=await snapshot(p);
    if(before?.player&&after?.player) assert.ok(after.player.x>before.player.x+15,"touch Right didn't move the player");
    await touchSeq(cdp,[{points:[{r:right,id:0}],ms:35},{points:[{r:right,id:0},{r:jump,id:1}],ms:105},{points:[{r:right,id:0}],ms:80},{points:[],ms:0}]);
    const next=await snapshot(p);
    if(after?.player&&next?.player) assert.ok(next.player.x>after.player.x&&(!next.player.onGround || next.player.y<after.player.y-6),"multitouch Jump+Right didn't move in both axes");
    await image(p,"portrait-playing");
    let g=await geometry(p);
    assert.ok(g.overflow.x<=2,"portrait horizontal overflow: "+JSON.stringify(g));
  });
  await check("Landscape viewport uses game canvas and touch controls without horizontal overflow",async()=>{
    landscape=await view("landscape",{width:844,height:390},true);
    const {c,p}=landscape;
    await image(p,"landscape-start");
    await go(p);
    await wait(p,130);
    const d=await canv(p);
    const right=await touchControl(p,"right");
    const jump=await touchControl(p,"jump");
    assert.ok(right&&jump,"landscape controls unavailable");
    assert.ok(d.w>d.h,"landscape canvas is not wide");
    const cdp=await c.newCDPSession(p);
    await touchHold(cdp,[right],160);
    await image(p,"landscape-playing");
    const g=await geometry(p);
    assert.ok(g.overflow.x<=2,"landscape horizontal overflow: "+JSON.stringify(g));
  });
  await check("Portrait lock: explicit landscape control rotates game and touch still works",async()=>{
    locked=await view("rotation-lock",{width:390,height:844},true);
    const {c,p}=locked;
    await go(p);
    const option=[p.locator('[data-action="rotate"],[data-action="landscape"],#rotate,#rotate-btn,#rotate-screen'),buttons(p,/rotate|landscape|↻/i)];
    assert.ok(await clickFirst(option),"no rotation override control in portrait");
    await wait(p,200);
    const g=await geometry(p);
    assert.equal(g.w,390,"test simulates portrait-locked viewport, not a resized device");
    assert.ok(g.values.some(v=>v.transform!=="none" || (v.h>v.w*1.3&&v.h>500)),"game didn't switch to CSS landscape while viewport remained portrait: "+JSON.stringify(g));
    const right=await touchControl(p,"right");
    assert.ok(right,"rotated touch Right unavailable");
    const cdp=await c.newCDPSession(p);
    const b=await snapshot(p);
    await touchHold(cdp,[right],200);
    const a=await snapshot(p);
    if(a?.player&&b?.player) assert.ok(a.player.x>b.player.x+10,"touch elements not hit-testable in the rotated layout");
    await image(p,"locked-portrait-landscape");
  });
  await check("Reduced-motion visit is functional",async()=>{
    const {c,p}=await view("reduced-motion",{width:1280,height:720},false,{reducedMotion:"reduce"});
    try {
      await go(p);
      await wait(p,170);
      assert.ok(await p.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches));
      await canv(p);
    } finally { await c.close(); }
  });
  if(process.env.QA_SMOKE!=="1") await check("Complete all three districts through the browser UI",async()=>{
    const city = await browser.newContext({viewport:{width:1024,height:576},deviceScaleFactor:1,reducedMotion:"reduce"});
    const p = await city.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", e => errors.push("campaign JS: "+e.message));
    // Advance native game rAF callbacks at the physics tick rate. All
    // movement still enters through the game's actual keyboard listeners.
    await p.addInitScript(()=>{
      let q = new Map(), id=0, now=1000;
      window.requestAnimationFrame=fn=>{q.set(++id,fn);return id};
      window.cancelAnimationFrame=k=>q.delete(k);
      window.__qaFrames=(n)=>{
        for(let i=0;i<n;i++){
          const cur=q; q=new Map(); now+=1000/120;
          for(const f of cur.values()) f(now);
        }
        return window.__gameQA?.();
      };
    });
    const chapters=[
      [[1,51],[3,90],[1,17],[1,39],[3,90],[1,14],[3,90],[1,42],[3,18],[1,62],[3,88],[1,111],[1,19],[3,90],[1,7],[3,18],[1,62],[3,90],[1,13],[1,46]],
      [[1,55],[3,90],[1,5],[3,18],[1,62],[3,18],[1,70],[1,59],[3,89],[1,35],[3,46],[7,1],[3,43],[1,42],[1,138],[3,18],[1,62],[3,90],[1,79],[3,90],[1,15],[3,90],[1,11],[1,17]],
      [[1,63],[3,90],[1,5],[3,8],[1,53],[3,84],[1,1],[3,90],[1,25],[3,18],[1,62],[3,44],[7,1],[3,45],[1,20],[1,55],[3,90],[1,17],[3,4],[1,47],[3,80],[1,1],[3,8],[1,53],[3,82],[1,13],[3,44],[7,1],[3,45],[1,51],[3,18],[1,62],[1,61],[1,28]]
    ];
    const res=await p.goto(u.href,{waitUntil:"load"});
    assert.ok(res.ok()); await go(p);
    await p.evaluate(()=>window.__qaFrames(1));
    let mask=0;
    const setKeys=async(next)=>{
      for(const [b,k] of [[1,"ArrowRight"],[2,"Space"],[4,"ShiftLeft"]]){
        if((mask&b)!==(next&b)) await p.keyboard[(next&b)?"down":"up"](k);
      }
      mask=next;
    };
    for(const [level, chart] of chapters.entries()){
      let ran=0;
      for(const [m,n] of chart){
        await setKeys(m);
        const s=await p.evaluate(n=>window.__qaFrames(n),n); ran+=n;
        assert.ok(s,"expected QA snapshot");
        assert.equal(s.deaths,0,"chapter "+(level+1)+" frame "+ran+" fell at "+JSON.stringify(s.player));
      }
      await setKeys(0);
      const s=await snapshot(p);
      assert.equal(s.state,level===2?"won":"level-complete","chapter "+(level+1)+" not finished: "+JSON.stringify(s));
      assert.equal(s.checkpointIndex,[2,3,4][level]-1,"missed an expected checkpoint");
      await image(p,"district-"+(level+1)+"-complete");
      if(level<2){
        await buttons(p,/next district/i).click();
        // Modal focuses canvas on the next animation frame. The first
        // input is ArrowRight, which can be captured at document level.
      } else {
        assert.equal(s.score,30);
        assert.equal(s.total,39);
        assert.ok((await p.locator("#cover").innerText()).includes("CITY"));
        await buttons(p,/run it back|restart/i).first().click();
        const reset=await snapshot(p);
        assert.equal(reset.levelIndex,0);
        assert.equal(reset.score,0);
      }
    }
    await city.close();
  });
  await check("Game JavaScript and local assets produce no runtime failures",async()=>assert.deepEqual(errors,[]));
} finally {
  await browser.close();
  if(serve) serve.close();
  await fs.writeFile(path.join(out,"results.json"),JSON.stringify({target:u.href,results,errors},null,2)+"\n");
}
if(results.some(r=>r.status==="FAIL")) process.exitCode=1;

