import * as T from 'three'
import {group,type Kit} from '../kit'

export const tvLamps=['tv_lamp_left','tv_lamp_right'] as const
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
    k.oval(lamp,[0,1.012,0],[.05,.079,.05],'#f0d7b3').name='warm bulb'
    k.cord(lamp,[[.027,.015,0],[.10,.009,.015],[.17,.008,.089],[.19,.011,.12]],.0023,metal).name='lamp cable'
    const switchPad=k.box(lamp,[.18,.015,.104],[.041,.020,.027],'#3c373c',.005)
    switchPad.name='lamp foot switch'
    lamp.traverse(node=>{node.userData.decoration=true;if(node instanceof T.Mesh)node.castShadow=false})
    const light=new T.PointLight('#ffb978',8,1.55,2)
    light.position.set(.018,1.014,0)
    light.name='switchable TV lamp pool';light.visible=false;lamp.add(light)
  }
}
