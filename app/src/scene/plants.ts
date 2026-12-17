import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Kit} from '../kit'
import {paint,randomSequence} from '../textures'

const foliage=new T.MeshStandardMaterial({roughness:.9,metalness:0,vertexColors:true,side:T.DoubleSide,envMapIntensity:.26})
const stemInk=new T.MeshStandardMaterial({color:'#4c5340',roughness:.92,envMapIntensity:.22})
const leafColors=['#354e36','#3e5740','#465f45','#50634b'].map(c=>new T.Color(c))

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
  const r=variant==='floor'?.101:variant==='flowers'?.035:.029
  const h=variant==='floor'?.24:variant==='flowers'?.059:.047
  const body=new T.MeshStandardMaterial({color:tone,roughness:variant==='flowers'?.59:.84,envMapIntensity:.29})
  if(variant==='flowers'){
    const grain=paint(96,96,c=>{
      const rand=randomSequence(seed+11)
      const glaze=c.createLinearGradient(0,0,0,96)
      glaze.addColorStop(0,'#e6cfc0');glaze.addColorStop(.26,'#ebd6c3');glaze.addColorStop(.29,'#d9b9a7')
      glaze.addColorStop(.69,'#ddc5b3');glaze.addColorStop(.88,'#bb9a83');glaze.addColorStop(1,'#c2a28b')
      c.fillStyle=glaze;c.fillRect(0,0,96,96)
      for(let i=0;i<480;i++){
        c.fillStyle=i%3?'#995e4227':'#edcead40'
        c.fillRect(rand()*96,rand()*96,.55+rand()*1.35,.55+rand()*1.2)
      }
      for(let i=0;i<14;i++){
        c.fillStyle=i%3?'#8e503713':'#fff2da36'
        c.fillRect(0,71+i*1.7,96,.24+rand()*.52)
      }
    })
    grain.wrapS=T.RepeatWrapping;grain.repeat.x=2
    body.map=grain;body.bumpMap=grain;body.bumpScale=.00045
  }
  const profile=(variant==='flowers'?
    [[0,0],[.0185,0],[.021,.002],[.0216,.005],[.024,.007],[.028,.012],
    [.032,.022],[.0335,.033],[.032,.042],[.0285,.049],[.0235,.053],[.0190,.0555],
    [.0183,.058],[.0193,.060],[.020,.0615],[.0198,.0633],[.0185,.0643],
    [.0169,.065],[.0157,.064],[.015,.0622],[.0152,.059],[.0153,.054],[.017,.043]]:
    [[0,0],[.71*r,0],[.77*r,.035*h],[r,.91*h],[1.014*r,.98*h],[.98*r,h],[.88*r,h],[.87*r,.8*h]]
  ).map(([x,y])=>new T.Vector2(x,y))
  k.mesh(pot,new T.LatheGeometry(profile,variant==='flowers'?44:28),[0,0,0],body).name=variant==='flowers'?'hand-thrown speckled stoneware vase':'matte ceramic planter'
  k.cyl(pot,[0,variant==='flowers'?.047:.86*h,0],variant==='flowers'?.016:.88*r,.015*h,'#4e3b30',26)
  const crown=new T.Group();crown.position.y=variant==='flowers'?.047:.85*h;pot.add(crown)
  const blades:T.BufferGeometry[]=[],stems:T.BufferGeometry[]=[]
  const rand=randomSequence(seed)
  const vec=(a:number,b:number,c:number)=>new T.Vector3(a,b,c)
  const count=variant==='floor'?15:variant==='flowers'?0:10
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
  if(variant==='flowers'){
    // Individually placed stems form a triangular, asymmetric arrangement
    // front-to-back as well as in elevation. Angled petals read from the room.
    const blooms=[
      [-.012,.106,-.006,.017,'#dcdcba',-.38,.65],
      [ .028,.083,-.014,.016,'#e0a385', .36,.44],
      [-.035,.072, .012,.015,'#c98272',-.58,.57],
      [ .008,.069, .022,.015,'#ead4a5', .19,.72],
      [-.001,.047,-.024,.011,'#d09078',-.12,.40],
      [ .033,.055, .009,.011,'#e5be9a', .52,.49],
      [-.026,.040,-.002,.010,'#f1d8af',-.64,.61],
    ] as const
    const colored=(g:T.BufferGeometry,color:string)=>{
      const rgb:number[]=[],co=new T.Color(color),pos=g.attributes.position
      for(let i=0;i<pos.count;i++){
        const tint=.88+.12*Math.sin(i*2.391)
        rgb.push(co.r*tint,co.g*tint,co.b*tint)
      }
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      return g
    }
    for(const [i,[x,y,z,radius,color,lean,look]] of blooms.entries()){
      const core=vec(x,y,z), normal=vec(lean,.72,look).normalize()
      const stem=new T.QuadraticBezierCurve3(vec(x*.10,-.005,z*.10),vec(x*.14,y*.52,z*.18),core)
      stems.push(new T.TubeGeometry(stem,11,.00072,5,false))
      for(const [j,t] of [.32,.51,.69].entries()){
        const base=stem.getPoint(t),phase=i*2.39+j*2.16
        const leaf=base.clone().add(vec(Math.cos(phase)*(.019+.007*rand()),.009+.012*rand(),Math.sin(phase)*(.016+.004*rand())))
        blades.push(blade(base,leaf,.0042,leafColors[(i+j)%4],.75))
      }
      const right=vec(0,1,0).cross(normal).normalize(), up=normal.clone().cross(right)
      for(const [layer,num] of [[0,8],[1,6]]){
        for(let j=0;j<num;j++){
          const angle=2*Math.PI*(j+layer*.46)/num+i*.78
          const along=right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
          const across=normal.clone().cross(along)
          const len=radius*(layer?.72:1)*(.86+rand()*.23)
          const petal=new T.PlaneGeometry(1,1,4,6),pos=petal.attributes.position,cols:number[]=[]
          const edgeColor=new T.Color(color),baseColor=edgeColor.clone().lerp(new T.Color('#a36049'),.26)
          const shade=new T.Color()
          for(let j=0;j<pos.count;j++){
            const t=.5-pos.getY(j),u=2*pos.getX(j)
            const w=Math.pow(Math.sin(Math.PI*t),.70)*len*.35
            const curl=len*(.12*Math.sin(Math.PI*t)+.28*t*t+.15*u*u*t)
            const p=core.clone().addScaledVector(along,.0019+len*t).addScaledVector(across,u*w)
              .addScaledVector(normal,curl+layer*.0021)
            pos.setXYZ(j,p.x,p.y,p.z)
            shade.copy(baseColor).lerp(edgeColor,Math.min(1,t*1.45)).multiplyScalar(.93+.078*(1-Math.abs(u))+.035*Math.cos(t*42+u*20))
            cols.push(shade.r,shade.g,shade.b)
          }
          petal.setAttribute('color',new T.Float32BufferAttribute(cols,3));petal.computeVertexNormals();blades.push(petal)
        }
      }
      const center=new T.SphereGeometry(radius*.26,9,6)
      center.scale(1,.55,1);center.translate(x,y+.0025,z+.0014)
      blades.push(colored(center,i%3===0?'#b59756':'#bc884f'))
      for(let j=0;j<6;j++){
        const a=2*Math.PI*j/6, ring=radius*.15
        const point=core.clone().addScaledVector(right,ring*Math.cos(a)).addScaledVector(up,ring*Math.sin(a)).addScaledVector(normal,.00385)
        const pollen=new T.SphereGeometry(.00080,4,3);pollen.translate(point.x,point.y,point.z)
        blades.push(colored(pollen,j%3===0?'#e0bb6d':'#b87c42'))
      }
    }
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
    const {crown}=plants[i]
    crown.getWorldPosition(position).project(camera)
    const visible=enabled&&position.z<1&&position.z> -1&&Math.abs(position.x)<1.16&&Math.abs(position.y)<1.22
    const breeze=visible&&(i!==0||windowOpen)?(i===0?.055:.013):0
    if(breeze)moving=true
    crown.rotation.x=breeze?breeze*Math.sin(now*.0017+i*1.7):0
    crown.rotation.z=breeze?breeze*Math.sin(now*.0012+i*2.2):0
  }
  return moving
}
