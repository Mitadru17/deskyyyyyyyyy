import * as T from 'three'
import { createKit, group, black,dark,trim,ink,pink,cyan,type Vec,type Kit } from './kit'
import { lookup,type Id,type Mode } from './catalog'
import { dust, paint, poster, slate } from './textures'
import { addProps, keys } from './props'
import { addWasteBin } from './litter'
import { addDrape } from './scene/curtain'

function foliage(k:Kit,parent:T.Group,leaves:[Vec,Vec,number][],potColor:string,potR:number,potH:number,leafColor:string){
  k.cyl(parent,[0,potH/2,0],potR,potH,potColor,18).userData.roomExtent=true
  for(const [pos,scale,rz] of leaves){
    const m=k.oval(parent,pos,scale,leafColor)
    m.rotation.z=rz
    m.userData.roomExtent=true
  }
}

function room(k:Kit) {
  const {root,box,haze,cord,object,graphic,cyl}=k
  const env=group(root,'obj_environment',[0,0,0])
  const wall=group(env,'wall',[0,0,-.478])
  const wallMat=new T.MeshStandardMaterial({color:'#474758',roughness:.92,metalness:.02})
  // Split main back wall around balcony cut (left x<-0.86) and right window aperture (x=1.48..1.96, y=0.06..0.88)
  box(wall,[.31,.42,-.024],[2.34,3,.048],wallMat) // center wall x = -0.86 .. +1.48
  box(wall,[2.82,.42,-.024],[1.72,3,.048],wallMat) // far right x >= 1.96
  box(wall,[1.72,-.41,-.024],[.48,.94,.048],wallMat) // below window y < 0.06
  box(wall,[1.72,1.40,-.024],[.48,1.04,.048],wallMat) // above window y > 0.88
  box(wall,[-2.35,.42,-.024],[2.24,3,.048],wallMat) // far left beyond balcony slice
  box(wall,[-1.06,1.40,-.024],[.48,1.04,.048],wallMat) // lintel above left balcony reveal y > 0.88

  // Floor plane below desk
  const floorMat=new T.MeshStandardMaterial({color:'#1d1c27',roughness:.9,metalness:.02})
  box(env,[.2,-.76,0],[7.2,.04,3.4],floorMat).userData.roomExtent=true

  const wash=haze(wall,[.07,.38,.002],1.81,1.5,'#273cff',.77)
  haze(wall,[.85,.33,.003],1.2,1.43,'#ff885a',.32)

  // Left Balcony glimpse (x = -1.18 .. -0.86 behind left_curtain; non-interactive props)
  const balc=group(wall,'balcony_exterior',[-1.02,.45,-.24])
  balc.userData.decoration=true
  const balcSky=graphic(balc,[0,.15,-.18],.72,1.3,paint(256,384,c=>{
    const g=c.createLinearGradient(0,0,0,384)
    g.addColorStop(0,'#24355e');g.addColorStop(.65,'#475a82');g.addColorStop(1,'#847892')
    c.fillStyle=g;c.fillRect(0,0,256,384)
    c.fillStyle='#1d2438';c.fillRect(10,210,70,174);c.fillRect(110,235,62,149);c.fillRect(185,195,60,189)
    c.fillStyle='#ffe29c';for(let i=0;i<14;i++)c.fillRect(24+(i*37)%200,230+(i*29)%110,7,10)
  }))
  balcSky.userData.roomExtent=true
  const balMetal=new T.MeshStandardMaterial({ color:'#4b515b', roughness:.55, metalness:.33 })
  const stucco=new T.MeshStandardMaterial({ color:'#77716b', roughness:.93 })
  const granite=new T.MeshStandardMaterial({ color:'#514b49', roughness:.83 })
  const redOxide=new T.MeshStandardMaterial({ color:'#765b50', roughness:.90 })
  const ashGlaze=new T.MeshStandardMaterial({ color:'#777886', roughness:.31, metalness:.12 })
  // A recessed opening with a real threshold and a deeper cantilevered slab.
  box(balc,[-.184,.011,.14],[.062,.84,.21],stucco,.003).userData.roomExtent=true
  box(balc,[.151,.011,.14],[.018,.84,.21],stucco,.003).userData.roomExtent=true
  box(balc,[-.012,.398,.107],[.35,.054,.32],stucco,.003).userData.roomExtent=true
  box(balc,[-.010,-.324,.17],[.342,.031,.145],granite,.003).userData.roomExtent=true
  box(balc,[-.014,-.355,.036],[.410,.048,.34],stucco,.003).userData.roomExtent=true
  box(balc,[-.014,-.324,.017],[.380,.02,.284],granite,.002)
  for(let row=0;row<2;row++) for(let col=0;col<3;col++){
    box(balc,[-.014+(col-1)*.125,-.310,-.054+row*.135],[.122,.011,.132],redOxide)
  }
  // Steel railing mounts to the outer edge of the slab rather than blocking the doorway.
  const railZ=-.102
  box(balc,[0,.004,railZ],[.408,.022,.024],balMetal,.003).userData.roomExtent=true
  box(balc,[0,-.263,railZ],[.40,.011,.013],balMetal,.002)
  for(const rx of [-.19,-.144,-.096,-.048,0,.048,.096,.144,.19]){
    const end=Math.abs(rx)>.18
    box(balc,[rx,-.152,railZ],[end?.016:.006,.30,end?.018:.009],balMetal,.001).userData.roomExtent=true
    if(end)box(balc,[rx,-.299,railZ],[.027,.007,.030],balMetal,.002)
  }
  // Non-interactive pedestal table, ceramic ashtray and closed pack.
  cyl(balc,[.04,-.178,.081],.079,.014,'#5f4640',32).userData.roomExtent=true
  cyl(balc,[.04,-.241,.081],.009,.125,'#414958',16).userData.roomExtent=true
  cyl(balc,[.04,-.300,.081],.055,.010,'#414958',24)
  cyl(balc,[.015,-.166,.098],.018,.006,'#777886',24).userData.roomExtent=true
  const rim=new T.Mesh(new T.TorusGeometry(.015,.0024,8,28),ashGlaze)
  rim.rotation.x=-Math.PI/2;rim.position.set(.015,-.162,.098)
  rim.userData.decoration=true;balc.add(rim)
  const pack=box(balc,[.075,-.167,.082],[.026,.008,.017],'#cbc4b6',.001)
  pack.rotation.y=-.21;pack.userData.roomExtent=true
  box(balc,[.078,-.1625,.083],[.009,.001,.015],'#815151',.0002).rotation.y=-.21

  // Left curtain (toggles balcony reveal + title sync)
  const leftCurtain=object('left_curtain',wall,[-.98,.47,.054],[0,.02,.025])
  const curtA=new T.MeshStandardMaterial({color:'#1f1e34',roughness:.88,metalness:.01})
  const curtB=new T.MeshStandardMaterial({color:'#29263c',roughness:.88,metalness:.01})
  const leftPanels=group(leftCurtain,'left_curtain_panels',[-.04,0,0])
  leftPanels.userData.excludeFit=true
  const shapeLeft=addDrape(leftPanels,.35,.84,6)
  shapeLeft(0)
  box(leftCurtain,[-.085,.43,-.004],[.46,.009,.013],ink) // fixed track rod defines constant fit envelope

  // Far-left decorative drape extending left of balcony reveal
  for(let i=0;i<8;i++){
    const ext=box(wall,[-1.24-i*.055,.52,.022],[.065,2.2,.052],i%2?curtA:curtB,.018)
    ext.userData.decoration=true
    ext.userData.roomExtent=true
  }

  // Right window & exterior Bengaluru vista (x = 1.48 .. 1.96, y = 0.06 .. 0.88)
  const win=group(wall,'right_window',[1.72,.47,0])
  box(win,[0,-.41,.02],[.50,.032,.11],'#262433',.004) // sill
  box(win,[0,.41,.01],[.50,.028,.07],ink) // header
  box(win,[-.24,0,.01],[.028,.84,.07],ink) // left jamb
  box(win,[.24,0,.01],[.028,.84,.07],ink) // right jamb
  box(win,[0,0,.008],[.016,.80,.025],ink) // center mullion
  box(win,[0,.14,.008],[.46,.016,.025],ink) // transom
  // Window exterior vista (distinct Bengaluru residential trees & distant skyline)
  const winSky=graphic(win,[0,0,-.19],.70,1.0,paint(320,420,c=>{
    const g=c.createLinearGradient(0,0,0,420)
    g.addColorStop(0,'#1e315c');g.addColorStop(.55,'#355387');g.addColorStop(1,'#7686a6')
    c.fillStyle=g;c.fillRect(0,0,320,420)
    c.fillStyle='#243145';c.fillRect(10,250,80,170);c.fillRect(130,225,95,195);c.fillRect(245,260,75,160)
    c.fillStyle='#193529';c.beginPath();c.arc(65,335,52,0,Math.PI*2);c.arc(175,345,48,0,Math.PI*2);c.arc(265,338,44,0,Math.PI*2);c.fill()
    c.fillStyle='#ffdf94';for(let i=0;i<18;i++)c.fillRect(22+(i*41)%270,255+(i*23)%110,8,9)
  }))
  winSky.userData.decoration=true
  winSky.userData.roomExtent=true

  // Sill flowerpot on window sill (decorative gentle plant)
  const sillPot=group(win,'sill_flower',[.11,-.39,.035])
  sillPot.userData.decoration=true
  sillPot.userData.ownModel=true
  foliage(k,sillPot,[[[0,.075,0],[.036,.042,.036],0],[[-.02,.085,.01],[.024,.024,.024],-.25],[[.018,.092,-.008],[.022,.022,.022],.25]],'#b86952',.032,.052,'#2f7a49')
  sillPot.traverse(c=>{if(c!==sillPot)c.userData.proxyVisual=true})

  // Right curtains (independent animated curtain panels)
  // The hardware is room-side of the sill and pot for the full travel.
  const rightCurtain=object('right_curtain',wall,[1.72,.47,.13],[.17,.03,.02])
  const rcLeft=group(rightCurtain,'right_curtain_left',[-.12,0,0])
  const rcRight=group(rightCurtain,'right_curtain_right',[.12,0,0])
  rcLeft.userData.excludeFit=true
  rcRight.userData.excludeFit=true
  const shapeRightLeft=addDrape(rcLeft,.244,.82,5)
  const shapeRightRight=addDrape(rcRight,.244,.82,5)
  shapeRightLeft(0);shapeRightRight(0)
  box(rightCurtain,[0,.421,-.005],[.61,.009,.013],ink) // fixed track rod defines constant fit envelope

  // Two upper-right floating wall shelves (V3-02)
  const shelves=object('shelves',wall,[1.02,.56,.095],[0,-.115,.09])
  const shelfMat=new T.MeshStandardMaterial({color:'#23222d',roughness:.72,metalness:.08})
  const shelfUpper=group(shelves,'shelf_upper',[0,.185,0])
  const shelfLower=group(shelves,'shelf_lower',[0,-.115,0])
  box(shelfUpper,[0,0,0],[.64,.024,.19],shelfMat,.004).userData.proxyVisual=true
  box(shelfLower,[0,0,0],[.64,.024,.19],shelfMat,.004).userData.proxyVisual=true
  // Shelf brackets
  for(const x of [-.22,.22]){
    box(shelfUpper,[x,-.022,-.072],[.022,.022,.045],black).userData.proxyVisual=true
    box(shelfLower,[x,-.022,-.072],[.022,.022,.045],black).userData.proxyVisual=true
  }
  // Small potted plants on shelves (decorative)
  const plantU=group(shelfUpper,'shelf_plant_upper',[.235,.012,-.01])
  plantU.userData.decoration=true
  plantU.userData.ownModel=true
  foliage(k,plantU,[[[0,.075,0],[.06,.055,.06],0],[[-.028,.065,.01],[.04,.04,.04],-.4]],'#d8d2c6',.03,.05,'#2e7046')
  plantU.traverse(c=>{if(c!==plantU)c.userData.proxyVisual=true})
  const plantL=group(shelfLower,'shelf_plant_lower',[.255,.012,.01])
  plantL.userData.decoration=true
  plantL.userData.ownModel=true
  foliage(k,plantL,[[[0,.065,0],[.055,.045,.055],0],[[.03,.025,.03],[.035,.045,.035],.5]],'#c9c1b2',.028,.046,'#388254')
  plantL.traverse(c=>{if(c!==plantL)c.userData.proxyVisual=true})

  // Slim black floor lamp + large indoor plant in right wing
  const lamp=object('floor_lamp',env,[1.46,0,-.26],[0,.54,.08])
  const lampPole=cyl(lamp,[0,-.09,0],.014,1.32,black,14)
  lampPole.userData.roomExtent=true
  lampPole.userData.proxyVisual=true
  const lampBase=cyl(lamp,[0,-.75,0],.14,.022,black,24)
  lampBase.userData.roomExtent=true
  lampBase.userData.proxyVisual=true
  const shadeMat=new T.MeshStandardMaterial({color:'#dfd4c0',roughness:.85,emissive:'#ffb86b',emissiveIntensity:0.15})
  const shade=cyl(lamp,[0,.58,0],.105,.17,shadeMat as unknown as string,24)
  shade.name='lamp_shade'
  shade.material=shadeMat
  shade.userData.proxyVisual=true
  const lampLight=new T.PointLight('#ffbf78',0,1.9,1.8)
  lampLight.position.set(1.46,.52,-.22)
  root.add(lampLight)
  const winSpill=new T.PointLight('#7fa4ff',.38,1.6,1.8)
  winSpill.position.set(1.72,.50,-.24)
  root.add(winSpill)

  const bigPlant=group(env,'floor_plant',[1.64,-.76,-.22])
  bigPlant.userData.decoration=true
  foliage(k,bigPlant,[
    [[0,.62,0],[.22,.16,.18],.2],
    [[-.11,.74,.03],[.18,.13,.15],-.45],
    [[.10,.70,-.02],[.17,.14,.14],.45],
    [[0,.82,-.04],[.16,.12,.16],.1],
  ],'#2d303d',.11,.24,'#255c3c')
  bigPlant.traverse(c=>{if(c!==bigPlant)c.userData.proxyVisual=true})
  const wasteBin=addWasteBin(k,env)

  // Desk (slightly widened 1.94 -> 2.14m so water bottle beside Monster & tablet right fit with breathing room)
  const desk=group(env,'desk',[0,0,0])
  const deskMat=new T.MeshStandardMaterial({color:'#362d36',roughness:.52,metalness:.08})
  box(desk,[0,-.035,-.009],[2.14,.07,.906],deskMat,.009)
  box(desk,[0,-.019,.444],[2.11,.003,.001],'#77605a')
  for(const x of [-.95,.95]) box(desk,[x,-.415,0],[.055,.69,.67],black,.006).userData.roomExtent=true
  const mat=group(desk,'mat',[0,.004,0])
  const padMat=new T.MeshStandardMaterial({color:'#1d2030',roughness:.90,metalness:.02})
  box(mat,[0,-.002,.063],[1.98,.004,.69],padMat,.002)
  box(mat,[0,0,.401],[1.96,.0004,.0014],trim)
  const bounce=haze(mat,[.03,.00015,-.08],1.58,.55,'#143bdd',.35,true)
  cord(desk,[[.053,.24,-.28],[.008,.083,-.31],[.24,.008,-.303],[.53,.008,-.36],[.734,.006,-.444],[.84,-.29,-.456]],.003,ink)
  cord(desk,[[-.218,.016,-.151],[-.146,.009,-.173],[-.076,.008,-.226],[-.092,.008,-.44],[-.1,-.13,-.457]],.003,ink)
  const prints: [Id,number,number,number,number][]=[
    ['poster_01',-.489,.538,.131,.077],['poster_02',-.301,.58,.158,-.041],
    ['poster_03',.60,.525,.15,.059]]
  prints.forEach(([id,x,y,w,tilt],index)=>{
    const frame=object(id,wall,[x,y,.01],[0,0,.01])
    frame.rotation.z=tilt
    box(frame,[0,0,-.002],[w+.011,w*1.3+.011,.016],ink)
    graphic(frame,[0,0,.0062],w,w*1.3,poster(index+1))
    box(frame,[0,w*.65,.007],[.067,.019,.001],'#c3b294').rotation.z=.08
  })
  const hemi=new T.HemisphereLight('#dfe3ff','#9091c2',1.5)
  root.add(hemi)
  const key=new T.DirectionalLight('#fff0dc',2.25)
  key.position.set(-.72,1.9,1.1)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-1.35,right:1.35,top:1.35,bottom:-1.35,near:.2,far:4.2})
  key.shadow.mapSize.set(1536,1536)
  key.shadow.normalBias=.0016
  key.shadow.bias=-.00015
  root.add(key,key.target)
  const light=(color:string,w:number,pos:Vec,range:number)=>{
    const source=new T.PointLight(color,w,range,1.8)
    source.position.set(...pos)
    root.add(source)
    return source
  }
  const stack=light('#395bff',.77,[.06,.44,-.135],1.4)
  const notebook=light('#435fff',.24,[-.44,.33,-.033],.81)
  light('#ff8d66',.6,[.93,.5,.12],1.18)
  return {
    wall,desk,mat,shelfUpper,shelfLower,leftPanels,rcLeft,rcRight,shapeLeft,shapeRightLeft,shapeRightRight,shadeMat,lampLight,
    win,winSky,balc,balcSky,sillPot,plantU,plantL,bigPlant,wasteBin,
    light:{key,hemi,wash,bounce,stack,notebook,lampLight,winSpill},
  }
}

function workstations(k:Kit,env:ReturnType<typeof room>) {
  const {object,box,graphic,contact,cyl}=k
  const {wall,desk,mat}=env

  function display(id:'monitor'|'upper_monitor'|'laptop'|'tablet',body:T.Group,w:number,h:number,thick:number){
    const panel=group(body,'panel',[0,0,0])
    const border=id==='tablet'?.009:.008
    const bezel=box(panel,[0,0,-thick/2],[w+2*border,h+2*border,thick],ink,.005)
    bezel.userData.proxyVisual=true
    const glass=box(panel,[0,0,.00025],[w,h,.0005],'#151926')
    glass.name='off_glass'
    const screen=graphic(panel,[0,0,.00065],w,h,slate(lookup(id).info!,w/h,Number(lookup(id).number)))
    screen.geometry = new T.PlaneGeometry(w,h)
    screen.scale.set(1,1,1)
    screen.name='screen_surface'
    screen.userData={extent:[w,h],normal:[0,0,1],uv:'bottom left',corners:[[-w/2,h/2,0],[w/2,h/2,0],[w/2,-h/2,0],[-w/2,-h/2,0]]}
    k.previews.push(screen)
    if(id!=='tablet'){
      const layer=object(('dust_'+id) as Id,panel,[0,0,.001],[w*.25,h*.16,.0002])
      graphic(layer,[0,0,0],w,h,dust(),true).name='dust_mask'
      k.masks.push(layer)
    }
    box(panel,[w*.46,-h/2-.004,0],[.006,.0015,.001],cyan,0,'lit')
  }
  function power(id:'switch_room'|'switch_laptop'|'switch_monitors',parent:T.Group,pos:Vec,tilt:number,r:number){
    const p=object(id,parent,pos,[0,0,.007])
    p.rotation.x=tilt
    const plate=cyl(p,[0,0,.003],r,.006,trim)
    plate.rotation.x=Math.PI/2
    const face=paint(96,96,c=>{
      c.fillStyle='#080912';c.beginPath();c.arc(48,48,47,0,2*Math.PI);c.fill()
      c.strokeStyle='#edff48';c.lineWidth=7;c.lineCap='round'
      c.beginPath();c.arc(48,50,27,-Math.PI*.29,Math.PI*1.29);c.stroke()
      c.beginPath();c.moveTo(48,14);c.lineTo(48,46);c.stroke()
    })
    graphic(p,[0,0,.0063],2*r,2*r,face,true).name=id
  }
  box(wall,[-.786,.303,.009],[.082,.116,.018],'#e9e1cf',.006)
  power('switch_room',wall,[-.786,.303,.018],0,.029)
  const mount=group(desk,'dual_mount',[.16,0,-.386])
  const markProxy=(m:T.Object3D)=>{m.userData.proxyVisual=true;return m}
  markProxy(box(mount,[0,.012,0],[.129,.024,.113],black,.004))
  markProxy(box(mount,[0,.35,0],[.039,.674,.037],black,.004))
  for(const y of [.343,.677]) markProxy(box(mount,[0,y,.063],[.038,.034,.094],dark,.004))
  const top=group(mount,'upper',[0,.677,.11])
  const upper=object('upper_monitor',top,[0,0,.022],[0,0,.002])
  upper.rotation.x=.044
  display('upper_monitor',upper,.644,.276,.022)
  const main=object('monitor',desk,[.16,.343,-.254],[0,0,.002])
  display('monitor',main,.57,.321,.022)
  const bank=group(mat,'bank_base',[.16,0,-.14])
  box(bank,[0,.019,0],[.109,.038,.06],black,.007)
  power('switch_monitors',bank,[0,.038,0],-Math.PI/2,.019)
  const lap=object('laptop',mat,[-.415,0,-.028],[0,.171,-.165])
  lap.rotation.y=.116
  markProxy(box(lap,[0,.01,0],[.444,.02,.288],dark,.008))
  markProxy(box(lap,[-.027,.0205,.088],[.129,.001,.072],trim,.003))
  markProxy(box(lap,[.177,.021,.109],[.028,.002,.022],'#889f6b'))
  markProxy(box(lap,[.21,.021,.109],[.021,.002,.022],'#d75443'))
  markProxy(box(lap,[0,.026,-.132],[.297,.016,.022],black,.003))
  keys(k,lap,true)
  const lid=group(lap,'hinge',[0,.17,-.165])
  lid.rotation.x=-.177
  display('laptop',lid,.426,.266,.013)
  power('switch_laptop',lap,[.178,.02,-.103],-Math.PI/2,.015)

  // V3-08: Tablet relocated to freed right desk region
  const stand=group(mat,'tablet_stand',[.555,0,.175])
  stand.rotation.y=-.21
  markProxy(box(stand,[0,.006,0],[.162,.012,.112],trim,.005))
  markProxy(box(stand,[0,.048,-.04],[.049,.077,.013],trim,.003))
  const seat=group(stand,'seat',[0,.012,.021])
  const tab=object('tablet',seat,[0,.07815,0],[0,0,.001])
  tab.rotation.x=-.31
  display('tablet',tab,.23,.141,.011)
  markProxy(box(stand,[0,.073,-.012],[.045,.016,.044],trim,.003))
  markProxy(box(stand,[0,.016,.052],[.155,.011,.014],black,.004))
  contact(mat,.555,.175,.35,.23)
  contact(mat,-.415,-.028,.645,.437)
}

export function createScene(){
  const kit=createKit()
  const env=room(kit)
  workstations(kit,env)
  addProps(kit,env)
  function mode(value:Mode){
    for(const o of [...kit.masks,...kit.setup])o.visible=value==='setup'
    for(const p of kit.previews)p.visible=value==='studio'
  }
  mode('studio')
  kit.root.updateMatrixWorld(true)
  return {...kit,mode,light:env.light,roomNodes:env}
}
export type Desk=ReturnType<typeof createScene>
