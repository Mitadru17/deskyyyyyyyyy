import * as T from 'three'
import {group,type Kit} from './kit'

export function addCeilingLight(k:Kit,room:T.Group){
  // This mount meets the real roof underside at y=2.12; the diffuser sits below it.
  const fixture=group(room,'room_ceiling_fixture',[1.43,2.118,1.80])
  const rim=new T.MeshStandardMaterial({color:'#a69e94',roughness:.52,metalness:.32})
  const outer=new T.MeshStandardMaterial({color:'#b9b4ad',roughness:.79})
  const diffuser=new T.MeshStandardMaterial({color:'#c9c0ad',emissive:'#ffe6bb',emissiveIntensity:0,roughness:.8})
  const sections=[[0,-.057],[.171,-.057],[.192,-.052],[.199,-.044],[.199,-.039]]
    .map(([r,y])=>new T.Vector2(r,y))
  k.mesh(fixture,new T.CylinderGeometry(.211,.211,.028,48),[0,-.008,0],outer)
  k.mesh(fixture,new T.CylinderGeometry(.215,.215,.016,48),[0,-.030,0],rim)
  k.mesh(fixture,new T.LatheGeometry(sections,52),[0,0,0],diffuser).name='room_ceiling_diffuser'
  fixture.traverse(node=>{
    node.userData.roomExtent=true;node.userData.decoration=true
    if(node instanceof T.Mesh)node.castShadow=false
  })
  const spill=new T.PointLight('#ffe8c8',0,4.8,2)
  spill.position.set(1.43,1.995,1.80)
  spill.name='room_ceiling_spill'
  room.add(spill)
  return {diffuser,spill}
}
