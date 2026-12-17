// Original, hand-authored mesh and surface shading; no third-party geometry or imagery.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const CAT_FLOOR=-.74
export const CAT_HOME={x:-2.99,z:3.76} as const
export const CAT_BOWL={x:-2.51,z:3.76} as const

const furBase=new T.Color('#987657')
const furStripe=new T.Color('#4d322a')
const cream=new T.Color('#cfb89b')
const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.89})
const sclera=new T.MeshStandardMaterial({color:'#98b35c',roughness:.27})
const pupil=new T.MeshStandardMaterial({color:'#162016',roughness:.26})
const ivory=new T.MeshStandardMaterial({color:'#e5d9c2',roughness:.68})
const innerEar=new T.MeshStandardMaterial({color:'#a86e69',roughness:.85})
const noseMat=new T.MeshStandardMaterial({color:'#6e3f43',roughness:.43})
const bowlMat=new T.MeshStandardMaterial({color:'#526c6b',roughness:.63})
const kibbleMat=new T.MeshStandardMaterial({color:'#7c4a32',roughness:.89})
const ply=new T.MeshStandardMaterial({color:'#91674b',roughness:.84})
const innerWood=new T.MeshStandardMaterial({color:'#674f43',roughness:.88})
const padMat=new T.MeshStandardMaterial({color:'#506663',roughness:1})

function group(parent:T.Object3D,name:string,x=0,y=0,z=0){
  const o=new T.Group();o.name=name;o.position.set(x,y,z);parent.add(o);return o
}
function mesh(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o
}
function oval(sx:number,sy:number,sz:number,x=0,y=0,z=0,seg=20){
  const g=new T.SphereGeometry(1,seg,Math.max(8,seg/2));g.scale(sx,sy,sz);g.translate(x,y,z);return g
}
function plain(parent:T.Object3D,m:T.Material,sx:number,sy:number,sz:number,x=0,y=0,z=0){
  return mesh(parent,oval(sx,sy,sz),m,x,y,z)
}
function grain(g:T.BufferGeometry,mode:'body'|'head'|'leg'|'tail'){
  const p=g.attributes.position, c=new Float32Array(p.count*3), q=new T.Color()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i), a=Math.atan2(x,y)
    const fx=Math.sin(x*1084+z*382)*Math.sin(y*933-z*907)
    const base=mode==='head'?.35:mode==='tail'?.65:.57
    const pattern=mode==='head'
      ?Math.sin(x*154+Math.sin(z*132)*.5+Math.abs(y*35))*Math.min(1,Math.max(0,(y-.006)*85))
      :Math.sin((mode==='leg'?y:z)*(mode==='tail'?170:102)+Math.sin(a*2.6)*1.17+
        Math.sin((x+y)*55+z*65)*.43)
    const band=Math.pow(Math.max(0,pattern),3)*base
    const chin=mode==='head'?T.MathUtils.smoothstep(-y,.006,.030)*.76:mode==='body'?T.MathUtils.smoothstep(-y,.006,.043)*.46:0
    q.copy(furBase).lerp(furStripe,band).lerp(cream,chin).multiplyScalar(.98+fx*.065)
    q.toArray(c,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(c,3));return g
}
// Cross-section loft through the shoulders, waist and hindquarters.
function torso(){
  const rings=[[-.188,.012,0,0],[-.174,.006,.040,.050],[-.142,.004,.064,.071],[-.092,.003,.058,.063],[-.044,.008,.046,.049],[.016,.011,.047,.049],[.065,.008,.059,.061],[.108,.006,.065,.070],[.137,.013,.047,.053],[.159,.019,.027,.031],[.172,.021,0,0]]
  const center=new T.CatmullRomCurve3(rings.map(([z,y])=>new T.Vector3(0,y,z)),false,'catmullrom',.45)
  const radii=new T.CatmullRomCurve3(rings.map(([, ,x,y])=>new T.Vector3(x,y,0)),false,'catmullrom',.45)
  const p:number[]=[],tri:number[]=[]
  const n=36, step=28
  for(let i=0;i<=step;i++){
    const t=i/step,o=center.getPoint(t),s=radii.getPoint(t)
    for(let j=0;j<n;j++){
      const a=j/n*2*Math.PI
      p.push(Math.sin(a)*s.x,o.y+Math.cos(a)*s.y,o.z)
      if(i<step){
        const l=i*n+j,r=i*n+(j+1)%n;tri.push(l,l+n,r,r,l+n,r+n)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(tri);g.computeVertexNormals()
  return grain(g,'body')
}
function ear(sign:number,inset:boolean){
  const shape=new T.Shape(), x=sign*(inset?.034:.033)
  const sx=sign
  shape.moveTo(x-sx*(inset?.011:.023),inset?.027:.017)
  shape.bezierCurveTo(x+sx*.002,.049,x+sx*.017,.071,x+sx*.024,inset?.068:.077)
  shape.bezierCurveTo(x+sx*.028,.073,x+sx*.037,.043,x+sx*(inset?.019:.027),inset?.031:.021)
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:inset?.0015:.012,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2,curveSegments:7})
  g.translate(0,0,inset?.027:.013)
  return g
}
function tube(points:number[][],radius:number,n=10){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,radius,5,false)
}

// A continuous silhouette across all six joints. The tail stays a single
// skinned draw with smooth weights instead of overlapping visible segments.
function skinnedTail(body:T.Group){
  const total=.244,n=33,radial=14,count=6
  const g=new T.BufferGeometry()
  const p:number[]=[],tri:number[]=[],skinIndices:number[]=[],skinWeights:number[]=[]
  for(let i=0;i<=n;i++){
    const t=i/n,r=(.021*(1-t)+.007*t)*Math.sqrt(Math.min(1,(1-t)*16))
    const u=Math.min(count-1,t*count),b=Math.floor(u),w=u-b
    for(let j=0;j<radial;j++){
      const a=j/radial*2*Math.PI
      p.push(Math.sin(a)*r,Math.cos(a)*r,-t*total)
      skinIndices.push(b,Math.min(count-1,b+1),0,0);skinWeights.push(1-w,w,0,0)
      if(i<n){
        const l=i*radial+j,r=i*radial+(j+1)%radial
        tri.push(l,r,l+radial,r,r+radial,l+radial)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4))
  g.setIndex(tri);g.computeVertexNormals();grain(g,'tail')
  const visual=new T.SkinnedMesh(g,fur);visual.position.set(0,.029,-.150)
  visual.name='continuous six-joint tabby tail';visual.frustumCulled=false
  body.add(visual)
  const bones=Array.from({length:count},()=>new T.Bone())
  visual.add(bones[0])
  for(let i=1;i<count;i++){
    bones[i].position.z=-total/count
    bones[i-1].add(bones[i])
  }
  visual.updateWorldMatrix(true,true)
  visual.bind(new T.Skeleton(bones))
  return bones
}

export type CatLeg={upper:T.Group,shin:T.Group,paw:T.Group,side:number,front:boolean}
export function makeCat(parent:T.Object3D){
  const actor=group(parent,'roaming_archive_cat',-2.43,CAT_FLOOR,3.28);actor.userData.decoration=true
  const body=group(actor,'cat_body_control',0,.172,0)
  mesh(body,torso(),fur)
  mesh(body,grain(oval(.050,.060,.057,0,.019,.127),'body'),fur)
  const head=group(body,'cat_head_control',0,.050,.151)
  const hull=mergeGeometries([oval(.065,.055,.057,0,0,.011,26),oval(.059,.031,.036,0,-.022,.037,20)])
  mesh(head,grain(hull,'head'),fur)
  const muzzle=mergeGeometries([oval(.024,.017,.024,.017,-.019,.056),oval(.024,.017,.024,-.017,-.019,.056),oval(.028,.015,.017,0,-.037,.048)])
  mesh(head,grain(muzzle,'head'),fur)
  const noseShape=new T.Shape()
  noseShape.moveTo(-.012,.005);noseShape.quadraticCurveTo(0,.010,.012,.005)
  noseShape.quadraticCurveTo(.009,-.004,0,-.008)
  noseShape.quadraticCurveTo(-.009,-.004,-.012,.005)
  mesh(head,new T.ExtrudeGeometry(noseShape,{depth:.005,bevelSize:.002,bevelThickness:.001,bevelSegments:2,curveSegments:8}),noseMat,0,-.012,.077)
  const eyes:T.Group[]=[]
  const whiskers:T.BufferGeometry[]=[]
  for(const s of [-1,1]){
    mesh(head,grain(ear(s,false),'head'),fur)
    mesh(head,ear(s,true),innerEar)
    const eye=group(head,'cat_eye',s*.032,.006,.055)
    eye.rotation.y=s*.29
    plain(eye,pupil,.017,.013,.007)
    plain(eye,sclera,.0145,.0105,.0085,0,0,.003)
    plain(eye,pupil,.0045,.0092,.004,0,0,.010)
    plain(eye,ivory,.0023,.0023,.0015,-.003,.004,.0135)
    eyes.push(eye)
    for(let i=0;i<5;i++){
      const y=-.029+i*.004
      whiskers.push(tube([[s*.022,y,.069],[s*.054,y+.001*(i-2),.074],[s*(.076+i*.002),y+.0035*(i-2),.057]],.00038,7))
    }
  }
  mesh(head,mergeGeometries(whiskers),ivory)
  const legs:CatLeg[]=[]
  for(const front of [true,false])for(const side of [-1,1]){
    const x=side*(front?.043:.048),z=front?.097:-.131
    const upper=group(actor,'cat_upper_joint',x,.151,z)
    const upperG=oval(front?.021:.028,front?.060:.057,front?.024:.034,0,-.020,front?0:.008)
    mesh(upper,grain(upperG,'leg'),fur)
    const shin=group(upper,'cat_hock_joint',0,-.075,0)
    mesh(shin,grain(oval(.017,.055,.018,0,-.023,0),'leg'),fur)
    const paw=group(shin,'cat_paw_joint',0,-.060,0)
    mesh(paw,grain(oval(.019,.016,.027,0,0,.009),'leg'),fur)
    legs.push({upper,shin,paw,front,side})
  }
  const tail=skinnedTail(body)
  const blobMat=new T.MeshBasicMaterial({color:'#20141a',opacity:.24,transparent:true,depthWrite:false})
  const blob=mesh(actor,new T.CircleGeometry(.15,32),blobMat,0,.003,0)
  blob.rotation.x=-Math.PI/2;blob.scale.set(.56,1.25,1);blob.raycast=()=>{}
  return {actor,body,head,legs,tail,eyes}
}

function hutRing(m:T.Material,parent:T.Group){
  const outer=new T.Shape();const hx=.164,hy=.165
  outer.moveTo(-hx,-hy);outer.lineTo(hx,-hy);outer.lineTo(hx,.077)
  outer.quadraticCurveTo(hx,hy,.078,hy);outer.lineTo(-.078,hy)
  outer.quadraticCurveTo(-hx,hy,-hx,.077);outer.closePath()
  const inner=new T.Path()
  inner.moveTo(-.089,-.128);inner.lineTo(-.089,-.010)
  inner.bezierCurveTo(-.089,.118,.089,.118,.089,-.010)
  inner.lineTo(.089,-.128);inner.lineTo(-.089,-.128)
  outer.holes.push(inner)
  return mesh(parent,new T.ExtrudeGeometry(outer,{depth:.023,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:20}),m,0,0,.146)
}

export function makeCatHouse(parent:T.Object3D){
  const house=group(parent,'room_cat_house',CAT_HOME.x,CAT_FLOOR,CAT_HOME.z)
  house.rotation.y=Math.PI/2;house.userData.decoration=true
  const base=group(house,'cat_house_shell',0,.18)
  mesh(base,new RoundedBoxGeometry(.338,.044,.36,3,.021),ply,0,-.145,0)
  for(const s of [-1,1]){
    mesh(base,new RoundedBoxGeometry(.027,.268,.33,2,.012),ply,s*.153,-.007,0)
  }
  mesh(base,new RoundedBoxGeometry(.331,.068,.34,3,.033),ply,0,.125,0)
  mesh(base,new RoundedBoxGeometry(.318,.260,.026,2,.009),innerWood,0,-.002,-.150)
  hutRing(ply,base)
  mesh(base,new RoundedBoxGeometry(.234,.028,.257,3,.014),padMat,0,-.104,-.005)
  mesh(house,new RoundedBoxGeometry(.202,.009,.29,3,.004),padMat,0,.008,.191)
  const dish=group(parent,'room_cat_bowl',CAT_BOWL.x,CAT_FLOOR+.002,CAT_BOWL.z)
  dish.userData.decoration=true
  const path=[[0,0],[.061,0],[.068,.005],[.071,.019],[.071,.027],[.066,.029],[.063,.024],[.061,.018],[.049,.011],[0,.011]]
  mesh(dish,new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),40),bowlMat)
  const food=group(dish,'kibble',0,.016)
  for(let i=0;i<12;i++){
    const a=i*2.39996,r=.013+.029*(i*.57%1)
    plain(food,kibbleMat,.008,.007,.006,Math.cos(a)*r,0,Math.sin(a)*r)
  }
  food.visible=false
  return {house,dish,food}
}
