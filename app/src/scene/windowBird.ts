import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Ring=[x:number,y:number,ry:number,rz:number]
type Paint=(x:number,y:number,z:number,u:number,a:number)=>T.Color
const smooth=T.MathUtils.smoothstep
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Cross-sections make one uninterrupted breast, neck and skull, not stacked balls.
function plumage(rings:Ring[],segments:number,sides:number,paint:Paint,offset=0,bias=0){
  const axis=new T.CatmullRomCurve3(rings.map(([x,y,ry])=>V(x,y,ry)),false,'catmullrom',.40)
  const depth=new T.CatmullRomCurve3(rings.map(([x,,,rz])=>V(x,0,rz)),false,'catmullrom',.40)
  const p:number[]=[],c:number[]=[],indices:number[]=[]
  for(let i=0;i<=segments;i++){
    const t=i/segments, section=axis.getPoint(t), radius=depth.getPoint(t).z
    for(let j=0;j<sides;j++){
      const a=2*Math.PI*j/sides,y=section.y+Math.cos(a)*section.z,z=offset+bias*t+Math.sin(a)*radius
      const col=paint(section.x,y,z,t,a)
      p.push(section.x,y,z);c.push(col.r,col.g,col.b)
      if(i<segments){
        const l=i*sides+j,n=i*sides+(j+1)%sides
        if(rings[0][0]<rings.at(-1)![0])indices.push(l,n,l+sides,n,n+sides,l+sides)
        else indices.push(l,l+sides,n,n,l+sides,n+sides)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(indices);g.computeVertexNormals();return g
}
function tint(g:T.BufferGeometry,c:string){
  const color=new T.Color(c),rgb=[]
  for(let i=0;i<g.attributes.position.count;i++)rgb.push(color.r,color.g,color.b)
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  // Merge the swept parts and details as one draw per articulation.
  g.deleteAttribute('uv')
  return g
}
function ball(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:string){
  const g=new T.SphereGeometry(1,12,8);g.scale(sx,sy,sz);g.translate(x,y,z)
  return tint(g,c)
}
function tow(points:T.Vector3[],r:number,c:string){
  return tint(new T.TubeGeometry(new T.CatmullRomCurve3(points),6,r,5,false),c)
}

export function createBirdMesh(){
  const root=new T.Group()
  root.name='window_rock_dove';root.userData.decoration=true;root.visible=false
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,envMapIntensity:.38})
  const color=(c:string)=>new T.Color(c)
  const back=color('#79858f'), chest=color('#929ba5'), head=color('#596572')
  const green=color('#506c65'), violet=color('#68566f'), slate=color('#3c4854')
  const shade=new T.Color(),throat=new T.Color()
  const body=[
    plumage([
      [-.033,.018,.00015,.00015],[-.025,.018,.0055,.0061],[-.017,.019,.0096,.0107],
      [-.005,.0206,.0120,.0130],[.005,.0215,.0137,.0126],[.014,.024,.014,.0101],
      [.019,.0277,.014,.00885],[.022,.0331,.0131,.0091],[.027,.0376,.0092,.00825],
      [.032,.0372,.0061,.0051],[.035,.0373,.00014,.00014],
    ],32,24,(x,y,z,_,a)=>{
      const neck=smooth(x,.007,.019)*smooth(y,.024,.032)*(1-smooth(y,.036,.045))
      shade.copy(back).lerp(chest,.60-.34*Math.cos(a)).lerp(head,smooth(y,.031,.044)*.86)
      if(neck)shade.lerp(throat.copy(violet).lerp(green,smooth(y,.023,.039)*.93),neck*.86)
      return shade.multiplyScalar(.93+.11*Math.cos(a)+.045*Math.cos(x*840+z*590))
    }),
    plumage([
      [-.024,.018,.00025,.0024],[-.032,.0166,.0022,.0054],[-.047,.014,.0023,.0077],
      [-.0555,.013,.0016,.0068],[-.0570,.0128,.00014,.00015],
    ],20,14,(x,_,z,t,a)=>shade.copy(back).lerp(slate,smooth(t,.43,.81)*.86)
      .multiplyScalar(.89+.17*Math.cos(a)+.065*Math.cos(z*1880+x*150))),
  ]
  for(const s of [-1,1]){
    const z=s*.0060
    body.push(tow([V(.000,.013,z),V(.0015,.007,z),V(.0008,.0024,z)],.00091,'#ac716d'))
    for(let i=-1;i<=1;i++)body.push(tow([V(.0009,.0023,z),V(.004,.0014,z+i*.0011),
      V(.0084-Math.abs(i)*.0013,.0009,z+i*.0031)],.00046,'#ad7770'))
    body.push(tow([V(.0009,.0023,z),V(-.003,.0011,z),V(-.005,.0008,z+s*.0011)],.00048,'#a36b65'))
  }

  const crown=new T.Group(),anchor=V(.023,.036,0)
  crown.position.copy(anchor);root.add(crown)
  const face=[
    plumage([[.007,.001,.0016,.0021],[.011,.0015,.0016,.0024],[.014,.001,.001,.00124],
      [.0171,.0005,.00012,.00012]],12,12,(_,__,___,t,a)=>shade.copy(slate).multiplyScalar(.72+.32*Math.cos(a)-t*.12)),
    ball(.009,.0024,0,.0029,.00125,.00219,'#c7c3b8'),
  ]
  for(const s of [-1,1]){
    face.push(ball(.0043,.0042,s*.00711,.00172,.00158,.00098,'#3d3b40'),
      ball(.0045,.00417,s*.00789,.00121,.00117,.00057,'#be7541'),
      ball(.0046,.00424,s*.00833,.00073,.00075,.00034,'#1d222b'),
      ball(.00475,.00458,s*.00856,.00024,.00024,.00015,'#d7d5c5'))
  }

  const geos:T.BufferGeometry[]=[]
  const mesh=(parent:T.Group,parts:T.BufferGeometry[])=>{
    const g=mergeGeometries(parts)!
    parts.forEach(p=>p.dispose());geos.push(g);parent.add(new T.Mesh(g,mat))
    return g
  }
  const main=mesh(root,body),position=main.attributes.position as T.BufferAttribute,normal=main.attributes.normal as T.BufferAttribute
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
  const animated:Array<{index:number;weight:number;rest:T.Vector3;normal:T.Vector3}>=[]
  for(let i=0;i<position.count;i++){
    const rest=V(position.getX(i),position.getY(i),position.getZ(i))
    const weight=smooth(rest.x,.010,.022)*smooth(rest.y,.027,.036)
    if(weight)animated.push({index:i,weight,rest,normal:V(normal.getX(i),normal.getY(i),normal.getZ(i))})
  }
  const work=V(0,0,0),shift=V(0,0,0),lastPos=anchor.clone(),lastRot=new T.Quaternion()
  main.computeBoundingSphere();main.boundingSphere!.radius+=.006
  const poseHead=()=>{
    if(lastPos.equals(crown.position)&&lastRot.equals(crown.quaternion))return
    lastPos.copy(crown.position);lastRot.copy(crown.quaternion)
    for(const {index,weight,rest,normal:restNormal} of animated){
      shift.copy(rest).sub(anchor).applyQuaternion(crown.quaternion).add(crown.position)
      work.copy(rest).lerp(shift,weight);position.setXYZ(index,work.x,work.y,work.z)
      shift.copy(restNormal).applyQuaternion(crown.quaternion)
      work.copy(restNormal).lerp(shift,weight).normalize();normal.setXYZ(index,work.x,work.y,work.z)
    }
    position.needsUpdate=normal.needsUpdate=true
  }
  mesh(crown,face)
  const wingGray=color('#87939d'), flight=color('#45535f'), wingBar=color('#323b46')
  const wings=[-1,1].map(s=>{
    const pivot=new T.Group();pivot.position.set(.007,.022,s*.0098);root.add(pivot)
    const parts=[
      plumage([
        [.0039,.000,.00014,.00015],[.000,.001,.0039,.0041],[-.009,.001,.0063,.0056],
        [-.018,.000,.0053,.0048],[-.029,-.0011,.0032,.0034],[-.041,-.0005,.0002,.00017],
      ],31,20,(x,_,z,t,a)=>{
        const bar=(1-smooth(Math.abs(x+.0133+.23*(z-s*.005)),.0016,.0032))
          +(1-smooth(Math.abs(x+.024+.29*(z-s*.004)),.0015,.0033))
        return shade.copy(wingGray).lerp(flight,smooth(t,.57,.96)*.91).lerp(wingBar,Math.min(.91,bar*.9))
          .multiplyScalar(.94+.11*Math.cos(a)+.05*Math.sin(z*1380+x*590))
      },s*.0045,s*-.0019),
    ]
    mesh(pivot,parts);return pivot
  })
  return {root,crown,wings,poseHead,dispose(){geos.forEach(g=>g.dispose());mat.dispose()}}
}
