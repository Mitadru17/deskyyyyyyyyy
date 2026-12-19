import * as T from 'three'
import {group,type Kit} from '../kit'

export const tvLamps=['tv_lamp_left','tv_lamp_right'] as const
type Pool={root:T.Group;set:(amount:number)=>void}
// Store an owner-local binding, not a renderer-wide light. Color and power
// changes now leave every lit material's shader program and shadows intact.
const lampPools=new WeakMap<T.Object3D,Pool>()
export const tvLampPool=(lamp?:T.Object3D)=>lamp&&lampPools.get(lamp)
export function addTvLamps(k:Kit,parent:T.Group){
  for(const [i,id] of tvLamps.entries()){
    // Left/right from the visitor looking at the TV's +X-facing screen.
    const lamp=group(parent,id,[-3.22,-.74,i===0?2.454:.79])
    const shade=new T.MeshStandardMaterial({
      color:'#d0b594',side:T.DoubleSide,roughness:.84,emissive:'#ffb977',emissiveIntensity:0,
    })
    const metal='#37313a'
    k.contact(lamp,0,0,.30,.30)
    k.cyl(lamp,[0,.013,0],.109,.026,metal,28)
    k.cyl(lamp,[0,.034,0],.018,.029,'#93816c',16)
    k.cyl(lamp,[0,.515,0],.008,.962,metal,16)
    const profile=[[.118,0],[.114,.008],[.106,.082],[.090,.158],[.087,.168],[.085,.165]]
      .map(([x,y])=>new T.Vector2(x,y))
    const linen=k.mesh(lamp,new T.LatheGeometry(profile,30),[0,.928,0],shade)
    linen.name='linen lamp shade'
    k.cyl(lamp,[0,.929,0],.115,.006,'#ad8f70',28)
    k.cyl(lamp,[0,1.096,0],.086,.005,'#8b705c',24)
    const bulb=new T.MeshStandardMaterial({
      color:'#d8b894',roughness:.77,emissive:'#ffcf92',emissiveIntensity:0,
    })
    const bulbMesh=k.mesh(lamp,new T.SphereGeometry(.5,16,12),[0,1.012,0],bulb)
    bulbMesh.scale.set(.05,.079,.05)
    bulbMesh.name='warm bulb'
    k.cord(lamp,[[.027,.015,0],[.10,.009,.015],[.17,.008,.089],[.19,.011,.12]],.0023,metal).name='lamp cable'
    const switchPad=k.box(lamp,[.18,.015,.104],[.041,.020,.027],'#3c373c',.005)
    switchPad.name='lamp foot switch'
    lamp.traverse(node=>{node.userData.decoration=true;if(node instanceof T.Mesh)node.castShadow=false})
    // Two small baked falloff quads touch the actual wall and floor. Furniture
    // and the shade still occlude them in the normal depth pass.
    const pool=group(lamp,'switchable TV lamp pool',[0,0,0])
    pool.visible=false;pool.userData.decoration=pool.userData.excludeFit=true
    const wall=k.haze(pool,[-.192,.963,0],1.48,1.58,'#ffb675',0)
    wall.rotation.y=Math.PI*.5
    wall.name='TV lamp plaster wash'
    const floor=k.haze(pool,[.389,.0012,0],1.08,.94,'#ffb974',0,true)
    floor.name='TV lamp floor bounce'
    for(const glow of [wall,floor]){
      glow.material.blending=T.AdditiveBlending
      glow.material.toneMapped=false
      glow.userData.excludeFit=true
      glow.raycast=()=>{}
    }
    lampPools.set(lamp,{root:pool,set(amount){
      pool.visible=amount>.002
      wall.material.opacity=.66*amount
      floor.material.opacity=.24*amount
      shade.emissiveIntensity=.43*amount
      bulb.emissiveIntensity=.83*amount
    }})
  }
}
