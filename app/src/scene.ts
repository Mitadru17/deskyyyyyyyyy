import * as T from 'three'
import { createKit, group, black,dark,trim,ink,pink,cyan,type Vec,type Kit } from './kit'
import { lookup,type Id,type Mode } from './catalog'
import { dust, paint, poster, slate, randomSequence } from './textures'
import { addProps, keys } from './props'
import { addGamingChair } from './chair'
import { addLounge } from './lounge'
import { addMinibar } from './scene/minibar'
import { addMediaSetup } from './scene/mediaSetup'
import { addEditorialWall } from './scene/editorialWall'
import { addWasteBin } from './litter'
import { addDrape } from './scene/curtain'
import { addPlant } from './scene/plants'
import { addWindowDaylight } from './scene/windowDaylight'

function room(k:Kit) {
  const {root,box,haze,cord,object,graphic,cyl}=k
  const env=group(root,'obj_environment',[0,0,0])
  const wall=group(env,'wall',[0,0,-.478])
  const wallMat=new T.MeshStandardMaterial({color:'#474758',roughness:.92,metalness:.02})
  // Split main back wall around balcony cut (left x<-0.86) and right window aperture (x=1.48..1.96, y=0.16..0.98)
  box(wall,[.31,.42,-.024],[2.34,3,.048],wallMat) // center wall x = -0.86 .. +1.48
  box(wall,[2.82,.42,-.024],[1.72,3,.048],wallMat) // far right x >= 1.96
  box(wall,[1.72,-.36,-.024],[.48,1.04,.048],wallMat) // below window y < 0.16
  box(wall,[1.72,1.45,-.024],[.48,.94,.048],wallMat) // above window y > 0.98
  box(wall,[-2.35,.42,-.024],[2.24,3,.048],wallMat) // far left beyond balcony slice
  box(wall,[-1.06,1.40,-.024],[.48,1.04,.048],wallMat) // lintel above left balcony reveal y > 0.88

  // A continuous interior floor; no floating slab edge within the usable camera range.
  const floorMap=paint(512,512,c=>{
    const rand=randomSequence(491)
    for(let row=0;row<5;row++){
      const y=row*102.4, warmth=Math.floor(rand()*8)
      c.fillStyle=`rgb(${49+warmth},${43+warmth},${46+warmth})`;c.fillRect(0,y,512,103)
      for(let j=0;j<64;j++){
        const gy=y+rand()*102
        c.strokeStyle=j%3?'rgba(165,134,126,.047)':'rgba(18,14,19,.085)'
        c.lineWidth=j%7===0?1.3:.55
        c.beginPath();c.moveTo(0,gy);c.bezierCurveTo(130,gy+(rand()-.5)*13,390,gy+(rand()-.5)*12,512,gy);c.stroke()
      }
      c.fillStyle='#28232a';c.fillRect(0,y,512,1.5)
      const seam=32+Math.floor(rand()*448)
      c.fillRect(seam,y,1.5,102)
      c.fillStyle='rgba(180,155,140,.12)';c.fillRect(seam+1.5,y+2,.7,98)
    }
  })
  floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping
  floorMap.repeat.set(13,17)
  const floorMat=new T.MeshStandardMaterial({map:floorMap,roughness:.82})
  const continuousFloor=k.mesh(env,new T.PlaneGeometry(26,15),[.20,-.74,7.022],floorMat)
  continuousFloor.name="continuous_interior_floor"
  continuousFloor.rotation.x=-Math.PI/2
  continuousFloor.castShadow=false
  continuousFloor.userData.roomExtent=true

  const skirt=new T.MeshStandardMaterial({color:'#36313a',roughness:.73})
  for(const [a,b] of [[-3.47,-1.23],[-.86,3.68]]){
    box(wall,[(a+b)/2,-.712,.012],[b-a,.056,.024],skirt,.003).userData.roomExtent=true
  }
  for(const x of [-3.47,3.68]){
    box(env,[x,1.02,5.5],[.11,3.52,12],wallMat).userData.roomExtent=true
    box(env,[x+(x<0?.064:-.064),-.712,5.5],[.018,.056,12],skirt,.002).userData.roomExtent=true
  }

  // One restrained acoustic textile panel balances the right side without adding another control.
  box(wall,[2.37,.32,.029],[.37,.81,.043],'#292834',.012).userData.roomExtent=true
  box(wall,[2.37,.32,.054],[.331,.771,.011],'#42404a',.006).userData.roomExtent=true
  for(let i=0;i<6;i++){
    box(wall,[2.23+i*.056,.32,.061],[.004,.752,.004],'#35343f',.001).userData.roomExtent=true
  }
  const gamingChair=addGamingChair(k,env)
  addEditorialWall(wall)
  addLounge(k,env)
  addMinibar(k,env)
  addMediaSetup(k,env)

  const wash=haze(wall,[.07,.38,.002],1.81,1.5,'#273cff',.77)
  haze(wall,[.85,.33,.003],1.2,1.43,'#ff885a',.32)

  // Left Balcony glimpse (x = -1.18 .. -0.86 behind left_curtain; non-interactive props)
  const balc=group(wall,'balcony_exterior',[-1.02,.45,-.24])
  balc.userData.decoration=true
  // Rake the exterior returns in plan so the seated view follows the opening,
  // not the inside face of a straight, deep jamb. Keep the doorway edge fixed.
  const balconyRake=.68
  balc.matrixAutoUpdate=false
  balc.matrix.set(
    1,0,balconyRake,balc.position.x-balconyRake*.24,
    0,1,0,balc.position.y,
    0,0,1,balc.position.z,
    0,0,0,1,
  )
  const balcSky=graphic(balc,[0,.15,-.67],1.42,1.6,paint(256,384,c=>{
    const g=c.createLinearGradient(0,0,0,384)
    g.addColorStop(0,'#24355e');g.addColorStop(.65,'#475a82');g.addColorStop(1,'#847892')
    c.fillStyle=g;c.fillRect(0,0,256,384)
    c.fillStyle='#1d2438';c.fillRect(10,210,70,174);c.fillRect(110,235,62,149);c.fillRect(185,195,60,189)
    c.fillStyle='#ffe29c';for(let i=0;i<14;i++)c.fillRect(24+(i*37)%200,230+(i*29)%110,7,10)
  }))
  balcSky.userData.roomExtent=true
  const balMetal=new T.MeshStandardMaterial({ color:'#45474b', roughness:.60, metalness:.28 })
  const stucco=new T.MeshStandardMaterial({ color:'#b3a99b', roughness:.89 })
  const stone=new T.MeshStandardMaterial({ color:'#635a50', roughness:.82 })
  const teak=new T.MeshStandardMaterial({ color:'#866247', roughness:.67 })
  const ashGlaze=new T.MeshStandardMaterial({ color:'#777886', roughness:.31, metalness:.12 })
  // House of Voids-inspired deep verandah: masonry reveal, shaded soffit, stone slab.
  const ext=(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,r=0)=>{
    const mesh=box(balc,[x,y,z],[w,h,d],mat,r);mesh.userData.roomExtent=true;return mesh
  }
  ext(-.177,.018,-.115,.058,.79,.70,stucco,.003)
  ext(.169,.018,.13,.043,.79,.22,stucco,.003)
  ext(-.014,.449,-.10,.396,.058,.69,stucco,.003)
  ext(-.026,.413,-.13,.34,.013,.61,teak)
  for(let n=0;n<8;n++)ext(-.178+n*.043,.406,-.13,.0014,.002,.61,stone)
  ext(-.012,-.322,.168,.335,.026,.135,stone,.002)
  ext(-.019,-.350,-.09,.413,.056,.65,stucco,.003)
  ext(-.019,-.310,-.09,.384,.022,.62,stone,.002)
  for(let n=0;n<4;n++)ext(-.019,-.298,.14-n*.147,.381,.001,.002,teak)
  ext(-.019,-.297,-.415,.40,.017,.021,stone,.002)
  // Railing at the far edge, with a low rendered upstand so it reads as a real balcony.
  const railZ=-.389
  ext(-.011,-.260,railZ,.392,.086,.046,stucco,.004)
  ext(-.011,-.212,railZ,.396,.013,.055,stone,.002)
  ext(-.011,.045,railZ,.392,.017,.023,balMetal,.002)
  for(const x of [-.188,-.144,-.10,-.056,-.012,.032,.076,.12,.164]){
    const thick=Math.abs(x+.012)>.172?.010:.0055
    ext(x,-.084,railZ,thick,.250,thick,balMetal)
  }
  // Slim side louvres at the far end preserve a framed view rather than enclosing it.
  for(let i=0;i<4;i++){
    ext(.165,.114,-.30+i*.041,.015,.31,.020,teak,.002)
  }
  // Non-interactive pedestal table, ceramic ashtray and closed pack.
  cyl(balc,[.065,-.173,-.102],.079,.014,'#5f4640',32).userData.roomExtent=true
  cyl(balc,[.065,-.236,-.102],.009,.125,'#414958',16).userData.roomExtent=true
  cyl(balc,[.065,-.295,-.102],.055,.010,'#414958',24)
  cyl(balc,[.035,-.161,-.082],.018,.006,'#777886',24).userData.roomExtent=true
  const rim=new T.Mesh(new T.TorusGeometry(.015,.0024,8,28),ashGlaze)
  rim.rotation.x=-Math.PI/2;rim.position.set(.035,-.157,-.082)
  rim.userData.decoration=true;balc.add(rim)
  const pack=box(balc,[.100,-.162,-.098],[.026,.008,.017],'#cbc4b6',.001)
  pack.rotation.y=-.21;pack.userData.roomExtent=true
  box(balc,[.103,-.1575,-.097],[.009,.001,.015],'#815151',.0002).rotation.y=-.21

  // This legacy target ID is kept for stored settings and keyboard shortcuts.
  const leftCurtain=object('left_curtain',wall,[-.98,.47,.044],[0,.02,.030])
  leftCurtain.name='obj_left_curtain'
  const leftPanels=group(leftCurtain,'balcony_sliding_door',[-.04,0,0])
  leftPanels.userData.excludeFit=true
  const doorOak=new T.MeshStandardMaterial({
    color:'#7f5743',roughness:.77,metalness:0,
    map:paint(96,256,ctx=>{
      ctx.fillStyle='#e2cabc';ctx.fillRect(0,0,96,256)
      for(let i=0;i<83;i++){
        const x=(i*37)%96
        ctx.strokeStyle=i%5?'rgba(69,37,25,.08)':'rgba(56,32,22,.21)'
        ctx.lineWidth=i%4===0?1.4:.55
        ctx.beginPath();ctx.moveTo(x,0)
        ctx.bezierCurveTo(x+Math.sin(i)*3,83,x+Math.cos(i)*4,174,x,256);ctx.stroke()
      }
    }),
  })
  const darkDoor='#432c24', rail='#34363a'
  box(leftPanels,[0,0,0],[.374,.814,.026],doorOak,.003).name='solid opaque timber door'
  for(const x of [-.166,.166])box(leftPanels,[x,0,.014],[.036,.804,.008],darkDoor,.002)
  for(const y of [-.383,.382])box(leftPanels,[0,y,.014],[.333,.036,.008],darkDoor,.002)
  for(const y of [-.266,.009,.283])box(leftPanels,[0,y,.014],[.293,.004,.003],darkDoor)
  box(leftPanels,[.117,-.015,.019],[.027,.098,.008],darkDoor,.003)
  box(leftPanels,[.120,-.015,.025],[.012,.083,.012],rail,.003).name='recessed door pull'
  box(leftCurtain,[-.225,.426,-.003],[.80,.016,.028],rail,.002).name='fixed sliding door rail'
  const bottomGuide=box(leftCurtain,[-.205,-.413,-.005],[.72,.008,.016],rail,.001)
  bottomGuide.userData.excludeFit=true
  for(const x of [-.58,-.25,.14])box(leftCurtain,[x,.425,.013],[.019,.022,.008],rail,.002)
  for(const x of [-.113,.113])box(leftPanels,[x,.411,0],[.017,.023,.011],rail,.002)
  function shapeLeft(open:number){
    leftPanels.position.x=T.MathUtils.lerp(-.04,-.435,open)
    leftPanels.scale.x=1
  }
  shapeLeft(0)

  // Right window & exterior Bengaluru vista (x = 1.48 .. 1.96, y = 0.06 .. 0.88)
  const win=group(wall,'right_window',[1.72,.57,0])
  const daylight=addWindowDaylight(k,env,win)
  box(win,[0,-.41,.02],[.50,.032,.11],'#262433',.004) // sill
  box(win,[0,.41,.01],[.50,.028,.07],ink) // header
  box(win,[-.24,0,.01],[.028,.84,.07],ink) // left jamb
  box(win,[.24,0,.01],[.028,.84,.07],ink) // right jamb
  box(win,[0,0,.008],[.016,.80,.025],ink) // center mullion
  box(win,[0,.14,.008],[.46,.016,.025],ink) // transom
  // Window exterior vista (distinct Bengaluru residential trees & distant skyline)
  const winSky=graphic(win,[.075,0,-.19],.94,1.0,paint(320,420,c=>{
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
  const sillPotModel=addPlant(k,sillPot,'flowers','#936752',13)

  // Right curtains (independent animated curtain panels)
  // The hardware is room-side of the sill and pot for the full travel.
  const rightCurtain=object('right_curtain',wall,[1.72,.57,.13],[.17,.03,.02])
  const rcLeft=group(rightCurtain,'right_curtain_left',[-.12,0,0])
  const rcRight=group(rightCurtain,'right_curtain_right',[.12,0,0])
  rcLeft.userData.excludeFit=true
  rcRight.userData.excludeFit=true
  const shapeRightLeft=addDrape(rcLeft,.244,.82,5)
  const shapeRightRight=addDrape(rcRight,.244,.82,5)
  shapeRightLeft(0);shapeRightRight(0)
  box(rightCurtain,[0,.421,-.005],[.79,.009,.013],ink) // fixed track rod defines constant fit envelope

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
  const plantUModel=addPlant(k,plantU,'shelf','#a49b8d',27)
  const plantL=group(shelfLower,'shelf_plant_lower',[.255,.012,.01])
  plantL.userData.decoration=true
  plantL.userData.ownModel=true
  const plantLModel=addPlant(k,plantL,'shelf','#7c786f',33)

  // Slim black floor lamp + large indoor plant in right wing
  // Keep the lamp shade ahead of the right curtain's entire travel envelope.
  const lamp=object('floor_lamp',env,[2.13,0,-.22],[0,.54,.08])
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
  lampLight.position.set(2.13,.52,-.18)
  root.add(lampLight)
  const winSpill=new T.PointLight('#7fa4ff',.38,1.6,1.8)
  winSpill.position.set(1.72,.60,-.24)
  root.add(winSpill)

  const bigPlant=group(env,'floor_plant',[1.64,-.76,-.22])
  bigPlant.userData.decoration=true
  const bigPlantModel=addPlant(k,bigPlant,'floor','#444149',54)
  const wasteBin=addWasteBin(k,env)
  const bucket=group(env,'cleaning_bucket',[1.79,-.74,.086])
  bucket.userData.decoration=true
  const blueBucket=new T.MeshStandardMaterial({color:'#53777c',roughness:.58})
  const lining=new T.MeshStandardMaterial({color:'#323f43',roughness:.73})
  const hardware=new T.MeshStandardMaterial({color:'#909497',roughness:.49,metalness:.55})
  const bucketProfile=(profile:[number,number][],material:T.Material)=>k.mesh(bucket,
    new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36),[0,0,0],material)
  k.contact(bucket,0,0,.23,.23)
  bucketProfile([[0,.004],[.069,.004],[.073,.010],[.090,.132],[.096,.144],[.096,.150],[.089,.152]],blueBucket).name='tapered blue cleaning bucket'
  bucketProfile([[.089,.152],[.087,.142],[.067,.025],[.062,.019],[0,.019]],lining).name='recessed open bucket'
  const bail=new T.Mesh(new T.TorusGeometry(.093,.0025,7,32,Math.PI),hardware)
  bail.position.y=.136;bail.rotation.x=.28;bail.name='raised wire bucket handle';bucket.add(bail)
  for(const x of [-.093,.093])box(bucket,[x,.135,0],[.011,.017,.017],blueBucket,.003)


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
    const h=w*1.3, margin=.004
    box(frame,[0,0,-.002],[w+.012,h+.012,.014],'#171621',.002)
    box(frame,[0,0,.005],[w+margin,h+margin,.002],'#b1a998',.0008)
    graphic(frame,[0,0,.0063],w,h,poster(index+1)).name='poster_print'
    for(const tx of [-1,1]){
      const tape=box(frame,[tx*w*.35,h*.48,.007],[.024,.012,.0007],'#c3b294')
      tape.rotation.z=-tx*.2
      tape.castShadow=false
    }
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
    win,winSky,daylight,balc,balcSky,sillPot,plantU,plantL,bigPlant,plants:[sillPotModel,plantUModel,plantLModel,bigPlantModel],wasteBin,gamingChair,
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
    if(id==='monitor'||id==='upper_monitor'){
      const chin=h/2+(id==='monitor'?.010:.007)
      // Slender satin inset remains outside the actual panel and hit surface.
      box(panel,[0,-chin,.00155],[w*.91,.00115,.00065],'#414452',.0003).castShadow=false
    }else box(panel,[w*.46,-h/2-.004,0],[.006,.0015,.001],cyan,0,'lit')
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
