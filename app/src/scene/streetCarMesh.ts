import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {attachStreetFleetVisual} from './streetFleetVisual'

type Coord=[number,number,number]
type Stamp={g:T.BufferGeometry; hue:string; sweep?:number}
type Station=[x:number,width:number,top:number]
type Shell=[rear:number,front:number,height:number,width:number]
const shades=new T.Color()

function surface(p:Coord[],ix?:number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3))
  g.setIndex(ix??[0,1,2,0,2,3])
  g.computeVertexNormals()
  return g
}
function panel(a:Coord,b:Coord,c:Coord,d:Coord){
  const g=surface([a,b,c,d])
  // Microscopic details remain visible from either side of the balustrade.
  return g
}
function block(parts:Stamp[],hue:string,x:number,y:number,z:number,a:number,b:number,c:number){
  parts.push({g:new T.BoxGeometry(a,b,c).translate(x,y,z),hue})
}
function disc(parts:Stamp[],hue:string,x:number,y:number,z:number,r:number,d:number,n=18){
  parts.push({g:new T.CylinderGeometry(r,r,d,n,1).rotateX(Math.PI/2).translate(x,y,z),hue})
}
function lerp(arr:Station[],x:number,element:1|2){
  for(let i=1;i<arr.length;i++)if(x<=arr[i][0]){
    const [p,q]=[arr[i-1],arr[i]]
    return T.MathUtils.lerp(p[element],q[element],(x-p[0])/(q[0]-p[0]));
  }
  return arr[arr.length-1][element]
}

// Each body is a continuous chamfered loft, with genuine wheel openings
// sculpted into its side skirt rather than wheels poking from a solid box.
function coachwork(parts:Stamp[],st:Station[],wheelX:number,wheelR:number,paint:string){
  const xs=[...new Set([...st.map(s=>s[0]),...[-wheelX,wheelX].flatMap(x=>Array.from({length:11},(_,i)=>x+(i-5)*wheelR*.217))])]
    .filter(x=>x>=st[0][0]&&x<=st[st.length-1][0]).sort((a,b)=>a-b)
  const vs:Coord[]=[],ix:number[]=[]
  // Ring winds over the roof, down the sill and around the underbody.
  for(const x of xs){
    const w=lerp(st,x,1),h=lerp(st,x,2)
    const d=Math.min(Math.abs(x-wheelX),Math.abs(x+wheelX))
    const arch=d<wheelR*1.085?.0075+Math.sqrt((wheelR*1.085)**2-d*d):.0065
    vs.push([x,.0069,-w*.58],[x,arch,-w*.92],[x,Math.max(arch+.003,h*.58),-w],
      [x,h*.88,-w*.86],[x,h,-w*.5],[x,h,w*.5],[x,h*.88,w*.86],
      [x,Math.max(arch+.003,h*.58),w],[x,arch,w*.92],[x,.0069,w*.58])
  }
  for(let j=0;j<xs.length-1;j++){
    for(let k=0;k<10;k++){const aa=j*10+k,bb=j*10+(k+1)%10;ix.push(aa,aa+10,bb,bb,aa+10,bb+10)}
  }
  for(let k=1;k<9;k++){const s=(xs.length-1)*10;ix.push(0,k,k+1,s,s+k+1,s+k)}
  parts.push({g:surface(vs,ix),hue:paint,sweep:.08})
}

function windscreen(parts:Stamp[],rear:Shell,front:Shell,roofPaint:string){
  const [ra,rb,rh,rw]=rear,[fa,fb,fh,fw]=front
  const z1=rw*.92,z2=fw*.98
  const rv=(rb+fb)*.5
  // Rear window, roof panel, and front windscreen. Broad highlights only at
  // manufactured glass edges; the windows still read as dark glazing at scale.
  parts.push({g:panel([ra,.032,-rw],[rb,rh,-z1],[rb,rh,z1],[ra,.032,rw]),hue:'#465661'})
  parts.push({g:panel([rb,rh,-z1],[fb,fh,-fw],[fb,fh,fw],[rb,rh,z1]),hue:roofPaint,sweep:.24})
  parts.push({g:panel([fb,fh,-fw],[fa,.033,-z2],[fa,.033,z2],[fb,fh,fw]),hue:'#576c7c',sweep:.18})
  for(const z of [-1,1]){
    const outer0=[ra,.033,z*rw] as Coord,outer1=[rb,rh,z*z1] as Coord
    const outer2=[fb,fh,z*fw] as Coord,outer3=[fa,.033,z*z2] as Coord
    parts.push({g:panel(outer0,outer1,outer2,outer3),hue:roofPaint})
    const middle=(rb+fb)*.47
    const height=(rh+fh)*.5
    parts.push({g:panel([ra+.003,.034,z*(rw+.0008)],[rb+.002,rh-.003,z*(z1+.0008)],[middle-.001,height-.003,z*(fw+.0008)],[middle-.001,.034,z*(Math.max(rw,z2)+.0008)]),hue:'#34444f',sweep:.12})
    parts.push({g:panel([middle+.001,.034,z*(Math.max(rw,z2)+.0013)],[middle+.001,height-.003,z*(fw+.0009)],[fb+.0008,fh-.003,z*(fw+.0011)],[fa-.0033,.034,z*(z2+.0015)]),hue:'#4b606d',sweep:.17})
    // A thin highlight on the window belt and separated door handles.
    block(parts,'#adb8ba',rv,.0332,z*(Math.max(rw,z2)+.0007),Math.max(.010,(fa-ra)*.64),.0006,.0012)
  }
}

function alloys(parts:Stamp[],ax:number,radius:number,side:number,width:number){
  const z=side*width
  disc(parts,'#22232a',ax,radius+.0003,z,radius,.0068,22)
  disc(parts,'#565557',ax,radius+.0003,z+side*.00345,radius*.79,.0007,18)
  disc(parts,'#434b51',ax,radius+.0003,z+side*.00383,radius*.60,.0006,16)
  const r=radius*.64,cy=radius+.0003
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5+.4
    const w=.00074,lead=.0010,s=Math.sin(a),c=Math.cos(a)
    parts.push({g:panel([ax-w*s,cy+w*c,z+side*.0042],[ax+r*c-w*s,cy+r*s+w*c,z+side*.0042],
      [ax+(r-lead)*c+w*s,cy+(r-lead)*s-w*c,z+side*.0042],[ax+w*s,cy-w*c,z+side*.0042]),hue:'#b2bbc0'})
  }
  disc(parts,'#c3d0d2',ax,cy,z+side*.00425,radius*.20,.0009,8)
}

const styles=[
  {body:'#9ba6ad',roof:'#bac4c8',kind:'silver compact hatch', axle:.027, rear:-.053,front:.053,top:.0455,rb:-.026,fb:.013,ra:-.046,fa:.028, lifted:0},
  {body:'#a46345',roof:'#b7795d',kind:'terracotta sedan', axle:.031,rear:-.059,front:.057,top:.0435,rb:-.025,fb:.011,ra:-.045,fa:.035,lifted:0},
  {body:'#628079',roof:'#9aaea0',kind:'pale olive crossover', axle:.030,rear:-.057,front:.055,top:.0505,rb:-.028,fb:.014,ra:-.049,fa:.033,lifted:.003},
] as const

function combine(parts:Stamp[]){
  const nodes=parts.map(({g,hue,sweep=0})=>{
    const attributes=g.attributes,p=attributes.position,n=attributes.normal,c=new Float32Array(p.count*3)
    if(attributes.uv)g.deleteAttribute('uv')
    shades.set(hue)
    for(let i=0;i<p.count;i++){
      const s=.82+Math.abs(n.getY(i))*.17+.055*n.getZ(i)+.045*n.getX(i)+sweep*Math.max(0,p.getY(i)-.013)*13
      c.set([shades.r*s,shades.g*s,shades.b*s],i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(c,3));return g
  })
  const g=mergeGeometries(nodes)!
  nodes.forEach(o=>o.dispose());g.computeBoundingSphere();return g
}

const sourceKeys=['hatch','sedan','crossover'] as const
export function createStreetCar(index:number,mat:T.MeshBasicMaterial,invalidate?:()=>void){
  const s=styles[index%styles.length],p:Stamp[]=[]
  const yr=.033+s.lifted*.24,nose=s.front-.0025,tail=s.rear+.0025
  const st:Station[]=[
    [s.rear,.0144,.0235],[s.rear+.004,.0188,.0270],[s.rear+.013,.0186,.0297],
    [-.032,.0198,yr],[-.005,.0197,yr],[.020,.0197,yr],
    [.034,.0196,.0313],[s.front-.008,.0187,.0280],[s.front-.003,.0177,.0242],[s.front,.014,.0217],
  ]
  coachwork(p,st,s.axle,.00915+s.lifted*.14,s.body)
  windscreen(p,[s.ra,s.rb,s.top-.0009,.0178],[s.fa,s.fb,s.top,.0164],s.roof)
  for(const side of [-1,1]){
    for(const a of [-s.axle,s.axle])alloys(p,a,.00915+s.lifted*.14,side,.0175)
    // Fold-out mirror, trunk face light clusters, and contrasting dark lens seams.
    block(p,'#454e50',.0178,.0342,side*.0205,.0040,.0030,.0036)
    block(p,s.body,.0178,.0356,side*.0217,.0053,.0019,.0060)
    block(p,'#b6b7b1',-.0152,.029,side*.0198,.0045,.00065,.0008)
    block(p,'#9daaaa',.0072,.029,side*.0197,.0045,.00065,.0008)
    p.push({g:panel([nose,.019,side*.015],[s.front+.0002,.020,side*.008],
      [s.front-.002,.0248,side*.008],[nose-.007,.024,pin(side,.018)]),hue:'#f9edc7'})
    p.push({g:panel([tail,.019,side*.015],[s.rear-.00022,.0215,side*.007],
      [s.rear+.0012,.0258,side*.010],[tail+.006,.027,pin(side,.0174)]),hue:'#b73e37'})
    block(p,'#c58f76',nose-.0015,.017,side*.0149,.0021,.0016,.0048)
  }
  block(p,'#272e33',s.front+.0002,.0158,0,.002,.0050,.0172)
  block(p,'#b4b9b7',s.front+.00126,.0143,0,.0008,.0015,.0150)
  block(p,'#f5e9d5',s.front+.0014,.0125,0,.0007,.0031,.009)
  block(p,'#e9dfc7',s.rear-.0013,.0165,0,.0007,.0030,.009)
  block(p,'#555c60',s.rear-.0005,.010,0,.002,.0032,.024)
  const geo=combine(p),mesh=new T.Mesh(geo,mat)
  mesh.name=s.kind;mesh.userData.decoration=true;mesh.userData.excludeFit=true
  attachStreetFleetVisual(mesh,sourceKeys[index%sourceKeys.length],invalidate)
  return mesh
}
function pin(side:number,z:number){return side*z}
