// Original, hand-authored mesh and surface shading; no third-party geometry or imagery.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const CAT_FLOOR=-.74
export const CAT_HOME={x:-2.99,z:3.76} as const
export const CAT_BOWL={x:-2.51,z:3.76} as const

const furBase=new T.Color('#927458')
const furStripe=new T.Color('#48352b')
const cream=new T.Color('#cfb89b')
const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.89})
const sclera=new T.MeshStandardMaterial({color:'#a5ac68',roughness:.39})
const eyeRim=new T.MeshStandardMaterial({color:'#4b322b',roughness:.78})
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

export type CatLeg={upper:T.Bone,shin:T.Bone,paw:T.Bone,side:number,front:boolean,lengths:readonly [number,number]}
export const CAT_PAW_Y=.016

// A rear haunch or foreleg is one continuous weighted mesh. Both bones bend
// around the knee/hock instead of the old stack of disconnected ellipsoids.
function skinnedLeg(actor:T.Group,front:boolean,side:number):CatLeg {
  const x=side*(front?.043:.049), z=front?.096:-.126
  const lengths=[.076,.074] as const
  const [upperLength,lowerLength]=lengths
  const rings=front?
    [[.028,.014,.020,.002],[.011,.025,.027,0],[-.027,.020,.023,0],[-.064,.014,.016,-.002],[-.082,.012,.013,-.002],[-.115,.010,.013,0],[-.139,.013,.018,.004],[-.148,.014,.018,.004]]:
    [[.039,.019,.028,.008],[.012,.031,.043,.009],[-.027,.027,.037,.015],[-.063,.016,.020,.012],[-.082,.012,.014,.006],[-.115,.009,.013,-.004],[-.139,.014,.017,.002],[-.148,.015,.018,.004]]
  const center=new T.CatmullRomCurve3(rings.map(([y,,,zOffset])=>new T.Vector3(0,y,zOffset)),false,'catmullrom',.45)
  const radii=new T.CatmullRomCurve3(rings.map(([,rx,rz])=>new T.Vector3(rx,0,rz)),false,'catmullrom',.45)
  const p:number[]=[],ix:number[]=[],si:number[]=[],sw:number[]=[]
  const n=14,steps=18
  for(let i=0;i<=steps;i++){
    const o=center.getPoint(i/steps),r=radii.getPoint(i/steps)
    const h=T.MathUtils.smoothstep(-o.y,upperLength-.025,upperLength+.027)
    const a=T.MathUtils.smoothstep(-o.y,upperLength+lowerLength-.022,upperLength+lowerLength+.002)
    for(let j=0;j<n;j++){
      const theta=j/n*2*Math.PI
      p.push(Math.sin(theta)*r.x,o.y,o.z+Math.cos(theta)*r.z)
      si.push(0,1,2,0);sw.push(1-h,h*(1-a),h*a,0)
      if(i<steps){const l=i*n+j,q=i*n+(j+1)%n;ix.push(l,l+n,q,q,l+n,q+n)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4))
  g.setIndex(ix);g.computeVertexNormals();grain(g,'leg')
  const visual=new T.SkinnedMesh(g,fur); visual.position.set(x,.150,z)
  visual.name=front?'continuous skinned foreleg':'continuous skinned haunch'
  visual.frustumCulled=false; visual.receiveShadow=true
  const upper=new T.Bone(), shin=new T.Bone(), paw=new T.Bone()
  upper.name='cat_upper_joint';shin.name='cat_hock_joint';paw.name='cat_paw_joint'
  shin.position.y=-upperLength;paw.position.y=-lowerLength
  upper.add(shin);shin.add(paw);visual.add(upper);actor.add(visual)
  // Distinct pads, all fused into a single light draw for this paw.
  const pawMesh=mergeGeometries([
    oval(.016,.012,.019,0,0,.008,12),
    ...[-.009,0,.009].map(i=>oval(.006,.009,.013,i,-.002,.017,10))
  ])
  mesh(paw,grain(pawMesh,'leg'),fur)
  visual.updateWorldMatrix(true,true)
  visual.bind(new T.Skeleton([upper,shin,paw]))
  return {upper,shin,paw,side,front,lengths}
}

// A finite two-bone sagittal solve. Negative knee angle bends the front
// elbow rearward; hind legs lean into the opposite, feline hock shape.
export function poseCatLeg(leg:CatLeg,advance:number,lift:number,mix=1){
  const [a,b]=leg.lengths
  const down=.150-CAT_PAW_Y-lift
  const dist=T.MathUtils.clamp(Math.hypot(down,advance),.043,a+b-.001)
  const bend=(leg.front?-1:1)*Math.acos(T.MathUtils.clamp((dist*dist-a*a-b*b)/(2*a*b),-1,1))
  const target=Math.atan2(-advance,down)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend))
  leg.upper.rotation.x=T.MathUtils.lerp(leg.upper.rotation.x,target,mix)
  leg.shin.rotation.x=T.MathUtils.lerp(leg.shin.rotation.x,bend,mix)
  leg.paw.rotation.x=-leg.upper.rotation.x-leg.shin.rotation.x
}

export function makeCat(parent:T.Object3D){
  const actor=group(parent,'roaming_archive_cat',-2.43,CAT_FLOOR,3.28);actor.userData.decoration=true
  const body=group(actor,'cat_body_control',0,.172,0)
  mesh(body,torso(),fur)
  mesh(body,grain(oval(.051,.057,.063,0,.017,.124,24),'body'),fur)
  const head=group(body,'cat_head_control',0,.047,.150)
  // Slender cheeks, a shallow brow and distinct pads read more feline than
  // a globular bowling-ball head, especially from the wide room camera.
  const hull=mergeGeometries([oval(.058,.051,.057,0,0,.010,28),oval(.052,.028,.040,0,-.016,.034,20)])
  mesh(head,grain(hull,'head'),fur)
  const muzzle=mergeGeometries([oval(.020,.014,.021,.015,-.017,.056),oval(.020,.014,.021,-.015,-.017,.056)])
  mesh(head,grain(muzzle,'head'),fur)
  const jaw=group(head,'cat_jaw',0,-.022,.040)
  mesh(jaw,grain(oval(.031,.013,.029,0,-.008,.013,20),'head'),fur)
  const noseShape=new T.Shape()
  noseShape.moveTo(-.010,.004);noseShape.quadraticCurveTo(0,.008,.010,.004)
  noseShape.quadraticCurveTo(.007,-.004,0,-.006)
  noseShape.quadraticCurveTo(-.007,-.004,-.010,.004)
  mesh(head,new T.ExtrudeGeometry(noseShape,{depth:.003,bevelSize:.002,bevelThickness:.001,bevelSegments:2,curveSegments:8}),noseMat,0,-.009,.074)
  const eyes:T.Group[]=[],ears:T.Group[]=[]
  const whiskers:T.BufferGeometry[]=[]
  for(const side of [-1,1]){
    const pinna=group(head,'cat_ear_pivot',side*.033,.024,.017)
    const earOuter=ear(side,false), earInner=ear(side,true)
    earOuter.translate(-side*.033,-.024,-.017);earInner.translate(-side*.033,-.024,-.017)
    mesh(pinna,grain(earOuter,'head'),fur)
    mesh(pinna,earInner,innerEar)
    ears.push(pinna)
    const socket=group(head,'cat_eye_socket',side*.031,.009,.054)
    socket.rotation.set(.05,side*.36,side*.12)
    plain(socket,eyeRim,.017,.009,.005)
    const eye=group(socket,'cat_eye');eye.position.z=.002
    plain(eye,sclera,.0145,.0069,.0048)
    plain(eye,pupil,.0038,.0060,.0028,0,0,.0042)
    plain(eye,ivory,.0016,.0018,.0012,-.0028,.0026,.0062)
    eyes.push(eye)
    for(let i=0;i<5;i++){
      const y=-.026+i*.0035
      whiskers.push(tube([[side*.022,y,.068],[side*.054,y+.001*(i-2),.074],[side*(.074+i*.002),y+.0035*(i-2),.058]],.00036,7))
    }
  }
  mesh(head,mergeGeometries(whiskers),ivory)
  const legs:CatLeg[]=[]
  for(const front of [true,false])for(const side of [-1,1]){
    const limb=skinnedLeg(actor,front,side);poseCatLeg(limb,0,0);legs.push(limb)
  }
  const tail=skinnedTail(body)
  const shadowPixels=new Uint8Array(32*32*4)
  for(let iy=0;iy<32;iy++)for(let ix=0;ix<32;ix++){
    const q=(iy*32+ix)*4,d=Math.hypot((ix-15.5)/15.5,(iy-15.5)/15.5)
    shadowPixels[q]=35;shadowPixels[q+1]=23;shadowPixels[q+2]=31
    shadowPixels[q+3]=Math.round(Math.pow(Math.max(0,1-d),1.15)*100)
  }
  const shadow=new T.DataTexture(shadowPixels,32,32);shadow.needsUpdate=true
  const blobMat=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false})
  const blob=mesh(actor,new T.PlaneGeometry(.31,.55),blobMat,0,.003,0)
  blob.rotation.x=-Math.PI/2;blob.raycast=()=>{}
  return {actor,body,head,legs,tail,eyes,ears,jaw,disposeSurface:()=>{shadow.dispose();blobMat.dispose()}}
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
