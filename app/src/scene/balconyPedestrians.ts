import * as T from 'three'
import type {DayPhase} from '../env/weatherProvider'
import {STREET_WEST,STREET_EAST,streetFrame,streetLoop,type TravelDirection} from './streetMotion'

type Person={name:string,start:number,z:number,grade:number,height:number,
  phase:number,speed:number,heading?:TravelDirection,shirt:string,bottom:string,skin:string,bag?:string,waiting?:number}
const near=-.880,far=-1.447
export const BALCONY_PEOPLE:readonly Person[]=[
  {name:'ochre commuter',start:-2.32,z:near,grade:.027,height:.087,phase:.19,speed:.072,heading:1,shirt:'#b79663',bottom:'#3d4349',skin:'#986748',bag:'#3e4945'},
  {name:'lilac commuter',start:-2.46,z:near+.005,grade:.027,height:.081,phase:.51,speed:.072,heading:1,shirt:'#9a748b',bottom:'#424151',skin:'#785340'},
  {name:'maroon walker',start:1.47,z:near,grade:.027,height:.086,phase:.81,speed:.072,heading:1,shirt:'#aa7674',bottom:'#58606d',skin:'#8b5f49'},
  {name:'near evening walker',start:10.01,z:near,grade:.027,height:.084,phase:.33,speed:.072,heading:1,shirt:'#7e9491',bottom:'#5c5966',skin:'#a26e56'},
  {name:'near last walker',start:14.22,z:near,grade:.027,height:.085,phase:.22,speed:.072,heading:1,shirt:'#a39273',bottom:'#495766',skin:'#8b5743'},
  {name:'slate walker',start:.42,z:near,grade:.027,height:.086,phase:.81,speed:.072,heading:1,shirt:'#708389',bottom:'#555359',skin:'#9d6d50'},
  {name:'khaki walker',start:-5.71,z:near,grade:.027,height:.087,phase:.59,speed:.072,heading:1,shirt:'#a99b77',bottom:'#58605e',skin:'#a0745b'},
  {name:'near brick commuter',start:-10.73,z:near,grade:.027,height:.090,phase:.31,speed:.072,heading:1,shirt:'#a77565',bottom:'#505d66',skin:'#8b5b42'},
  {name:'near russet walker',start:-15.12,z:near,grade:.027,height:.087,phase:.84,speed:.072,heading:1,shirt:'#9d766d',bottom:'#4b5662',skin:'#98674e'},
  {name:'near ivory walker',start:-18.77,z:near,grade:.027,height:.083,phase:.43,speed:.072,heading:1,shirt:'#c1ac95',bottom:'#5c5a68',skin:'#815944'},
  {name:'near steel walker',start:5.65,z:near,grade:.027,height:.087,phase:.92,speed:.072,heading:1,shirt:'#78848a',bottom:'#48515f',skin:'#977357'},
  {name:'indigo walker',start:-1.91,z:far,grade:.027,height:.087,phase:.73,speed:.085,heading:-1,shirt:'#6f8198',bottom:'#4c505b',skin:'#956146',bag:'#473e3e'},
  {name:'rust walker',start:.74,z:far,grade:.027,height:.084,phase:.21,speed:.085,heading:-1,shirt:'#b1806c',bottom:'#4e4d52',skin:'#83543a'},
  {name:'far teal commuter',start:2.22,z:far,grade:.027,height:.086,phase:.26,speed:.085,heading:-1,shirt:'#779895',bottom:'#575561',skin:'#9c6b4c'},
  {name:'far parade walker',start:10.63,z:far,grade:.027,height:.087,phase:.23,speed:.085,heading:-1,shirt:'#a38f83',bottom:'#525969',skin:'#956448'},
  {name:'far arriving walker',start:-19.94,z:far,grade:.027,height:.086,phase:.47,speed:.085,heading:-1,shirt:'#a8796b',bottom:'#4d555b',skin:'#8a604c'},
  {name:'faded-blue walker',start:-4.81,z:far,grade:.027,height:.085,phase:.64,speed:.085,heading:-1,shirt:'#8298a3',bottom:'#454b55',skin:'#8c634b'},
  {name:'far sandstone commuter',start:4.34,z:far,grade:.027,height:.089,phase:.35,speed:.085,heading:-1,shirt:'#b6a38c',bottom:'#555663',skin:'#885b42'},
  {name:'far moss commuter',start:-11.15,z:far,grade:.027,height:.083,phase:.88,speed:.085,heading:-1,shirt:'#85937b',bottom:'#4b555e',skin:'#975e43'},
  {name:'far raincoat walker',start:-15.12,z:far,grade:.027,height:.089,phase:.61,speed:.085,heading:-1,shirt:'#858d79',bottom:'#565166',skin:'#a26b50'},
  {name:'far olive walker',start:-19.02,z:far,grade:.027,height:.086,phase:.36,speed:.085,heading:-1,shirt:'#858b68',bottom:'#555258',skin:'#7f5240'},
  {name:'far linen walker',start:7.52,z:far,grade:.027,height:.085,phase:.79,speed:.085,heading:-1,shirt:'#ad9d8e',bottom:'#525869',skin:'#9d6d4c'},
  {name:'waiting at shelter',start:-2.95,z:-.859,grade:.027,height:.083,phase:.52,speed:0,waiting:.35,shirt:'#84977c',bottom:'#4c4d51',skin:'#8a6048',bag:'#6e543d'},
  {name:'waiting by sign',start:-2.54,z:-.866,grade:.027,height:.089,phase:.18,speed:0,waiting:-.63,shirt:'#c2ad8f',bottom:'#50545e',skin:'#71452f'},
]
export const FRONTAGE_PEOPLE:readonly Person[]=[
  {name:'frontage olive passerby',start:-.244,z:-.701,grade:.037,height:.091,phase:.47,speed:0,waiting:.29,shirt:'#80937f',bottom:'#444c57',skin:'#896049',bag:'#8b634e'},
  {name:'frontage paper-bag passerby',start:1.10,z:-.701,grade:.037,height:.082,phase:.32,speed:0,waiting:-.22,shirt:'#b0a195',bottom:'#564b57',skin:'#996246',bag:'#9a805d'},
]
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp,TAU=Math.PI*2
const wrap=(x:number)=>x-Math.floor(x)
const smooth=(t:number)=>t*t*(3-2*t)
const Y=new T.Vector3(0,1,0)
const foot=new T.Vector3(),knee=new T.Vector3(),hip=new T.Vector3()
const shoulder=new T.Vector3(),elbow=new T.Vector3(),palm=new T.Vector3()
const delta=new T.Vector3(),rotation=new T.Quaternion(),orientation=new T.Quaternion()
const o=new T.Object3D(),position=new T.Vector3()
const hair='#322e2d',shoes='#33373b'

function bypass(x:number,center:number,width:number){
  const u=(x-center)/width
  if(Math.abs(u)>=1)return 0
  const s=1-u*u
  return s*s
}
function depthAt(person:Person,x:number){
  if(!person.heading)return person.z
  if(person.z> -1){
    // Real obstacles on the near path: retained tree pits and the shelter bench.
    const shell=smooth(clamp((x+3.20)/.23,0,1))*(1-smooth(clamp((x+2.49)/.19,0,1)))
    return person.z+.105*shell+.052*bypass(x,-6.35,.29)+.057*bypass(x,2.11,.21)
  }
  return person.z+.030*bypass(x,-.49,.26)-.044*bypass(x,.40,.26)
}
function heightAt(person:Person,x:number){
  if(!person.heading)return person.grade
  if(person.z> -1){
    // The shelter's pavers sit slightly proud of the surrounding pavement.
    return person.grade+.010*smooth(clamp((x+3.20)/.23,0,1))*(1-smooth(clamp((x+2.49)/.19,0,1)))
  }
  // At the curb-cut opening, tread walks down to asphalt and back to the sidewalk.
  const crossing=smooth(clamp((x+3.365)/.075,0,1))*(1-smooth(clamp((x+3.184)/.065,0,1)))
  return person.grade-.016*crossing
}
export function pavementWalk(person:Person,now:number,unwrappedX?:number){
  if(!person.heading)return {x:person.start,yaw:person.waiting??0,depth:person.z,grade:person.grade,stride:0,p:person.phase+now*.00047}
  const x=unwrappedX??STREET_WEST+wrap((person.start-STREET_WEST+person.speed*person.heading*now/1000)/(STREET_EAST-STREET_WEST))*(STREET_EAST-STREET_WEST)
  const slope=(depthAt(person,x+.006)-depthAt(person,x-.006))/.012
  return {
    x,yaw:person.heading*Math.PI/2-Math.atan(slope),depth:depthAt(person,x),grade:heightAt(person,x),
    stride:1,p:now/1000*(1.2+person.speed*.66)+person.phase,
  }
}

function tintGeometry(g:T.BufferGeometry,soft=false){
  const normal=g.attributes.normal
  const color=new Float32Array(normal.count*3)
  for(let i=0;i<normal.count;i++){
    const lift=.87+.12*normal.getY(i)+.075*normal.getZ(i)-.035*normal.getX(i)
    const shade=soft?clamp(lift,.67,1.06):clamp(lift*.97,.65,1.02)
    color.set([shade,shade,shade],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(color,3));return g
}

// One diffuse palette, three instanced shape batches plus a small ground-shadow batch.
// The characters are actual volumes viewed from above, not camera-facing images.
export function createBalconyPedestrians(parent:T.Group,ground:number,setback:number,{frontage=false}:{frontage?:boolean}={}){
  const root=new T.Group()
  root.name='balcony_pedestrian_life'
  root.position.z=-setback
  root.userData.decoration=root.userData.excludeFit=true
  root.visible=false;parent.add(root)
  const people=frontage?[...BALCONY_PEOPLE,...FRONTAGE_PEOPLE]:[...BALCONY_PEOPLE]
  const mat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const shade=new T.MeshBasicMaterial({color:'#281f26',opacity:.19,transparent:true,depthWrite:false,toneMapped:false})
  const geometries=[
    tintGeometry(new T.SphereGeometry(1,9,6),true),
    tintGeometry(new T.CylinderGeometry(.44,.5,1,8,1)),
    tintGeometry(new T.BoxGeometry(1,1,1)),
    new T.CircleGeometry(1,12),
  ]
  const shapes=geometries.map((g,i)=>new T.InstancedMesh(g,i===3?shade:mat,people.length*[7,8,5,1][i]))
  shapes.forEach((m,i)=>{
    m.name=['pedestrians: heads, hair, layered cloth','pedestrians: articulated limb segments','pedestrians: shoes, bags and sleeves','footprint contact shadows'][i]
    m.frustumCulled=false;m.userData.decoration=m.userData.excludeFit=true
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m)
  })
  const dye=new Map<string,T.Color>()
  const colorsAt=shapes.map(()=>[] as string[])
  const changedColor=shapes.map(()=>false)
  const paths=people.map(person=>person.heading?streetLoop(person.start,person.heading):null)
  const frame=streetFrame(root)
  const indices=[0,0,0,0];let pose=NaN,last=NaN,previousPhase:DayPhase|undefined,previousAnimate=false
  function emit(
    i:number,c:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,
    baseX:number,baseZ:number,grade:number,s:number,sn:number,cs:number,q?:T.Quaternion
  ){
    const m=shapes[i],n=indices[i]++
    position.set(baseX+s*(x*cs+z*sn),ground+grade+s*y,baseZ+s*(z*cs-x*sn))
    o.position.copy(position);o.quaternion.copy(orientation)
    if(q)o.quaternion.multiply(q)
    o.scale.set(sx*s,sy*s,sz*s);o.updateMatrix();m.setMatrixAt(n,o.matrix)
    if(i!==3&&colorsAt[i][n]!==c){
      colorsAt[i][n]=c;changedColor[i]=true
      let col=dye.get(c)
      if(!col){col=new T.Color(c);dye.set(c,col)}
      m.setColorAt(n,col)
    }
  }
  const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  function personAt(person:Person,now:number,travel?:number){
    const {x,yaw,depth,grade,stride,p}=pavementWalk(person,now,travel),s=person.height/.164,sn=Math.sin(yaw),cs=Math.cos(yaw)
    orientation.setFromAxisAngle(Y,yaw)
    const z=depth
    const gait=wrap(p),wave=Math.sin(TAU*gait)
    const stand=person.speed===0
    const bob=(stand?Math.sin(p*1.66)*.0015:Math.cos(TAU*gait*2)*-.0021*stride)
    const shift=stand?Math.sin(p*1.2)*.0014:wave*.0022*stride
    const lean=stand?-.003:.004*stride
    const hit=(i:number,c:string,xp:number,y:number,zp:number,a:number,b:number,c2:number,q?:T.Quaternion)=>{
      emit(i,c,xp,y,zp,a,b,c2,x,z,grade,s,sn,cs,q)
    }
    function segment(c:string,a:T.Vector3,b:T.Vector3,width:number){
      delta.copy(b).sub(a)
      const length=delta.length()
      rotation.setFromUnitVectors(Y,delta.multiplyScalar(1/(length||1)))
      hit(1,c,(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,width,length+.0018,width,rotation)
    }
    hit(3,'',0,.00045,0,.032,.037,1,flat)
    // Separate hips, shoulders, neck and head; silhouettes read under the rail.
    hit(0,person.bottom,shift,.083+bob,-.002,.021,.016,.015)
    hit(0,person.shirt,shift,.112+bob,lean,.025,.031,.0165)
    hit(0,person.skin,shift,.140+bob,lean,.0072,.010,.006)
    hit(0,person.skin,shift,.152+bob,lean+.001,.0114,.0147,.0105)
    hit(0,hair,shift,.162+bob,lean-.0028,.0117,.0082,.0106)
    hit(0,person.skin,shift,.151+bob,lean+.010,.0042,.004,.0034)
    if(person.bag)hit(2,person.bag,person.waiting===undefined?-.010:.023,.110+bob,person.waiting===undefined?-.016:.002,.023,.031,.016)
    for(const side of [-1,1]){
      const t=wrap(gait+(side<0?.5:0))
      const range=.60*person.speed/(1.2+person.speed*.66)/s*stride
      const zFoot=t<.60?(.5-t/.6)*range:(smooth((t-.6)/.4)-.5)*range
      const lift=t>.60?Math.sin((t-.60)/.4*Math.PI)*.019*stride:0
      const sideBias=stand?side*.004:0
      hip.set(side*.011+shift,.087+bob,-.001)
      foot.set(side*.014+sideBias,.011+lift,zFoot+sideBias*.23)
      knee.set(lerp(hip.x,foot.x,.51),lerp(hip.y,foot.y,.49)+lift*.13,lerp(hip.z,foot.z,.53)+.008+(lift*.28))
      segment(person.bottom,hip,knee,.016)
      segment(person.bottom,knee,foot,.012)
      hit(2,shoes,foot.x,.0057+lift,foot.z+.005,.014,.010,.026)
      const arm=stand?side*.003:-wave*side*.020*stride
      const phone=stand&&side===1&&person.phase<.4
      shoulder.set(shift+side*.022,.132+bob,lean+.002)
      elbow.set(shift+side*.030,.105+bob,arm+(phone?.012:.003))
      palm.set(shift+side*(phone?.023:.034),(phone?.114:.082)+bob,arm+(phone?.028:.006))
      segment(person.shirt,shoulder,elbow,.012)
      segment(person.skin,elbow,palm,.0088)
      if(phone)hit(2,'#596574',palm.x,palm.y+.005,palm.z+.002,.006,.010,.003)
    }
  }
  function update(now:number,phase:DayPhase,active:boolean,animate:boolean,camera?:T.Camera){
    root.visible=active
    if(!active){last=NaN;return}
    const changed=phase!==previousPhase
    if(changed){
      previousPhase=phase
      mat.color.set(phase==='night'?'#b0b8ce':phase==='dawn'?'#f2ddd0':phase==='dusk'?'#d1bbad':'#fff5e7')
      shade.opacity=phase==='night'?.15:.205
    }
    const rebasing=!Number.isFinite(last)||animate!==previousAnimate
    previousAnimate=animate
    if(!animate&&!rebasing)return
    if(!rebasing&&now-last<37)return
    // A long exit/reentry must not teleport the pedestrians to a new street position.
    if(!Number.isFinite(pose))pose=1700
    const step=animate&&Number.isFinite(last)?clamp(now-last,0,90):0
    pose+=step
    last=now;indices.fill(0);changedColor.fill(false)
    frame.set(camera)
    for(const [i,person] of people.entries()){
      const path=paths[i]
      const crowdX=path?.advance(person.speed*step*.001,(exit,entry)=>{
        const excluded=(x:number)=>!frame.touches(x,ground+person.grade+.046,person.z,.082)
        return excluded(exit)&&excluded(entry)
      })
      const atX=crowdX??person.start
      if(animate&&!frame.touches(atX,ground+person.grade+.046,depthAt(person,atX),.085))continue
      personAt(person,pose,crowdX)
    }
    shapes.forEach((m,i)=>{
      m.count=indices[i];m.instanceMatrix.needsUpdate=true
      if(m.instanceColor&&changedColor[i])m.instanceColor.needsUpdate=true
    })
  }
  return {root,update,dispose(){
    root.removeFromParent();shapes.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose())
    mat.dispose();shade.dispose()
  }}
}
