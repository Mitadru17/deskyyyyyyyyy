import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'

const STATION='left_wall_coffee_station'
const CREMA='crema_fill'
const STREAM='coffee_brew_stream'
const STEAM='coffee_brew_steam'
const BREW_BUTTON='espresso_brew_button'

export function addCoffeeStation(k:Kit,parent:T.Group){
  const {box,cyl,mesh}=k
  const station=group(parent,STATION,[-3.191,-.74,3.13])
  station.rotation.y=Math.PI/2
  k.contact(station,0,0,.49,.46)
  const black=new T.MeshStandardMaterial({color:'#292c34',metalness:.28,roughness:.61})
  const midnight=new T.MeshStandardMaterial({color:'#424753',metalness:.44,roughness:.51})
  const steel=new T.MeshStandardMaterial({color:'#8c9296',metalness:.67,roughness:.49})
  const grain=paint(256,128,c=>{
    const random=randomSequence(930)
    c.fillStyle='#a88867';c.fillRect(0,0,256,128)
    for(let i=0;i<116;i++){
      const y=random()*128,bend=random()*7-3.5
      c.strokeStyle=i%3?'#39271a28':'#ead1a232';c.lineWidth=.5+random()
      c.beginPath();c.moveTo(0,y);c.bezierCurveTo(83,y+bend,170,y+bend*.4,256,y);c.stroke()
    }
  })
  const walnut=new T.MeshStandardMaterial({color:'#cebaa5',map:grain,roughness:.77})
  const ceramic=new T.MeshStandardMaterial({color:'#ddd0bd',roughness:.62})
  const lid=(r:number,h:number,x:number,y:number,z:number,m:T.Material)=>mesh(station,new T.CylinderGeometry(r,r,h,24),[x,y,z],m)
  for(const x of [-.176,.176])for(const z of [-.149,.149]){
    const leg=box(station,[x,.295,z],[.026,.59,.028],black,.003)
    leg.rotation.z=x*.105
  }
  box(station,[0,.594,0],[.476,.027,.402],walnut,.014).name='solid walnut coffee side table'
  box(station,[0,.579,0],[.434,.010,.363],black,.006).name='inset tabletop shadow edge'
  const coaster=lid(.037,.005,.164,.611,.095,black)
  coaster.name='round espresso coaster'
  const coffeeTin=lid(.026,.058,.165,.636,-.042,black)
  coffeeTin.name='coffee tin'
  lid(.027,.005,.165,.667,-.042,steel).name='coffee tin lid'
  box(station,[.165,.642,-.014],[.018,.011,.002],'#cba77b',.001).name='coffee tin paper label'
  box(station,[0,.117,0],[.398,.019,.318],walnut,.004).name='lower coffee table shelf'
  box(station,[.021,.149,-.013],[.163,.048,.171],'#36353c',.006).name='low storage box'

  const housing=new RoundedBoxGeometry(.258,.270,.178,4,.026)
  const p=housing.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i), z=p.getZ(i)
    if(z>.04&&y>0)p.setZ(i,z+.009*Math.sin((y/.135)*Math.PI))
  }
  housing.computeVertexNormals()
  mesh(station,housing,[-.025,.754,-.063],midnight).name='satin midnight-steel espresso housing'
  box(station,[-.025,.746,.023],[.225,.155,.012],black,.010).name='recessed brew-wall liner'
  box(station,[-.025,.831,.044],[.265,.104,.227],midnight,.024).name='curved overhanging espresso group casing'
  box(station,[-.025,.837,.150],[.214,.052,.012],black,.010).name='dark inset espresso fascia'
  box(station,[-.025,.852,.157],[.215,.004,.008],steel,.002).name='brushed drip-edge trim'
  const grate=new T.InstancedMesh(new T.BoxGeometry(.007,.003,.093),steel,12)
  const gratePlacement=new T.Matrix4()
  for(let i=0;i<12;i++)grate.setMatrixAt(i,gratePlacement.makeTranslation(-.12+i*.017,.886,.015))
  grate.name='cup-warming grate relief';station.add(grate)
  box(station,[-.026,.837,.157],[.100,.024,.007],'#22252b',.004).name='blank espresso touch inset'
  const amber=new T.MeshStandardMaterial({color:'#ca9f70',emissive:'#ce8145',emissiveIntensity:.2,roughness:.65})
  for(const x of [-.057,-.027,.003]){
    const button=lid(x===-.057?.008:.006,.003,x,.837,.162,x===-.057?amber:steel)
    button.rotation.x=Math.PI/2
    if(x===-.057)button.name=BREW_BUTTON
  }
  box(station,[.018,.837,.163],[.003,.0025,.0018],amber,.0005).name='espresso status indicator'
  box(station,[-.025,.636,.052],[.257,.029,.214],black,.008).name='espresso drip tray base'
  box(station,[-.025,.654,.060],[.232,.009,.169],steel,.006).name='brushed drip plate'
  for(let i=0;i<6;i++)box(station,[-.118+i*.0372,.659,.068],[.010,.0019,.112],'#414650',.0005)
  lid(.039,.019,-.041,.776,.124,steel)
  lid(.030,.010,-.041,.762,.124,black)
  box(station,[-.014,.763,.166],[.086,.010,.012],black,.004).name='espresso portafilter handle'
  lid(.009,.023,-.053,.750,.127,steel)
  k.cord(station,[[.060,.795,.118],[.073,.770,.124],[.078,.737,.134],[.075,.711,.143]],.0034,'#7d858e').name='steam wand'
  const cup=[new T.Vector2(0,0),new T.Vector2(.017,0),new T.Vector2(.023,.010),new T.Vector2(.027,.039),new T.Vector2(.0245,.040),new T.Vector2(.0207,.015),new T.Vector2(.015,.008),new T.Vector2(0,.008)]
  mesh(station,new T.LatheGeometry(cup,27),[-.052,.659,.129],ceramic).name='tiny ceramic espresso cup'
  const handle=new T.TorusGeometry(.0125,.0032,6,18,Math.PI*1.86)
  mesh(station,handle,[-.081,.680,.129],ceramic).name='espresso cup loop handle'
  const crema=lid(.021,.0008,-.052,.674,.129,new T.MeshStandardMaterial({color:'#9a673d',roughness:.58}))
  crema.name=CREMA;crema.visible=false
  const stream=mesh(station,new T.CylinderGeometry(.00165,.0011,.045,6),[-.053,.715,.127],
    new T.MeshBasicMaterial({color:'#a46140'}))
  stream.name=STREAM;stream.visible=false
  const steamMap=paint(32,32,c=>{
    const f=c.createRadialGradient(16,16,1,16,16,16)
    f.addColorStop(0,'#efe7d9');f.addColorStop(.46,'#efe7d960');f.addColorStop(1,'#efe7d900')
    c.fillStyle=f;c.fillRect(0,0,32,32)
  })
  const steamGeometry=new T.BufferGeometry()
  steamGeometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(21),3))
  const steam=new T.Points(steamGeometry,new T.PointsMaterial({map:steamMap,color:'#fff0d6',
    transparent:true,opacity:.24,depthWrite:false,size:.025,sizeAttenuation:true}))
  steam.name=STEAM;steam.visible=false;steam.frustumCulled=false;station.add(steam)
  // Keep each tiny animated piece out of authored static shadow accounting.
  station.traverse(n=>{n.userData.decoration=true;n.userData.roomExtent=true;if(n instanceof T.Mesh)n.castShadow=false})
  return station
}


/** One-shot cup fill. No lights and no render invalidation after the brew settles. */
export function createCoffeeBrewer(root:T.Object3D){
  const station=root.getObjectByName(STATION)
  const brewButton=station?.getObjectByName(BREW_BUTTON)
  const crema=station?.getObjectByName(CREMA)
  const stream=station?.getObjectByName(STREAM)
  const steam=station?.getObjectByName(STEAM)
  const bubbles=steam instanceof T.Points?steam.geometry.getAttribute('position'):undefined
  const indicator=brewButton instanceof T.Mesh&&brewButton.material instanceof T.MeshStandardMaterial?brewButton.material:null
  const centre=new T.Vector3()
  let filled=false,started:number|undefined
  function paintBrew(progress:number,moving:boolean){
    if(crema){
      crema.visible=filled&&progress>.09
      crema.position.y=.674+.018*progress
      crema.scale.set(.76+.24*progress,1,.76+.24*progress)
    }
    if(stream)stream.visible=filled&&moving&&progress>.07&&progress<.83
    if(steam&&bubbles){
      steam.visible=filled&&moving&&progress>.18
      if(steam.visible){
        for(let i=0;i<bubbles.count;i++){
          const age=(progress*2+i*.15)%1
          bubbles.setXYZ(i,-.051+Math.sin(age*6+i)*(.002+age*.012),.690+age*.059,.131+Math.cos(i*3+age*5)*.006)
        }
        bubbles.needsUpdate=true
      }
    }
    if(indicator)indicator.emissiveIntensity=filled?(moving?.88:.56):.2
  }
  return {
    toggle(){
      filled=!filled
      started=filled?performance.now():undefined
      if(!filled)paintBrew(0,false)
      return filled
    },
    update(now:number,reduced:boolean){
      if(started===undefined)return false
      const p=reduced?1:T.MathUtils.clamp((now-started)/1450,0,1)
      paintBrew(T.MathUtils.smoothstep(p,0,1),!reduced&&p<1)
      if(p===1)started=undefined
      return p<1
    },
    hit(ray:T.Raycaster){
      if(!brewButton||!station)return false
      brewButton.getWorldPosition(centre)
      return ray.ray.direction.x<0&&ray.ray.origin.x>centre.x&&ray.ray.distanceSqToPoint(centre)<.027**2
    },
  }
}
