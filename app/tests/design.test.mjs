import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const capture=process.env.CAPTURE==='1'
const compiled=process.env.PRODUCTION==='1'
const dir='../evidence/phase-4/design/v01/'
const sizes=[[1440,900],[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[360,800],[844,390]]
const wait=(p,mode)=>p.locator('main[data-screen="'+mode+'"]').waitFor()
const phase=(p,mode)=>p.locator('main[data-phase="'+mode+'"]').waitFor()
const leave=async p=>{await p.locator('.desktop-bar .screen-back').click();await wait(p,'idle')}
const escape=p=>p.keyboard.press('Escape')

async function select(p,id='monitor'){
  const b=await p.locator('[data-target="'+id+'"]').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await p.mouse.move(0,0)
}
async function shot(p,name){
  if(capture)await p.screenshot({path:dir+'screens/'+name+'.png'})
}
async function layout(p){
  const result=await p.evaluate(()=>{
    const panel=document.querySelector('.desktop-glass')
    const frame=panel.getBoundingClientRect()
    const issues=[]
    for(const node of [panel,...panel.querySelectorAll('.desktop-bar button,.desk-icon,.desk-win-close')]){
      const r=node.getBoundingClientRect()
      if(!r.width)continue
      if(node.scrollHeight>node.clientHeight+2||node.scrollWidth>node.clientWidth+2)
        issues.push('overflow '+node.tagName+' '+node.className)
      if(r.y<0||r.x<0||r.bottom>innerHeight+1||r.right>innerWidth+1)issues.push('viewport '+node.className)
      if(node.tagName==='BUTTON'&&!node.closest('.desktop-surface')?.querySelector('.desk-window')&&
        !node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push('covered '+node.textContent)
    }
    return {width:innerWidth,height:innerHeight,issues,
      frame:[frame.left,frame.top,frame.width,frame.height],
      scroll:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]}
  })
  assert.deepEqual(result.issues,[],JSON.stringify(result))
  assert.deepEqual(result.scroll,[0,0])
  return result
}

// Check actual rendered transitions between bezel and glass independently of the CSS positioning math.
async function edges(p,frame){
  const style=await p.addStyleTag({content:'.desktop-screen{visibility:hidden!important}'})
  const bytes=await p.screenshot()
  await style.evaluate(s=>s.remove())
  const offsets=await p.evaluate(async ([data,[x,y,w,h]])=>{
    const img=new Image()
    img.src='data:image/png;base64,'+data
    await img.decode()
    const c=document.createElement('canvas')
    c.width=img.width;c.height=img.height
    const g=c.getContext('2d',{willReadFrequently:true})
    g.drawImage(img,0,0)
    function scan(a,b,dx,dy){
      const found=[]
      for(const offset of [-4,0,4]){
        let prev
        for(let i=-4;i<=4;i++){
          const pixel=g.getImageData(Math.floor(a+dx*i+dy*offset),Math.floor(b+dy*i+dx*offset),1,1).data
          if(prev&&Math.hypot(pixel[0]-prev[0],pixel[1]-prev[1],pixel[2]-prev[2])>12){found.push(i);break}
          prev=pixel
        }
      }
      return found.sort((a,b)=>a-b)[1]??99
    }
    return [scan(x,y+.45*h,1,0),scan(x+w,y+.45*h,-1,0),scan(x+.42*w,y,0,1),scan(x+.42*w,y+h,0,-1)]
  },[bytes.toString('base64'),frame])
  assert(offsets.every(n=>Math.abs(n)<=2),'Glass edge offsets '+offsets)
  return offsets
}

test('Gate 4 / Design monitor (V3 Continuous Desktop)',async t=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[],warnings=new Set(),metrics=[]
  let motion
  if(capture)await mkdir(dir+'screens',{recursive:true})
  async function fresh({reduced=false,still=false,skip=true,width=1440,height=900}={}){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'})
    p.setDefaultTimeout(6000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{
      if(m.type()==='error')errors.push(m.text())
      if(m.type()==='warning')warnings.add(m.text())
    })
    await p.goto(url+(still?'?fallback':''))
    await phase(p,reduced?'room_ready':'blackout')
    if(skip){await p.locator('.skip').click();await phase(p,'explore')}
    return p
  }
  try{
    await t.test('Power gating, camera push, aligned glass across 8 viewports and no auto-launched app',async()=>{
      const p=await fresh({skip:false,reduced:true})
      const sealed=async()=>{
        await p.mouse.click(868,378)
        assert.equal(await p.locator('.desktop-screen').count(),0)
        await wait(p,'idle')
      }
      await sealed()
      await p.locator('[data-switch=switch_room].on').click()
      await phase(p,'seat_ready')
      await sealed()
      await p.getByRole('button',{name:'Sit down',exact:true}).click()
      await phase(p,'cleaning')
      await sealed()
      await p.locator('.all').click()
      await phase(p,'laptop_ready')
      await sealed()
      await p.locator('.power.on').click()
      await phase(p,'monitors_ready')
      await sealed()
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.waitForSelector('[data-reduced=false]')
      await p.locator('.power.on').click()
      await phase(p,'monitors_booting')
      await sealed()
      await phase(p,'explore')
      await p.locator('.stamp').waitFor({state:'detached'})
      const cdp=await p.context().newCDPSession(p)
      await cdp.send('Performance.enable')
      const read=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
      await select(p)
      await wait(p,'entering')
      assert.equal(await p.locator('.desktop-glass').count(),0)
      await p.waitForTimeout(90)
      const a=await read()
      await p.waitForTimeout(310)
      const b=await read()
      motion={sampleMs:Math.round((b.Timestamp-a.Timestamp)*1000),layouts:b.LayoutCount-a.LayoutCount,styleRecalculations:b.RecalcStyleCount-a.RecalcStyleCount}
      await wait(p,'focused')
      assert.equal(await p.locator('.desktop-screen[open]').count(),1)
      assert.equal(await p.locator('.desk-window').count(),0)

      for(const [width,height] of sizes){
        await p.setViewportSize({width,height})
        await p.waitForTimeout(360)
        const measured=await layout(p)
        if(width>960&&height>640)measured.edgeOffsets=await edges(p,measured.frame)
        metrics.push(measured)
      }
      await p.setViewportSize({width:1440,height:900})
      await p.waitForTimeout(300)
      await leave(p)
      assert.equal(await p.locator('main').getAttribute('data-bank'),'3')
      await p.close()
    })

    await t.test('Direct app open/close, nested Escape, session resume and replay isolation',async()=>{
      const p=await fresh({reduced:true})
      await select(p,'monitor')
      await wait(p,'focused')
      await p.locator('[data-icon=gallery]').click()
      await p.waitForSelector('[data-open-app=gallery]')
      await p.locator('.desk-poster-tile').first().click()
      await p.locator('button',{hasText:'All prints'}).click()
      await leave(p)

      // Re-entering monitor preserves open Graphic Design window
      await select(p,'monitor')
      await wait(p,'focused')
      await p.waitForSelector('[data-open-app=gallery]')

      // First Escape closes app window back to bare desktop; second returns to desk
      await escape(p)
      assert.equal(await p.locator('.desk-window').count(),0)
      await escape(p)
      await wait(p,'idle')

      // Replay setup works cleanly
      await select(p,'laptop')
      await wait(p,'focused')
      await leave(p)
      await p.getByText('Replay setup',{exact:true}).click()
      await phase(p,'room_ready')
      await p.locator('[data-switch=switch_room].on').click()
      await phase(p,'seat_ready')
      await p.getByRole('button',{name:'Sit down',exact:true}).click()
      await phase(p,'cleaning')
      assert.equal(await p.locator('.desktop-screen').count(),0)
      await p.close()
    })

    await t.test('Resize mid-push, interrupt, static path and WebGL context loss inside window',async()=>{
      const p=await fresh()
      await select(p)
      await wait(p,'entering')
      await p.waitForTimeout(180)
      await p.setViewportSize({width:390,height:844})
      await wait(p,'focused')
      await layout(p)
      await leave(p)
      await p.setViewportSize({width:1440,height:900})
      await p.waitForTimeout(300)

      await p.goto(url+'?fallback')
      await phase(p,'explore')
      await p.locator('.still-monitor').click()
      await wait(p,'focused')
      await layout(p)
      await leave(p)

      await p.goto(url)
      await phase(p,'explore')
      await select(p)
      await wait(p,'focused')
      await p.locator('[data-icon=uiux]').click()
      await p.waitForSelector('[data-open-app=uiux]')
      await p.locator('canvas').evaluate(c=>c.dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
      await p.locator('.still-image').waitFor()
      await layout(p)
      await leave(p)
      await p.close()
    })

    assert.deepEqual(errors,[])
    if(capture)await writeFile(dir+'validation.json',JSON.stringify({compiled,browser:browser.version(),motion,metrics,errors,warnings:[...warnings]},null,2)+'\n')
  }finally{
    await browser.close()
    await server.close()
  }
})
