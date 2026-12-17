import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function createBirdMesh(){
  const root=new T.Group()
  root.name='window_rock_dove';root.userData.decoration=true;root.visible=false
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,envMapIntensity:.36})
  const body:T.BufferGeometry[]=[],face:T.BufferGeometry[]=[]
  const sphere=new T.SphereGeometry(1,14,8), feather=new T.SphereGeometry(1,8,5)
  const add=(group:T.BufferGeometry[],proto:T.BufferGeometry,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,rz=0,ry=0)=>{
    const g=proto.clone(), p=g.attributes.position
    const base=new T.Color(color),tone=new T.Color(),rgb=[]
    for(let j=0;j<p.count;j++){
      tone.copy(base).multiplyScalar(.85+.15*Math.max(0,p.getY(j))+.08*(1+p.getX(j))*.5)
      rgb.push(tone.r,tone.g,tone.b)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.scale(sx,sy,sz);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);group.push(g)
  }
  const ell=(group:T.BufferGeometry[],x:number,y:number,z:number,rx:number,ry:number,rz:number,c:string,tilt=0)=>{
    add(group,sphere,x,y,z,rx,ry,rz,c,tilt)
  }
  ell(body,-.005,.0180,0,.020,.0127,.0128,'#72818d',.19)
  ell(body,.008,.021,0,.0120,.0126,.0118,'#8c949b',.42)
  ell(body,.0127,.026,0,.0088,.0116,.0092,'#596764',-.29)
  for(const s of [-1,1]){
    add(body,feather,.015,.027,s*.006,.0052,.0075,.0033,s<0?'#536668':'#53695d',-.31)
    add(body,feather,.009,.0275,s*.008,.0051,.0059,.0022,'#665e6e',-.45)
    ell(body,.001,.0057,s*.0055,.0011,.0065,.0010,'#936963',-.13)
    for(let i=0;i<3;i++) add(body,feather,.0045,.0011,s*.0054+(i-1)*.0019,.0043,.0007,.0007,'#a97c74',0,(i-1)*.20)
    add(body,feather,-.0005,.0010,s*.0054,.0036,.0007,.0007,'#a97c74',.08)
  }
  for(let k=0;k<6;k++){
    const f=k-2.5
    add(body,feather,-.026-Math.abs(f)*.0010,.0145,f*.0017,.0142,.0016,.00155,k%2?'#3a4753':'#465361',.14,f*.025)
  }

  ell(face,0,0,0,.0080,.0075,.0077,'#55676e')
  ell(face,.004,-.001,0,.0049,.0044,.0048,'#818a8d')
  const bill=new T.ConeGeometry(1,2,10)
  add(face,bill,.0112,-.0015,0,.0019,.0054,.0023,'#393b3e',-Math.PI/2)
  add(face,feather,.0079,-.0003,0,.0031,.0017,.0020,'#c2bdb3')
  for(const side of [-1,1]){
    ell(face,.0021,.0016,side*.0066,.00195,.00182,.00113,'#383636')
    ell(face,.0024,.00165,side*.00738,.00145,.0014,.00064,'#b77342')
    ell(face,.0026,.00166,side*.00785,.00080,.00081,.00044,'#202529')
    add(face,feather,.00285,.00202,side*.00822,.00037,.00035,.00022,'#e3dbca')
  }
  const crown=new T.Group();crown.position.set(.019,.035,0);root.add(crown)

  const geos:T.BufferGeometry[]=[]
  const mesh=(parent:T.Group,parts:T.BufferGeometry[])=>{
    const g=mergeGeometries(parts);parts.forEach(p=>p.dispose())
    if(g){geos.push(g);parent.add(new T.Mesh(g,mat))}
  }
  mesh(root,body);mesh(crown,face)
  const wings=[-1,1].map(s=>{
    const pivot=new T.Group();pivot.position.set(.004,.020,s*.009);root.add(pivot)
    const parts:T.BufferGeometry[]=[]
    ell(parts,-.006,0,s*.004,.0189,.0064,.0069,'#687581',.16)
    for(let j=0;j<9;j++){
      const u=j/8
      add(parts,feather,-.0124-u*.006,-.0019+u*.003,s*(.004+u*.0044),
        .0126,.0026,.0013,j%2?'#465561':'#4d5e69',.23,s*(.21+.15*u))
      add(parts,feather,-.008-u*.008,.0018+u*.0019,s*(.0064+u*.0020),
        .0094,.0016,.00122,j<4?'#828d94':'#697583',.24,s*(.17+.12*u))
    }
    for(const [x,z] of [[-.008,.0095],[-.016,.0098]] as const){
      add(parts,feather,x,.0009,s*z,.0025,.0063,.0011,'#343d45',.29)
    }
    mesh(pivot,parts);return pivot
  })
  sphere.dispose();feather.dispose();bill.dispose()
  return {root,crown,wings,dispose(){geos.forEach(g=>g.dispose());mat.dispose()}}
}
