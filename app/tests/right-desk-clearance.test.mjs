import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3,Matrix4,PerspectiveCamera,Quaternion,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

// Use the deployed GLB mesh bounds, including original fbx/Blender node transforms.
async function assetBounds(id,placement){
  const glb=await readFile(new URL('../public/models/objects/'+id+'.glb',import.meta.url))
  const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
  const extent=new Box3()
  function nodeBounds(index,parent){
    const node=json.nodes[index]
    const local=node.matrix?new Matrix4().fromArray(node.matrix):new Matrix4().compose(
      new Vector3().fromArray(node.translation??[0,0,0]),
      new Quaternion().fromArray(node.rotation??[0,0,0,1]),
      new Vector3().fromArray(node.scale??[1,1,1]),
    )
    const world=parent.clone().multiply(local)
    if(node.mesh!==undefined)for(const primitive of json.meshes[node.mesh].primitives){
      const position=json.accessors[primitive.attributes.POSITION]
      extent.union(new Box3(new Vector3().fromArray(position.min),new Vector3().fromArray(position.max)).applyMatrix4(world))
    }
    for(const child of node.children??[])nodeBounds(child,world)
  }
  for(const root of json.scenes[json.scene??0].nodes)nodeBounds(root,placement.matrixWorld)
  assert(!extent.isEmpty())
  return extent
}

test('earbuds and watch have real GLB clearance in the right desk bay, and left drape clears shelves through its whole travel',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-right-desk-clearance-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {fit,pick}=await server.ssrLoadModule('/src/view.ts')
    const {positionRightWindowCurtains}=await server.ssrLoadModule('/src/scene/curtain.ts')
    const desk=createScene()
    desk.mode('setup')
    desk.root.updateMatrixWorld(true)
    const loaded=await Promise.all(['earbuds','watch','mouse','controller','controller_dock','shelves'].map(id=>assetBounds(id,desk.objects.get(id))))
    const [buds,watch,mouse,controller,dock,loadedShelf]=loaded
    assert(buds.min.x-Math.max(controller.max.x,dock.max.x)>.19,'open controller-to-case gap')
    assert(watch.min.x-buds.max.x>.018&&watch.min.x-buds.max.x<.065,'watch is immediately next to the case without touching')
    assert(mouse.min.z-watch.max.z>.07,'band leaves a distinct mouse lane')
    assert(!watch.intersectsBox(new Box3().setFromObject(desk.root.getObjectByName('tablet_stand'),true)),'watch does not touch tablet')
    for(const [w,h] of [[900,514],[390,447]]){
      const camera=new PerspectiveCamera(44,w/h,.025,10)
      const points=fit(camera,desk,w,h,true)
      for(const id of ['earbuds','watch','mouse','trash_01','trash_02','trash_03']){
        const {x,y}=points[id]
        assert(x>15&&x<w-15&&y>15&&y<h-15,id+' still reachable in seated framing')
        assert.equal(pick(desk,camera,2*x/w-1,1-2*y/h),id,'unchanged motion or target stays reachable: '+id)
      }
    }
    const {rcLeft,rcRight,shapeRightLeft,shapeRightRight}=desk.roomNodes
    const shelves=new Box3().setFromObject(desk.objects.get('shelves'),true).union(loadedShelf)
    const curtain=desk.objects.get('right_curtain')
    const baselineZ=curtain.getWorldPosition(new Vector3()).z
    let safeGap=Infinity
    for(let s=0;s<=100;s++){
      const t=s/100
      positionRightWindowCurtains(rcLeft,rcRight,t)
      shapeRightLeft(t);shapeRightRight(t)
      curtain.updateWorldMatrix(true,true)
      const left=new Box3().setFromObject(rcLeft.children[0],true)
      const right=new Box3().setFromObject(rcRight.children[0],true)
      safeGap=Math.min(safeGap,left.min.x-shelves.max.x)
      assert(left.min.x>shelves.max.x+.018,'never clips wall shelf or shelf decor at '+t)
      assert(left.min.z>baselineZ-.03,'unchanged sill clearance')
      assert(Math.abs(rcRight.position.x-(.12+.17*t))<1e-10,'right drape retains previous travel')
      assert(Math.abs(rcRight.scale.x-(1.01-.59*t))<1e-10,'right drape retains its previous gathering')
      if(s===0){
        assert(left.min.x<=1.48&&right.max.x>=1.96,'both sides fully cover the closed window')
        assert(left.max.x>right.min.x,'left and right fabrics overlap at closed center')
      }
      if(s===100)assert(right.min.x-left.max.x>.37,'opening still exposes the window')
    }
    console.log('minimum left curtain to loaded shelf/props clearance',safeGap.toFixed(3),'m')
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
