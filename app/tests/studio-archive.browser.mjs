import assert from 'node:assert/strict'
import {preview} from 'vite'
import pw from 'playwright-core'

const s=await preview({root:process.cwd(),build:{outDir:process.env.ARCHIVE_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
const b=await pw.chromium.launch({executablePath:process.env.CHROME_BIN,channel:process.env.CHROME_BIN?undefined:'chrome',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']})
try{
 for(const viewport of [{width:1090,height:730},{width:390,height:844}]){
  const phone=viewport.width<500
  const p=await b.newPage({viewport,deviceScaleFactor:1,hasTouch:phone,isMobile:phone,reducedMotion:'reduce'})
  await p.addInitScript(()=>{
   const t=window.setTimeout.bind(window)
   window.setTimeout=(f,ms,...args)=>t(f,ms===10000?108000:ms,...args)
   localStorage.setItem('mury.desk.v1',JSON.stringify({version:1,bootCompleted:true,discoveries:[],preferences:{lighting:'late',motion:'reduced',audio:false,balconyOpen:false,rightCurtainOpen:true}}))
  })
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto(s.resolvedUrls.local[0]+'?weather=clear&hour=12',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('main.live[data-ready=true]',{timeout:115000})
  if(await p.locator('.skip').isVisible())await p.locator('.skip').click()
  await p.waitForSelector('main[data-phase=explore]')
  await p.getByRole('button',{name:'Stand up',exact:true}).click()
  await p.getByRole('button',{name:'Reference shelf',exact:true}).click()
  await p.waitForSelector('main[data-room-focus=books]')
  assert.equal(await p.getByRole('region',{name:'Selected reading'}).getByRole('listitem').count(),9)
  assert.equal(await p.locator('.studio-books').getByText('Inverting the Pyramid',{exact:true}).count(),1)
  await p.getByRole('button',{name:'Open keepsake box',exact:true}).click()
  await p.waitForSelector('main[data-room-focus=keepsake]')
  assert(await p.getByText('No photos in the box yet.',{exact:true}).isVisible())
  assert.equal(await p.locator('.studio-keepsake img').count(),0)
  if(process.env.ARCHIVE_SCREENSHOTS)await p.screenshot({path:'/tmp/desky-studio-keepsake-'+viewport.width+'.png'})
  await p.getByRole('button',{name:'Back to shelf',exact:true}).click()
  await p.waitForSelector('main[data-room-focus=books]')
  await p.getByRole('button',{name:'Back to room',exact:true}).click()
  await p.waitForSelector('main[data-room-view=true]:not([data-room-focus])')
  assert.deepEqual(errors,[])
  console.log(viewport,'room → shelf → empty keepsake → shelf → room passed')
  await p.close()
 }
}finally{await b.close();await s.close()}
