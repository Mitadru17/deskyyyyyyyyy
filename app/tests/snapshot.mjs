// Render static fallback views using the same approved geometry and camera.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { writeFile } from 'node:fs/promises'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  page.on('pageerror',console.error)
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('main.live[data-phase=room_ready]',{timeout:12000})
  await page.locator('[data-switch=switch_room].on').click()
  await page.waitForSelector('main.live[data-phase=seat_ready]')
  await page.getByRole('button',{name:'Sit down',exact:true}).click()
  await page.waitForSelector('main.live[data-phase=cleaning]')
  async function capture(name){
    await page.mouse.move(0,0)
    await page.waitForTimeout(350)
    await page.locator('canvas').screenshot({path:'public/'+name+'.png'})
  }
  await page.addStyleTag({content:'header,.headline,footer::before,.pin,.power,.ticket,.wipe-cue,.pickup,.hint{visibility:hidden!important}'})
  const {points,clips}=await page.evaluate(async()=>{
    const {inspectScene}=await import('/tests/geometry.js')
    const scene=inspectScene(1440,824)
    const points={},clips={}
    for(const [id,t] of Object.entries(scene.targets)){
      points[id]=t.point.map(Math.round)
      if(id.startsWith('dust_')||id.startsWith('trash_')){
        const [[x,y],[a,b]]=t.projection
        const corners=scene.surfaces[id.slice(5)]?.projected??[[x-2,y-2],[a+2,y-2],[a+2,b+2],[x-2,b+2]]
        clips[id]='polygon('+corners.map(([u,v])=>(u/14.4).toFixed(3)+'% '+(v/8.24).toFixed(3)+'%').join(',')+')'
      }
    }
    return {points,clips}
  })
  await capture('setup')
  await page.locator('.all').click()
  await page.waitForSelector('main.live[data-phase=laptop_ready]')
  await capture('off')
  await page.locator('[data-switch=switch_laptop].on').evaluate(b=>b.click())
  await page.waitForSelector('main.live[data-phase=monitors_ready]')
  await capture('laptop')
  await page.locator('[data-switch=switch_monitors].on').evaluate(b=>b.click())
  await page.waitForSelector('main.live[data-phase=explore]')
  await capture('studio')
  await writeFile('src/clips.json',JSON.stringify(clips,null,2)+'\n')
  await writeFile('src/still.json',JSON.stringify(points,null,2)+'\n')
}finally{await browser.close();await server.close()}
