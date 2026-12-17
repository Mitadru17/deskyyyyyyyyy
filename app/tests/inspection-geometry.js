import * as T from 'three'
import {createScene} from '../src/scene'
import {fit} from '../src/view'
import {inspectionPose} from '../src/scene/inspectionPose'

// Split the hollow headband and cables into sections. One envelope around a
// whole arch would report the support through its open centre as a collision.
function boxes(mesh){
  const g=mesh.geometry
  if(g.type!=='TubeGeometry')return [new T.Box3().setFromObject(mesh,true)]
  const stride=g.parameters.radialSegments+1,v=new T.Vector3()
  return Array.from({length:g.parameters.tubularSegments},(_,i)=>{
    const box=new T.Box3()
    for(let j=i*stride;j<(i+2)*stride;j++)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(mesh.matrixWorld))
    return box
  })
}

function tubeTouches(mesh,box){
  const {index,attributes}=mesh.geometry
  const tri=new T.Triangle()
  const read=(p,i)=>p.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(mesh.matrixWorld)
  for(let i=0;i<index.count;i+=3){
    read(tri.a,i)
    read(tri.b,i+1)
    read(tri.c,i+2)
    if(box.intersectsTriangle(tri))return true
  }
  return false
}

export function audit(sizes){
  const desk=createScene(),camera=new T.PerspectiveCamera(45,1,.025,10)
  const result=[]
  for(const id of ['perfume','headphones']){
    const pose=inspectionPose(desk,id)
    const meshes=[],fixed=[],errors=new Set()
    pose.node.traverse(o=>{if(o.isMesh)meshes.push(o)})
    desk.root.traverseVisible(o=>{
      if(o.isMesh&&!meshes.includes(o))for(const box of boxes(o))fixed.push({box,name:o.name||o.parent.name})
    })
    const v=new T.Vector3(),m=new T.Matrix4()
    for(const [width,height] of sizes){
      const portrait=width<=height&&height>=541
      const h=portrait?Math.round(height*(width<=730?.41:.49)):height-(height<=540?56:76)
      fit(camera,desk,width,h)
      pose.fit(camera,width,h,portrait)
      let margin=Infinity,frames=0
      for(const [yaw,pitch] of [[0,0],[-65,-16],[65,16],[-65,16],[65,-16],[-32.5,0],[32.5,0]]){
        for(let i=0;i<=60;i++){
          pose.apply(camera,i/60,{yaw,pitch})
          frames++
          for(const mesh of meshes){
            if(!mesh.visible)continue
            m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
            const a=mesh.geometry.attributes.position
            for(let j=0;j<a.count;j++){
              v.fromBufferAttribute(a,j).applyMatrix4(m)
              margin=Math.min(margin,(1-Math.abs(v.x))*width/2,(1-Math.abs(v.y))*h/2)
              if(Math.abs(v.z)>1)errors.add('depth')
            }
            for(const b of boxes(mesh))for(const f of fixed){
              if(!b.intersectsBox(f.box))continue
              if(mesh.geometry.type==='TubeGeometry'&&!tubeTouches(mesh,f.box))continue
              const size=b.clone().intersect(f.box).getSize(new T.Vector3())
              if(Math.min(size.x,size.y,size.z)>1e-6)
                errors.add([mesh.geometry.type,f.name,Math.floor(i/5)].join('/'))
            }
          }
        }
        pose.reset()
      }
      result.push({id,width,height,frames,marginPx:+margin.toFixed(2),overlaps:[...errors]})
    }
  }
  desk.dispose()
  return result
}
