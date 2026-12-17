import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from '../kit'
import {paint,randomSequence} from '../textures'

const TAU=Math.PI*2
export const MEDIA_CONTROLLER_MOUNTS = ['media_controller_a_replaceable', 'media_controller_b_replaceable'] as const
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
    // Sculpt four independent covers; a swept front and offset tips
    // keep the silhouette curved instead of a rectangular painted box.
    const split=.184+u*.008-.005*end
    const low=upper?split+.0025:.006+.014*end
    const top=upper?(side<0?.353:.345)+u*.016-.008*end:split-.0025
    const y=T.MathUtils.lerp(low,top,t)
    const depth=(upper?.098+.009*t:.098+.004*Math.sin(t*Math.PI))
    const z=u*depth+.004*t-.004*(1-t)
    const swell=side>0&&!upper?.022*Math.sin(Math.PI*t*.94)**.85*Math.exp(-3.6*(u-.14)**2):0
    const tip=upper?.015*(t**3)*(.34+.66*(u+1)/2):0
    const edge=.0042*Math.abs(u)**7
    const x=side*(.036+.0065*Math.sin(Math.PI*y/.363)+.0039*(1-u*u)+tip+swell-edge-skin*.0027)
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
  const upperPlate=finish(mat('#f1efe8',.29),'Satin ivory upper wave plates')
  const lowerPlate=finish(mat('#e1ded7',.53),'Fine-grain ivory lower covers')
  const inner=finish(mat('#12141a',.70),'Recessed graphite thermal core')
  const edge=finish(mat('#20242d',.28,.08),'Polished inset front spine')
  const voidMat=finish(mat('#06070a',.94),'Deep vent gaps and disc opening')
  const metal=finish(mat('#727d87',.47,.56),'Brushed port rims and contacts')
  const light=finish(new T.MeshBasicMaterial({color:'#35496d',toneMapped:false}),'Recessed console status light')
  const p=parts(k,node)
  // Thin foot and core step back from all four flared cover edges.
  p.add(rounded(.095,.009,.194,.004),[0,.0045,-.006],inner)
  p.add(rounded(.069,.329,.184,.017),[0,.174,-.005],inner)
  p.add(rounded(.036,.283,.015,.004),[-.007,.164,.084],edge)
  for(const side of [-1,1])for(const upper of [false,true])p.add(panel(side,upper),[0,0,0],upper?upperPlate:lowerPlate)

  // Sculpted drive nose and concentric dark slot lip on the bulged lower cover.
  const drive=rounded(.026,.142,.032,.011).rotateZ(.047)
  p.add(drive,[.037,.096,.081],lowerPlate)
  p.add(capsule(.0061,.098,.0033),[.040,.096,.0970],edge)
  p.add(capsule(.0031,.093,.0024),[.040,.096,.0990],voidMat)
  p.add(capsule(.0081,.0027,.0023),[.040,.037,.0971],metal)
  p.add(capsule(.0093,.0028,.0025),[-.012,.035,.0922],metal)
  for(const y of [.056,.073]){
    p.add(capsule(.0092,.0036,.0024),[-.012,y,.0920],metal)
    p.add(capsule(.0068,.0020,.0021),[-.012,y,.0932],voidMat)
    p.add(capsule(.0045,.0007,.0007),[-.012,y-.0001,.0944],metal)
  }
  // Spaced top fins are separate geometry, not painted stripes on the exterior.
  p.add(rounded(.054,.015,.159,.004),[0,.335,-.004],voidMat)
  for(let i=0;i<25;i++){
    const z=-.078+i*.0059
    p.add(capsule(.051,.0039,.0024),[0,.344+Math.cos(i*.23)*.0018,z],inner)
  }
  p.add(rounded(.057,.216,.009,.004),[0,.200,-.095],voidMat)
  for(let i=0;i<21;i++){
    const y=.107+i*.0096
    p.add(capsule(.052,.0020,.0028),[0,y,-.1005],inner)
  }
  // Back service panel stays below the main exhaust, independent of the shell.
  p.add(rounded(.052,.048,.007,.003),[0,.064,-.097],edge)
  for (const [x,y,w,h] of [[-.012,.075,.017,.006],[.013,.075,.015,.009],[-.011,.059,.014,.006],[.011,.057,.010,.008]]){
    p.add(capsule(w,h,.0017),[x,y,-.101],metal)
    p.add(capsule(w-.002,h-.002,.0017),[x,y,-.102],voidMat)
  }
  for(const x of [-.024,.013]){
    const strip=capsule(.0016,.086,.0011).rotateZ(x<0?-.032:.025)
    p.add(strip,[x,.295,.0915],light)
  }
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

function drawTv(c:CanvasRenderingContext2D,game:boolean){
  c.clearRect(0,0,768,432)
  c.textAlign='left'
  if(game){
    const shade=c.createLinearGradient(0,0,768,432)
    shade.addColorStop(0,'#26333c');shade.addColorStop(1,'#080d15')
    c.fillStyle=shade;c.fillRect(0,0,768,432)
    c.strokeStyle='#95b4a8';c.lineWidth=2;c.strokeRect(28,28,712,376)
    c.fillStyle='#ceea76';c.font='700 18px monospace';c.fillText('HDMI 01 / GAME INPUT',54,71)
    c.fillStyle='#f1ecdc';c.font='italic 700 62px Georgia';c.fillText('Ready to play.',52,204)
    c.fillStyle='#becdce';c.font='700 18px monospace';c.fillText('NO GAME LOADED',55,259)
    c.fillStyle='#ceea76';c.fillRect(55,328,10,10)
    c.fillStyle='#becdce';c.font='16px monospace';c.fillText('CONSOLE ON',82,338)
    return
  }
    const g=c.createLinearGradient(40,0,744,432)
    g.addColorStop(0,'#1d2539');g.addColorStop(.54,'#121824');g.addColorStop(1,'#020913')
    c.fillStyle=g;c.fillRect(0,0,768,432)
    c.strokeStyle='#ccd9f62b';c.lineWidth=1
    for(let y=43;y<417;y+=37){c.beginPath();c.moveTo(26,y);c.lineTo(742,y);c.stroke()}
    for(let x=26;x<743;x+=42){c.beginPath();c.moveTo(x,43);c.lineTo(x,417);c.stroke()}
    c.save()
    c.translate(583,229);c.rotate(-.27)
    for(let i=0;i<11;i++){
      c.lineWidth=i%3===0?4:1
      c.strokeStyle=i%3===0?'#f6a8c7':'#b994c7'
      c.beginPath();c.ellipse(0,0,132-i*7,63-i*3,0,0,Math.PI*2);c.stroke()
    }
    c.fillStyle='#dcef8a';c.beginPath();c.arc(108,-38,6,0,Math.PI*2);c.fill();c.restore()
    c.fillStyle='#dcef8a';c.fillRect(28,25,10,10)
    c.fillStyle='#eee8da';c.font='700 16px monospace';c.fillText('MURY / DESK ARCHIVE',50,35)
    c.fillStyle='#dcef8a';c.textAlign='right';c.fillText('STUDIO CHANNEL 01',740,35);c.textAlign='left'
    c.fillStyle='#eee8da';c.font='italic 700 83px Georgia'
    c.fillText('After',48,186);c.fillText('Hours.',50,266)
    c.fillStyle='#dcef8a';c.font='700 17px monospace';c.fillText('ROOM STUDY / 01',53,307)
    c.fillStyle='#c1ccdf';c.font='15px monospace';c.fillText('DESIGN · OBJECTS · ATMOSPHERE',53,334)
    c.fillStyle='#0f1520';c.fillRect(25,366,718,51)
    c.fillStyle='#eee8da';c.font='700 15px monospace';c.fillText('ARCHIVE DISPLAY',49,398)
    c.fillStyle='#a2b1ca';c.textAlign='right';c.fillText('EDITORIAL STILL',717,398)
}


function idleScreen(){return paint(768,432,c=>drawTv(c,false))}

export function selectTvInput(screen:T.Object3D,game:boolean){
  if(!(screen instanceof T.Mesh)||!(screen.material instanceof T.MeshBasicMaterial))return
  const map=screen.material.map
  const context=(map?.image as HTMLCanvasElement|undefined)?.getContext('2d')
  if(!context||!map)return
  drawTv(context,game)
  map.needsUpdate=true
  screen.userData.input=game?'game-ready':'archive-channel'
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
  screen.userData.input='archive-channel'
  screen.userData.extent=[width,height]
  screen.userData.normal=[0,0,1]
  const glass=new T.MeshPhysicalMaterial({color:'#212b40',roughness:.19,clearcoat:.46,clearcoatRoughness:.25,transparent:true,opacity:.075,depthWrite:false})
  k.mesh(tv,new T.PlaneGeometry(width,height),[0,0,.0158],glass,'lit').name='media_tv_reflective_glass'

  const console=group(root,'media_console_replaceable',[-.455,-.397,.099])
  consoleDevice(k,console)
  const controllerA=group(root,MEDIA_CONTROLLER_MOUNTS[0],[.080,-.3268,.137])
  const controllerB=group(root,MEDIA_CONTROLLER_MOUNTS[1],[.313,-.3268,.137])
  controllerA.rotation.set(-.23,-.06,0)
  controllerB.rotation.set(-.23,.10,0)
  controller(k,controllerA);controller(k,controllerB)
  for(const node of [controllerA,controllerB])node.children.forEach(mesh=>{mesh.userData.proxyVisual=true})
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
