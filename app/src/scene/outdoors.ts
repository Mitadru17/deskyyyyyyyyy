import * as T from 'three'
import type { Desk } from '../scene'
import type { DayPhase, WeatherCondition, WeatherSnapshot } from '../env/weatherProvider'

function skyPalette(phase: DayPhase, cond: WeatherCondition) {
  const overcast = cond === 'overcast' || cond === 'rain' || cond === 'heavy_rain' || cond === 'thunder' || cond === 'fog'
  if (phase === 'dawn') {
    return {
      top: overcast ? '#4e586d' : '#3a4a78',
      mid: overcast ? '#787e8e' : '#b26e84',
      bot: overcast ? '#9ea3ac' : '#f2ad7b',
      city: '#2c3045',
      tree: '#244538',
      litWin: '#ffd88a',
      litAlpha: 0.45,
      spillColor: overcast ? '#8fa1bf' : '#ffb884',
      spillMult: overcast ? 0.52 : 0.85,
    }
  }
  if (phase === 'day') {
    return {
      top: overcast ? '#5b6778' : '#4974a2',
      mid: overcast ? '#7d8897' : '#7fa8c6',
      bot: overcast ? '#abb5be' : '#d4e0df',
      city: overcast ? '#424b59' : '#3d4c63',
      tree: overcast ? '#2b523d' : '#266942',
      litWin: '#d6ecff',
      litAlpha: 0.16,
      spillColor: overcast ? '#b0bfcf' : '#fff0db',
      spillMult: overcast ? 0.72 : 1.12,
    }
  }
  if (phase === 'dusk') {
    return {
      top: overcast ? '#343b52' : '#262b5c',
      mid: overcast ? '#565c72' : '#96477a',
      bot: overcast ? '#7c7e8c' : '#e8825a',
      city: '#222238',
      tree: '#1e3a2e',
      litWin: '#ffcf73',
      litAlpha: 0.72,
      spillColor: overcast ? '#7a84a3' : '#ff9868',
      spillMult: overcast ? 0.44 : 0.78,
    }
  }
  // night
  return {
    top: '#0c1530',
    mid: '#192a54',
    bot: '#2c3f6e',
    city: '#131b2e',
    tree: '#132820',
    litWin: '#ffe08c',
    litAlpha: 0.88,
    spillColor: '#4868b8',
    spillMult: 0.34,
  }
}

function drawExteriorSky(canvas: HTMLCanvasElement, snap: WeatherSnapshot, balcony: boolean) {
  const ctx = canvas.getContext('2d')!, w=canvas.width, h=canvas.height
  const p=skyPalette(snap.dayPhase,snap.condition)
  const night=snap.dayPhase==='night'
  const wet=snap.condition==='rain'||snap.condition==='heavy_rain'||snap.condition==='thunder'||snap.condition==='fog'
  const broken=snap.condition==='partly_cloudy'||snap.condition==='overcast'||wet
  const g=ctx.createLinearGradient(0,0,0,h)
  g.addColorStop(0,p.top);g.addColorStop(.52,p.mid);g.addColorStop(1,p.bot)
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)

  if (!broken) {
    const x=w*(night?.75:balcony?.25:.37), y=h*(night?.25:.285)
    const glow=ctx.createRadialGradient(x,y,0,x,y,w*(night?.075:.24))
    glow.addColorStop(0,night?'rgba(185,204,243,.27)':'rgba(255,247,209,.45)')
    glow.addColorStop(1,'rgba(255,247,220,0)')
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
    if(night&&!balcony){
      ctx.fillStyle='rgba(224,235,253,.79)'
      ctx.beginPath();ctx.arc(x,y,w*.011,0,Math.PI*2);ctx.fill()
    }
  }
  // Quiet haze and soft, low-contrast cloud bands. Canvas redraws only when
  // the phase/condition changes; the night view retains its depth.
  if(!night||broken)for(let i=0;i<18;i++){
    const x=w*(Math.sin(i*4.83+(balcony?3:1))*.49+.5),y=h*(.20+(i%6)*.087)
    const rx=w*(.103+(i%4)*.055), ry=h*(.026+(i%3)*.013)
    const cloud=ctx.createRadialGradient(0,0,0,0,0,1)
    const a=(broken?.19:.102)*(i%3===0?.75:1)
    cloud.addColorStop(0,wet?`rgba(190,203,212,${a})`:`rgba(242,239,224,${a})`)
    cloud.addColorStop(1,'rgba(238,238,229,0)')
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.fillStyle=cloud;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  const haze=ctx.createLinearGradient(0,h*.46,0,h)
  haze.addColorStop(0,'rgba(211,220,221,0)')
  haze.addColorStop(1,wet?'rgba(211,220,221,.28)':night?'rgba(121,145,177,.08)':'rgba(224,226,212,.19)')
  ctx.fillStyle=haze;ctx.fillRect(0,h*.46,w,h*.54)
}

function random(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function texture(bytes:Uint8Array,w:number,h:number,name:string){
  const out=new T.DataTexture(bytes,w,h)
  out.name=name
  out.colorSpace=T.SRGBColorSpace
  out.generateMipmaps=true;out.minFilter=T.LinearMipmapLinearFilter;out.magFilter=T.LinearFilter
  out.needsUpdate=true
  return out
}

// Original textures rasterized once per scene, no downloads or source imagery.
function vistaSurfaces(){
  const rand=random(68443), n=128, plaster=new Uint8Array(n*n*4)
  const runs=Float32Array.from({length:n},()=>rand()*.65+rand()*.35)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=(y*n+x)*4, u=x/n, v=y/n
    const stain=(Math.sin(u*17+v*9)+Math.sin(u*27-v*15)+Math.sin(u*81+v*45))*.9
    const drip=Math.max(0,runs[x]-.77)*31*Math.pow(v,4)
    const grit=rand()<.04?rand()*8:rand()*3
    const b=249+stain-grit-drip-4*Math.pow(v,5)-3*Math.pow(1-v,5)
    plaster[p]=b;plaster[p+1]=b-.4;plaster[p+2]=b-1.2;plaster[p+3]=255
  }
  const w=256,h=128, leaf=new Uint8Array(w*h*4)
  // Many overlapping compound leaflets create an irregular outline with holes
  // between sprays. The screen asset is not a painted green disc.
  function leaflet(cx:number,cy:number,rx:number,ry:number,a:number,col:number){
    const sa=Math.sin(a),ca=Math.cos(a),extent=Math.max(rx,ry)+1
    for(let y=Math.max(0,Math.floor(cy-extent));y<=Math.min(h-1,Math.ceil(cy+extent));y++){
      for(let x=Math.max(0,Math.floor(cx-extent));x<=Math.min(w-1,Math.ceil(cx+extent));x++){
        const dx=x-cx,dy=y-cy,u=(dx*ca+dy*sa)/rx,v=(-dx*sa+dy*ca)/ry
        const q=u*u+v*v
        if(q>=1.17)continue
        const p=(y*w+x)*4
        const a=Math.min(255,Math.max(0,(1.17-q)*560))
        if(a<leaf[p+3]*.8)continue
        const sheen=(v+.25)*(v+.25)*12+Math.max(0,-u)*8
        leaf[p]=Math.min(255,col+sheen)
        leaf[p+1]=Math.min(255,col+10+sheen)
        leaf[p+2]=Math.min(255,col-5+sheen)
        leaf[p+3]=Math.max(leaf[p+3],a)
      }
    }
  }
  for(let l=0;l<118;l++){
    const a=2.39996*l
    const r=Math.sqrt(rand()), x=128+Math.cos(a)*r*108
    const y=56+Math.sin(a)*r*45+Math.cos(x*.082)*9+(rand()-.5)*16
    const glow=132+rand()*80+y*.33
    for(let i=0;i<8;i++){
      const t=i/7, span=4+7*Math.sin(.12+t*2.92)
      const direction=a+(i%2?1:-1)*(.61+rand()*.37)
      leaflet(x+Math.cos(a)*t*13+Math.cos(direction)*span*.42,y+Math.sin(a)*t*13+Math.sin(direction)*span*.42,
        2.4+rand()*4.5,1.1+rand()*2.6,direction,glow-12+rand()*20)
    }
  }
  return {
    plaster:texture(plaster,n,n,'Original fine stucco and rain streaks'),
    leaf:texture(leaf,w,h,'Original compound rain-tree leaf sprays'),
  }
}

// Original neighbourhood studies, not replicas or photo backdrops. Form cues: WRI
// Bengaluru Climate Action Plan p.152 (terraces), TERI Jayanagar street study
// p.39 (canopy and streets), MAP Architects' Strata Koramangala (deep balconies).
function createVista(parent: T.Group, balcony: boolean, maps:ReturnType<typeof vistaSurfaces>) {
  const root = new T.Group()
  root.name = balcony ? 'balcony_depth_layers' : 'window_residential_depth_layers'
  root.userData.decoration = true
  root.userData.excludeFit = true
  parent.add(root)
  const names = ['plaster_streets_and_facades', 'tree_canopies', 'roof_tanks_and_trunks', 'lit_residential_windows']
  const box = new T.BoxGeometry()
  const crown = new T.PlaneGeometry(1,1)
  const tube = new T.CylinderGeometry(.43, .5, 1, 8)
  // Bake the subtle sky-facing bounce and shady soffits into the geometry so
  // these exterior surfaces don't need to borrow the desk's lights or shadows.
  for (const [g, axis] of [[box, .1], [crown, .29], [tube, .12]] as const) {
    const n = g.getAttribute('normal'), p = g.getAttribute('position')
    const shaded = new Float32Array(n.count * 3)
    for (let i=0; i<n.count; i++) {
      const grain = g === crown ? .13*Math.sin(12*p.getX(i) + 9*p.getZ(i)) : 0
      const light = .95 + axis*n.getY(i) - .10*n.getX(i) + .04*n.getZ(i) + grain
      shaded.fill(light, 3*i, 3*i+3)
    }
    g.setAttribute('color',new T.BufferAttribute(shaded,3))
  }
  const materials = names.map(()=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  materials[0].map=maps.plaster
  materials[1].map=maps.leaf
  materials[1].alphaTest=.35
  materials[1].side=T.DoubleSide
  const geos = [box,crown,tube,box]
  const instances:{matrix:T.Matrix4;color:T.Color}[][] = names.map(()=>[])
  const dummy=new T.Object3D()
  let seed = balcony ? 29381 : 48231
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const add=(k:number,c:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,roll=0)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,roll)
    dummy.updateMatrix();instances[k].push({matrix:dummy.matrix.clone(),color:new T.Color(c)})
  }
  const trunkAxis=new T.Vector3(0,1,0),branchDir=new T.Vector3()
  function bough(color:string,from:number[],to:number[],thick:number){
    branchDir.set(to[0]-from[0],to[1]-from[1],to[2]-from[2])
    dummy.scale.set(thick,branchDir.length(),thick*.89)
    dummy.position.set((from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2)
    dummy.quaternion.setFromUnitVectors(trunkAxis,branchDir.normalize())
    dummy.updateMatrix();instances[2].push({matrix:dummy.matrix.clone(),color:new T.Color(color)})
  }
  const ground=balcony ? -1.25 : -.97
  // Composed by sightline: right shows nearby terraces and a court, left looks
  // along an avenue at a more distant cluster. The gap in the left row is deliberate.
  const houses: [number,number,number,number,number,string,string][] = balcony ? [
    [-.91,-.609,.24, .106,3,'#dacebe','#b57867'],[-.66,-.592,.23,.128,4,'#d5c6a5','#9a9f82'],
    [-.39,-.618,.31,.202,5,'#cfb0a4','#b67f74'],[-.06,-.608,.22,.129,3,'#e6dcd1','#969b84'],
    [ .21,-.615,.25,.263,6,'#ddd0bc','#92867f'],[.46,-.616,.23,.190,5,'#b9babe','#858f8d'],
    [ .70,-.612,.21,.117,4,'#d0c3a5','#ab8979'],[.95,-.597,.26,.149,4,'#c4c4a7','#9f9982'],
    [-.59,-.547,.32,-.005,4,'#eee0c9','#976c57'],[-.27,-.540,.21,-.135,3,'#dfbaaa','#ab6f61'],
    [ .38,-.546,.33,-.026,4,'#d9dbbf','#798a7d'],[.73,-.542,.28,-.094,3,'#d4cec4','#a78d6b'],
  ] : [
    [-.02,-.408,.20,.098,4,'#d2bcaa','#8f776d'],[.22,-.438,.25,.228,5,'#dac9c6','#aa817b'],
    [ .47,-.439,.22,.114,4,'#e0d5bc','#b99a7e'],[.70,-.429,.24,.170,4,'#c4c1b9','#828780'],
    [ .94,-.437,.21,.111,4,'#c6c6ba','#879387'],[1.17,-.431,.22,.149,4,'#dbd3c2','#9a8a75'],
    [-.05,-.326,.16,-.165,2,'#d5beaa','#b0805e'],[.13,-.309,.21,-.018,3,'#efe1c7','#a98168'],
    [ .39,-.343,.24,-.107,3,'#c1ccb8','#8d9d88'],[.68,-.332,.28,.006,4,'#dcc8b6','#b68576'],
    [ .99,-.324,.26,-.068,3,'#e6d7bc','#849184'],
  ]
  for(const [i,[x,z,w,roof,floors,plaster,accent]] of houses.entries()){
    const close=i>=6, d=close?.049:.034, front=z+d/2
    const wall='#968674', slab=close?'#e4d9c5':'#c9c0b4'
    // Different lots step down to the avenue instead of exposed, blank towers.
    const base=balcony?(close?-.77:-.61)+(i%3)*.020:-.65+(i%3)*.015
    const step=(roof-base-.028)/floors
    add(0,plaster,x,(roof+base)/2,z,w,roof-base,d)
    add(0,accent,x+w*.35,(roof+base)/2,front+.001,w*.23,roof-base,.003)
    add(0,wall,x,roof-.008,z,w+.008,.015,d+.010)
    // Capped perimeter parapets with real tops; packed back from the balconies.
    for(const zz of [z-d/2,front]) {
      add(0,plaster,x,roof+.010,zz,w+.006,.024,.004)
      add(0,slab,x,roof+.024,zz,w+.009,.004,.006)
    }
    for(const sign of [-1,1]) add(0,plaster,x+sign*w/2,roof+.010,z,.005,.024,d)
    const hx=x+w*(i%2?.21:-.26)
    add(0,accent,hx,roof+.029,z-.009,w*.20,.057,.022)
    add(0,slab,hx,roof+.060,z-.009,w*.22,.007,.025)
    for(let t=0;t<(close?2:1);t++){
      const tx=x-w*.17+t*.024, ty=roof+.034+(i%3===1?.016:0)
      add(2,i%4===0?'#a68b45':'#44474a',tx,ty,z-.012,.021,.029,.020)
      for(let ring=0;ring<3;ring++) add(2,i%4===0?'#b49b54':'#535658',tx,ty-.008+ring*.008,z-.012,.022,.0022,.021)
      add(2,i%4===0?'#d4b661':'#626569',tx,ty+.014,z-.012,.024,.004,.022)
    }
    // Sloped dark collector + pale horizontal header tank, seen against the sky.
    if(i===(balcony?4:7)||i===(balcony?9:3)){
      const sx=x+w*.19, z0=z+.010
      for(let panel=0;panel<7;panel++){
        const px=sx+panel*.0062
        bough(panel%2?'#4e6074':'#394b5e',[px,roof+.010,z0+.024],[px,roof+.036,z0-.007],.005)
      }
      bough('#d1cec1',[sx-.005,roof+.039,z0-.010],[sx+.045,roof+.039,z0-.010],.013)
    }
    for(let floor=0; floor<floors; floor++){
      const y=roof-step*(floor+.62), bay=x-w*.12, bw=w*(i%3===0?.62:.49)
      const glazing=rand()<.35?'#777e82':'#4b5255'
      add(0,'#73665c',bay,y,front+.003,bw,step*.58,.006)
      for(const s of [-1,1]){
        add(0,'#c3b5a3',bay+s*bw*.235,y,front+.007,bw*.40,step*.46,.003)
        add(rand()<.24?3:0,rand()<.36?'#bdb098':glazing,bay+s*bw*.235,y,front+.009,bw*.34,step*.39,.003)
      }
      add(0,slab,bay,y+step*.34,front+.013,bw+.012,.009,.027)
      add(0,slab,bay,y-step*.31,front+.014,bw+.018,.010,.030)
      add(0,'#a99b8a',bay,y-step*.356,front+.010,bw+.016,.004,.022)
      add(0,i%3===0?plaster:'#83766b',bay,y-step*.19,front+.028,bw+.007,i%3===0?.015:.005,.003)
      if(close && i%3!==0){
        for (const s of [-.38,0,.38]) add(0,'#71665c',bay+bw*s,y-step*.235,front+.028,.003,.015,.003)
        if(rand()>.55) add(0,'#657454',bay+bw*.32,y-step*.185,front+.020,.018,.012,.012)
        if((floor+i)%3===1){
          const cx=x+w*.34
          add(0,'#c0bbaa',cx,y-step*.26,front+.011,.026,.016,.016)
          for(let vent=0;vent<3;vent++)add(0,'#918e86',cx,y-step*.26+(vent-1)*.003,front+.020,.018,.00085,.002)
        }
      }
      if(i%3!==1) {
        const sx=x+w*.35
        add(0,'#bcb0a0',sx,y,front+.004,w*.097,.034,.004)
        add(0,'#667373',sx,y,front+.007,w*.082,.030,.003)
        add(0,'#a9a79b',sx,y-.003,front+.009,.0017,.026,.001)
      }
    }
    add(0,'#8b8172',x,base+.010,front+.005,w+.006,.019,.017)
    // Terraced ground floors, recessed garage/gate and narrow masonry columns.
    const podium=close?ground:base-.21
    add(0,close?'#baae9e':'#a39b8d',x,(base+podium)/2,z-.005,w+.006,base-podium,d-.002)
    const bayH=balcony?(close?.139:.088):.064
    const bayY=base-bayH*.62
    add(0,'#686462',x-w*.095,bayY,front-.002,w*.61,bayH,.009)
    add(0,'#c3b9a9',x-w*.095,bayY+bayH*.55,front+.007,w*.69,.009,.025)
    for(const r of [-.20,0,.20])add(0,'#9e9184',x+w*(r-.095),bayY,front+.004,.004,bayH,.003)
    add(0,'#615d50',x+w*.35,bayY,front-.001,w*.145,bayH,.004)
  }

  const trees: [number,number,number,number,string[]][] = balcony ? [
    [-.90,-.497,-.22,.18,['#536741','#728048','#899452']],[-.58,-.505,-.20,.20,['#3c5945','#57795a','#748b61']],
    [-.27,-.495,-.295,.15,['#53664a','#6f8254','#828753']],[.19,-.506,-.31,.15,['#385e4a','#5c7960','#849961']],
    [.54,-.498,-.25,.19,['#4a6137','#71814a','#9b995a']],[.91,-.507,-.21,.22,['#476348','#638166','#7d946d']],
    [-.10,-.571,-.04,.12,['#77877a','#829484','#97a48d']],[.77,-.572,.02,.10,['#728176','#85947e','#96a28b']],
  ] : [
    [-.01,-.227,-.18,.17,['#3d5944','#5d7654','#7e8b59']],[.27,-.218,-.31,.13,['#456248','#678451','#8c9257']],
    [.52,-.214,-.16,.16,['#355841','#537353','#759260']],[.83,-.247,-.29,.15,['#445c38','#667a47','#869154']],
    [1.07,-.231,-.14,.17,['#476347','#6b8661','#8d9d6b']],[.35,-.370,-.028,.12,['#78887b','#889789','#a3ab93']],
  ]
  for(const [x,z,y,r,col] of trees){
    const fork=[x+r*.06,y-r*.67,z-.004]
    bough('#685747',[x-r*.035,ground,z],fork,.019)
    bough('#776651',[x+r*.04,ground,z+.002],[fork[0]-.004,fork[1]+.014,z-.002],.009)
    for(let n=0;n<8;n++){
      const a=n*2.4, dx=Math.cos(a)*r*(.55+rand()*.31)
      const yy=y+(rand()-.47)*r*.38-.15*r*Math.abs(dx/r)
      const zz=z+Math.sin(a)*r*.098
      const elbow=[x+dx*.52,yy-r*.18,zz-.004]
      bough('#71614f',fork,elbow,.010-rand()*.003)
      bough('#897663',elbow,[x+dx,yy,zz],.0045)
      for(let j=0;j<3;j++){
        const upper=j===2
        add(1,col[(j+n)%3],x+dx+(rand()-.5)*r*.31,yy+(j-1)*r*.18,zz+(j-1)*.006,
          r*(.81+rand()*.35),r*(upper?.41:.51),1,(rand()-.5)*.93,(rand()-.5)*.42)
      }
    }
  }
  // Asphalt and a narrow kerb hint at the side lane, without drawing fake
  // traffic at eye level. Balcony street is revealed only on downward sightlines.
  const roadZ=balcony?-.514:-.323
  add(0,'#68656b',.09,ground,roadZ,2.18,.009,.185)
  for(const sz of [-1,1]){
    add(0,'#b8a99a',.09,ground+.011,roadZ+sz*.096,2.18,.018,.014)
    for(let j=0;j<7;j++) add(0,'#a09b93',-1.02+j*.33,ground+.039,roadZ+sz*.105,.25,.040,.007)
  }
  for (const [i,list] of instances.entries()){
    const mesh=new T.InstancedMesh(geos[i],materials[i],list.length)
    mesh.name=names[i]; mesh.userData.decoration=true
    list.forEach(({matrix,color},j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,color)})
    mesh.computeBoundingSphere();root.add(mesh)
  }
  const target=materials.map(()=>new T.Color()), light=new T.Color()
  return {
    setPalette(p: ReturnType<typeof skyPalette>, phase: DayPhase, immediate: boolean) {
      const daylight = phase==='day'
      target[0].set(p.city).lerp(light.set(p.bot),daylight?.78:.28)
      target[1].set(p.tree).lerp(light.set(p.bot),daylight?.72:.23)
      target[2].copy(target[0])
      target[3].set(p.city).lerp(light.set(p.litWin),daylight?.56:Math.max(.82,p.litAlpha))
      if(immediate)materials.forEach((m,i)=>m.color.copy(target[i]))
    },
    tick(dt:number){materials.forEach((m,i)=>m.color.lerp(target[i],1-Math.exp(-dt*3)))},
    dispose(){
      parent.remove(root)
      for(const mesh of root.children)if(mesh instanceof T.InstancedMesh)mesh.dispose()
      box.dispose();crown.dispose();tube.dispose();materials.forEach(m=>m.dispose())
    },
  }
}

// Only visible and scheduled in the deliberate balcony focus. Two material
// batches for the lot, no per-car downloads, shadow maps or event handlers.
function createStreetTraffic(parent:T.Group){
  const root=new T.Group()
  root.name='balcony_avenue_traffic';root.userData.decoration=true;root.userData.excludeFit=true
  root.visible=false;parent.add(root)
  const box=new T.BoxGeometry(), temp=new T.Object3D(), tint=new T.Color()
  const bodyMat=new T.MeshBasicMaterial({toneMapped:false})
  const trimMat=new T.MeshBasicMaterial({toneMapped:false})
  const paints=['#89909a','#9b654b','#b9afa0','#6d8078','#d5c8ad']
  const laneSpeed=Array.from({length:2},()=>.166+Math.random()*.065)
  const cars=Array.from({length:3},(_,i)=>({
    lane:i%2===0?-.490:-.523,heading:i%2===0?1:-1,
    start:(i*.30+Math.random()*.085+.11)%1,speed:laneSpeed[i%2],
    shape:.92+Math.random()*.14,color:paints[(i+Math.floor(Math.random()*paints.length))%paints.length],
  }))
  const chassis=new T.InstancedMesh(box,bodyMat,cars.length*3)
  const details=new T.InstancedMesh(box,trimMat,cars.length*8)
  for(const mesh of [chassis,details]){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.userData.decoration=true;mesh.frustumCulled=false
    root.add(mesh)
  }
  let travel=0, last=0
  const span=2.31
  const set=(mesh:T.InstancedMesh,i:number,c:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix()
    mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,tint.set(c))
  }
  return {
    update(now:number,phase:DayPhase,active:boolean,animated:boolean){
      if(active&&animated&&last)travel+=Math.min(.16,(now-last)/1000)
      last=active&&animated?now:0
      root.visible=active
      if(!active)return
      const night=phase==='night'
      bodyMat.color.set(night?'#727b91':phase==='dusk'?'#9f8a7e':'#c6c4ba')
      trimMat.color.set(night?'#b2b4bc':'#f5efe7')
      cars.forEach(({lane,heading,start,speed,shape,color},i)=>{
        const x=-1.14+span*T.MathUtils.euclideanModulo(start+heading*travel*speed/span,1), z=lane
        const y=-1.25
        set(chassis,3*i,color,x,y+.014,z,.072*shape,.017,.025)
        set(chassis,3*i+1,color,x-heading*.005,y+.025,z,.031*shape,.011,.022)
        set(chassis,3*i+2,color,x+heading*.021,y+.020,z,.024*shape,.008,.023)
        set(details,8*i,'#313e47',x-heading*.004,y+.026,z+.0113,.028*shape,.006,.001)
        set(details,8*i+1,'#252d36',x-heading*.004,y+.026,z-.0113,.028*shape,.006,.001)
        for(let j=0;j<4;j++){
          const wx=x+(j%2?.023:-.023)*shape,wz=z+(j<2?.0118:-.0118)
          set(details,8*i+j+2,'#26242a',wx,y+.008,wz,.010,.009,.004)
        }
        set(details,8*i+6,night?'#fff1c7':'#acb8c3',x+heading*.036*shape,y+.013,z+.010,.0024,.0032,.006)
        set(details,8*i+7,night?'#d45838':'#a04636',x-heading*.036*shape,y+.013,z+.010,.0024,.0032,.006)
      })
      chassis.instanceMatrix.needsUpdate=true;details.instanceMatrix.needsUpdate=true
      if(chassis.instanceColor)chassis.instanceColor.needsUpdate=true
      if(details.instanceColor)details.instanceColor.needsUpdate=true
    },
    dispose(){parent.remove(root);chassis.dispose();details.dispose();box.dispose();bodyMat.dispose();trimMat.dispose()},
  }
}

function createRainField(width: number, height: number, count: number, zLocal: number) {
  const positions = new Float32Array(count * 6)
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * width
    const y = (Math.random() - 0.5) * height
    seeds[i] = 0.8 + Math.random() * 0.6
    const off = i * 6
    positions[off] = x; positions[off + 1] = y; positions[off + 2] = zLocal
    positions[off + 3] = x - 0.01; positions[off + 4] = y - 0.055; positions[off + 5] = zLocal
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  const mat = new T.LineBasicMaterial({ color: '#b7d4ff', transparent: true, opacity: 0.55 })
  const lines = new T.LineSegments(geo, mat)
  lines.userData.decoration = true
  lines.userData.roomExtent = true
  lines.visible = false
  return { lines, geo, mat, seeds, width, height, count }
}

function createBirdMesh() {
  const root = new T.Group()
  root.name = 'window_rock_dove'
  root.userData.decoration = true
  const slate = new T.MeshStandardMaterial({ color:'#546274', roughness:.84 })
  const head = new T.MeshStandardMaterial({ color:'#354e5e', roughness:.78 })
  const ink = new T.MeshStandardMaterial({ color:'#1f2834', roughness:.85 })
  const feet = new T.MeshStandardMaterial({ color:'#865959', roughness:.85 })
  const bodyGeo = new T.SphereGeometry(1,12,8)
  function ellipsoid(material:T.Material, x:number,y:number,z:number, sx:number,sy:number,sz:number) {
    const mesh = new T.Mesh(bodyGeo,material)
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); root.add(mesh); return mesh
  }
  ellipsoid(slate,-.004,.017,0,.021,.011,.012)
  const neck = ellipsoid(head,.011,.025,0,.009,.012,.008); neck.rotation.z=-.48
  const crown = ellipsoid(head,.018,.034,0,.0075,.007,.0075)
  ellipsoid(ink,-.024,.015,0,.013,.004,.006).rotation.z=.17
  const beak=new T.Mesh(new T.ConeGeometry(.0026,.007,8),ink)
  beak.position.set(.027,.033,0); beak.rotation.z=-Math.PI/2; root.add(beak)
  for(const side of [-1,1]){
    ellipsoid(ink,.021,.036,side*.006,.0015,.0015,.0015)
    ellipsoid(feet,.002,.005,side*.005,.0012,.006,.0013)
    ellipsoid(feet,.004,.001,side*.005,.004,.001,.0017)
  }
  const wings = [-1,1].map(side=>{
    const pivot = new T.Group(); pivot.position.set(.003,.018,side*.0075); root.add(pivot)
    const wing = new T.Mesh(bodyGeo,ink)
    wing.scale.set(.019,.004,.012); wing.position.set(-.006,0,side*.006)
    pivot.add(wing); return pivot
  })
  root.visible=false
  return {root,crown,wings,dispose(){bodyGeo.dispose();beak.geometry.dispose();for(const mat of [slate,head,ink,feet])mat.dispose()}}
}

export function createOutdoors(desk: Desk) {
  const { winSky, balcSky, sillPot, plantU, plantL, bigPlant, win, balc } = desk.roomNodes
  const winMat = winSky.material as T.MeshBasicMaterial
  const balcMat = balcSky.material as T.MeshBasicMaterial

  // Preserve the opening but put the backing sky behind the new roof line.
  winSky.position.set(.40,0,-.50)
  winSky.scale.set(1.80,1.40,1)
  const maps=vistaSurfaces()
  const winVista = createVista(win, false, maps)
  const balcVista = createVista(balc, true, maps)
  const traffic=createStreetTraffic(balc)
  const winRain = createRainField(0.46, 0.78, 42, -0.07)
  win.add(winRain.lines)
  const balcRain = createRainField(0.32, 0.74, 28, -0.04)
  balc.add(balcRain.lines)

  const bird = createBirdMesh()
  const winBird = bird.root
  win.add(winBird)

  let lastKey = ''
  let prevNow = 0
  let birdClock = 0
  let wasWindowFocused = false

  function update(
    now: number,
    snap: WeatherSnapshot,
    opts: { reduced: boolean; rightOpen: boolean; balconyOpen: boolean; hidden: boolean; balconyFocus?:boolean; windowFocused?:boolean },
  ) {
    const key = snap.dayPhase + '|' + snap.condition
    if (key !== lastKey) {
      const previous = lastKey
      lastKey = key
      const palette = skyPalette(snap.dayPhase, snap.condition)
      winVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced)
      balcVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced)
      if (winMat.map?.image instanceof HTMLCanvasElement) {
        drawExteriorSky(winMat.map.image, snap, false)
        winMat.map.needsUpdate = true
      }
      if (balcMat.map?.image instanceof HTMLCanvasElement) {
        drawExteriorSky(balcMat.map.image, snap, true)
        balcMat.map.needsUpdate = true
      }
    }

    const dt = prevNow ? Math.min(0.1, (now - prevNow) / 1000) : 0.016
    prevNow = now
    winVista.tick(dt)
    balcVista.tick(dt)

    const rainy = snap.condition === 'rain' || snap.condition === 'heavy_rain' || snap.condition === 'thunder'
    const animateWeather = !opts.reduced && !opts.hidden
    traffic.update(now,snap.dayPhase,!!opts.balconyFocus&&opts.balconyOpen&&!opts.hidden,animateWeather)

    // Exterior rain particles only
    winRain.lines.visible = rainy
    balcRain.lines.visible = rainy && opts.balconyOpen
    if (rainy && animateWeather) {
      const speedMult = snap.condition === 'heavy_rain' || snap.condition === 'thunder' ? 1.5 : 1.0
      for (const rf of [winRain, balcRain]) {
        if (!rf.lines.visible) continue
        const pos = rf.geo.attributes.position as T.BufferAttribute
        const arr = pos.array as Float32Array
        for (let i = 0; i < rf.count; i++) {
          const off = i * 6
          const dy = dt * 1.45 * rf.seeds[i] * speedMult
          arr[off + 1] -= dy
          arr[off + 4] -= dy
          if (arr[off + 1] < -rf.height / 2) {
            arr[off + 1] = rf.height / 2
            arr[off + 4] = rf.height / 2 - 0.055
          }
        }
        pos.needsUpdate = true
      }
    }

    // Subtle restrained plant leaf motion
    if (animateWeather) {
      const t = now * 0.0014
      const amp = opts.rightOpen ? 0.022 : 0.008
      sillPot.rotation.z = Math.sin(t * 1.3) * amp
      bigPlant.rotation.z = Math.sin(t * 0.9 + 1.1) * (amp * 0.7)
      plantU.rotation.z = Math.sin(t * 0.8 + 2.4) * (amp * 0.45)
      plantL.rotation.z = Math.cos(t * 0.85 + 0.7) * (amp * 0.5)
    } else {
      sillPot.rotation.z = 0
      bigPlant.rotation.z = 0
      plantU.rotation.z = 0
      plantL.rotation.z = 0
    }

    // It is already perched on first reveal, and roosts instead of flying after dark.
    const birdWeather = !rainy && !opts.hidden && opts.rightOpen
    const roosting = opts.reduced || snap.dayPhase === 'night'
    if (opts.windowFocused&&!wasWindowFocused) birdClock=0
    wasWindowFocused=!!opts.windowFocused
    if (birdWeather && animateWeather && !roosting) birdClock += dt
    const cycle = (birdClock+1.0) % 27
    winBird.visible = birdWeather && (roosting || cycle < 8.2)
    if (winBird.visible) {
      const enter = roosting ? 1 : T.MathUtils.smoothstep(cycle,0,.95)
      const leave = roosting ? 0 : T.MathUtils.smoothstep(cycle,6.7,8.2)
      const flight = Math.max(1-enter,leave)
      winBird.position.set(-.135-(1-enter)*.145+leave*.37,-.389+flight*.090,-.024-flight*.035)
      winBird.rotation.y = -.28 + (roosting ? 0 : Math.sin(cycle*1.2)*.10)
      bird.crown.rotation.z = roosting ? 0 : Math.sin(cycle*2.1)*.09
      bird.wings.forEach((wing,i)=>{wing.rotation.x=(i===0?-1:1)*flight*(.23+.45*Math.sin(cycle*27))})
    }

    const pal = skyPalette(snap.dayPhase, snap.condition)
    return {
      spillColor: pal.spillColor,
      spillMult: pal.spillMult,
      animating: animateWeather && (rainy || (opts.rightOpen && !opts.hidden)),
    }
  }

  return {
    update,
    dispose() {
      winVista.dispose(); balcVista.dispose();traffic.dispose()
      maps.leaf.dispose();maps.plaster.dispose()
      winRain.geo.dispose(); winRain.mat.dispose()
      balcRain.geo.dispose(); balcRain.mat.dispose()
      win.remove(winBird)
      bird.dispose()
    },
  }
}
