import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from './kit'
import {paint} from './textures'

export const BED_CENTER:Vec=[2.68,-.74,2.72]

export function addBedroom(k:Kit,room:T.Group){
  const {box,mesh,cord}=k
  function shellBox(pos:Vec,size:Vec,mat:T.Material|string,r=0){
    const item=box(room,pos,size,mat,r)
    item.castShadow=false
    item.userData.roomExtent=true
    item.userData.decoration=true
    return item
  }
  const ceiling=new T.MeshStandardMaterial({color:'#696873',roughness:.93,envMapIntensity:.24})
  shellBox([.105,2.17,2.08],[7.25,.10,5.18],ceiling).name='interior plaster ceiling'
  // Continue the plaster in the optional wide room cutaway, never in the normal room.
  const cap=shellBox([.105,2.17,5.554],[7.25,.10,1.77],ceiling)
  cap.name='room overview ceiling cap';cap.visible=false;cap.castShadow=false
  shellBox([.105,.711,4.64],[7.25,2.902,.10],'#484856').name='interior rear wall'
  shellBox([.105,-.712,4.578],[7.17,.056,.024],'#36313a',.003)
  shellBox([.105,2.092,-.459],[7.15,.019,.038],'#52515e',.002).name='ceiling rear rebate'
  shellBox([.105,2.092,4.58],[7.15,.019,.038],'#52515e',.002)
  for(const x of [-3.402,3.612]) shellBox([x,2.092,2.06],[.040,.019,5.07],'#52515e',.002)

  const ac=group(room,'room_wall_ac',[3.558,1.64,.54]);ac.rotation.y=-Math.PI/2
  box(ac,[0,-.01,0],[.880,.260,.095],'#6b6b75',.026)
  box(ac,[0,.012,.045],[.864,.230,.107],'#c7c3bb',.038).name='matte rounded split AC fascia'
  box(ac,[0,-.066,.103],[.737,.043,.014],'#3d3f46',.008).name='recessed AC exhaust'
  const louvers=group(ac,'room_ac_louvers',[0,-.066,.111])
  louvers.rotation.x=.06
  for(let i=0;i<3;i++)box(louvers,[0,-.015+i*.015,0],[.718,.0035,.018],'#7a7881',.001)
  for(let j=0;j<10;j++)box(ac,[-.383+j*.084,.127,.049],[.064,.002,.050],'#77747b')
  const indicator=new T.MeshStandardMaterial({color:'#7b987f',emissive:'#52885f',emissiveIntensity:.28,roughness:.7})
  const led=box(ac,[.345,.037,.102],[.014,.005,.003],indicator,.001)
  led.name='room_ac_indicator';led.visible=false

  const bed=group(room,'bedroom_bed',BED_CENTER)
  k.contact(bed,0,0,1.26,2.12)
  const wood=new T.MeshStandardMaterial({color:'#69534a',roughness:.74})
  const seam='#b3a69a'
  for(const x of [-.48,.48])for(const z of [-.88,.88]){
    const leg=box(bed,[x,.069,z],[.061,.138,.061],'#433a3c',.009)
    leg.rotation.z=x*.13
  }
  box(bed,[0,.157,0],[1.15,.175,1.95],wood,.033).name='walnut platform frame'
  box(bed,[0,.394,.966],[1.168,.651,.082],wood,.03).name='wall-side walnut headboard'
  box(bed,[0,.486,.914],[1.04,.333,.036],'#8c807b',.016)
  const weave=paint(64,64,c=>{
    c.fillStyle='#bbb4ad';c.fillRect(0,0,64,64)
    for(let i=0;i<64;i+=2){
      c.fillStyle=i%4?'#d5c9be':'#aaa29e';c.fillRect(i,0,1,64)
      c.fillStyle=i%4?'#eee5d141':'#5f50523b';c.fillRect(0,i,64,1)
    }
  })
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(11,16)
  const fabric=(color:string)=>new T.MeshStandardMaterial({color,map:weave,bumpMap:weave,bumpScale:.00125,
    roughness:.91,envMapIntensity:.26,side:T.DoubleSide})
  const cotton=fabric('#cac1b3'),duvet=fabric('#8c929a'),blush=fabric('#a58a83')
  mesh(bed,new RoundedBoxGeometry(1.11,.206,1.89,4,.063),[0,.294,-.015],cotton).name='piped cotton mattress'
  const corners:Vec[]=[[-.50,.324,-.934],[-.548,.324,-.885],[-.548,.324,.856],[-.50,.324,.913],[.50,.324,.913],[.548,.324,.856],[.548,.324,-.885],[.50,.324,-.934],[-.50,.324,-.934]]
  cord(bed,corners,.0024,seam)

  function quiltPoint(u:number,v:number):Vec{
    // The sides drape past the mattress radius and the foot wraps down naturally.
    const edge=Math.pow(Math.abs(u),8),foot=Math.pow(1-v,14)
    const wave=Math.sin(u*17+v*7)*.009+.008*Math.cos(v*24-u*11)
    const puckers=.005*(1-Math.cos(u*Math.PI*7))*(1-Math.cos(v*Math.PI*16))
    return [u*(.558+.038*Math.sin(v*Math.PI))+.006*Math.sin(v*18)*edge,
      .418-.147*edge-.10*foot+wave+puckers,-.961+v*1.565+.014*Math.sin(u*8)*foot]
  }
  const quilt=new T.PlaneGeometry(1,1,58,52), qp=quilt.attributes.position
  for(let i=0;i<qp.count;i++)qp.setXYZ(i,...quiltPoint(qp.getX(i)*2,qp.getY(i)+.5))
  quilt.computeVertexNormals()
  mesh(bed,quilt,[0,0,0],duvet).name='tessellated draped quilt'
  for(const u of [-.985,-.69,-.34,0,.34,.69,.985]){
    const points:Vec[]=Array.from({length:26},(_,i)=>{
      const [x,y,z]=quiltPoint(u,i/25);return [x,y+.002,z]
    })
    cord(bed,points,.00125,'#777d87')
  }
  const coverHem:Vec[]=Array.from({length:25},(_,i)=>{
    const [x,y,z]=quiltPoint(-1+i/12,.988);return [x,y+.002,z]
  })
  cord(bed,coverHem,.0025,'#a2a8ae')
  for(const [x,z,roll,material] of [[-.262,.697,-.05,cotton],[.256,.718,.069,cotton],[-.205,.570,.24,blush]] as const){
    const smaller=material===blush,sx=smaller?.26:.478,sz=smaller?.225:.335
    const geo=new RoundedBoxGeometry(sx,.104,sz,5,.048),p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i)
      p.setY(i,py+(py>0?.022:0)*(1-Math.abs(px)*2/sx)*(1-Math.abs(pz)*2/sz))
    }
    geo.computeVertexNormals()
    const pillow=group(bed,'stitched_pillow',[x,smaller?.482:.441,z])
    pillow.rotation.y=roll
    mesh(pillow,geo,[0,0,0],material)
    cord(pillow,[[-sx*.46,.002,-sz*.38],[-sx*.42,.004,-sz*.47],[sx*.42,.004,-sz*.47],[sx*.46,.002,-sz*.38]],.0017,seam)
  }
  for(const item of [bed,ac])item.traverse(node=>{node.userData.roomExtent=true;node.userData.decoration=true})
  return bed
}
