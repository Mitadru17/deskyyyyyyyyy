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

test('V3 Phase 5 / Deterministic Bengaluru time & weather fixtures, offline fallback, zero geolocation',async t=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]

  try{
    const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

    // Monitor geolocation API to guarantee it is never invoked
    await p.addInitScript(()=>{
      window.__geoCalled=false
      if(navigator.geolocation){
        navigator.geolocation.getCurrentPosition=()=>{window.__geoCalled=true}
        navigator.geolocation.watchPosition=()=>{window.__geoCalled=true;return 0}
      }
    })

    const cases=[
      {query:'?weather=clear&hour=12',cond:'clear',phase:'day',clockMatch:'27°C · CLEAR'},
      {query:'?weather=partly_cloudy&hour=18',cond:'partly_cloudy',phase:'dusk',clockMatch:'25°C · PARTLY CLOUDY'},
      {query:'?weather=rain&hour=15',cond:'rain',phase:'day',clockMatch:'22°C · RAIN'},
      {query:'?weather=clear&hour=22',cond:'clear',phase:'night',clockMatch:'21°C · CLEAR'},
      {query:'?weather=offline&hour=12',cond:'unknown',phase:'day',clockMatch:'TEMP — / WEATHER UNAVAILABLE'},
    ]

    for(const c of cases){
      await p.goto(url+c.query)
      await p.waitForSelector('main.live[data-ready=true]')
      if(await p.locator('.skip').count())await p.locator('.skip').click()
      await p.waitForSelector('main[data-phase=explore]')
      assert.equal(await p.locator('main').getAttribute('data-weather'),c.cond)
      assert.equal(await p.locator('main').getAttribute('data-day-phase'),c.phase)

      // Open shelves -> clock popover verifies shared snapshot without false temperature
      await clickTarget(p,'clock')
      await p.waitForSelector('main[data-shelves=true][data-screen=focused]')
      await p.locator('[data-shelf-item=clock]').click()
      await p.waitForSelector('.utility-panel[open]')
      const wText=await p.locator('.clock-weather').textContent()
      assert.ok(wText.includes(c.clockMatch),`${c.query} expected "${c.clockMatch}" in "${wText}"`)
      assert.match(await p.getByTestId('clock-time').textContent(),/^\d{2}:\d{2}:\d{2}$/)
      await p.locator('.utility-close').click()
      await p.locator('.shelf-back').click()
      await p.waitForSelector('main[data-screen=idle]')
    }

    assert.equal(await p.evaluate(()=>window.__geoCalled),false)
    assert.deepEqual(errors,[])
    await p.close()
  }finally{
    await browser.close()
    await server.close()
  }
})
