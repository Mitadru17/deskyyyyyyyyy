import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('brown land instead of exposed sky at the lower portals, clear flowerpot and subtle night roost',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const s=await createServer({configFile:false,cacheDir:'.vite-grounded-outdoors-test',server:{middlewareMode:true,watch:null}})
 try{
  const [{createScene},{createOutdoors},{setBalconyView,setWindowView}]=await Promise.all([
    s.ssrLoadModule('/src/scene.ts'),s.ssrLoadModule('/src/scene/outdoors.ts'),s.ssrLoadModule('/src/scene/screenCamera.ts')])
  const d=createScene(), effect=createOutdoors(d)
  try{
    const r=d.roomNodes
    d.mode('studio');r.shapeLeft(1)
    r.rcLeft.position.x=-.33;r.rcRight.position.x=.29;r.rcLeft.scale.x=r.rcRight.scale.x=.42
    r.shapeRightLeft(1);r.shapeRightRight(1)
    const opts={reduced:true,rightOpen:true,balconyOpen:true,balconyFocus:false,windowFocused:true,hidden:false}
    effect.update(1000,{dayPhase:'day',condition:'clear'},opts)
    d.root.updateMatrixWorld(true)
    const counts=[]
    const ray=new T.Raycaster(), clear=(object)=>{
      for(let o=object;o;o=o.parent)if(!o.visible)return false
      return object.name==='balcony_city_continuous_grade'||!(object.material?.transparent&&object.material.opacity<.98)
    }
    for(const width of [1440,390]){
      for(const balcony of [true,false]){
        const h=width===390?844:824
        const camera=new T.PerspectiveCamera(45,width/h,.025,10)
        if(balcony)setBalconyView(camera,width,h)
        else setWindowView(camera,width,h,r.win)
        effect.update(1000,{dayPhase:'day',condition:'clear'},{...opts,balconyFocus:balcony,windowFocused:!balcony,balconySkyCamera:balcony?camera:undefined})
        d.root.updateMatrixWorld(true)
        let outside=0, sky=0, covered=0
        for(const x of [-.52,-.38,-.24,-.10,.04,.18,.32,.46,.58]){
          for(const y of [-.82,-.68,-.54,-.40,-.26]){
            ray.setFromCamera(new T.Vector2(x,y),camera)
            const obj=ray.intersectObject(d.root,true).find(hit=>clear(hit.object)&&hit.object!==r.winSky&&hit.object!==r.balcSky)?.object
            if(obj===r.winSky||obj===r.balcSky||!obj){sky++;continue}
            let exterior=false
            for(let n=obj;n;n=n.parent)exterior ||= n.name.endsWith('depth_layers') || n.name==='balcony_avenue_traffic'
            if(exterior)outside++
            else covered++
          }
        }
        counts.push({width,balcony,outside,sky,covered})
        assert(outside>=14,`representative lower rays see actual ground/city, not just guard or sash: ${width} ${balcony} ${outside}/45`)
        assert(sky<=2,'no blue void visible through lower field')
      }
    }
    console.log(JSON.stringify(counts))
    const potBox=new T.Box3().setFromObject(r.sillPot,true)
    const min=r.win.worldToLocal(potBox.min.clone()), max=r.win.worldToLocal(potBox.max.clone())
    assert(Math.abs(min.y-(-.394))<.0015,'pot foot sits exactly on sill')
    assert(min.x>.05&&max.x<.19,'plant is clear of mullion and right jamb')
    assert(max.z<.097,'pot and flower heads are behind front curtain sweep')
    const bird=r.win.getObjectByName('window_rock_dove')
    const head=bird.children.find(n=>n.isGroup&&n.position.y>.03)
    const night={dayPhase:'night',condition:'clear'}
    effect.update(2000,night,{...opts,reduced:false})
    const rootPos=bird.position.clone(), gaze=head.rotation.y
    effect.update(2200,night,{...opts,reduced:false})
    assert(bird.visible&&bird.position.equals(rootPos),'night bird remains perched')
    assert.notEqual(head.rotation.y,gaze,'focused nighttime gaze is not frozen')
    effect.update(2400,night,opts)
    assert.equal(head.rotation.y,0,'reduced motion freezes customary roost pose')
    effect.update(2600,night,{...opts,reduced:false,windowFocused:false})
    assert.equal(head.rotation.y,0,'nonfocused night window does not add motion')
  }finally{effect.dispose();d.dispose()}
 }finally{delete globalThis.document;delete globalThis.HTMLCanvasElement;await s.close()}
})
