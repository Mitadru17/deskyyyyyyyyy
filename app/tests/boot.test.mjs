import {test} from 'node:test'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const capture=process.env.CAPTURE_REGRESSION==='1'
const dir='../evidence/phase-4/design/v01/regression/'
const sizes=[[1440,900],[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[360,800],[844,390]]
const key='mury.desk.v1'

test('Gate 3 / opening sequence',async t=>{
  const compiled=process.env.PRODUCTION==='1'
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]+'?weather=clear&hour=16'
  const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome'})
  const errors=[],warnings=new Set(),sizesChecked=[]
  if(capture)await mkdir(dir+'screens',{recursive:true})
  let trace
  async function fresh(reduced=false,width=1440,height=900){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'})
    p.setDefaultTimeout(7000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',msg=>{
      if(msg.type()==='error')errors.push(msg.text())
      if(msg.type()==='warning')warnings.add(msg.text())
    })
    await p.addInitScript(()=>{
      window.log=[]
      const observe=()=>{
        const m=document.querySelector('main')
        if(!m)return
        const {phase,bank}=m.dataset
        if(phase!==window.log.at(-1)?.phase||bank!==window.log.at(-1)?.bank)
          window.log.push({phase,bank,ms:Math.round(performance.now())})
      }
      new MutationObserver(observe).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','data-bank']})
    })
    return p
  }
  const phase=(p,name)=>p.locator('main[data-phase="'+name+'"]').waitFor({timeout:14000})
  const enterCleanup=async p=>{
    await phase(p,'room_ready')
    await p.locator('[data-switch=switch_room].on').press('Enter')
    await phase(p,'seat_ready')
    await p.getByRole('button',{name:'Sit down',exact:true}).press('Enter')
    await phase(p,'cleaning')
  }
  const now=p=>p.locator('main').getAttribute('data-phase')
  const shot=async(p,name)=>{if(capture)await p.screenshot({path:dir+'screens/'+name+'.png'})}
  const stored=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
  const current=p=>p.locator('.power.on')
  const replay=p=>p.getByText('Replay setup',{exact:true}).click()
  async function wrong(p,id,expected){
    const r=await p.locator('[data-switch=switch_'+id+']').boundingBox()
    await p.mouse.click(r.x+r.width/2,r.y+r.height/2)
    await p.locator('.hint').waitFor()
    assert.equal(await now(p),expected)
  }
  async function coords(p,id){
    const r=await p.locator('[data-dust=dust_'+id+']').boundingBox()
    const stage=await p.locator('.stage').boundingBox()
    const factor=Math.min(stage.width/1440,stage.height/824)
    const [w,h]={laptop:[212,130],monitor:[280,154],upper_monitor:[328,138]}[id]
    return (u,v)=>[r.x+r.width/2+w*factor*(u-.5),r.y+r.height/2+h*factor*(v-.5)]
  }
  async function litterPoints(p,id){
    const paper=p.locator('[data-paper=trash_'+id+']')
    const r=await paper.boundingBox()
    const stage=await p.locator('.stage').boundingBox()
    const target=await p.locator('[data-waste-opening]').evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)])
    return {paper,start:[r.x+r.width/2,r.y+r.height/2],bin:[stage.x+target[0],stage.y+target[1]]}
  }
  async function pickCloth(p){
    await p.getByRole('button',{name:'Pick up microfiber cloth',exact:true}).press('Enter')
    await p.getByRole('button',{name:'Return microfiber cloth',exact:true}).waitFor()
  }
  async function mouseLitter(p,id,accept=true){
    const {paper,start,bin}=await litterPoints(p,id)
    await p.mouse.move(...start)
    await p.mouse.down()
    await p.locator('canvas[data-dragging-litter]').waitFor()
    await p.mouse.move(...(accept?bin:start),{steps:6})
    await p.mouse.up()
    if(accept)await paper.waitFor({state:'detached'})
    else{
      await p.waitForTimeout(330)
      assert.equal(await paper.count(),1,'a miss returns the litter without removing it')
    }
  }
  try{
    await t.test('First visit, blocked power, five papers, actual UV strokes and sequential emission',async()=>{
      const p=await fresh()
      let release
      const hold=new Promise(ok=>release=ok)
      await p.route(/\/Stage(?:-|\.tsx)/,async route=>{await hold;await route.continue()})
      await p.goto(url,{waitUntil:'domcontentloaded'})
      await phase(p,'loading')
      await shot(p,'00-loading')
      release()
      await phase(p,'blackout')
      await shot(p,'01-blackout')
      await phase(p,'blink')
      await p.waitForTimeout(380)
      await shot(p,'02-blink')
      await phase(p,'rising')
      await phase(p,'room_ready')
      await shot(p,'03-room-ready')
      await wrong(p,'laptop','room_ready')
      await current(p).click()
      await phase(p,'seat_ready')
      const chair=await p.locator('[data-chair-point]').boundingBox()
      await p.mouse.click(chair.x+chair.width/2,chair.y+chair.height/2)
      await phase(p,'seating')
      await phase(p,'cleaning')
      await p.waitForTimeout(540)
      await p.mouse.move(2,2)
      await shot(p,'04-dirty')
      await wrong(p,'monitors','cleaning')
      await wrong(p,'laptop','cleaning')
      await p.keyboard.press('Escape')
      await mouseLitter(p,'02',false)
      for(const id of ['02','01','03','04','05'])await mouseLitter(p,id)
      assert.equal(await p.locator('.pickup').count(),0)
      assert.equal(await now(p),'cleaning')
      await pickCloth(p)
      for(const id of ['laptop','monitor','upper_monitor']){
        const point=await coords(p,id)
        const cue=p.locator('[data-dust=dust_'+id+']')
        const stroke=async y=>{
          await p.mouse.move(...point(.07,y))
          await p.mouse.down()
          await p.mouse.move(...point(.93,y),{steps:5})
          await p.mouse.up()
        }
        await stroke(.26)
        const count=Number(await cue.getAttribute('data-count'))
        assert(count>0&&count<188,'partial '+id+' '+count)
        if(id==='laptop'){
          await stroke(.26)
          assert.equal(Number(await cue.getAttribute('data-count')),count)
          await shot(p,'05-partial')
        }
        await stroke(.74)
        await cue.waitFor({state:'detached'})
      }
      await phase(p,'laptop_ready')
      await p.waitForTimeout(320)
      await shot(p,'06-clean')
      await wrong(p,'monitors','laptop_ready')
      await current(p).click()
      await phase(p,'laptop_booting')
      await p.waitForTimeout(380)
      await shot(p,'07-starting')
      await phase(p,'monitors_ready')
      await shot(p,'08-legion')
      await current(p).click()
      await phase(p,'monitors_booting')
      await p.waitForTimeout(160)
      await shot(p,'09-main')
      await p.waitForSelector('[data-bank="2"]')
      await p.waitForTimeout(110)
      await shot(p,'10-upper')
      await p.waitForSelector('[data-bank="3"]')
      await p.waitForTimeout(130)
      await shot(p,'11-tablet')
      await phase(p,'explore')
      await p.waitForTimeout(260)
      await shot(p,'12-complete')
      await p.locator('.stamp').waitFor({state:'detached'})
      await shot(p,'13-explore')
      trace=await p.evaluate(()=>window.log)
      console.log('Observed phases',trace)
      assert.deepEqual(trace.map(v=>v.phase),['loading','blackout','blink','rising','room_ready','seat_ready','seating','cleaning','laptop_ready','laptop_booting','monitors_ready','monitors_booting','monitors_booting','monitors_booting','explore'])
      assert.deepEqual(trace.slice(-4).map(v=>v.bank),['1','2','3','3'])
      assert(trace[2].ms-trace[1].ms>=1980&&trace[3].ms-trace[2].ms>=1020
        &&trace[4].ms-trace[3].ms>=1400,'blackout, blink and rise respect the authored durations')
      assert.equal((await stored(p)).bootCompleted,true)
      await p.reload()
      await phase(p,'explore')
      assert.deepEqual(await p.evaluate(()=>window.log.map(v=>v.phase)),['loading','explore'])
      await replay(p)
      await phase(p,'blackout')
      assert.equal((await stored(p)).bootCompleted,false)
      await p.setViewportSize({width:1024,height:768})
      await phase(p,'blink')
      await p.setViewportSize({width:390,height:844})
      await p.locator('.skip').click()
      await p.waitForTimeout(1140)
      assert.equal(await now(p),'explore')
      await p.close()
    })
    await t.test('Eight cleaning layouts, portrait touch drag, cancelled resize, live motion preference',async()=>{
      const p=await fresh(true,390,844)
      await p.goto(url)
      await enterCleanup(p)
      await shot(p,'reduced-cleaning-390x844')
      assert.equal(await p.locator('.lids').count(),0)
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height})
        await p.waitForTimeout(380)
        const layout=await p.evaluate(()=>{
          const doc=document.documentElement
          const obscured=[]
          for(const b of document.querySelectorAll('.pickup,.wipe-cue,.wipes button,.all,.skip,.ticket')){
            const r=b.getBoundingClientRect()
            if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||!r.width)obscured.push(b.className)
            if(!b.matches('.ticket,.wipe-cue,.pickup-live')&&!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))obscured.push(b.className)
          }
          const upper=document.querySelector('[data-dust=dust_upper_monitor]').getBoundingClientRect()
          const ticket=document.querySelector('.ticket').getBoundingClientRect()
          if(ticket.left<upper.right&&ticket.bottom>upper.top)obscured.push('upper display cue')
          return {width:innerWidth,height:innerHeight,scroll:[doc.scrollWidth-innerWidth,doc.scrollHeight-innerHeight],obscured}
        })
        sizesChecked.push(layout)
        await shot(p,'cleanup-'+width+'x'+height)
        assert.deepEqual(layout.obscured,[])
        assert.deepEqual(layout.scroll,[0,0])
      }
      await p.setViewportSize({width:390,height:844})
      await p.waitForTimeout(350)
      const pt=await coords(p,'laptop')
      const cdp=await p.context().newCDPSession(p)
      const touch=async(type,u,v)=>{
        const [x,y]=pt(u,v)
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
      }
      await pickCloth(p)
      await touch('touchStart',.1,.25)
      await touch('touchMove',.9,.25)
      await touch('touchEnd',.9,.25)
      const cue=p.locator('[data-dust=dust_laptop]')
      const n=Number(await cue.getAttribute('data-count'))
      assert(n>5&&n<188,'touch coverage '+n)
      await p.mouse.move(...pt(.12,.25));await p.mouse.down()
      await p.setViewportSize({width:844,height:390})
      await p.waitForTimeout(400)
      const previous=await cue.getAttribute('data-count')
      assert(Number(previous)>=n)
      await p.mouse.move(700,300);await p.mouse.up()
      assert.equal(await cue.getAttribute('data-count'),previous)
      await p.setViewportSize({width:390,height:844})
      await p.waitForTimeout(380)
      await pickCloth(p)
      await touch('touchStart',.1,.73)
      await touch('touchMove',.9,.73)
      await touch('touchEnd',.9,.73)
      await cue.waitFor({state:'detached'})
      for(const id of ['01','02','03']){
        const {paper,start,bin}=await litterPoints(p,id)
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start[0],y:start[1]}]})
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bin[0],y:bin[1]}]})
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await paper.waitFor({state:'detached'})
      }
      for(const name of ['main','upper']){
        await p.getByLabel('Wipe '+name+' screen').tap()
        assert.equal(await p.locator('[data-dust=dust_'+(name==='main'?'monitor':'upper_monitor')+']').count(),0,name)
      }
      await phase(p,'laptop_ready')
      await current(p).tap()
      await phase(p,'monitors_ready')
      await shot(p,'reduced-laptop-390x844')
      await current(p).tap()
      await phase(p,'explore')
      await shot(p,'reduced-complete-390x844')
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForSelector('main[data-reduced=false]')
      await replay(p)
      await phase(p,'blackout')
      await p.emulateMedia({reducedMotion:'reduce'})
      await enterCleanup(p)
      await p.locator('.all').tap()
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForSelector('main[data-reduced=false]')
      await current(p).tap()
      await phase(p,'laptop_booting')
      await p.setViewportSize({width:844,height:390})
      await p.keyboard.press('Escape')
      await phase(p,'monitors_ready')
      await current(p).tap()
      await phase(p,'monitors_booting')
      await p.locator('.skip').tap()
      await p.waitForTimeout(1100)
      assert.equal(await now(p),'explore')
      await p.close()
    })
    await t.test('Keyboard only, mid-clean reload, corrupted record and replay preservation',async()=>{
      const p=await fresh(true)
      await p.goto(url+'&fallback')
      await enterCleanup(p)
      await p.evaluate(key=>localStorage.setItem(key,'{bad'),key)
      await p.reload()
      await enterCleanup(p)
      await p.keyboard.press('Space')
      assert.equal(await p.locator('.pickup').count(),4)
      await p.reload()
      await enterCleanup(p)
      assert.equal(await p.locator('.pickup').count(),5)
      await p.waitForTimeout(240)
      assert.equal(await p.locator('.cutout').count(),6)
      await shot(p,'fallback-cleaning')
      for(let i=0;i<8;i++)await p.keyboard.press('Enter')
      await phase(p,'laptop_ready')
      assert.equal(await p.locator('.cutout').count(),0)
      await p.keyboard.press('Enter')
      await phase(p,'monitors_ready')
      await p.locator('.fallback').evaluate(img=>img.decode())
      await shot(p,'fallback-laptop')
      await p.keyboard.press('Enter')
      await phase(p,'explore')
      assert.equal(await p.locator('canvas').count(),0)
      const data=await stored(p)
      data.discoveries=['watch','watch','unknown','switch_laptop']
      data.preferences.lighting='print'
      await p.evaluate(([key,data])=>localStorage.setItem(key,JSON.stringify(data)),[key,data])
      await p.reload()
      await phase(p,'explore')
      await replay(p)
      await enterCleanup(p)
      const saved=await stored(p)
      assert.deepEqual(saved.discoveries,['watch'])
      assert.equal(saved.preferences.lighting,'print')
      await p.locator('.skip').click()
      await p.locator('.index').click()
      await p.getByText(/Reset discoveries/).click()
      await p.getByText(/Reduce motion/).click()
      await p.keyboard.press('Escape')
      assert.deepEqual((await stored(p)).discoveries,[])
      assert.equal((await stored(p)).preferences.motion,'reduced')
      await p.close()
    })
    await t.test('Context loss retains cleanup, double presses stay guarded, normal keyboard path completes',async()=>{
      const p=await fresh(true)
      await p.goto(url)
      await enterCleanup(p)
      await p.keyboard.press('Enter')
      await p.locator('canvas').evaluate(c=>c.dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
      await p.locator('.still-image').waitFor()
      assert.equal(await now(p),'cleaning')
      assert.equal(await p.locator('.pickup').count(),4)
      await p.locator('.all').click()
      await phase(p,'laptop_ready')
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForSelector('main[data-reduced=false]')
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.switch),'switch_laptop')
      await p.keyboard.press('Enter')
      await p.keyboard.press('Enter')
      assert.equal(await now(p),'laptop_booting')
      await phase(p,'monitors_ready')
      await p.keyboard.press('Enter')
      await phase(p,'explore')
      await p.close()
    })
    await t.test('Unavailable storage, automatic fallback and a missing still',async()=>{
      const p=await fresh(true)
      await p.addInitScript(()=>{
        Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage disabled')}})
        const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)}
      })
      await p.route('**/off.png',r=>r.fulfill({status:200,contentType:'image/png',body:'invalid'}))
      await p.goto(url)
      await enterCleanup(p)
      await p.locator('.schematic').waitFor()
      await p.locator('.all').click()
      await current(p).click()
      await current(p).click()
      await phase(p,'explore')
      await p.close()
    })
    assert.deepEqual(errors,[])
    if(capture&&!t.signal.aborted)await writeFile(dir+'boot.json',JSON.stringify({browser:browser.version(),compiled,trace,sizesChecked,errors,warnings:[...warnings]},null,2)+'\n')
  }finally{
    await browser.close()
    await server.close()
  }
})
