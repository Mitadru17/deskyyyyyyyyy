import assert from 'node:assert/strict'
import {preview} from 'vite'
import pw from 'playwright-core'
const s=await preview({root:process.cwd(),preview:{host:'127.0.0.1',port:0}})
const b=await pw.chromium.launch({executablePath:process.env.CHROME_BIN,channel:process.env.CHROME_BIN?undefined:'chrome',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--single-process']})
try{
 for(const vp of [{width:1050,height:680},{width:390,height:844}]){
  const phone=vp.width<500
  const p=await b.newPage({viewport:vp,deviceScaleFactor:1,hasTouch:phone,isMobile:phone,reducedMotion:'reduce'})
  await p.addInitScript(()=>{const t=window.setTimeout.bind(window);window.setTimeout=(f,ms,...args)=>t(f,ms===10000?110000:ms,...args);localStorage.setItem('mury.desk.v1',JSON.stringify({version:1,bootCompleted:true,discoveries:[],preferences:{lighting:'late',motion:'reduced',audio:false,balconyOpen:false,rightCurtainOpen:true}}))})
  const errors=[]; p.on('pageerror',e=>errors.push(e.message))
  await p.goto(s.resolvedUrls.local[0]+'?weather=clear&hour=12',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('main.live[data-ready=true]',{timeout:115000})
  if(await p.locator('.skip').isVisible())await p.locator('.skip').click()
  await p.waitForSelector('main[data-phase=explore]')
  const t=await p.locator('[data-target=left_curtain]').boundingBox()
  if(phone)await p.touchscreen.tap(t.x+t.width/2,t.y+t.height/2)
  else await p.mouse.click(t.x+t.width/2,t.y+t.height/2)
  await p.waitForSelector('main[data-balcony=open]')
  await p.getByRole('button',{name:'Balcony view',exact:true}).click()
  await p.waitForSelector('main[data-balcony-view=true]')
  const close=p.getByRole('button',{name:/Close balcony/})
  assert(await close.isVisible())
  await close.click()
  await p.waitForSelector('main[data-balcony=closed][data-balcony-view=false]')
  await p.getByRole('button',{name:'Window view',exact:true}).click()
  await p.waitForSelector('main[data-window-view=true][data-right-curtain=open]')
  await p.getByRole('button',{name:'Close window curtain',exact:true}).click()
  await p.waitForSelector('main[data-window-view=true][data-right-curtain=closed]')
  await p.getByRole('button',{name:'Open window curtain',exact:true}).click()
  await p.waitForSelector('main[data-window-view=true][data-right-curtain=open]')
  await p.screenshot({path:'/tmp/desk-window-focus-'+vp.width+'.png'})
  await p.getByRole('button',{name:'Back from window',exact:true}).click()
  await p.waitForSelector('main[data-window-view=false][data-right-curtain=open]')
  assert.deepEqual(errors,[])
  console.log(vp,'physical glass open, focused visible close, independent window controls and return passed')
  await p.close()
 }
}finally{await b.close();await s.close()}
