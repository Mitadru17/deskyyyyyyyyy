import * as T from 'three'
import { group, type Kit, type Vec } from './kit'
import { papers } from './state/boot'
import { paint } from './textures'

const thermal = new T.Color('#eee5d3')

type Surface = (u:number,v:number)=>Vec

function sheet(k:Kit,parent:T.Group,name:string,w:number,h:number,point:Surface,material:T.Material){
  const pos:number[]=[],index:number[]=[]
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)pos.push(...point(i/w,j/h))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=j*(w+1)+i,b=a+w+1
    index.push(a,b,a+1,a+1,b,b+1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3)).setIndex(index)
  geometry.computeVertexNormals()
  const mesh=k.mesh(parent,geometry,[0,0,0],material)
  mesh.name=name
  return mesh
}

function crumple(k:Kit,parent:T.Group){
  const points:Vec[]=[[.004,.031,-.004]]
  const inner=[.021,.036,.017,.034,.028,.043,.021,.031,.012,.037]
  const edge=[.016,.001,.009,.002,.018,.004,.0007,.012,.003,.017]
  for(const [ring,heights,r] of [[0,inner,.017],[1,edge,.029]] as const){
    heights.forEach((y,i)=>{
      const a=i*Math.PI/5+ring*.06
      const rr=r*(.89+.21*Math.sin(i*2.19+ring))
      points.push([Math.cos(a)*rr,y,Math.sin(a)*rr*.87])
    })
  }
  const positions:number[]=[],colors:number[]=[]
  function facet(a:number,b:number,c:number,i:number){
    const tone=thermal.clone().multiplyScalar(.84+.15*((i*7)%13)/12)
    for(const v of [a,b,c]){positions.push(...points[v]);colors.push(tone.r,tone.g,tone.b)}
  }
  for(let i=0;i<10;i++){
    const j=(i+1)%10
    facet(0,1+j,1+i,i); facet(1+i,1+j,11+i,i+3);facet(11+i,1+j,11+j,i+8)
  }
  // Small doubled-back corners break the solid-ball silhouette: these are paper faces, not embossed decals.
  points.push([.026,.030,.003],[.016,.021,.015],[-.025,.022,-.006],[-.016,.024,-.018])
  facet(1,21,22,4);facet(4,22,21,9);facet(6,23,24,12);facet(8,24,23,8)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  k.mesh(parent,geometry,[0,0,0],new T.MeshStandardMaterial({vertexColors:true,roughness:.90,side:T.DoubleSide})).name='crushed folded paper'
}

function printReceipt(k:Kit,root:T.Group,surface:Surface){
  const positions:number[]=[]
  function ink(u:number,v:number,w:number,h:number){
    for(let i=0;i<3;i++){
      const a=u+w*i/3,b=u+w*(i+1)/3
      for(const [x,z] of [[a,v],[a,v+h],[b,v],[b,v],[a,v+h],[b,v+h]]){
        const p=surface(x,z);p[1]+=.0007;positions.push(...p)
      }
    }
  }
  ink(.26,.20,.49,.032)
  for(let i=0;i<7;i++)ink(.16,.29+i*.05,.38+((i*7)%5)*.060,.015)
  for(let i=0;i<15;i++)ink(.18+i*.044,.73,i%3===0?.028:.016,.10)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals()
  const printed=k.mesh(root,geometry,[0,0,0],new T.MeshStandardMaterial({color:'#625d58',roughness:.95,side:T.DoubleSide}))
  printed.name='thermal print on curled surface';printed.castShadow=false
}

export function addLitter(k:Kit,mat:T.Group){
  const spots = [[-.359,.199],[.199,.106],[.393,.278]] as const
  const receiptMat=new T.MeshStandardMaterial({color:thermal,roughness:.88,side:T.DoubleSide})
  const scrapMat=new T.MeshStandardMaterial({color:'#ddd2bb',roughness:.95,side:T.DoubleSide})
  papers.forEach((id,i)=>{
    const [x,z]=spots[i]
    const paper=k.object(id,mat,[x,0,z],[0,i===0?.021:.006,0])
    paper.rotation.y=.27-i*.55
    const contact=k.contact(paper,0,0,i===0?.082:.073,i===0?.077:.102)
    contact.name='trash_contact';contact.userData.trashContact=true;contact.userData.excludeFit=true
    if(i===0) crumple(k,paper)
    if(i===1){
      const curl:Surface=(u,v)=>[(u-.5)*.047+.005*Math.pow(v,4),.001+.014*Math.pow(v,5)+.005*Math.pow(1-v,6)+.0015*Math.sin(u*Math.PI),(v-.5)*.079-.006*Math.pow(v,6)]
      sheet(k,paper,'curled thermal receipt',7,14,curl,receiptMat)
      printReceipt(k,paper,curl)
    }
    if(i===2){
      const torn:Surface=(u,v)=>[(u-.5)*(.055-.016*Math.pow(v,4))+.005*Math.sin(v*11)*Math.pow(2*Math.abs(u-.5),4),.0009+.018*Math.max(0,u+v-1.20)+.004*Math.abs(u-v),(v-.5)*.056+.005*Math.sin(u*12)*Math.pow(2*Math.abs(v-.5),4)]
      sheet(k,paper,'torn scrap with turned corner',8,9,torn,scrapMat)
    }
    k.setup.push(paper)
  })
}

export function addWasteBin(k:Kit,floor:T.Group){
  // Pull slightly forward of the plant so the real aperture reads separately from its pot and lamp base.
  const bin=group(floor,'waste_bin',[1.50,-.74,.047])
  bin.userData.decoration=true
  const profile=(p:[number,number][])=>new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),40)
  const body=new T.MeshStandardMaterial({color:'#53535b',roughness:.50,metalness:.28})
  const inside=new T.MeshStandardMaterial({color:'#292832',roughness:.86,metalness:.04})
  const lip=new T.MeshStandardMaterial({color:'#8b9099',roughness:.36,metalness:.41})
  k.contact(bin,0,0,.29,.29)
  k.mesh(bin,profile([[0,.001],[.075,.001],[.079,.004],[.082,.014],[.111,.232],[.111,.241]]),[0,0,0],body).name='tapered metal waste bin body'
  k.mesh(bin,profile([[.111,.241],[.113,.245],[.111,.249],[.106,.250],[.101,.247],[.100,.241]]),[0,0,0],lip).name='rolled smooth rim'
  k.mesh(bin,profile([[.100,.241],[.099,.227],[.074,.026],[.070,.020],[0,.020]]),[0,0,0],inside).name='deep dark open interior'
  // A small powder-coated front badge sits outside the tapered wall, clear of the opening.
  // Face it toward the seated sightline rather than directly down the room axis.
  const yaw=-.68,r=.109
  const label=paint(480,230,c=>{
    c.fillStyle='#282d2b';c.fillRect(0,0,480,230)
    c.fillStyle='#a8bb90';c.fillRect(7,7,466,216)
    c.fillStyle='#272f29';c.fillRect(13,13,454,204)
    c.fillStyle='#d8e4b7';c.font='900 87px Arial, sans-serif';c.textAlign='center'
    c.fillText('RECYCLE',240,103,428)
    c.font='900 81px Arial, sans-serif';c.fillText('ME',240,190)
  })
  const badge=k.graphic(bin,[Math.sin(yaw)*r,.123,Math.cos(yaw)*r],.153,.073,label)
  badge.name='RECYCLE ME'
  badge.rotation.y=yaw
  badge.userData.decoration=true
  const opening=group(bin,'waste_bin_opening',[0,.245,0])
  opening.userData.dropRadius=.101
  return bin
}
