import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {createServer,preview} from 'vite'

const compiled=process.env.PRODUCTION==='1'

async function clickTarget(p,id){
  const b=await p.locator('[data-target='+id+']').boundingBox()
  await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
  await p.mouse.move(0,0)
}

test('V3 Phase 1 / Post-boot free room light toggle leaves boot and screens intact',async()=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]
  try{
    const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

    await p.goto(url)
    await p.waitForSelector('main.live[data-ready=true]')
    await p.locator('.skip').click()
    await p.waitForSelector('main[data-phase=explore]')
    assert.equal(await p.locator('main').getAttribute('data-room-light'),'true')

    // 5 consecutive toggles must toggle room light without resetting boot or bank
    for(const expected of ['false','true','false','true','false']){
      await clickTarget(p,'switch_room')
      await p.waitForTimeout(100)
      assert.equal(await p.locator('main').getAttribute('data-room-light'),expected)
      assert.equal(await p.locator('main').getAttribute('data-phase'),'explore')
      assert.equal(await p.locator('main').getAttribute('data-bank'),'3')
    }

    // Screens remain usable even when room light is off
    await clickTarget(p,'monitor')
    await p.waitForSelector('.desktop-screen[open]')
    await p.locator('.desktop-bar .screen-back').click()
    await p.waitForSelector('main[data-screen=idle]')

    // Reload preserves roomLightOn = false and completed boot
    await p.reload()
    await p.waitForSelector('main[data-phase=explore]')
    assert.equal(await p.locator('main').getAttribute('data-room-light'),'false')

    assert.deepEqual(errors,[])
    await p.close()
  }finally{
    await browser.close()
    await server.close()
  }
})
