import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Kit} from '../kit'
import {randomSequence} from '../textures'

const foliage=new T.MeshStandardMaterial({roughness:.9,metalness:0,vertexColors:true,side:T.DoubleSide,envMapIntensity:.26})
const stemInk=new T.MeshStandardMaterial({color:'#4c5340',roughness:.92,envMapIntensity:.22})
const leafColors=['#354e36','#3e5740','#465f45','#50634b'].map(c=>new T.Color(c))
const petalColors=['#c9a287','#d2b8a1','#c9a199'].map(c=>new T.Color(c))

function blade(start:T.Vector3,end:T.Vector3,wide:number,color:T.Color,curl:number){
  const axis=end.clone().sub(start), side=new T.Vector3().crossVectors(axis,new T.Vector3(.18,1,.4)).normalize()
  const normal=new T.Vector3().crossVectors(side,axis).normalize()
  const geo=new T.PlaneGeometry(1,1,4,12), pos=geo.attributes.position, rgb=[]
  for(let i=0;i<pos.count;i++){
    const u=2*pos.getX(i),t=.5-pos.getY(i)
    const edge=Math.pow(Math.sin(Math.PI*t),.82)*(1-.17*t)
    const p=start.clone().addScaledVector(axis,t).addScaledVector(side,u*edge*wide)
      .addScaledVector(normal,wide*(curl*Math.sin(t*Math.PI)+.28*(1-u*u)*edge+.12*u*t))
    pos.setXYZ(i,p.x,p.y,p.z)
    const vein=(u===0?.10:.022*Math.cos(t*35+Math.abs(u)*4))*edge
    const shade=color.clone().multiplyScalar(.81+.19*t+.07*u+vein)
    rgb.push(shade.r,shade.g,shade.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
  return geo
}

export function addPlant(k:Kit,pot:T.Group,variant:'flowers'|'floor'|'shelf',tone:string,seed:number){
  const r=variant==='floor'?.101:variant==='flowers'?.031:.029
  const h=variant==='floor'?.24:variant==='flowers'?.052:.047
  const body=new T.MeshStandardMaterial({color:tone,roughness:.84,envMapIntensity:.29})
  const profile=[[0,0],[.71*r,0],[.77*r,.035*h],[r,.91*h],[1.014*r,.98*h],[.98*r,h],[.88*r,h],[.87*r,.8*h]].map(([x,y])=>new T.Vector2(x,y))
  k.mesh(pot,new T.LatheGeometry(profile,28),[0,0,0],body).name='matte ceramic planter'
  k.cyl(pot,[0,.86*h,0],.88*r,.015*h,'#292720',24)
  const crown=new T.Group();crown.position.y=.85*h;pot.add(crown)
  const blades:T.BufferGeometry[]=[],stems:T.BufferGeometry[]=[]
  const rand=randomSequence(seed)
  const vec=(a:number,b:number,c:number)=>new T.Vector3(a,b,c)
  const count=variant==='floor'?15:variant==='flowers'?7:10
  for(let i=0;i<count;i++){
    const a=i*2.399+.4*rand()
    const raise=variant==='floor'?.13+.38*rand():.013+.03*rand()
    const spread=variant==='floor'?.035+.058*rand():.004+.006*rand()
    const foot=vec(Math.cos(a)*r*.08,0,Math.sin(a)*r*.08)
    const base=vec(Math.cos(a)*spread,raise,Math.sin(a)*spread)
    const length=variant==='floor'?.11+.13*rand():variant==='shelf'?.016+.019*rand():.011+.010*rand()
    const tip=base.clone().add(vec(Math.cos(a)*length,length*(.12+rand()*.54),Math.sin(a)*length))
    stems.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(foot,base.clone().multiplyScalar(.63).add(vec(0,raise*.14,0)),base),6,r*.018,4,false))
    blades.push(blade(base,tip,length*(variant==='floor'?.25:.21),leafColors[i%4],.52+.48*rand()))
  }
  if(variant==='flowers')for(let i=0;i<3;i++){
    const a=i*2.4, y=.035+.008*(i%2)
    const core=vec(Math.cos(a)*.013,y,Math.sin(a)*.013)
    stems.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(vec(0,0,0),core.clone().multiplyScalar(.47),core),7,.00065,4,false))
    for(let j=0;j<5;j++){
      const b=j*2*Math.PI/5+a
      const tip=core.clone().add(vec(Math.cos(b)*.010,.004+Math.sin(b)*.002,Math.sin(b)*.009))
      blades.push(blade(core,tip,.0049,petalColors[(i+j)%3],.68))
    }
    k.oval(crown,[core.x,core.y+.001,core.z],[.004,.0028,.004],'#aa7251')
  }
  const merge=(parts:T.BufferGeometry[],material:T.Material)=>{
    const result=mergeGeometries(parts)
    parts.forEach(p=>p.dispose())
    if(result){const mesh=k.mesh(crown,result,[0,0,0],material);mesh.castShadow=false}
  }
  merge(stems,stemInk);merge(blades,foliage)
  pot.traverse(n=>{n.userData.roomExtent=true})
  return {pot,crown}
}

const position=new T.Vector3()
export function updatePlants(plants:ReturnType<typeof addPlant>[],camera:T.Camera,now:number,enabled:boolean,windowOpen:boolean){
  let moving=false
  for(let i=0;i<plants.length;i++){
    const {pot,crown}=plants[i]
    crown.getWorldPosition(position).project(camera)
    const visible=enabled&&position.z<1&&position.z> -1&&Math.abs(position.x)<1.16&&Math.abs(position.y)<1.22
    const breeze=visible&&(i!==0||windowOpen)?(i===0?.026:.013):0
    if(breeze)moving=true
    crown.rotation.x=breeze?breeze*Math.sin(now*.0017+i*1.7):0
    crown.rotation.z=breeze?breeze*Math.sin(now*.0012+i*2.2):0
  }
  return moving
}
