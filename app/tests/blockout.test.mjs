import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const manifest=JSON.parse(await readFile('../assets/manifest.json','utf8'))
const ids=manifest.assets.filter(a=>!a.optional&&a.id!=='environment').map(a=>a.id).sort()
const exploreIds=ids.filter(id=>!id.startsWith('trash_')&&!id.startsWith('dust_'))
const save=process.env.CAPTURE_REGRESSION==='1'
const evidence='../evidence/phase-4/design/v01/regression/'
const sizes=[[1440,900],[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[360,800],[844,390]]
test('Gate 2 regression / physical desk and target review',async t=>{
  const server=await createServer({server:{host:'127.0.0.1',port:0}})
  await server.listen()
  let browser
  try{
    if(save)await mkdir(evidence+'screens',{recursive:true})
    browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
    const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:"reduce"})
    const errors=[],warnings=new Set()
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',msg=>{
      if(msg.type()==='error')errors.push(msg.text())
      if(msg.type()==='warning')warnings.add(msg.text())
    })
    const url=server.resolvedUrls.local[0]
    await page.goto(url)
    await page.waitForSelector('main.live[data-ready=true]',{timeout:15000})
    await page.locator('.skip').click()
    await page.waitForSelector('[data-phase=explore]')
    const shot=async name=>{
      await page.mouse.move(1,1)
      await page.waitForTimeout(150)
      if(save)await page.screenshot({path:evidence+'screens/'+name+'.png'})
    }
    const report=await page.evaluate(async()=>{
      const {inspectScene}=await import('/tests/geometry.js')
      const stage=document.querySelector('.stage')
      return inspectScene(stage.clientWidth,stage.clientHeight)
    })
    await t.test('Manifest, projected mesh hits, mounting and bounds',()=>{
      assert.deepEqual(Object.keys(report.targets).sort(),ids)
      assert.deepEqual(Object.keys(report.surfaces).sort(),['laptop','monitor','tablet','upper_monitor'])
      assert.deepEqual(report.attachments,{upper_monitor:'upper',tablet:'seat',controller:'seat',headphones:'saddle'})
      for (const [id,surface] of Object.entries(report.surfaces)) {
        const [[x1,y1],[x2],,[,y2]]=surface.bezel
        const [tl,tr,br]=surface.projected
        assert((tr[0]-tl[0])/(x2-x1)>.8, 'glass width in bezel '+id)
        assert((br[1]-tr[1])/(y2-y1)>.76, 'glass height in bezel '+id)
      }
      assert.deepEqual(report.misses,[])
      assert.deepEqual(report.outside,[])
      assert.deepEqual(report.collisions,[])
      assert(report.laptopGap>0 && report.keyboardGap>0 && report.tabletGap>0 && report.bottleGap>0 && report.stable)
      assert(report.bandGap!=null && Math.abs(report.bandGap)<.001,'headband gap '+report.bandGap)
      assert(Math.abs(report.dockGap)<.002,'seat gap '+report.dockGap)
      for(const item of Object.values(report.targets)){
        if(item.parent==='mat')assert(Math.abs(item.bounds[0][1]-.004)<.001,'mat gap '+JSON.stringify(item))
      }
    })
    console.log('Layer contacts',report.contacts,'band',report.bandGap,'cradle',report.dockGap)
    await shot('studio-1440x900')
    const button=name=>page.getByRole('button',{name,exact:true})
    const selection=()=>page.locator('.readout').getAttribute('data-selection')
    await t.test('Powered desk, pointer input on every projected target',async()=>{
      const checked=[]
      for(const pin of await page.locator('[data-target]').all()){
        const id=await pin.getAttribute('data-target')
        const b=await pin.boundingBox()
        await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
        await page.mouse.move(0,0)
        await page.waitForFunction(key=>document.querySelector('.readout').dataset.selection===key,id,{timeout:1200})
        if(['monitor','laptop','upper_monitor','tablet'].includes(id)){
          await page.waitForSelector('main[data-screen=focused]')
          assert.equal(await page.locator('.desk-window').count(),0)
          await page.locator('.desktop-bar .screen-back').click()
          await page.waitForSelector('main[data-screen=idle]')
        }
        if(id.startsWith('poster_')){
          await page.waitForSelector('main[data-screen=focused]')
          assert.equal(await page.locator('main').getAttribute('data-poster'),id)
          assert.equal(await page.locator('.desktop-screen[open]').count(),0)
          await page.locator('.poster-back').click()
          await page.waitForSelector('main[data-screen=idle]')
        }
        if(['shelves','gojo','cat_plush','star_plush','perfume','clock','speaker'].includes(id)){
          await page.waitForSelector('main[data-shelves=true][data-screen=focused]')
          if(id==='perfume'||id==='gojo'){
            await page.locator('[data-shelf-item='+id+']').click()
            await page.waitForSelector('.inspector[data-mode=focused]')
            assert.equal(await page.locator('main').getAttribute('data-story'),id)
            await page.locator('.put-back').click()
            await page.waitForSelector('main[data-shelves=true][data-screen=focused]')
          }
          await page.locator('.shelf-back').click()
          await page.waitForSelector('main[data-screen=idle]')
        }
        if(['headphones','headphone_stand','keyboard','mouse','controller','controller_dock','earbuds','watch','monster_can'].includes(id)){
          await page.waitForSelector('.inspector[data-mode=focused]')
          const expected=id==='headphone_stand'?'headphones':id==='controller_dock'?'controller':id
          assert.equal(await page.locator('main').getAttribute('data-story'),expected)
          await page.locator('.put-back').click()
          await page.waitForSelector('main[data-screen=idle]')
        }
        if(['rgb_pad','water_bottle'].includes(id)){
          await page.waitForSelector('.utility-panel[open]')
          await page.locator('.utility-close').click()
          await page.waitForSelector('main[data-screen=idle]')
        }
        checked.push(id)
      }
      if(await page.locator('.balcony-toggle').count())await page.locator('.balcony-toggle').click()
      await page.keyboard.press('Escape')
      await button('Labels').click()
      await shot('studio-labels-1440x900')
      await button('Labels').click()
      assert.deepEqual(checked.sort(),exploreIds)
    })
    const metrics=[]
    await t.test('No page overflow, no clipped targets after resize',async()=>{
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height})
        await shot('studio-'+width+'x'+height)
        const measure=await page.evaluate(async()=>{
          const stage=document.querySelector('.stage')
          const frame=stage.getBoundingClientRect()
          const doc=document.documentElement
          const {inspectScene}=await import('/tests/geometry.js')
          const geometry=inspectScene(frame.width,frame.height)
          const offset=[]
          for(const pin of document.querySelectorAll('.pin')){
            const r=pin.getBoundingClientRect()
            const [x,y]=geometry.targets[pin.dataset.target].point
            if(Math.abs(frame.left+x-r.left-r.width/2)>1||Math.abs(frame.top+y-r.top-r.height/2)>1)offset.push(pin.dataset.target)
          }
          return {width:innerWidth,height:innerHeight,scroll:[doc.scrollWidth-innerWidth,doc.scrollHeight-innerHeight],offset,
            upperClearance:geometry.targets.upper_monitor.projection[0][1],clipped:geometry.outside,misses:geometry.misses,
            footerOverflow:document.querySelector('footer').scrollWidth-innerWidth}
        })
        metrics.push(measure)
        assert.deepEqual(measure.offset,[])
        assert.deepEqual(measure.clipped,[])
        assert.deepEqual(measure.misses,[])
        assert(measure.scroll.every(n=>n<=1)&&measure.footerOverflow<=1)
        assert(measure.upperClearance>=0)
      }
    })
    await t.test('Portrait touch controls, keyboard index, Escape and rotation',async()=>{
      await page.setViewportSize({width:390,height:844})
      await page.locator('.shortcuts button').first().tap()
      assert.equal(await selection(),'laptop')
      await page.waitForSelector('main[data-screen=focused]')
      await page.locator('.screen-back').tap()
      await page.waitForSelector('main[data-screen=idle]')
      const index=page.locator('button.index')
      await index.tap()
      await shot('index-390x844')
      const all=[]
      for(let i=0;i<4;i++){
        all.push(...await page.locator('[data-index]').evaluateAll(nodes=>nodes.map(n=>n.dataset.index)))
        if(i<3)await page.getByRole('button',{name:'Next →'}).tap()
      }
      assert.deepEqual(all.sort(),exploreIds)
      await page.locator('[data-index=poster_03]').focus()
      await page.keyboard.press('Enter')
      assert.equal(await selection(),'poster_03')
      await page.waitForSelector('[data-poster-view=poster_03]')
      await page.locator('.poster-back').tap()
      await page.waitForSelector('main[data-screen=idle]')
      assert(await index.evaluate(n=>document.activeElement===n))
      await page.setViewportSize({width:844,height:390})
      await page.waitForTimeout(450)
      assert.equal(await selection(),'poster_03')
      if(await page.locator('.balcony-toggle').count())await page.locator('.balcony-toggle').click()
      await page.keyboard.press('Escape')
      assert.equal(await selection(),'')
    })
    await t.test('Static fallback and shared accessible controls',async()=>{
      await page.setViewportSize({width:1024,height:768})
      await page.goto(url+'?fallback')
      await page.waitForSelector('.fallback')
      await page.waitForSelector('[data-phase=explore]')
      await shot('fallback-1024x768')
      await page.locator('button.index').click()
      await page.locator('[data-index=controller]').click()
      assert.equal(await selection(),'controller')
      await page.locator('.fallback').evaluate(n=>n.decode())
      assert.equal(await page.locator('canvas').count(),0)
    })
    assert.deepEqual(errors,[])
    const qa={browser:browser.version(),dpr:1,metrics,errors,warnings:[...warnings],...report}
    if(save)await writeFile(evidence+'measurements.json',JSON.stringify(qa,null,2)+'\n')
    console.log('Browser',qa.browser,'warnings',qa.warnings)
  }finally{
    await browser?.close()
    await server.close()
  }
})
