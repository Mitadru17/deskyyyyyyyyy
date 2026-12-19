// Optional native WebGL test. CHROME_BIN=/path/to/chromium node tests/local-accent-benchmark.mjs [baselineApp]
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const cases=process.argv[2]?[['baseline',resolve(process.argv[2])],['revised',process.cwd()]]:[['revised',process.cwd()]]
const runs={}
const entry='/__accent-fixture.mjs'
const js=`
import * as T from 'three'
import {createScene} from '/src/scene.ts'
import {lighting} from '/src/lighting.ts'
import {createRoomInteractions} from '/src/scene/roomInteractions.ts'
import {setRoomOverview,cameraPath} from '/src/scene/screenCamera.ts'
import {boot,initial} from '/src/state/boot.ts'
export async function run(){
  const w=480,h=320
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  r.setSize(w,h);r.setPixelRatio(1);document.body.append(r.domElement)
  const gl=r.getContext()
  const scene=new T.Scene(),desk=createScene()
  scene.background=new T.Color('#171526');scene.add(desk.root)
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  desk.light.key.shadow.autoUpdate=false
  const camera=new T.PerspectiveCamera(45,w/h,.025,10)
  setRoomOverview(camera,w,h)
  const actions=createRoomInteractions(desk.root),lights=lighting(desk)
  let state={...boot(initial(),{type:'CORE_READY',completed:true}),bankOff:true,laptopOff:true}
  let now=performance.now()
  const draw=(repeat=1)=>{
    let times=[]
    for(let i=0;i<repeat;i++){
      now+=16.6667
      const start=performance.now()
      actions.update(now,true)
      lights.update(state,true,now,[],scene,'late_shift',1,true,false,false,false)
      r.render(scene,camera)
      times.push(performance.now()-start)
    }
    const sorted=times.slice().sort((a,b)=>a-b)
    let pointLights=0;scene.traverseVisible(n=>{if(n.isPointLight)pointLights++})
    return {firstSubmitMs:times[0],medianSubmitMs:sorted[Math.floor(sorted.length/2)],programs:r.info.programs.length,
      pointLights,calls:r.info.render.calls,triangles:r.info.render.triangles}
  }
  desk.light.key.shadow.needsUpdate=true
  draw()
  const off=draw(4)
  actions.toggle('tv_lamp_left')
  const oneOn=draw(4)
  actions.toggle('tv_lamp_right')
  const bothOn=draw(4)
  const lampsImage=r.domElement.toDataURL()
  actions.toggle('tv_lamp_left');actions.toggle('tv_lamp_right')
  const relightOff=draw(3)
  cameraPath(camera,desk,w,h).apply(0)
  draw()
  const monitorOff=draw(4)
  state={...state,bankOff:false,laptopOff:false}
  const monitorOn=draw(4)
  const monitorImage=r.domElement.toDataURL()
  lights.dispose();desk.dispose();r.dispose()
  return {off,oneOn,bothOn,relightOff,monitorOff,monitorOn,lampsImage,monitorImage}
}
`
for(const [name,root] of cases){
  const server=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:0,watch:null},plugins:[{
    name:'fixture',
    configureServer(s){s.middlewares.use((req,res,next)=>{
      if(req.url!='/__accent')return next()
      res.setHeader('content-type','text/html')
      res.end('<title>Accent benchmark</title><script type="module">import {run} from "'+entry+'";window.perfResult=run()</script>')
    })},
    resolveId(id){if(id===entry)return root+entry},
    load(id){if(id===root+entry)return js},
  }]})
  await server.listen()
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,channel:process.env.CHROME_BIN?undefined:'chrome',headless:true,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--single-process']})
  try{
    const page=await browser.newPage({viewport:{width:560,height:352}})
    page.on('pageerror',e=>console.error(name,'page error:',e.message))
    await page.goto(server.resolvedUrls.local[0]+'__accent',{waitUntil:'commit',timeout:60000})
    await page.waitForFunction(()=>Boolean(window.perfResult),undefined,{timeout:120000})
    const result=await page.evaluate(()=>window.perfResult)
    const {lampsImage,monitorImage,...stats}=result
    if(process.env.ARTIFACTS){
      const {mkdir,writeFile}=await import('node:fs/promises')
      await mkdir(process.env.ARTIFACTS,{recursive:true})
      for(const [id,data] of [['lamps',lampsImage],['monitor',monitorImage]])
        await writeFile(resolve(process.env.ARTIFACTS,name+'-'+id+'.png'),Buffer.from(data.split(',')[1],'base64'))
    }
    runs[name]=stats
    console.log(name,JSON.stringify(stats))
  }finally{await browser.close();await server.close()}
}
const improved=runs.revised
assert.equal(improved.off.pointLights,improved.oneOn.pointLights)
assert.equal(improved.off.pointLights,improved.bothOn.pointLights)
assert.equal(improved.monitorOff.pointLights,improved.monitorOn.pointLights)
if(runs.baseline)assert(improved.bothOn.pointLights<runs.baseline.bothOn.pointLights)
