import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('long balcony streams recycle only outside real camera frustums and survive hidden/weather/reduced changes',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const server=await createServer({configFile:false,cacheDir:'.vite-street-motion-test',server:{middlewareMode:true,watch:null,ws:false}})
 try{
   const [{createScene},{createOutdoors},{setBalconyView},motion]=await Promise.all([
     server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/outdoors.ts'),
     server.ssrLoadModule('/src/scene/screenCamera.ts'),server.ssrLoadModule('/src/scene/streetMotion.ts')
   ])
   const {STREET_WEST,STREET_EAST,streetLoop,streetFrame,streetClock}=motion
   const current=streetLoop(STREET_EAST-.020,1)
   assert.equal(current.advance(.045,()=>false),STREET_EAST,'visible endpoint is never recycled')
   assert.equal(current.advance(.04,()=>false),STREET_EAST)
   assert(Math.abs(current.advance(.04,()=>true)-STREET_WEST-.04)<1e-10)
   const clock=streetClock()
   assert.equal(clock.advance(1,true),0);assert.equal(clock.advance(42,true),.041)
   assert.equal(clock.advance(83,false),0);assert.equal(clock.advance(2509,true),0)
   assert.equal(clock.advance(2550,true),.041,'reopening does not catch up elapsed hidden time')
   const desk=createScene(),ext=createOutdoors(desk)
   try{
     desk.mode('studio');desk.roomNodes.shapeLeft(1);desk.root.updateMatrixWorld(true)
     const balcony=desk.roomNodes.balc
     const carGroup=balcony.getObjectByName('balcony_avenue_traffic')
     const rail=streetFrame(carGroup)
     const commuters=balcony.getObjectByName('balcony_bengaluru_commute')
     const movers=[...carGroup.children,...commuters.children]
     const lenses=[]
     for(const [w,h] of [[1440,824],[390,744],[2560,1080],[5120,1440]]){
       const live=new T.PerspectiveCamera(45,w/h,.025,10)
       setBalconyView(live,w,h)
       lenses.push({key:'published-'+w,camera:live})
       for(const fov of [53,62]){
         const square=new T.PerspectiveCamera(fov,w/h,.025,10)
         square.position.set(-1.40,.76,-.39)
         square.lookAt(-1.40,-.40,-3.7);square.updateProjectionMatrix();square.updateMatrixWorld()
         lenses.push({key:'straight-'+fov+'-'+w,camera:square})
       }
     }
     for(const {camera,key} of lenses){
       rail.set(camera)
       for(const x of [STREET_WEST,STREET_EAST])for(const z of [-1.211,-1.079,-1.446,-.880])
         assert(!rail.touches(x,-1.809,z,.245),key+' endpoint '+x+' would be visible')
     }
     const views=lenses.filter(v=>v.key==='published-1440'||v.key==='published-390')
     let now=1000,totalWraps=0
     const traces=[]
     for(const {camera,key} of views){
       const opts={reduced:false,balconyOpen:true,balconyFocus:true,balconySkyCamera:camera,rightOpen:false,hidden:false}
       const day={dayPhase:'day',condition:'clear'}
       ext.update(now,day,opts);now+=41
       let previous=movers.map(x=>x.position.x),wraps=0,quiet=0,maximumQuiet=0,maximumVisible=0,drewMovement=false
       const wp=new T.Vector3()
       for(let n=0;n<2048;n++,now+=41){
         const weather=n>460&&n<1020?{dayPhase:'day',condition:'fog'}:day
         ext.update(now,weather,opts)
         let count=0
         for(const [i,m] of movers.entries()){
           const x=m.position.x,delta=Math.abs(x-previous[i]);previous[i]=x
           if(delta>4){
             wraps++
             assert(!m.visible,key+' recycled while in view')
           }else{
             assert(delta<.028,key+' made a sub-wrap jump: '+delta)
             if(delta>.009)drewMovement=true
           }
           if(!m.visible)continue
           wp.set(0,.037,0);m.localToWorld(wp);wp.project(camera)
           if(Math.abs(wp.x)<.95&&Math.abs(wp.y)<.96&&wp.z<1&&wp.z> -1)count++
         }
         if(!count)quiet++
         else quiet=0
         maximumQuiet=Math.max(maximumQuiet,quiet)
         maximumVisible=Math.max(maximumVisible,count)
       }
       assert(wraps>10,key+' forgot to actually exercise the long loop')
       assert(drewMovement)
       assert(maximumVisible>=1,key+' had no visible road users')
       assert(maximumQuiet*41<10000,key+' remained empty for '+maximumQuiet*41+' ms')
       totalWraps+=wraps
       const position=()=>movers.map(o=>o.position.x)
       ext.update(now+400,{dayPhase:'night',condition:'fog'},{...opts,reduced:true})
       const paused=position()
       ext.update(now+1100,{dayPhase:'night',condition:'clear'},{...opts,reduced:true})
       assert.deepEqual(position(),paused)
       ext.update(now+1900,day,{...opts,balconyOpen:false})
       assert(!carGroup.visible&&!commuters.visible)
       ext.update(now+2800,day,{...opts,hidden:true})
       assert(!carGroup.visible&&!commuters.visible)
       assert.deepEqual(position(),paused)
       ext.update(now+4500,day,opts)
       assert.deepEqual(position(),paused,'timer advanced during closed/hidden interval')
       ext.update(now+4541,day,opts)
       assert(position().some((x,i)=>Math.abs(x-paused[i])>.009),'resume was not visibly sampled')
       now+=4600
       traces.push({key,wraps,maximumQuietMs:maximumQuiet*41,maximumVisible})
     }
     console.log(JSON.stringify({traffic:traces,totalWraps}))
   }finally{ext.dispose();desk.dispose()}
 }finally{delete globalThis.document;delete globalThis.HTMLCanvasElement;await server.close()}
})
