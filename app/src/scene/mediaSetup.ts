import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from '../kit'
import {paint,randomSequence} from '../textures'

const TAU=Math.PI*2
const mat=(color:string,roughness=.63,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const rounded=(w:number,h:number,d:number,r:number)=>new RoundedBoxGeometry(w,h,d,2,r)
const cylZ=(r:number,d:number,n=18)=>new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2)

// Merge cosmetic hardware per finish, but never merge between replaceable devices.
function parts(k:Kit,parent:T.Group){
  const bins=new Map<T.Material,T.BufferGeometry[]>()
  const add=(geo:T.BufferGeometry,at:Vec,surface:T.Material)=>{
    const result=geo.index?geo.toNonIndexed():geo
    if(result!==geo)geo.dispose()
    result.translate(...at)
    const bin=bins.get(surface)
    if(bin)bin.push(result)
    else bins.set(surface,[result])
  }
  return {add,flush(){
    const meshes:T.Mesh[]=[]
    for(const [surface,bin] of bins){
      const mesh=k.mesh(parent,mergeGeometries(bin)!,[0,0,0],surface)
      mesh.name=surface.name
      meshes.push(mesh)
      bin.forEach(g=>g.dispose())
    }
    return meshes
  }}
}
function finish(m:T.Material,name:string){m.name=name;return m}
function capsule(w:number,h:number,d:number){
  const radius=Math.min(w,h,d)*.27
  return radius<.00065?new T.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,1,radius)
}

function panel(side:number,upper:boolean){
  // A lofted, flared shell with a real leading lip and two separately modeled skins.
  const R=18,C=16
  const v:number[]=[],faces:number[]=[],uv:number[]=[]
  for(let skin=0;skin<2;skin++)for(let j=0;j<=R;j++)for(let i=0;i<=C;i++){
    const u=i/C*2-1,t=j/R,end=Math.abs(u)**4
    const split=.173
    const low=upper?split+.0014:.009+.009*end
    const top=upper?.332+u*.018-.014*end:split-.0014
    const y=T.MathUtils.lerp(low,top,t)
    const depth=upper?(.094+.011*t):(.091+.006*t)
    const z=u*depth+.006*t
    const discSide=side>0&&!upper?.012*(.60+.40*Math.sin(t*Math.PI)):0
    const x=side*(.041+.011*(y/.335)**3+.0065*(1-u*u)+discSide-skin*.0034)
    v.push(x,y,z);uv.push(i/C,t)
  }
  const stride=C+1,B=(R+1)*stride
  const tri=(a:number,b:number,c:number,flip:boolean)=>flip?faces.push(a,c,b):faces.push(a,b,c)
  for(let skin=0;skin<2;skin++)for(let j=0;j<R;j++)for(let i=0;i<C;i++){
    const a=skin*B+j*stride+i,b=a+1,c=a+stride,d=c+1,flip=(side>0)!==(skin===1)
    tri(a,b,d,flip);tri(a,d,c,flip)
  }
  const rim=[...Array.from({length:C+1},(_,i)=>i),
    ...Array.from({length:R},(_,j)=>(j+1)*stride+C),
    ...Array.from({length:C},(_,i)=>R*stride+C-i-1),
    ...Array.from({length:R-1},(_,j)=>(R-j-1)*stride)]
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length]
    tri(a,b+B,b,side>0);tri(a,a+B,b+B,side>0)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

function consoleDevice(k:Kit,node:T.Group){
  const ivory=finish(mat('#dddeda',.44),'Ivory wave plates')
  const inner=finish(mat('#17191f',.69),'Graphite thermal core')
  const edge=finish(mat('#232631',.43),'Port rims and gloss spine')
  const voidMat=finish(mat('#09090d',.96),'Recesses and vents')
  const metal=finish(mat('#66717a',.48,.6),'Brushed port contacts')
  const light=finish(new T.MeshBasicMaterial({color:'#4e78bf',toneMapped:false}),'Blue console light pipe')
  const p=parts(k,node)
  p.add(rounded(.100,.010,.181,.004),[0,.005,-.002],inner)
  p.add(rounded(.077,.316,.181,.014),[0,.169,0],inner)
  p.add(rounded(.039,.290,.024,.006),[-.005,.163,.083],edge)
  for(const side of [-1,1])for(const upper of [false,true])p.add(panel(side,upper),[0,0,0],ivory)
  // The disc bay is outboard of the black spine; the vertical slot and eject
  // button remain visible without using a logo decal or an impossible real hole.
  p.add(rounded(.027,.141,.019,.004),[.037,.094,.091],ivory)
  p.add(capsule(.0065,.103,.0028),[.041,.099,.102],edge)
  p.add(capsule(.0033,.095,.0020),[.041,.099,.104],voidMat)
  p.add(capsule(.010,.0040,.0024),[.043,.035,.102],metal)
  p.add(capsule(.011,.0038,.0022),[-.012,.045,.097],metal)
  for(const y of [.069,.086]){
    p.add(capsule(.011,.0052,.0024),[-.009,y,.096],voidMat)
    p.add(capsule(.0085,.0012,.0014),[-.009,y-.0008,.0975],metal)
  }
  for(let i=0;i<24;i++){
    const z=-.067+i*.0058
    p.add(capsule(.058,.0022,.0015),[-.003,.326,z],voidMat)
  }
  for(let i=0;i<19;i++){
    const y=.097+i*.010
    p.add(capsule(.050,.0021,.0020),[-.002,y,-.0908],voidMat)
  }
  for(const x of [-.029,.022])p.add(capsule(.0023,.191,.0025),[x,.196,.0928],light)
  p.flush()
}

function controlOutline(padded:boolean){
  const s=new T.Shape()
  const w=padded?1.012:1
  s.moveTo(-.078*w,-.022)
  s.bezierCurveTo(-.087*w,.002,-.081*w,.034,-.067*w,.045)
  s.bezierCurveTo(-.054*w,.056,-.035*w,.056,-.028*w,.041)
  s.lineTo(.028*w,.041)
  s.bezierCurveTo(.035*w,.056,.054*w,.056,.067*w,.045)
  s.bezierCurveTo(.081*w,.034,.087*w,.002,.078*w,-.022)
  s.bezierCurveTo(.070*w,-.050,.067*w,-.063,.054*w,-.064)
  s.bezierCurveTo(.040*w,-.066,.038*w,-.041,.027*w,-.031)
  s.bezierCurveTo(.016*w,-.023,-.016*w,-.023,-.027*w,-.031)
  s.bezierCurveTo(-.038*w,-.041,-.040*w,-.066,-.054*w,-.064)
  s.bezierCurveTo(-.067*w,-.063,-.070*w,-.050,-.078*w,-.022)
  s.closePath()
  return s
}
function controller(k:Kit,node:T.Group){
  const plastic=finish(mat('#dce1dd',.43),'Controller textured shell')
  const dark=finish(mat('#20232b',.52),'Thumb wheels and central panel')
  const wells=finish(mat('#0c0d12',.79),'Control wells and switches')
  const marks=finish(mat('#bcc6c9',.59,.06),'Etched button symbols')
  const blue=finish(new T.MeshBasicMaterial({color:'#42638f',toneMapped:false}),'Controller status strips')
  const p=parts(k,node)
  const extrude=(sh:T.Shape,d:number,b:number)=>new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b*.72,bevelSegments:2,curveSegments:12})
  p.add(extrude(controlOutline(true),.021,.003),[0,0,-.016],dark)
  p.add(extrude(controlOutline(false),.012,.0033),[0,0,.0015],plastic)
  // Lower grip overmold and the curved center face are physically layered.
  const core=new T.Shape()
  core.moveTo(-.029,.033);core.quadraticCurveTo(-.041,.004,-.035,-.019)
  core.bezierCurveTo(-.022,-.041,.022,-.041,.035,-.019)
  core.quadraticCurveTo(.041,.004,.029,.033);core.closePath()
  p.add(extrude(core,.0038,.0018),[0,0,.014],dark)
  p.add(rounded(.059,.029,.0054,.0025),[0,.024,.019],wells)
  for(const side of [-1,1]){
    const x=side*.023
    p.add(cylZ(.012,.0032),[x,-.014,.0205],wells)
    p.add(new T.CylinderGeometry(.0076,.0045,.006,16).rotateX(Math.PI/2),[x,-.014,.0248],dark)
    p.add(cylZ(.0079,.0024),[x,-.014,.0284],dark)
    p.add(capsule(.0015,.022,.0016),[side*.032,.025,.0208],blue)
    p.add(rounded(.022,.007,.021,.0025),[side*.049,.044,-.001],dark)
    p.add(rounded(.024,.009,.010,.0030),[side*.048,.048,-.008],wells)
  }
  p.add(cylZ(.0046,.0029),[0,-.013,.0208],wells)
  p.add(capsule(.008,.0027,.0016),[0,-.002,.021],blue)
  for(let i=0;i<5;i++)p.add(cylZ(.00068,.0012,8),[(i-2)*.0022,.006,.021],wells)
  for(let i=0;i<4;i++){
    const a=(i/4)*TAU,x=Math.cos(a)*.0102,y=.014+Math.sin(a)*.0102
    p.add(cylZ(.0046,.0035),[.054+x,y,.0162],dark)
    p.add(capsule(.0069,.0052,.0027).rotateZ(a),[-.054+x,y,.0164],dark)
    // Neutral faceted glyphs; dark shells and white grip stay the main read.
    const outline=i===0?[[0,1],[1,0],[0,-1],[-1,0],[0,1]]:
      i===1?[[0,1],[.86,-.50],[-.86,-.50],[0,1]]:
      i===2?[[1,1],[1,-1],[-1,-1],[-1,1],[1,1]]:
      [[-1,-1],[1,1],[-1,1],[1,-1]]
    for(let j=0;j<outline.length-1;j++){
      if(i===3&&j===1)continue
      const [u,v]=outline[j],[w,z]=outline[j+1]
      const mark=new T.BoxGeometry(Math.hypot(w-u,z-v)*.0015,.00039,.00034).rotateZ(Math.atan2(z-v,w-u))
      p.add(mark,[.054+x+(w+u)*.00076,y+(v+z)*.00076,.01828],marks)
    }
  }
  p.flush()
}

function idleScreen(){
  return paint(768,432,c=>{
    const grad=c.createLinearGradient(44,0,710,432)
    grad.addColorStop(0,'#111923');grad.addColorStop(.48,'#0d131d');grad.addColorStop(1,'#060b14')
    c.fillStyle=grad;c.fillRect(0,0,768,432)
    c.strokeStyle='#b6c8e817';c.lineWidth=1.1
    c.strokeRect(24,22,720,388)
    c.strokeStyle='#9fb2dc16'
    c.beginPath();c.moveTo(570,0);c.lineTo(754,184);c.stroke()
    c.fillStyle='#a7b8cf';c.font='600 15px system-ui,sans-serif';c.textAlign='left';c.fillText('HDMI 1',49,58)
    c.fillStyle='#aeb9cc';c.font='600 20px system-ui,sans-serif';c.textAlign='center';c.fillText('No signal',384,214)
    c.fillStyle='#71859a';c.font='13px system-ui,sans-serif';c.fillText('Waiting for input',384,240)
  })
}

export function addMediaSetup(k:Kit,parent:T.Object3D){
  // Local +Z faces into the room (+X world). Floor is y=-.74 on this wall.
  const root=group(parent,'lounge_media_setup',[-3.385,0,1.65])
  root.rotation.y=Math.PI/2
  root.userData.decoration=true
  const cabinet=group(root,'media_cabinet',[0,-.546,.105])
  const charcoal=finish(mat('#2e2b33',.75),'Matte cabinet shell')
  const warm=finish(mat('#453831',.77),'Dark walnut cabinet face')
  const shadow=finish(mat('#181921',.91),'Cabinet recess')
  const cap=parts(k,cabinet)
  cap.add(rounded(1.290,.276,.218,.007),[0,0,0],charcoal)
  cap.add(rounded(1.300,.015,.225,.004),[0,.141,0],warm)
  cap.add(rounded(1.254,.231,.0055,.002),[0,.003,.109],shadow)
  for(const x of [-.416,0,.416]){
    cap.add(rounded(.399,.217,.014,.004),[x,.006,.114],warm)
    cap.add(capsule(.103,.0038,.0029),[x,.077,.122],shadow)
  }
  cap.add(rounded(1.197,.027,.173,.006),[0,-.138,-.010],shadow)
  const cp=cap.flush()
  cp.forEach(m=>{m.castShadow=false})
  const tv=group(root,'media_tv_replaceable',[0,.461,.018])
  const plastic=finish(mat('#191b22',.51,.06),'Matte graphite television rear')
  const bezel=finish(mat('#12141c',.33,.13),'Satin perimeter bezel')
  const dark=finish(mat('#090b11',.58,.02),'Inset grille and bracket')
  const led=finish(new T.MeshBasicMaterial({color:'#a89d8b',toneMapped:false}),'Warm standby indicator')
  const trim=parts(k,tv)
  const width=1.207,height=width*9/16
  trim.add(rounded(width+.016,height+.016,.028,.004),[0,0,0],bezel)
  trim.add(rounded(width-.120,.337,.020,.008),[0,-.142,-.0122],plastic)
  trim.add(rounded(.266,.233,.010,.004),[0,-.017,-.0260],dark)
  for(const x of [-.060,.060])trim.add(rounded(.022,.205,.008,.003),[x,-.017,-.031],bezel)
  for(let j=0;j<24;j++)trim.add(capsule(.012,.0018,.004),[(j-11.5)*.022,-.195,-.022],dark)
  for(let i=0;i<30;i++)trim.add(capsule(.0065,.0014,.0015),[(i-14.5)*.014,-height/2-.003,.0137],dark)
  trim.add(capsule(.0034,.0024,.0016),[.548,-height/2-.004,.0147],led)
  trim.flush().forEach(m=>{m.castShadow=false})
  const screen=k.graphic(tv,[0,0,.0147],width,height,idleScreen())
  screen.name='media_tv_screen'
  screen.material.toneMapped=false
  screen.userData.input='hdmi-idle'
  screen.userData.extent=[width,height]
  screen.userData.normal=[0,0,1]
  const glass=new T.MeshPhysicalMaterial({color:'#212b40',roughness:.19,clearcoat:.46,clearcoatRoughness:.25,transparent:true,opacity:.075,depthWrite:false})
  k.mesh(tv,new T.PlaneGeometry(width,height),[0,0,.0158],glass,'lit').name='media_tv_reflective_glass'

  const console=group(root,'media_console_replaceable',[-.455,-.397,.099])
  consoleDevice(k,console)
  const controllerA=group(root,'media_controller_a_replaceable',[.080,-.3268,.137])
  const controllerB=group(root,'media_controller_b_replaceable',[.313,-.3268,.137])
  controllerA.rotation.set(-.23,-.06,0)
  controllerB.rotation.set(-.23,.10,0)
  controller(k,controllerA);controller(k,controllerB)
  for(const side of [controllerA,controllerB]){
    const cradle=group(root,side.name+'_cradle',[side.position.x,-.392,.134])
    const rest=parts(k,cradle)
    rest.add(rounded(.131,.013,.082,.004),[0,0,-.002],charcoal)
    rest.add(rounded(.043,.021,.016,.003),[0,.014,-.018],shadow)
    rest.add(rounded(.100,.007,.018,.002),[0,.006,.021],shadow)
    rest.flush()
  }
  root.traverse(o=>{o.userData.decoration=true;o.userData.roomExtent=true;if(o instanceof T.Mesh)o.castShadow=false})
  return {root,cabinet,tv,screen,console,controllers:[controllerA,controllerB] as const}
}
