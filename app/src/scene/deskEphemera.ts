import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'

/** Quiet room décor, not portfolio work. Sits above, never over, the pinned desk notes. */
export function addDeskEphemera(k:Kit,wall:T.Group){
  const root=group(wall,'two small framed study prints',[0,0,0])
  root.userData.decoration=true
  const layouts=[
    {x:-.411,y:.952,w:.151,h:.184,roll:.014},
    {x:-.638,y:.906,w:.121,h:.094,roll:-.021},
  ] as const
  const map=paint(512,256,c=>{
    const rand=randomSequence(913)
    c.fillStyle='#d1c4aa';c.fillRect(0,0,256,256)
    c.fillStyle='#768184';c.fillRect(256,0,256,256)
    for(let i=0;i<800;i++){
      c.fillStyle=rand()>.47?'#f9f2d92b':'#483d3221'
      c.fillRect(rand()*512,rand()*256,1.2,1.4)
    }
    c.strokeStyle='#5b6762';c.lineWidth=3
    for(let i=0;i<9;i++){
      c.beginPath()
      c.moveTo(27,55+i*14)
      c.bezierCurveTo(82,42+i*14,78+i*3,183+i*4,228,77+i*16)
      c.stroke()
    }
    c.fillStyle='#7f504a';c.fillRect(26,21,39,10)
    c.fillStyle='#4c5553';c.fillRect(22,221,210,3)
    c.strokeStyle='#d8c5a9';c.lineWidth=4
    for(let i=0;i<5;i++)c.strokeRect(292+i*12,35+i*11,169-i*24,172-i*22)
    c.fillStyle='#ded0ae';c.fillRect(292,221,43,6)
  })
  const frames:T.BufferGeometry[]=[],paper:T.BufferGeometry[]=[]
  for(const [i,{x,y,w,h,roll}] of layouts.entries()){
    const frame=new T.BoxGeometry(w+.018,h+.018,.014)
    frame.rotateZ(roll);frame.translate(x,y,.019)
    frames.push(frame)
    const print=new T.PlaneGeometry(w,h)
    for(let v=0;v<4;v++){
      const uv=print.attributes.uv
      uv.setX(v,i*.5+.003+uv.getX(v)*.494)
    }
    print.rotateZ(roll);print.translate(x,y,.027)
    paper.push(print)
  }
  const rim=k.mesh(root,mergeGeometries(frames)!,[0,0,0],new T.MeshStandardMaterial({color:'#2d2a28',roughness:.79}))
  const print=k.mesh(root,mergeGeometries(paper)!,[0,0,0],new T.MeshStandardMaterial({map,color:'#efe8d9',roughness:.92}))
  // A small brushed latch gives the cluster a third honest, non-art object.
  const clip=k.box(root,[-.274,.984,.017],[.025,.040,.010],'#897151',.004)
  clip.rotation.z=.012
  k.box(root,[-.274,.997,.023],[.035,.008,.006],'#ab9172',.0015).castShadow=false
  for(const mesh of [rim,print,clip])mesh.castShadow=false
  for(const geo of [...frames,...paper])geo.dispose()
  return root
}
