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

test('V3 Phases 3 & 4 / Nested shelves, persistent audio, floor lamp, curtains and balcony title sync',async t=>{
  const server=compiled?await preview({preview:{host:'127.0.0.1',port:0}}):await createServer({server:{host:'127.0.0.1',port:0}})
  if(!compiled)await server.listen()
  const url=server.resolvedUrls.local[0]
  const browser=await chromium.launch({channel:'chrome'})
  const errors=[]

  async function fresh(query=''){
    const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.goto(url+query)
    await p.waitForSelector('main.live[data-ready=true]')
    await p.locator('.skip').click()
    await p.waitForSelector('main[data-phase=explore]')
    return p
  }

  try{
    await t.test('T-SHELF & T-AUDIO (empty track handling + ?qaAudio=1 persistent playback)',async()=>{
      // Default empty library: speaker reports honest empty state
      const empty=await fresh()
      await clickTarget(empty,'perfume') // clicking shelf item from room enters shelves FIRST
      await wait(empty,'focused')
      assert.equal(await empty.locator('main').getAttribute('data-shelves'),'true')
      assert.equal(await empty.locator('.inspector').count(),0)
      await empty.locator('[data-speaker-power]').click()
      assert.equal(await empty.locator('[data-speaker-power]').getAttribute('aria-pressed'),'false')
      assert.ok((await empty.getByTestId('speaker-status').textContent()).includes('NO TRACKS LOADED'))
      await empty.locator('.shelf-back').click()
      await wait(empty,'idle')
      await empty.close()

      // ?qaAudio=1 track fixture: playback & volume persist across leaving shelves & screen/curtain actions
      const qa=await fresh('?qaAudio=1')
      await clickTarget(qa,'shelves')
      await wait(qa,'focused')
      await qa.locator('[data-speaker-power]').click()
      await qa.waitForSelector('[data-speaker-power][aria-pressed=true]')
      await qa.locator('[data-speaker-volume]').fill('35')
      await qa.locator('.shelf-back').click()
      await wait(qa,'idle')

      // Focus main monitor & return — music must stay playing
      await clickTarget(qa,'monitor')
      await wait(qa,'focused')
      await qa.locator('.desktop-bar .screen-back').click()
      await wait(qa,'idle')

      // Toggle room light & curtains — music persists
      await clickTarget(qa,'switch_room')
      await clickTarget(qa,'right_curtain')

      // Re-enter shelves: still playing at 35%
      await clickTarget(qa,'shelves')
      await wait(qa,'focused')
      assert.equal(await qa.locator('[data-speaker-power]').getAttribute('aria-pressed'),'true')
      assert.equal(await qa.locator('[data-speaker-volume]').inputValue(),'35')
      assert.ok((await qa.getByTestId('speaker-status').textContent()).includes('PLAYING'))

      // Pause inside shelves
      await qa.locator('[data-speaker-power]').click()
      assert.equal(await qa.locator('[data-speaker-power]').getAttribute('aria-pressed'),'false')
      await qa.close()
    })

    await t.test('T-LAMP & T-CURTAINS (independent floor lamp, curtains and synchronized balcony title reveal)',async()=>{
      const p=await fresh()
      assert.equal(await p.locator('main').getAttribute('data-lamp-on'),'false')
      assert.equal(await p.locator('main').getAttribute('data-right-curtain'),'open')
      assert.equal(await p.locator('main').getAttribute('data-balcony'),'closed')

      // Record initial positions of header h1 & .headline
      const titleBefore=await p.evaluate(()=>{
        const h1=document.querySelector('header h1').getBoundingClientRect()
        const hl=document.querySelector('.headline').getBoundingClientRect()
        return {h1Left:h1.left,hlLeft:hl.left}
      })

      // Turn room light off, lamp on independently
      await clickTarget(p,'switch_room')
      await clickTarget(p,'floor_lamp')
      assert.equal(await p.locator('main').getAttribute('data-room-light'),'false')
      assert.equal(await p.locator('main').getAttribute('data-lamp-on'),'true')

      // Toggle right curtain closed without touching balcony
      await clickTarget(p,'right_curtain')
      assert.equal(await p.locator('main').getAttribute('data-right-curtain'),'closed')
      assert.equal(await p.locator('main').getAttribute('data-balcony'),'closed')

      // Open balcony via left_curtain -> header h1 & .headline must slide off-screen left cleanly with 0 scroll
      await clickTarget(p,'left_curtain')
      assert.equal(await p.locator('main').getAttribute('data-balcony'),'open')
      assert.equal(await p.locator('main').getAttribute('data-right-curtain'),'closed')
      const openMetrics=await p.evaluate(()=>({
        h1Right:document.querySelector('header h1').getBoundingClientRect().right,
        hlRight:document.querySelector('.headline').getBoundingClientRect().right,
        scroll:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight],
      }))
      assert(openMetrics.h1Right<=0,'h1 slid left off screen: '+openMetrics.h1Right)
      assert(openMetrics.hlRight<=0,'headline slid left off screen: '+openMetrics.hlRight)
      assert.deepEqual(openMetrics.scroll,[0,0])

      // Close balcony via Close balcony control -> titles restore to exact initial X coordinates
      await p.locator('.balcony-toggle').click()
      assert.equal(await p.locator('main').getAttribute('data-balcony'),'closed')
      const titleAfter=await p.evaluate(()=>({
        h1Left:document.querySelector('header h1').getBoundingClientRect().left,
        hlLeft:document.querySelector('.headline').getBoundingClientRect().left,
      }))
      assert(Math.abs(titleAfter.h1Left-titleBefore.h1Left)<1)
      assert(Math.abs(titleAfter.hlLeft-titleBefore.hlLeft)<1)
      await p.close()
    })

    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
    await server.close()
  }
})
