import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const capture=process.env.CAPTURE_INSPECTION==='1'
const compiled=process.env.PRODUCTION==='1'
const dir='../evidence/phase-5/inspection/v01/'
const sizes=[[1440,900],[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[360,800],[844,390]]
const wait=(p,mode)=>p.waitForSelector('main[data-screen='+mode+']')
const key=(p,k)=>p.keyboard.press(k)
const close=async p=>{
  await key(p,'Escape')
  const shelves=await p.locator('main').getAttribute('data-shelves')
  if(shelves==='true'){
    await wait(p,'focused')
    await key(p,'Escape')
  }
  await wait(p,'idle')
}
async function shot(p,name){
  if(capture)await p.screenshot({path:dir+'screens/'+name+'.png'})
}
async function select(p,id){
  if(id==='perfume'){
    const sb=await p.locator('[data-target=shelves]').boundingBox()
    await p.mouse.click(sb.x+sb.width/2,sb.y+sb.height/2)
    await wait(p,'focused')
    await p.locator('[data-shelf-item=perfume]').click()
    return
  }
  const b=await p.locator('[data-target='+id+']').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
}
async function index(p,id){
  await p.locator('button.index').tap()
  const item=p.locator('[data-index='+id+']')
  if(!await item.count())await p.getByText('Next →',{exact:true}).tap()
  await item.tap()
  await wait(p,'focused')
  if(id==='perfume'){
    await p.locator('[data-shelf-item=perfume]').tap()
    await wait(p,'focused')
  }
}
const angle=p=>p.locator('.turn-buttons').evaluate(e=>[Number(e.dataset.yaw),Number(e.dataset.pitch)])
const focus=p=>p.evaluate(()=>document.activeElement.matches('button.index'))
const snapshot=(p,id)=>p.evaluate(id=>{
  const d=window.__desk,n=d.objects.get(id)
  d.root.updateMatrixWorld(true)
  const layers=[]
  n.traverse(o=>layers.push([o.layers.mask,o.visible]))
  return {id,uuid:n.uuid,count:d.root.getObjectsByProperty('name',n.name).length,
    parent:n.parent.name,parentId:n.parent.uuid,anchor:d.anchors.get(id).matrixWorld.toArray(),
    position:n.position.toArray(),quaternion:n.quaternion.toArray(),scale:n.scale.toArray(),
    world:n.matrixWorld.toArray(),layers,shadow:d.root.getObjectByName('contact_'+id)?.material.opacity}
},id)

test('Gate 5 / prop studies',async t=>{
  // Only the test server exposes the real desk to measure identity and return.
  const dev=await createServer({cacheDir:'node_modules/.vite-inspection',server:{host:'127.0.0.1',port:0},plugins:[{
    name:'inspection-observer',enforce:'pre',
    transform(code,id){
      if(id.endsWith('/src/Stage.tsx'))return code.replace('const [desk]=useState(createScene)','const [desk]=useState(createScene);window.__desk=desk')
    }
  }]})
  await dev.listen()
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):dev
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[],warnings=new Set(),returns=[],layout=[]
  let geometry
  if(capture)await mkdir(dir+'screens',{recursive:true})
  async function fresh({source=false,still=false,reduced=false,width=1440,height=900}={}){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'})
    p.setDefaultTimeout(6500)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{
      if(m.type()==='error')errors.push(m.text())
      if(m.type()==='warning')warnings.add(m.text())
    })
    await p.goto((source?dev:server).resolvedUrls.local[0]+(still?'?fallback':''))
    await p.waitForSelector('main[data-phase='+(reduced?'room_ready':'blackout')+']')
    assert.equal(await p.locator('button.index,.inspector').count(),0)
    await p.locator('.skip').click()
    await p.waitForSelector('main[data-phase=explore]')
    return p
  }
  try{
    await t.test('Clearance, projections and exact live transforms / interrupted and completed',async()=>{
      const p=await fresh({source:true})
      geometry=await p.evaluate(async sizes=>(await import('/tests/inspection-geometry.js')).audit(sizes),sizes)
      for(const row of geometry){
        assert.ok(row.marginPx>0,JSON.stringify(row))
        assert.deepEqual(row.overlaps,[])
      }
      for(const id of ['perfume','headphones']){
        const before=await snapshot(p,id)
        assert.equal(before.count,1)
        if(id==='headphones')assert.equal(before.parent,'saddle')
        for(const cycle of ['lift','resize','turn']){
          const interrupted=cycle!=='turn'
          await select(p,id)
          await wait(p,interrupted?'entering':'focused')
          if(cycle==='resize'){
            await p.setViewportSize({width:390,height:844})
            await p.waitForTimeout(230)
          }else if(interrupted){
            await p.waitForTimeout(345)
            await shot(p,id+'-lift')
          }else{
            await key(p,'ArrowLeft')
            await p.waitForTimeout(270)
          }
          const during=await snapshot(p,id)
          assert.equal(during.uuid,before.uuid)
          assert.equal(during.parentId,before.parentId)
          assert.equal(during.count,1)
          assert.notDeepEqual(during.world,before.world)
          await key(p,'Escape')
          await key(p,'Escape')
          if(id==='perfume'){
            await wait(p,'focused')
            await key(p,'Escape')
          }
          await wait(p,'idle')
          const after=await snapshot(p,id)
          assert.deepEqual(after,before)
          returns.push({cycle,interrupted,before,during,after})
          if(cycle==='resize'){
            await p.setViewportSize({width:1440,height:900})
            await p.waitForTimeout(350)
          }
        }
      }
      await p.close()
    })
    await t.test('Desk picks, drag limits, keyboard, focus return, stand alias and screen exclusion',async()=>{
      const p=await fresh()
      await shot(p,'desk')
      await select(p,'perfume')
      await wait(p,'focused')
      assert.equal(await p.locator('main').getAttribute('data-story'),'perfume')
      assert.equal(await p.locator('dialog[open]').count(),1)
      const b=await p.locator('.turn-area').boundingBox()
      await p.mouse.move(b.x+20,b.y+20)
      await p.mouse.down()
      await p.mouse.move(b.x+b.width-10,b.y+b.height-20,{steps:5})
      await p.mouse.up()
      assert.deepEqual(await angle(p),[65,16])
      await p.waitForTimeout(380)
      await shot(p,'perfume-turned')
      await key(p,'Home')
      assert.deepEqual(await angle(p),[0,0])
      await p.locator('.put-back').click()
      await wait(p,'focused')
      await p.locator('.shelf-back').click()
      await wait(p,'idle')
      assert.ok(await focus(p))
      await select(p,'headphone_stand')
      await wait(p,'focused')
      assert.equal(await p.locator('main').getAttribute('data-story'),'headphones')
      for(let i=0;i<4;i++){await key(p,'ArrowLeft');await key(p,'ArrowUp')}
      assert.deepEqual(await angle(p),[-65,-16])
      await p.waitForTimeout(380)
      await shot(p,'headphones-turned')
      await close(p)
      await select(p,'monitor')
      await wait(p,'focused')
      assert.ok(await p.locator('.desktop-glass').isVisible())
      await close(p)
      await p.close()
    })
    await t.test('Reduced motion, eight sizes per prop, repeated index opens and return focus',async()=>{
      const p=await fresh({reduced:true})
      for(const id of ['perfume','headphones']){
        await index(p,id)
        for(const [width,height] of sizes){
          await p.setViewportSize({width,height})
          await p.waitForTimeout(280)
          const issues=await p.evaluate(()=>{
            const errors=[]
            if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)errors.push('scroll')
            for(const el of document.querySelectorAll('.inspector button,.story-kind,#story-title,#story-text')){
              const r=el.getBoundingClientRect()
              if(r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1)errors.push(el.textContent)
              if(el.tagName==='BUTTON'&&(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||r.height<44))errors.push('hit '+el.textContent)
            }
            const rect=s=>document.querySelector(s).getBoundingClientRect()
            if(rect('#story-title').bottom>rect('#story-text').top||rect('#story-text').bottom>rect('.turn-buttons').top)errors.push('copy overlap')
            return errors
          })
          layout.push({id,width,height,issues})
          assert.deepEqual(issues,[],id+' '+width+' '+issues)
          await shot(p,id+'-'+width+'x'+height)
        }
        await close(p)
        assert.ok(await focus(p))
      }
      for(const id of ['headphone_stand','perfume','headphones','perfume']){
        await index(p,id)
        assert.deepEqual(await angle(p),[0,0])
        await key(p,'ArrowRight')
        await close(p)
        assert.ok(await focus(p))
      }
      assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('mury.desk.v1')).discoveries),[])
      await p.close()
    })
    await t.test('Touch, cancelled gesture, orientation change and WebGL loss',async()=>{
      const p=await fresh({width:390,height:844})
      await index(p,'headphones')
      const c=await p.context().newCDPSession(p)
      const touch=(type,x=0,y=0)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchCancel'?[]:[{x,y}]})
      await touch('touchStart',100,340)
      await touch('touchMove',305,395)
      await touch('touchCancel')
      assert.equal((await angle(p))[0],65)
      assert.equal(await p.locator('[data-drag]').count(),0)
      await touch('touchStart',200,340)
      await p.setViewportSize({width:844,height:390})
      await p.waitForTimeout(300)
      assert.equal(await p.locator('[data-drag]').count(),0)
      await touch('touchCancel')
      await key(p,'Home')
      await p.locator('canvas').first().evaluate(c=>c.dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
      await p.waitForSelector('main.still .turn-area img')
      await p.locator('.turn-area img').evaluate(img=>img.decode())
      await p.locator('.put-back').tap()
      await wait(p,'idle')
      await p.close()
    })
    await t.test('No WebGL / five rendered angles per object, return and no canvas',async()=>{
      const p=await fresh({still:true,width:390,height:844,reduced:true})
      for(const id of ['perfume','headphones']){
        await index(p,id)
        await key(p,'ArrowLeft')
        await key(p,'ArrowLeft')
        for(let i=0;i<5;i++){
          if(i)await p.getByRole('button',{name:/Rotate right/}).tap()
          const img=p.locator('.turn-area img')
          await img.evaluate(e=>e.decode())
          assert.equal(await img.getAttribute('src'),'/inspect/'+id+'-'+i+'.png')
          if(i===2)await shot(p,id+'-still')
        }
        await close(p)
      }
      assert.equal(await p.locator('canvas').count(),0)
      await p.close()
    })
    assert.deepEqual(errors,[])
    if(capture&&returns.length===6&&layout.length===16)await writeFile(dir+'validation.json',JSON.stringify({
      browser:browser.version(),compiledUI:compiled,geometry,returns,layout,errors,warnings:[...warnings]
    },null,2)+'\n')
  }finally{
    await browser.close()
    if(compiled)await server.close()
    await dev.close()
  }
})
