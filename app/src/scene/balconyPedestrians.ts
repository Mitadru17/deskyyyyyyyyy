import * as T from 'three'
import type {DayPhase} from '../env/weatherProvider'

type Person={name:string,start:number,end:number,z:number,grade:number,height:number,
  phase:number,speed:number,shirt:string,bottom:string,skin:string,bag?:string,waiting?:number}
const near=-.843,far=-1.448
export const BALCONY_PEOPLE:readonly Person[]=[
  {name:'near ochre commuter',start:-2.36,end:-.49,z:near-.038,grade:.027,height:.164,phase:.19,speed:.101,shirt:'#b79663',bottom:'#3d4349',skin:'#986748',bag:'#3e4945'},
  {name:'near lilac commuter',start:-2.38,end:-.48,z:near-.034,grade:.027,height:.153,phase:.251,speed:.102,shirt:'#9a748b',bottom:'#424151',skin:'#785340'},
  {name:'near slate walker',start:.17,end:1.84,z:near-.027,grade:.027,height:.162,phase:.81,speed:.122,shirt:'#708389',bottom:'#555359',skin:'#9d6d50'},
  {name:'far indigo walker',start:-3.43,end:-1.04,z:far+.006,grade:.027,height:.165,phase:.73,speed:.102,shirt:'#6f8198',bottom:'#4c505b',skin:'#956146',bag:'#473e3e'},
  {name:'far rust walker',start:-.38,end:1.7,z:far,grade:.027,height:.158,phase:.212,speed:.116,shirt:'#b1806c',bottom:'#4e4d52',skin:'#83543a'},
  {name:'waiting at shelter',start:-2.95,end:-2.95,z:near-.016,grade:.027,height:.157,phase:.52,speed:0,waiting:.35,shirt:'#84977c',bottom:'#4c4d51',skin:'#8a6048',bag:'#6e543d'},
  {name:'waiting by sign',start:-2.54,end:-2.54,z:near-.023,grade:.027,height:.168,phase:.18,speed:0,waiting:-.63,shirt:'#c2ad8f',bottom:'#50545e',skin:'#71452f'},
]
export const FRONTAGE_PEOPLE:readonly Person[]=[
  {name:'frontage olive passerby',start:-.244,end:-.244,z:-.701,grade:.037,height:.172,phase:.472,speed:0,waiting:.29,shirt:'#80937f',bottom:'#444c57',skin:'#896049',bag:'#8b634e'},
  {name:'frontage paper-bag passerby',start:.943,end:1.268,z:-.701,grade:.037,height:.155,phase:.32,speed:.054,shirt:'#b0a195',bottom:'#564b57',skin:'#996246',bag:'#9a805d'},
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

export function pavementWalk(person:Person,now:number){
  if(person.speed===0)return {x:person.start,yaw:person.waiting??0,depth:person.z,stride:0,p:person.phase+now*.00047}
  const length=person.end-person.start,arrive=length/person.speed,turn=.61
  const seconds=now/1000
  const p=wrap(person.phase+seconds/(2*(arrive+turn)))*(2*(arrive+turn))
  const back=p>=arrive+turn,t=back?p-arrive-turn:p
  const changing=t>=arrive
  const q=clamp(t/arrive,0,1)
  // Ease through the very last part of a leg, then complete a planted turn.
  const endRatio=Math.min(.064,.4/arrive)
  const local=q<endRatio?q*q/(2*endRatio):
    q>1-endRatio?1-endRatio-(1-q)*(1-q)/(2*endRatio):q-endRatio/2
  const u=clamp(local/(1-endRatio),0,1)
  const x=lerp(person.start,person.end,back?1-u:u)
  let yaw=back?-Math.PI/2:Math.PI/2
  if(changing){
    const angle=smooth(clamp((t-arrive)/turn,0,1))*Math.PI
    yaw+=back?angle:-angle
  }
  const fade=changing?0:Math.min(1,q/endRatio,(1-q)/endRatio)
  let depth=person.z
  if(person.name==='far rust walker'){
    // Take the inside shoulder around the old sidewalk tree at (.40,-1.44).
    const u=(x-.40)/.23
    if(Math.abs(u)<1){
      const mask=1-u*u
      depth-=.041*mask*mask
      yaw-=Math.atan(.164*u*mask/.23)
    }
  }
  return {x,yaw,depth,stride:fade,p:seconds*(1.2+person.speed*.66)+person.phase}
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
    tintGeometry(new T.SphereGeometry(1,10,7),true),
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
  let paletteBound=false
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
    if(i!==3&&!paletteBound){
      let col=dye.get(c)
      if(!col){col=new T.Color(c);dye.set(c,col)}
      m.setColorAt(n,col)
    }
  }
  const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  function personAt(person:Person,now:number){
    const {x,yaw,depth,stride,p}=pavementWalk(person,now),s=person.height/.164,sn=Math.sin(yaw),cs=Math.cos(yaw)
    orientation.setFromAxisAngle(Y,yaw)
    const z=depth,grade=person.grade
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
  function update(now:number,phase:DayPhase,active:boolean,animate:boolean){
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
    if(animate&&Number.isFinite(last))pose+=Math.min(90,Math.max(0,now-last))
    last=now;indices.fill(0)
    for(const person of people)personAt(person,pose)
    shapes.forEach((m,i)=>{
      m.count=indices[i];m.instanceMatrix.needsUpdate=true
      if(m.instanceColor&&!paletteBound)m.instanceColor.needsUpdate=true
    })
    paletteBound=true
  }
  return {root,update,dispose(){
    root.removeFromParent();shapes.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose())
    mat.dispose();shade.dispose()
  }}
}
