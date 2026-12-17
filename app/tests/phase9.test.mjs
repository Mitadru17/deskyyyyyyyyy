import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const compiled=process.env.PRODUCTION==='1'
const wait=(p,mode)=>p.waitForSelector('main[data-screen='+mode+']')

async function select(p,id){
  const b=await p.locator('[data-target='+id+']').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await p.mouse.move(0,0)
}

test('Phase 9 / All four display apps, personal stories, live clock and RGB pad',async t=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]

  async function fresh({still=false,width=1440,height=900}={}){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'})
    p.setDefaultTimeout(6500)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.goto(url+(still?'?fallback':''))
    await p.waitForSelector('main[data-phase=room_ready]')
    await p.locator('.skip').click()
    await p.waitForSelector('main[data-phase=explore]')
    return p
  }

  try{
    await t.test('Display 01 (Laptop CODE), Display 03 (Upper Showcase + cross-screen jumps), Display 04 (Tablet MOTION)',async()=>{
      const p=await fresh()

      // 01 — Laptop CODE desktop
      await select(p,'laptop')
      await wait(p,'focused')
      assert.equal(await p.locator('.desktop-screen[data-display=laptop][open]').count(),1)
      assert.equal(await p.locator('.desk-window').count(),0)
      await p.locator('[data-icon=about]').click()
      await p.waitForSelector('[data-open-app=about]')
      await p.locator('.desk-win-close').click()
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')

      // 03 — Upper Monitor SELECTED WORK desktop
      await select(p,'upper_monitor')
      await wait(p,'focused')
      assert.equal(await p.locator('.desktop-screen[data-display=upper_monitor][open]').count(),1)
      await p.locator('[data-icon=xhanium]').click()
      await p.waitForSelector('[data-open-app=xhanium]')
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')

      // 04 — Tablet MOTION desktop
      await select(p,'tablet')
      await wait(p,'focused')
      assert.equal(await p.locator('.desktop-screen[data-display=tablet][open]').count(),1)
      await p.locator('[data-icon=videos]').click()
      await p.waitForSelector('[data-open-app=videos]')
      assert.ok((await p.locator('.desk-video-frame').textContent()).includes('VIDEOS TO BE ADDED'))
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')

      // Mobile 390x844 overflow check across Laptop & Tablet
      await p.setViewportSize({width:390,height:844})
      for(const shortcut of ['laptop','upper_monitor','tablet']){
        await p.locator('[data-shortcut='+shortcut+']').tap()
        await wait(p,'focused')
        const overflow=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight])
        assert.deepEqual(overflow,[0,0],'Mobile overflow on '+shortcut)
        await p.locator('.desktop-bar .screen-back').tap()
        await wait(p,'idle')
      }
      await p.close()
    })

    await t.test('Phase 9B personal stories, controller and dock route separately, zero draft discovery credit, fallback angles',async()=>{
      const p=await fresh()
      for(const [pickId,storyId] of [['keyboard','keyboard'],['controller','controller'],['watch','watch'],['monster_can','monster_can']]){
        await select(p,pickId)
        await wait(p,'focused')
        assert.equal(await p.locator('main').getAttribute('data-story'),storyId)
        await p.keyboard.press('ArrowRight')
        await p.locator('.put-back').click()
        await wait(p,'idle')
      }
      await select(p,'controller_dock')
      await p.waitForSelector('.utility-panel[data-utility=controller_dock][open]')
      await p.getByRole('button',{name:'CYAN',exact:true}).click()
      await p.locator('.utility-close').click()
      await wait(p,'idle')
      // Gojo via nested shelf explore
      await select(p,'shelves')
      await wait(p,'focused')
      await p.locator('[data-shelf-item=gojo]').click()
      await wait(p,'focused')
      assert.equal(await p.locator('main').getAttribute('data-story'),'gojo')
      await p.locator('.put-back').click()
      await wait(p,'focused')
      await p.locator('.shelf-back').click()
      await wait(p,'idle')
      const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('mury.desk.v1')))
      assert.deepEqual(saved.discoveries,[])
      await p.close()

      // Static fallback inspection angle check for a newly added prop
      const fb=await fresh({still:true,width:390,height:844})
      await fb.locator('button.index').tap()
      const kb=fb.locator('[data-index=keyboard]')
      if(!await kb.count())await fb.getByText('Next →',{exact:true}).tap()
      await kb.tap()
      await wait(fb,'focused')
      const img=fb.locator('.turn-area img')
      await img.evaluate(e=>e.decode())
      assert.equal(await img.getAttribute('src'),'/inspect/keyboard-2.png')
      await fb.keyboard.press('Escape')
      await wait(fb,'idle')
      await fb.close()
    })

    await t.test('Live Bengaluru clock popover and RGB pad mood persistence across reload',async()=>{
      const p=await fresh()

      // Clock utility via shelf focus
      await select(p,'clock')
      await wait(p,'focused')
      await p.locator('[data-shelf-item=clock]').click()
      await p.waitForSelector('.utility-panel[open]')
      const timeText=await p.getByTestId('clock-time').textContent()
      assert.match(timeText,/^\d{2}:\d{2}:\d{2}$/)
      const wText=await p.locator('.clock-weather').textContent()
      assert.ok(wText.includes('UNAVAILABLE')||wText.includes('OFFLINE')||wText.includes('°C'),'clock weather: '+wText)
      await p.locator('.utility-close').click()
      await p.locator('.shelf-back').click()
      await wait(p,'idle')

      // RGB Pad utility + localStorage persistence
      await select(p,'rgb_pad')
      await p.waitForSelector('.utility-panel[open]')
      for(const mood of ['print','after','low','late']){
        await p.locator('[data-mood='+mood+']').click()
        assert.equal(await p.locator('main').getAttribute('data-mood'),mood)
      }
      await p.locator('[data-mood=print]').click()
      await p.locator('.utility-close').click()
      await wait(p,'idle')

      // Reload and verify persistence
      await p.reload()
      await p.waitForSelector('main[data-phase=explore]')
      assert.equal(await p.locator('main').getAttribute('data-mood'),'print')
      await p.close()
    })

    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
    await server.close()
  }
})
