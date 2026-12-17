import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from './kit'
import {paint,randomSequence} from './textures'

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
  const plaster=paint(128,128,c=>{
    const rng=randomSequence(523)
    c.fillStyle='#c6c3bf';c.fillRect(0,0,128,128)
    for(let n=0;n<1150;n++){
      const value=160+Math.round(rng()*60)
      c.fillStyle=`rgba(${value},${value},${value},.16)`
      c.fillRect(rng()*128,rng()*128,.7+rng()*2,.7+rng()*2)
    }
  })
  plaster.wrapS=plaster.wrapT=T.RepeatWrapping;plaster.repeat.set(14,12)
  const ceiling=new T.MeshStandardMaterial({color:'#79757b',map:plaster,bumpMap:plaster,bumpScale:.0012,roughness:.96,envMapIntensity:.21})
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
  box(ac,[0,.077,.100],[.782,.003,.002],'#8c8b91',.001).name='service lid seam'
  box(ac,[.326,.036,.102],[.094,.026,.004],'#777c83',.003).name='smoked indicator recess'
  box(ac,[0,-.066,.103],[.737,.043,.014],'#3d3f46',.008).name='recessed AC exhaust'
  const louvers=group(ac,'room_ac_louvers',[0,-.066,.111])
  louvers.rotation.x=.06
  for(let i=0;i<3;i++)box(louvers,[0,-.015+i*.015,0],[.718,.0035,.018],'#7a7881',.001)
  box(ac,[0,.128,.036],[.773,.006,.065],'#85848a',.003).name='filter intake inset'
  for(let j=0;j<14;j++)box(ac,[-.359+j*.055,.132,.036],[.039,.002,.046],'#66646b')
  for(const x of [-.428,.428])box(ac,[x,.011,.049],[.004,.149,.077],'#8d8a89',.001)
  const indicator=new T.MeshStandardMaterial({color:'#7b987f',emissive:'#52885f',emissiveIntensity:.28,roughness:.7})
  const led=box(ac,[.345,.037,.102],[.014,.005,.003],indicator,.001)
  led.name='room_ac_indicator';led.visible=false

  const bed=group(room,'bedroom_bed',BED_CENTER)
  k.contact(bed,0,0,1.26,2.12)
  const walnut=paint(256,128,c=>{
    const rand=randomSequence(701)
    c.fillStyle='#a08470';c.fillRect(0,0,256,128)
    for(let i=0;i<190;i++){
      const y=rand()*128, bend=(rand()-.47)*11
      c.strokeStyle=i%3?'rgba(64,36,30,.10)':'rgba(211,184,146,.10)'
      c.lineWidth=.40+rand()*1.35
      c.beginPath();c.moveTo(0,y)
      c.bezierCurveTo(85,y+bend,170,y-bend*.69,256,y);c.stroke()
    }
  })
  walnut.wrapS=walnut.wrapT=T.RepeatWrapping
  const wood=new T.MeshStandardMaterial({color:'#745c4d',map:walnut,bumpMap:walnut,bumpScale:.0011,roughness:.73,envMapIntensity:.28})
  const insetWood=new T.MeshStandardMaterial({color:'#5a453c',map:walnut,roughness:.83,envMapIntensity:.20})
  const seam='#b3a69a'
  for(const x of [-.48,.48])for(const z of [-.88,.88]){
    const leg=box(bed,[x,.069,z],[.061,.138,.061],'#433a3c',.009)
    leg.rotation.z=x*.13
  }
  box(bed,[0,.157,0],[1.15,.175,1.95],wood,.033).name='walnut platform frame'
  box(bed,[0,.394,.966],[1.168,.651,.082],wood,.03).name='wall-side walnut headboard'
  box(bed,[0,.489,.919],[1.083,.355,.023],insetWood,.013).name='recessed walnut headboard field'
  box(bed,[0,.487,.895],[.790,.318,.045],'#5c585c',.019).name='mineral wool headboard inset'
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      box(bed,[side*(.414+j*.033),.489,.903],[.018,.303,.026],wood,.007).name='carved walnut headboard reed'
    }
    for(const y of [.331,.646])box(bed,[side*.468,y,.902],[.16,.008,.019],wood,.003)
  }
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
  const cotton=fabric('#d0c5b8'),duvet=fabric('#707f87'),blush=fabric('#a88482')
  mesh(bed,new RoundedBoxGeometry(1.11,.206,1.89,4,.063),[0,.294,-.015],cotton).name='piped cotton mattress'
  const corners:Vec[]=[[-.50,.324,-.934],[-.548,.324,-.885],[-.548,.324,.856],[-.50,.324,.913],[.50,.324,.913],[.548,.324,.856],[.548,.324,-.885],[.50,.324,-.934],[-.50,.324,-.934]]
  cord(bed,corners,.0024,seam)

  function quiltPoint(u:number,v:number):Vec{
    // The sides drape past the mattress radius and the foot wraps down naturally.
    const edge=Math.pow(Math.abs(u),8),foot=Math.pow(1-v,14)
    const wave=Math.sin(u*13+v*8)*.012+.007*Math.cos(v*19-u*9)
    const bodyDip=.013*Math.exp(-(((u+.28)*2.5)**2+((v-.70)*4.4)**2))
    const puckers=.0035*(1-Math.cos(u*Math.PI*7))*(1-Math.cos(v*Math.PI*12))
    return [u*(.558+.038*Math.sin(v*Math.PI))+.006*Math.sin(v*18)*edge,
      .422-.152*edge-.10*foot+wave+puckers-bodyDip,-.961+v*1.565+.014*Math.sin(u*8)*foot]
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
  const runner=new T.PlaneGeometry(1,1,32,16),rp=runner.attributes.position
  for(let i=0;i<rp.count;i++){
    const u=rp.getX(i)*1.72,v=.08+(rp.getY(i)+.5)*.23
    const [x,y,z]=quiltPoint(u,v)
    rp.setXYZ(i,x+.008*Math.sin(v*52),y+.009+.008*Math.cos(u*13+v*26),z)
  }
  runner.computeVertexNormals()
  mesh(bed,runner,[0,0,0],fabric('#77666a')).name='folded woven bed runner'
  const coverHem:Vec[]=Array.from({length:25},(_,i)=>{
    const [x,y,z]=quiltPoint(-1+i/12,.988);return [x,y+.002,z]
  })
  cord(bed,coverHem,.0025,'#a2a8ae')
  for(const [x,z,roll,material] of [[-.262,.697,-.05,cotton],[.256,.718,.069,cotton],[-.205,.570,.24,blush]] as const){
    const smaller=material===blush,sx=smaller?.26:.478,sz=smaller?.225:.335
    const geo=new RoundedBoxGeometry(sx,.104,sz,5,.048),p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i)
      const inner=(1-Math.abs(px)*2/sx)*(1-Math.abs(pz)*2/sz)
      const compressed=smaller?0:.016*Math.exp(-((px/sx*3.1)**2+(pz/sz*3.7)**2))
      p.setY(i,py+(py>0?.034:0)*inner-(py>0?compressed:0)+inner*.003*Math.sin(px*45+pz*35))
    }
    geo.computeVertexNormals()
    const pillow=group(bed,'stitched_pillow',[x,smaller?.482:.441,z])
    pillow.rotation.y=roll
    mesh(pillow,geo,[0,0,0],material)
    cord(pillow,[[-sx*.46,.002,-sz*.38],[-sx*.42,.004,-sz*.47],[sx*.42,.004,-sz*.47],[sx*.46,.002,-sz*.38]],.0017,seam)
  }
  const table=group(room,'bedside_walnut_table',[3.455,-.74,3.53])
  box(table,[0,.216,0],[.29,.283,.366],wood,.014)
  box(table,[0,.300,-.184],[.242,.114,.011],'#57474a',.005)
  box(table,[0,.307,-.194],[.090,.010,.011],'#9e8c7e',.003)
  for(const x of [-.107,.107])for(const z of [-.134,.134])box(table,[x,.043,z],[.032,.086,.032],'#453c3b',.006)
  box(table,[-.027,.372,.024],[.122,.017,.176],'#444957',.003).rotation.y=.10
  box(table,[-.027,.378,.024],[.111,.006,.166],'#ac9e89',.002).rotation.y=.10
  k.cyl(table,[.071,.389,-.089],.026,.048,'#736264',20)
  for(const item of [bed,ac,table])item.traverse(node=>{node.userData.roomExtent=true;node.userData.decoration=true})
  return bed
}
