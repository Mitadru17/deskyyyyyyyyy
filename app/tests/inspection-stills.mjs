// Render the live study itself. Keep public/ untouched until Vite closes.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({channel:'chrome'})
const frames=new Map()
try{
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  p.setDefaultTimeout(6000)
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('main.live[data-phase=seat_ready]')
  await p.locator('.skip').click()
  for(const id of ['perfume','headphones']){
    const r=await p.locator('[data-target='+id+']').boundingBox()
    await p.mouse.click(r.x+r.width/2,r.y+r.height/2)
    await p.waitForSelector('.inspector[data-mode=focused]')
    const style=await p.addStyleTag({content:`
      html,body,#root,main,.stage{background:transparent!important}
      .print-field,.inspector,.pin,header,footer,.headline,.shortcuts,.still-monitor{opacity:0!important;animation:none!important}
    `})
    const rect=await p.locator('.turn-area').boundingBox()
    const clip={x:Math.round(rect.x),y:Math.round(rect.y),width:rect.width,height:rect.width}
    await p.keyboard.press('ArrowLeft')
    await p.keyboard.press('ArrowLeft')
    for(let i=0;i<5;i++){
      if(i)await p.keyboard.press('ArrowRight')
      await p.waitForTimeout(160)
      assert.equal(Number(await p.locator('.turn-buttons').getAttribute('data-yaw')),(i-2)*32.5)
      const png=await p.screenshot({omitBackground:true,clip})
      const bounds=await p.evaluate(async src=>{
        const img=new Image()
        img.src=src
        await img.decode()
        const w=img.width,ctx=new OffscreenCanvas(w,w).getContext('2d')
        ctx.drawImage(img,0,0)
        const data=ctx.getImageData(0,0,w,w).data
        let count=0,edge=w
        for(let y=0;y<w;y++) for(let x=0;x<w;x++) if(data[4*(x+y*w)+3]){
          edge=Math.min(edge,x,y,w-1-x,w-1-y)
          count++
        }
        return {edge,count}
      },'data:image/png;base64,'+png.toString('base64'))
      console.log(id,i,bounds)
      assert.ok(bounds.edge>2&&bounds.count>20000)
      frames.set(id+'-'+i+'.png',png)
    }
    await style.evaluate(el=>el.remove())
    await p.keyboard.press('Escape')
    await p.waitForSelector('main[data-screen=idle]')
  }
}finally{await browser.close();await server.close()}
await mkdir('public/inspect',{recursive:true})
for(const [name,data] of frames)await writeFile('public/inspect/'+name,data)
