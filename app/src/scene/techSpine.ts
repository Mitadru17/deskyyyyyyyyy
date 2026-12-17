import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {DistrictBox} from './balconyDistrict'
import {attachStreetFleetVisual} from './streetFleetVisual'
import type {DayPhase} from '../env/weatherProvider'

// Original massing, not a replica or brand. Reference: RMZ Ecoworld 30's
// Bellandur/ORR context and Bagmane's linked tech-park circulation and feeders.
export const campusBlocks=[
  {x:-1.61,z:-3.34,w:.98,d:.58,h:2.21,form:'terrace'},
  {x:-.04,z:-3.44,w:.66,d:.53,h:2.45,form:'fins'},
  {x:1.94,z:-3.35,w:1.04,d:.58,h:2.33,form:'atrium'},
  {x:-2.98,z:-4.76,w:.79,d:.73,h:2.68,form:'terrace'},
  {x:3.65,z:-4.70,w:.76,d:.69,h:2.88,form:'fins'},
  {x:.72,z:-6.68,w:1.15,d:.88,h:3.12,form:'atrium'},
] as const
const gap=.055
export function reservesCampus(x:number,z:number,w:number,d:number){
  return campusBlocks.some(b=>Math.abs(x-b.x)<(w+b.w)/2+gap&&Math.abs(z-b.z)<(d+b.d)/2+gap)
}

export function addTechSpine(add:DistrictBox,grade:number){
  for(const [i,{x,z,w,d,h,form}] of campusBlocks.entries()){
    const near=i<3,base=grade+.025,top=base+h,front=z+d/2
    const fins=form==='fins', atrium=form==='atrium'
    const stone=['#a1a7a2','#aba89b','#b8b8a2','#a3a39b','#9f9992','#9ca9a3'][i]
    const bay=(k:number,color:string,xx:number,yy:number,zz:number,ww:number,hh:number,dd:number)=>add(k,color,xx,yy,zz,ww,hh,dd)
    const core=atrium?'#405f69':fins?'#526777':'#4b716c'
    const glass=[['#71969d','#4e6f80','#8ca9b4'],['#6a8499','#4d6687','#789bad'],['#71a1a4','#527f86','#88a8b0']][i%3]
    const plinthH=near?.23:.20
    const lobbyY=base+plinthH*.49
    bay(0,'#9a9788',x,base-.011,z,w+.090,.020,d+.131)
    bay(0,'#8f8c7d',x,lobbyY,z,w+.025,plinthH,d+.027)
    // A continuous dark vestibule, set back between stone piers.
    bay(0,'#455958',x,lobbyY,front+.019,w*.88,plinthH*.73,.011)
    for(const jj of [-1,0,1]){
      bay(0,stone,x+jj*w*.436,lobbyY,front+.034,w*.025,plinthH*.82,.017)
      if(jj!==0)bay(3,'#b8aa8c',x+jj*w*.30,lobbyY,front+.025,w*.21,plinthH*.47,.004)
    }
    bay(0,stone,x,base+plinthH*.89,front+.080,w*.89,.016,.131)
    bay(0,'#a0987e',x,base+.004,front+.086,w*.69,.012,.129)
    if(near){
      for(const side of [-1,1]){
        bay(0,'#666c59',x+w*.46*side,base+.022,front+.068,w*.107,.051,.078)
        for(let j=0;j<3;j++)bay(1,'#6c8157',x+w*.46*side+(j-1)*.019,base+.067,front+.072,.053,.064,1)
      }
    }
    const floors=[10,12,11,12,14,15][i]
    const step=(h-plinthH)/floors
    const podium=base+plinthH
    const terraceAt=form==='terrace'?Math.floor(floors*.64):floors
    const split=podium+terraceAt*step
    function levelWidth(f:number){return w*(f>=terraceAt?.71:atrium?.94:1)}
    function levelCenter(f:number){return x+(form==='terrace'&&f>=terraceAt?w*.095:0)}
    if(form==='terrace'){
      bay(0,core,x,(podium+split)/2,z,w,split-podium,d)
      bay(0,core,levelCenter(floors),(split+top)/2,z-.019,levelWidth(floors),top-split,d-.093)
      bay(0,stone,x,split+.008,z,w+.019,.019,d+.025)
      for(const side of [-1,1])bay(0,'#65755c',x+side*w*.437,split+.019,front-.049,.041,.016,.084)
    }else{
      bay(0,core,x,(podium+top)/2,z,levelWidth(0),top-podium,d)
    }
    for(let f=0;f<floors;f++){
      const y=podium+step*(f+.47), ww=levelWidth(f), xx=levelCenter(f)
      const zFront=front-(f>=terraceAt?.065:0)
      const glassHue=glass[(f*7+i)%glass.length]
      // Curtain-wall bands span several bays. Residential punched openings remain
      // legible next to these closely-spaced slab lines and broad glass strips.
      bay(0,glassHue,xx,y,zFront+.005,ww*.96,step*.67,.007)
      bay(0,stone,xx,y+step*.39,zFront+.008,ww+.004,.012,.018)
      for(const side of [-1,1]){
        bay(0,glass[(f*7+i+1)%glass.length],xx+side*(ww*.502),y,z,.008,step*.62,d*.87)
        if(near||side===1)bay(0,'#879394',xx+side*ww*.501,y+step*.39,z,.014,.011,d*.97)
      }
      if((f+i)%4!==2){
        const a=((f*13+i*7)%9)*.063-.25, b=((f*7+i*13)%9)*.063-.25
        for(const c of [a,b])bay(3,i%2?'#b0b4a6':'#aab4af',xx+c*ww,y,zFront+.010,ww*.095,step*.43,.003)
      }
      if(atrium&&f>=2&&f<=floors-3)bay(0,'#4b636a',xx+ww*.07,y,zFront+.012,ww*.14,step*.99,.015)
    }
    // Vertical fins wrap the projecting office skin; their rhythm is different
    // from the apartments' timber openings. Roof equipment is screened.
    for(let b=1;b<(near?9:5);b++){
      const div=near?9:5, xx=x+w*(b/div-.5)*.95
      if(form==='terrace'&&b%2!==0)continue
      bay(0,fins?'#b1aa94':'#8c9c9a',xx,(podium+(form==='terrace'?split:top))/2,front+.014,
        fins?.012:.005,(form==='terrace'?split:top)-podium,.019)
    }
    if(fins)for(const side of [-1,1])bay(0,'#8b7465',x+side*w*.49,(top+podium)/2,front+.015,.018,top-podium,.031)
    const tw=levelWidth(floors-1), tc=levelCenter(floors-1)
    bay(0,stone,tc,top+.008,z,tw+.024,.029,d+.014-(form==='terrace'?.09:0))
    bay(0,'#5c656a',tc-tw*.16,top+.048,z-.056,tw*.53,.059,d*.37)
    for(let j=0;j<4;j++)bay(0,'#9eaa9d',tc-tw*.345+j*tw*.12,top+.075,z-.055,tw*.011,.014,d*.29)
    if(atrium){
      const head=top-.095
      bay(0,'#b9bbae',tc+tw*.058,head,front+.033,tw*.22,.018,.056)
      for(const side of [-1,1])bay(0,'#c0ba9e',tc+tw*(.058+side*.115),head+.054,front+.030,.018,.119,.054)
    }
  }
}

type Part=[geo:T.BufferGeometry,color:string]
function styled(parts:Part[],name:string){
  const col=new T.Color()
  for(const [geo,c] of parts){
    const normals=geo.getAttribute('normal'), colors=new Float32Array(normals.count*3)
    col.set(c)
    for(let i=0;i<normals.count;i++){
      const shade=.84+.128*normals.getY(i)-.058*normals.getX(i)+.055*normals.getZ(i)
      colors.set([col.r*shade,col.g*shade,col.b*shade],i*3)
    }
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
  }
  const combined=mergeGeometries(parts.map(([g])=>g))!
  parts.forEach(([g])=>g.dispose())
  combined.computeBoundingSphere()
  const mesh=new T.Mesh(combined,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  mesh.name=name
  mesh.userData.decoration=mesh.userData.excludeFit=true
  return mesh
}
function block(parts:Part[],col:string,x:number,y:number,z:number,w:number,h:number,d:number){
  parts.push([new T.BoxGeometry(w,h,d).translate(x,y,z),col])
}
function wheel(parts:Part[],x:number,z:number,r:number){
  const ring=(q:number,thick:number,hue:string)=>parts.push([new T.CylinderGeometry(r*q,r*q,thick,18).rotateX(Math.PI/2).translate(x,r,z),hue])
  ring(1,.009,'#24272c');ring(.78,.0098,'#606766')
  ring(.58,.0104,'#39454b');ring(.30,.0112,'#bbc3bd')
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,x0=x+Math.cos(a)*r*.46,y0=r+Math.sin(a)*r*.46
    for(const side of z===0?[-1,1]:[Math.sign(z)])block(parts,'#939d97',x0,y0,z+side*.0059,r*.14,r*.14,.0015)
  }
}
function cabin(parts:Part[],outline:[number,number][],width:number,color:string,bevel:number){
  const shape=new T.Shape()
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,steps:1})
  // ExtrudeGeometry is unindexed; match the other indexed primitives before
  // merging, keeping the manufactured edges and the shaded window pillars.
  geo.translate(0,0,-width/2)
  const count=geo.getAttribute('position').count
  geo.setIndex(Array.from({length:count},(_,i)=>i))
  // Match ordinary box/cylinder attributes.
  parts.push([geo,color])
}

export function createTechCommute(parent:T.Group,ground:number,avenue:number,setback:number,invalidate?:()=>void){
  const busParts:Part[]=[], autoParts:Part[]=[]
  cabin(busParts,[[-.159,.013],[.143,.013],[.162,.033],[.163,.077],[.151,.091],[-.15,.091],[-.162,.078]],
    .069,'#4193c6',.0042)
  for(const side of [-1,1]){
    block(busParts,'#d6e1dc',-.004,.043,side*.038,.288,.011,.0029)
    block(busParts,'#2e4f62',-.008,.070,side*.038,.282,.029,.0028)
    for(let j=0;j<5;j++){
      const x=-.122+j*.057
      block(busParts,j%3===0?'#6d8c97':'#4b6d81',x,.072,side*.040,.046,.023,.002)
      if(j===4)block(busParts,'#a9b3b3',x+.017,.049,side*.041,.003,.067,.0019)
    }
    for(const x of [-.102,.099])wheel(busParts,x,side*.034,.0175)
    block(busParts,'#293b47',.139,.061,side*.046,.014,.011,.009)
    block(busParts,'#97aca9',.137,.061,side*.051,.010,.008,.0014)
    block(busParts,'#f5e2aa',.1668,.036,side*.024,.0045,.006,.016)
    block(busParts,'#d9ecf3',.1676,.0387,side*.024,.0045,.0024,.013)
    block(busParts,'#ae5140',-.165,.043,side*.029,.004,.012,.011)
    block(busParts,'#dc6b47',-.167,.044,side*.029,.0028,.007,.008)
    block(busParts,'#223941',.106,.055,side*.039,.041,.057,.0026)
    block(busParts,'#708d95',.107,.068,side*.041,.030,.022,.0019)
    block(busParts,'#60727a',.115,.041,side*.041,.003,.036,.0021)
    block(busParts,'#31505e',-.020,.019,side*.037,.098,.004,.003)
    block(busParts,'#476577',-.149,.024,side*.018,.019,.006,.002)
  }
  block(busParts,'#273f50',.164,.063,0,.005,.032,.060)
  block(busParts,'#ccb77a',.165,.081,0,.0036,.005,.041)
  cabin(busParts,[[-.120,.092],[.051,.092],[.058,.100],[-.123,.100]],.050,'#b6cbd0',.0018)
  block(busParts,'#769daa',.151,.054,0,.027,.0017,.057)
  block(busParts,'#94a2a1',.167,.024,0,.0035,.0052,.053)
  block(busParts,'#e3d5b0',.169,.0238,0,.0011,.0038,.020)
  for(let i=0;i<3;i++)block(busParts,'#566667',-.144,.1014,(i-1)*.013,.017,.0018,.0045)

  cabin(autoParts,[[-.052,.015],[.038,.015],[.060,.029],[.056,.041],[-.047,.039]],.044,'#428052',.004)
  cabin(autoParts,[[-.051,.042],[-.050,.066],[-.037,.076],[.011,.078],[.023,.069],[.026,.057],[-.019,.055],[-.033,.045]],
    .042,'#dbb64b',.0032)
  block(autoParts,'#475951',.035,.052,0,.007,.027,.038)
  for(const side of [-1,1]){
    wheel(autoParts,-.033,side*.022,.011)
    block(autoParts,'#303735',-.021,.047,side*.019,.025,.011,.008)
    block(autoParts,'#ba9b53',.017,.050,side*.020,.004,.040,.003)
    block(autoParts,'#426c52',-.037,.030,side*.024,.027,.018,.004)
    block(autoParts,'#7d9b6e',-.031,.041,side*.023,.031,.003,.0035)
    block(autoParts,'#d88645',-.053,.035,side*.014,.003,.005,.010)
    block(autoParts,'#883b33',-.055,.027,side*.014,.003,.005,.010)
    block(autoParts,'#6d7769',-.017,.024,side*.023,.026,.004,.003)
    block(autoParts,'#948759',.034,.056,side*.020,.019,.003,.002)
  }
  wheel(autoParts,.044,0,.0115)
  block(autoParts,'#f4d795',.059,.037,0,.005,.009,.014)
  block(autoParts,'#b4a381',.061,.022,0,.004,.005,.015)
  block(autoParts,'#e6cc86',.051,.043,0,.008,.003,.026)
  block(autoParts,'#637b76',.039,.046,0,.004,.018,.028)
  block(autoParts,'#303d3b',.061,.025,0,.003,.004,.010)
  block(autoParts,'#e6d18d',-.055,.031,0,.002,.005,.013)

  const root=new T.Group()
  root.name='balcony_bengaluru_commute'
  root.position.z=-setback
  root.userData.decoration=root.userData.excludeFit=true
  root.visible=false
  const bus=styled(busParts,'blue-and-white city bus'),auto=styled(autoParts,'green-yellow auto-rickshaw')
  const fallbackMaterials=[bus.material,auto.material]
  const clean=[attachStreetFleetVisual(bus,'bus',invalidate),attachStreetFleetVisual(auto,'rickshaw',invalidate)]
  root.add(bus,auto);parent.add(root)
  return {
    update(active:boolean,phase:DayPhase,busX:number,autoX:number,busVisible=true,autoVisible=true){
      root.visible=active
      if(!active)return
      bus.visible=busVisible;auto.visible=autoVisible
      bus.position.set(busX,ground+.0051,avenue+.095)
      auto.position.set(autoX,ground+.0051,avenue-.095)
      // Vehicle bodies and adult pedestrians now share the avenue’s
      // 7.5 m scale. Wheels still sit on the same asphalt plane.
      bus.scale.set(1.599,1.353,1.335)
      auto.scale.set(1.460,1.306,1.420)
      bus.rotation.y=Math.PI
      auto.rotation.y=0
      bus.material.color.set(phase==='night'?'#8ca1ba':phase==='dusk'?'#cebfb4':'#e3ece2')
      auto.material.color.set(phase==='night'?'#a5acb1':phase==='dusk'?'#ddc5a8':'#ece9cd')
    },
    dispose(){root.removeFromParent();clean.forEach(fn=>fn());for(const mesh of [bus,auto])mesh.geometry.dispose();fallbackMaterials.forEach(m=>m.dispose())},
  }
}
