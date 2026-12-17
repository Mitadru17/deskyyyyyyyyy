import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const compiled=process.env.PRODUCTION==='1'
const wait=(p,mode)=>p.waitForSelector('main[data-screen='+mode+']')

async function clickTarget(p,id){
  const b=await p.locator('[data-target='+id+']').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await p.mouse.move(0,0)
}

test('V3 Phases 6-8 / Spatial desktop continuity, inert Easter eggs, tablet inline video, bottle & per-poster focus',async t=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]

  try{
    const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

    await t.test('T-SCREENS: No auto-open, inert Easter eggs, tablet inline video pauses on exit',async()=>{
      await p.goto(url+'?qaVideo=1')
      await p.waitForSelector('main.live[data-ready=true]')
      await p.locator('.skip').click()
      await p.waitForSelector('main[data-phase=explore]')

      // Monitor focus opens clean desktop without launching any app
      await clickTarget(p,'monitor')
      await wait(p,'focused')
      assert.equal(await p.locator('.desk-window').count(),0)
      // Clicking inert Easter egg icon shows locked badge without opening a window
      await p.locator('[data-icon=pixels_psd]').click()
      assert.equal(await p.locator('.desk-window').count(),0)
      assert.ok((await p.locator('.desk-easter-note').textContent()).includes('Decorative prop'))
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')

      // Tablet inline video plays in screen & pauses cleanly on exit
      await clickTarget(p,'tablet')
      await wait(p,'focused')
      await p.locator('[data-icon=videos]').click()
      await p.waitForSelector('[data-qa-video-play]')
      await p.locator('[data-qa-video-play]').click()
      assert.ok((await p.locator('.desk-video-frame').textContent()).includes('ACTIVE'))
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')

      // Re-entering tablet verifies playback paused automatically while window state remained
      await clickTarget(p,'tablet')
      await wait(p,'focused')
      assert.ok((await p.locator('.desk-video-frame').textContent()).includes('PAUSED'))
      await p.locator('.desktop-bar .screen-back').click()
      await wait(p,'idle')
    })

    await t.test('T-DESK & T-POSTERS: Water bottle hydration reminder, headphone stand RGB + single route, per-poster focus',async()=>{
      // Water bottle hydration reminder
      await clickTarget(p,'water_bottle')
      await p.waitForSelector('[data-testid=hydration-panel]')
      assert.ok((await p.locator('[data-testid=hydration-panel]').textContent()).includes('HYDRATE. THEN ONE MORE DRAFT.'))
      await p.locator('[data-hydration-min="15"]').click()
      assert.equal(await p.locator('[data-hydration-min="15"]').getAttribute('aria-pressed'),'true')
      await p.locator('.utility-close').click()
      await wait(p,'idle')

      // Headphone stand RGB remains independent of room mood
      await clickTarget(p,'rgb_pad')
      await p.waitForSelector('.utility-panel[open]')
      await p.locator('[data-mood=after]').click()
      await p.locator('.utility-close').click()
      assert.equal(await p.locator('main').getAttribute('data-mood'),'after')
      await clickTarget(p,'headphone_stand')
      await p.waitForSelector('.utility-panel[data-utility=headphone_stand][open]')
      await p.getByRole('button',{name:'LIME',exact:true}).click()
      assert.equal(await p.getByRole('button',{name:'LIME',exact:true}).getAttribute('aria-pressed'),'true')
      await p.locator('.utility-close').click()
      await wait(p,'idle')
      await clickTarget(p,'headphones')
      await wait(p,'focused')
      assert.equal(await p.locator('main').getAttribute('data-story'),'headphones')
      await p.locator('.put-back').click()
      await wait(p,'idle')

      // Each wall poster focuses directly on itself, never opening monitor
      for(const pid of ['poster_01','poster_02','poster_03']){
        await clickTarget(p,pid)
        await wait(p,'focused')
        assert.equal(await p.locator('main').getAttribute('data-poster'),pid)
        assert.equal(await p.locator('.desktop-screen[open]').count(),0)
        assert.ok((await p.locator('.poster-meta').textContent()).includes('ARTWORK TO BE ADDED'))
        await p.locator('.poster-back').click()
        await wait(p,'idle')
      }
    })

    assert.deepEqual(errors,[])
    await p.close()
  }finally{
    await browser.close()
    await server.close()
  }
})
