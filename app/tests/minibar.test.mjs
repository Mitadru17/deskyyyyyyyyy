import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,CylinderGeometry,Group,Mesh,MeshStandardMaterial,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('lounge refrigerator has a stable clickable hinge, real cavity and mounted white can clones',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-minibar-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {minibarHit,setMinibarOpen,toggleMinibar,updateMinibar}=await server.ssrLoadModule('/src/scene/minibar.ts')
  const desk=createScene()
  desk.root.updateMatrixWorld(true)
  const body=desk.root.getObjectByName('lounge_minibar')
  const hinge=body.getObjectByName('minibar_hinge')
  const contents=body.getObjectByName('minibar_contents')
  assert(hinge&&contents&&!contents.visible)
  const pivot=hinge.getWorldPosition(new Vector3())
  const point=body.localToWorld(new Vector3(-.145,.398,.35))
  const closedRay=new Raycaster(point,new Vector3(0,0,-1))
  assert(minibarHit(desk.root,closedRay),'physical closed panel is a pointer target')
  const {setRoomOverview}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
  desk.root.getObjectByName('interior rear wall').visible=false // standing overview's cutaway
  for(const [width,height] of [[1440,824],[390,447]]){
    const camera=new PerspectiveCamera(.1,width/height,.02,15)
    setRoomOverview(camera,width,height)
    const handle=body.localToWorld(new Vector3(.008,.526,.267))
    const target=handle.clone().project(camera)
    const pointerRay=new Raycaster()
    pointerRay.setFromCamera(new Vector2(target.x,target.y),camera)
    assert(Math.abs(target.x)<.96&&Math.abs(target.y)<.96,'fridge handle is on screen from standing')
    assert(minibarHit(desk.root,pointerRay),'pointer aimed at visible stand-up fridge pull')
    const nearest=pointerRay.intersectObject(desk.root,true).find(hit=>{
      let node=hit.object
      while(node){if(!node.visible)return false;node=node.parent}
      return true
    })
    let owner=nearest?.object
    while(owner&&owner!==hinge)owner=owner.parent
    assert(owner===hinge,'fridge pull is unobstructed from standing: '+(nearest?.object.name||'unknown mesh'))
  }
  assert(toggleMinibar(desk.root))
  assert(updateMinibar(desk.root,undefined,0,false))
  assert(updateMinibar(desk.root,undefined,225,false))
  assert(hinge.rotation.y<-.1&&hinge.rotation.y>-1.69,'actual hinge rotates through intermediate poses')

  const visual=new Group(),geometry=new CylinderGeometry(.034,.034,.162,16),material=new MeshStandardMaterial({color:'#f1efeb'})
  const can=new Mesh(geometry,material)
  visual.add(can)
  const originalPosition=visual.position.clone()
  assert(!updateMinibar(desk.root,visual,620,false))
  assert(hinge.getWorldPosition(new Vector3()).distanceTo(pivot)<1e-8,'pivot remains screwed to cabinet')
  assert(hinge.rotation.y< -Math.PI/2,'door swings forwards beyond a right angle')
  assert(!minibarHit(desk.root,closedRay),'opening is not blocked by a painted/solid front')
  assert(contents.visible)
  assert.equal(contents.children.filter(n=>n.name==='shelf_water').length,2)
  for(let i=0;i<3;i++){
    const socket=body.getObjectByName('minibar_can_'+i)
    const mounted=socket.getObjectByName('minibar_existing_monster')
    assert(mounted,'loaded desk asset clones onto the fridge shelf')
    assert.equal(mounted.children[0].children[0].geometry,geometry,'clone shares source geometry')
    assert.equal(mounted.children[0].children[0].material,material,'clone uses original material and texture')
    assert.equal(socket.getObjectByName('minibar_can_proxy').visible,false)
    const dimensions=new Box3().setFromObject(mounted).getSize(new Vector3())
    assert(dimensions.y>.12&&dimensions.y<=.15)
  }
  assert(visual.position.equals(originalPosition),'original desk asset is untouched')
  // Hinge face can also be hit after opening.
  const openPoint=hinge.localToWorld(new Vector3(.19,0,.22))
  const openDir=hinge.localToWorld(new Vector3(.19,0,.02)).sub(openPoint).normalize()
  assert(minibarHit(desk.root,new Raycaster(openPoint,openDir)))
  setMinibarOpen(desk.root,false)
  assert(!updateMinibar(desk.root,visual,900,true),'reduced motion closes immediately')
  assert.equal(hinge.rotation.y,0)
  assert(!contents.visible)
  assert(minibarHit(desk.root,closedRay))
  desk.dispose();geometry.dispose();material.dispose()
 }finally{await server.close();delete globalThis.document}
})
