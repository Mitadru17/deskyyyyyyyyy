import {createBalconyPrecinct} from './balconyPrecinct'
import { BALCONY_STREET_LEVEL, BALCONY_STREET_SETBACK } from './walkoutBalcony'
import {createBirdMesh} from './windowBird'
import {createBalconyHorizon} from './balconyHorizon'
import {addBalconyRaintree} from './balconyRaintree'
import {preloadStreetFleet} from './streetFleetVisual'
import {loadBalconyModular} from './balconyModular'
import {addBalconyDistrict,makeCityGrade} from './balconyDistrict'
import {createTechCommute} from './techSpine'
import {createStreetCar} from './streetCarMesh'
import {createStreetContact,type StreetContactRow} from './streetContact'
import {AVENUE_CENTER,AVENUE_LANE_OFFSET,streetClock,streetFrame,streetLoop,type TravelDirection} from './streetMotion'
import {createBalconyPedestrians} from './balconyPedestrians'
import * as T from 'three'
import type { Desk } from '../scene'
import type { DayPhase, WeatherCondition, WeatherSnapshot } from '../env/weatherProvider'

const BALCONY_ROAD_Z=AVENUE_CENTER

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

  if (!broken&&!(night&&balcony)) {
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
  // At standing eye level the night sky is quiet. Keep a weak uneven
  // cloud bank above town rather than repeating white bars across the view.
  if(balcony&&night&&broken){
    const deck=random(12207)
    for(let i=0;i<21;i++){
      const x=w*(.04+deck()*.98),y=h*(.26+deck()*.41)
      const rx=w*(.070+deck()*.15),ry=h*(.043+deck()*.096)
      const cloud=ctx.createRadialGradient(.035,.015,0,0,0,1)
      cloud.addColorStop(0,`rgba(135,154,183,${(wet?.04:.075)+.035*deck()})`)
      cloud.addColorStop(.48,'rgba(119,139,166,.038)')
      cloud.addColorStop(1,'rgba(100,122,147,0)')
      ctx.save();ctx.translate(x,y);ctx.rotate((deck()-.5)*.38);ctx.scale(rx,ry)
      ctx.fillStyle=cloud;ctx.fillRect(-1,-1,2,2);ctx.restore()
    }
  }
  // The approved right window, daytime and dusk keep the original palette.
  if((!night||broken)&&!(balcony&&night))for(let i=0;i<18;i++){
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
function createVista(parent: T.Group, balcony: boolean, maps:ReturnType<typeof vistaSurfaces>,onVisualChanged?:()=>void) {
  const root = new T.Group()
  root.name = balcony ? 'balcony_depth_layers' : 'window_residential_depth_layers'
  if(balcony)root.position.z=-BALCONY_STREET_SETBACK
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
  // Both canopies retain one instanced draw each. The shader is identical,
  // but each viewport has its own wind clock and visibility gate.
  const wind={value:0},gust={value:0}
  {
    materials[1].onBeforeCompile=shader=>{
      shader.uniforms.windowWind=wind;shader.uniforms.windowGust=gust
      shader.vertexShader='uniform float windowWind; uniform float windowGust;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 origin=instanceMatrix[3].xyz;
            float tip=pow(clamp(position.y+0.5,0.,1.),1.6);
            float phase=12.*origin.x+6.*origin.z+11.*origin.y;
            float sway=0.105*sin(windowWind*1.75+phase*0.33)+0.054*sin(windowWind*3.26+phase);
            transformed.x+=windowGust*tip*sway;
            transformed.y+=windowGust*tip*0.093*sin(windowWind*2.4+phase+position.x*2.1);
          #endif`)
    }
  }
  const aerial={value:new T.Color()}, districtFocus={value:0}, ambientLift={value:0}, airMoisture={value:.65}
  if(balcony)for(const material of materials){
    const original=material.onBeforeCompile
    material.onBeforeCompile=(shader,renderer)=>{
      original(shader,renderer)
      shader.uniforms.aerialCity=aerial; shader.uniforms.districtFocus=districtFocus;shader.uniforms.ambientLift=ambientLift; shader.uniforms.airMoisture=airMoisture
      shader.vertexShader='varying float districtDepth;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n districtDepth=-mvPosition.z;')
      shader.fragmentShader='uniform vec3 aerialCity; uniform float districtFocus; uniform float ambientLift; uniform float airMoisture; varying float districtDepth;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float cityDepthFade=smoothstep(5.35,12.15,districtDepth)*districtFocus;
         float cityNearLift=1.+ambientLift*districtFocus*(1.-0.38*cityDepthFade);
         outgoingLight=mix(outgoingLight*cityNearLift,aerialCity,cityDepthFade*airMoisture);
         #include <opaque_fragment>`)
    }
    material.customProgramCacheKey=()=>material===materials[1]?'balcony-wind-and-aerial-v3':'balcony-aerial-v3'
  }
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
  const ground=balcony ? BALCONY_STREET_LEVEL : -1.05
  const roadZ=balcony?BALCONY_ROAD_Z:-.98
  const roadWidth=balcony?.46:.37
  const grade=balcony?makeCityGrade(root,ground):null
  const seatedGround=balcony?new T.Mesh(box,materials[0]):null
  if(seatedGround){
    seatedGround.name='balcony_original_room_view_ground'
    seatedGround.userData.decoration=seatedGround.userData.excludeFit=true
    seatedGround.position.set(-2,ground-.068,-2.26)
    seatedGround.scale.set(17,.125,5.55)
    // The previous color factor was supplied as instanceColor. The shared
    // material below shades the preserved room-view cube equivalently.
    seatedGround.material=materials[0].clone()
    root.add(seatedGround)
  }
  if(grade)grade.mesh.visible=false
  // A continuous piece of land, not the bottom part of the sky card. Its near
  // edge sits behind the room envelope; beyond the road, real lots meet it.
  if(balcony){
    add(0,'#545a60',-1.80,ground,roadZ,13.4,.010,roadWidth)
  }else{
    add(0,'#878173',.27,ground-.065,-1.27,10.5,.119,2.37)
    add(0,'#545a60',.13,ground,roadZ,8.55,.010,roadWidth)
  }
  for(const side of [-1,1]){
    const edge=roadZ+side*(roadWidth/2)
    // A live service street cuts through the *balcony* curb at the west gap.
    // Leave the right-window construction and its instance sequence intact.
    const sidewalk=balcony&&side<0?[[-8.5,-3.355],[-3.134,4.9]]:balcony?[[-8.5,4.9]]:[[-3.82,4.08]]
    for(const [from,to] of sidewalk){
      const middle=balcony?(from+to)*.5:.13, length=balcony?to-from:7.9
      add(0,'#ae9e88',middle,ground+.014,edge+side*.075,length,.026,.15)
      add(0,'#c3b39f',middle,ground+.028,edge+side*.008,length,.027,.025)
    }
    for(let i=0;i<29;i++){
      const x=-3.34+i*.251
      if(balcony&&side<0&&x>-3.36&&x<-3.13)continue
      add(0,'#9c8d79',x,ground+.021,edge+side*.076,.003,.011,.138)
      if(i%6===2)add(0,'#555953',x+.016,ground+.025,edge+side*.064,.041,.007,.062)
    }
  }
  for(let i=0;i<21;i++){
    const x=-2.85+i*.305
    add(0,'#b8b09b',x,ground+.0063,roadZ,.112,.002,.006)
    if(i%3===1)add(0,'#4b514e',x+.033,ground+.0058,roadZ+.096,.066,.002,.029,.17)
  }
  // The near property falls behind an actual retaining edge, with small
  // planted openings. Road and sidewalk read through the existing guard.
  for(let i=0;i<12;i++){
    const x=-2.32+i*.428
    if(i===5||i===8)continue
    const z=roadZ+.375+(i%3)*.024
    add(0,i%3===0?'#8e887a':'#aaa394',x,ground+.055,z,.406,.110,.074)
    add(0,'#c0b6a4',x,ground+.116,z,.420,.016,.089)
    add(0,'#788675',x,ground+.010,z+.09,.38,.016,.102)
  }
  if(balcony){
    // Below the balcony rail is a real paved forecourt, not a blank strip
    // of backdrop. Joints follow depth; small planting cuts break the surface.
    add(0,'#a59782',-1.95,ground+.006,roadZ+.512,13.2,.013,.282)
    add(0,'#b4a58e',-1.95,ground+.014,roadZ+.390,13.2,.017,.077)
    // The side of the west corner also has openings; it must not read as
    // an exposed blank wall at the cutoff of an identical row of blocks.
    for(const [i,x,z,w,d,h] of [
      [0,-2.83,-1.69,.56,.30,.48],
      [1,-3.67,-1.85,.62,.45,.66],
      [2,-4.43,-1.64,.44,.30,.51],
      [3,-5.08,-1.82,.67,.46,.74],
      [4,-5.95,-1.78,.82,.44,.62],
    ]){
      const base=ground+.015, y=base+h/2, roof=base+h, front=z+d/2, side=x-w/2
      add(0,i%2?'#bbb49e':'#c5b5a3',x,y,z,w,h,d)
      add(0,'#a6a093',x,roof+.010,z,w+.025,.024,d+.023)
      add(0,'#bab6a0',x-w*.12,roof+.052,z-.055,w*.36,.081,d*.52)
      const floors=i%2?3:2
      for(let f=0;f<floors;f++){
        const yy=base+h*.31+f*h*.23
        add(0,'#a69780',x,yy-.066,front+.019,w*.94,.017,.047)
        for(let n=0;n<3;n++){
          const xx=x+(n-1)*w*.263
          add(0,'#827f75',xx,yy,front+.003,w*.182,.115,.007)
          add((i*3+f+n)%5===1?3:0,'#63717c',xx,yy+.003,front+.007,w*.134,.089,.004)
        }
        for(let n=0;n<2;n++){
          const zz=z+(n-.5)*d*.38
          add(0,'#9f9580',side-.005,yy,zz,.009,.126,d*.27)
          add((i+f+n)%5===2?3:0,'#65717c',side-.010,yy+.003,zz,.006,.087,d*.18)
        }
      }
      add(0,'#736e61',x+w*.16,base+.077,front+.007,w*.35,.137,.012)
      add(0,'#777061',x,ground+.009,roadZ-.302,w*.78,.018,.12)
    }
    // Paver joints and lane paint continue west past the old mesh boundary.
    for(let i=0;i<18;i++){
      const x=-2.85-i*.306
      add(0,'#b8b09b',x-.305,ground+.0063,roadZ,.112,.002,.006)
      add(0,'#8d806e',x,ground+.014,roadZ+.516,.0036,.004,.274)
      if(i%4===0)add(0,'#5f6253',x,ground+.021,roadZ+.60,.196,.022,.081)
    }
    for(let i=0;i<24;i++){
      const x=-2.55+i*.242
      add(0,'#8d806e',x,ground+.014,roadZ+.516,.0036,.004,.274)
      if(i%6===1)add(0,'#87857a',x+.11,ground+.016,roadZ+.571,.100,.003,.084)
    }
    for(const x of [-1.30,.25,1.68]){
      const zz=roadZ+.521
      add(0,'#8b887a',x,ground+.037,zz,.260,.045,.149)
      add(0,'#677260',x,ground+.061,zz,.244,.010,.133)
      for(let i=0;i<5;i++){
        const tx=x-.088+i*.048
        add(1,i%2?'#79855c':'#697a54',tx,ground+.115+(i%3)*.027,zz,.120,.145,1,(i-2)*.22)
      }
    }
  }
  const farDrive=roadZ-roadWidth*.5-.161
  for(let i=0;i<12;i++){
    const x=-2.37+i*.443
    if(i%4===1)continue
    add(0,i%2?'#ab9982':'#c0b1a0',x,ground+.068,farDrive,.415,.135,.051,drivewayTwist(i))
    add(0,'#d0c6b6',x,ground+.14,farDrive,.428,.013,.060,drivewayTwist(i))
    add(0,'#ae9f87',x-.207,ground+.104,farDrive,.032,.205,.075)
    if(i%3===0){
      add(0,'#656760',x-.054,ground+.074,farDrive+.028,.14,.085,.007)
      for(let j=0;j<4;j++)add(0,'#96968b',x-.102+j*.031,ground+.075,farDrive+.033,.003,.075,.004)
    }
  }
  function drivewayTwist(i:number){return i%3===1?.027:0}
  // Only two quiet parked hatchbacks, tucked beside the curb; the moving
  // lanes remain independent and keep their existing focus/weather lifecycle.
  for(const [i,x] of (balcony?[-.80,1.49]:[.63,1.63]).entries()){
    const z=roadZ-roadWidth*.34
    add(0,i?'#748387':'#9f806a',x,ground+.034,z,.145,.042,.063)
    add(0,i?'#a1a5a0':'#b39b82',x-.017,ground+.061,z,.073,.028,.058)
    add(0,'#515c60',x-.006,ground+.062,z+.031,.058,.020,.003)
    for(const dx of [-.041,.045])for(const dz of [-.029,.029])
      add(0,'#454746',x+dx,ground+.021,z+dz,.027,.024,.013)
  }
  // Buildings stand on their plots. The front row is a mixture of low
  // terraces and apartment widths; distant roofs occupy entirely deeper lots.
  const houses: [number,number,number,number,number,string,string][] = balcony ? [
    [-2.05,-1.64,.51,-.55,3,'#c5b4a1','#968477'],[-1.45,-1.60,.47,-.71,3,'#d8c6a9','#998c73'],
    [-.92,-1.70,.51,-.30,4,'#d5c4b7','#937d76'],[-.34,-1.55,.44,-.76,3,'#bdc4ae','#818a76'],
    [ .19,-1.72,.52,-.50,4,'#ccbbab','#a1746b'],[ .90,-1.60,.55,-.69,3,'#e1d2bc','#a2927b'],
    [ 1.48,-1.69,.53,-.39,4,'#d4cab8','#859184'],[2.14,-1.60,.58,-.59,4,'#c9b6a8','#9b837a'],
  ] : [
    [-1.09,-1.38,.54,-.30,3,'#c3b9a8','#8a8978'],[-.44,-1.46,.49,.008,4,'#d4c6bd','#a48072'],
    [ .14,-1.33,.46,-.37,2,'#e0ceaf','#ae9275'],[.68,-1.43,.51,-.16,3,'#d0baa9','#997e74'],
    [1.34,-1.37,.50,-.27,3,'#c1c9b2','#879686'],[1.93,-1.43,.53,-.07,4,'#d9ceb7','#9b9182'],
    [2.59,-1.41,.54,-.31,3,'#d3c2b2','#a98673'],
  ]
  const backRoofs=balcony?[-.29,-.06,-.22,.065,-.12,.04,-.12]:[.15,.23,.06,.28,.085,.22,.12]
  backRoofs.forEach((roof,i)=>{
    const x=(balcony?-2.11:-1.18)+i*(balcony?.724:.576)
    const z=(balcony?-2.21:-1.97)-(i%3)*.065
    const w=.49+(i%5)*.033, d=.26+(i%2)*.075
    const color=['#b2b0a5','#bdb6a7','#a9aeb0'][i%3]
    const base=ground+.004
    add(0,color,x,(roof+base)*.5,z,w,roof-base,d)
    add(0,'#959a94',x,roof-.012,z,w+.015,.021,d+.013)
    add(0,'#a3ada5',x+w*.24,roof+.031,z,w*.26,.061,d*.44)
    add(0,'#c3c1b5',x-w*.09,roof+.013,z+d*.49,w,.023,.014)
    for(let f=0;f<4;f++){
      const y=roof-.108-f*.179
      add(0,'#a1a39b',x,y-.031,z+d*.51,w*.83,.016,.021)
      for(const side of [-1,1])add((i+f)%6===0?3:0,'#8d9b98',x+side*w*.22,y,z+d*.513,w*.21,.080,.004)
    }
  })
  for(const [i,[x,z,w,roof,floors,plaster,accent]] of houses.entries()){
    const close=i%3!==0, d=close?.25:.30, front=z+d/2
    const wall='#968674', slab=close?'#e4d9c5':'#c9c0b4'
    // Ground floor gates are part of the original building volume, not an exposed plinth.
    const base=ground+(balcony?.29:.21)+(i%3)*.013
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
    add(0,accent,hx,roof+.029,z-.041,w*.20,.057,.087)
    add(0,slab,hx,roof+.060,z-.041,w*.22,.007,.095)
    for(let t=0;t<(close?2:1);t++){
      const tx=x-w*.17+t*.024, ty=roof+.034+(i%3===1?.016:0)
      add(2,i%4===0?'#a68b45':'#44474a',tx,ty,z-.012,.035,.052,.035)
      for(let ring=0;ring<3;ring++) add(2,i%4===0?'#b49b54':'#535658',tx,ty-.014+ring*.013,z-.012,.037,.003,.037)
      add(2,i%4===0?'#d4b661':'#626569',tx,ty+.025,z-.012,.040,.005,.038)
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
      const y=roof-step*(floor+.61), bay=x+w*(i%2===0?-.11:.12), bw=w*(i%3===0?.58:.46)
      const glazing=rand()<.35?'#7d817e':'#565c58'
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
    const podium=ground
    add(0,close?'#baae9e':'#a39b8d',x,(base+podium)/2,z-.005,w+.006,base-podium,d-.002)
    const bayH=balcony?(close?.168:.135):.116
    const bayY=base-bayH*.62
    add(0,'#686462',x-w*.095,bayY,front-.002,w*.61,bayH,.009)
    add(0,'#c3b9a9',x-w*.095,bayY+bayH*.55,front+.007,w*.69,.009,.025)
    for(const r of [-.20,0,.20])add(0,'#9e9184',x+w*(r-.095),bayY,front+.004,.004,bayH,.003)
    add(0,'#615d50',x+w*.35,bayY,front-.001,w*.145,bayH,.004)
  }

  const trees: [number,number,number,number,string[]][] = balcony ? [
    [-2.0,-.84,-.81,.36,['#536741','#728048','#899452']],[-1.32,-1.49,-.27,.44,['#3c5945','#57795a','#748b61']],
    [-.49,-1.47,-.54,.34,['#53664a','#6f8254','#828753']],[.40,-1.44,-.45,.35,['#385e4a','#5c7960','#849961']],
    [1.16,-1.51,-.36,.42,['#4a6137','#71814a','#9b995a']],[2.11,-.86,-.72,.42,['#476348','#638166','#7d946d']],
    [-.31,-1.99,-.24,.31,['#77877a','#829484','#97a48d']],[2.53,-1.99,-.39,.38,['#728176','#85947e','#96a28b']],
    [-2.58,-1.51,-1.05,.27,['#4b5f3c','#697b4d','#828954']],[-3.39,-.84,-1.00,.42,['#445a46','#627c55','#7d8f66']],
    [-4.89,-1.57,-.91,.34,['#4c6547','#718554','#88945f']],[-6.35,-.87,-.91,.37,['#4c6243','#6d8553','#849464']],
  ] : [
    [-.77,-.74,-.48,.32,['#3d5944','#5d7654','#7e8b59']],[.03,-1.28,-.31,.29,['#456248','#678451','#8c9257']],
    [.62,-.69,-.31,.31,['#355841','#537353','#759260']],[1.40,-1.29,-.37,.30,['#445c38','#667a47','#869154']],
    [2.28,-.72,-.23,.36,['#476347','#6b8661','#8d9d6b']],[.31,-1.74,.018,.32,['#78887b','#889789','#a3ab93']],
  ]
  for(const [x,z,y,r,col] of trees){
    const fork=[x+r*.06,y-r*.67,z-.004]
    bough('#685747',[x-r*.035,ground,z],fork,.032)
    bough('#776651',[x+r*.04,ground,z+.002],[fork[0]-.004,fork[1]+.014,z-.002],.009)
    for(let n=0;n<8;n++){
      const a=n*2.4, dx=Math.cos(a)*r*(.55+rand()*.31)
      const yy=y+(rand()-.47)*r*.38-.15*r*Math.abs(dx/r)
      const zz=z+Math.sin(a)*r*.19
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
  const seatedCounts=instances.map(list=>list.length)
  const meshes:T.InstancedMesh[]=[]
  if(balcony)addBalconyDistrict(add,ground,roadZ,random(14932),bough)
  const sourced=balcony?loadBalconyModular(root,ground,onVisualChanged):null
  let balconyReady=false
  for (const [i,list] of instances.entries()){
    const mesh=new T.InstancedMesh(geos[i],materials[i],list.length)
    mesh.name=names[i]; mesh.userData.decoration=true
    list.forEach(({matrix,color},j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,color)})
    mesh.computeBoundingSphere();mesh.count=seatedCounts[i];meshes.push(mesh);root.add(mesh)
  }
  const target=materials.map(()=>new T.Color()), light=new T.Color(), groundTint=new T.Color('#878173')
  return {
    setPalette(p: ReturnType<typeof skyPalette>, phase: DayPhase, immediate: boolean, condition?:WeatherCondition) {
      const daylight = phase==='day'
      target[0].set(p.city).lerp(light.set(p.bot),daylight?.78:.28)
      target[1].set(p.tree).lerp(light.set(p.bot),daylight?.72:.23)
      target[2].copy(target[0])
      target[3].set(p.city).lerp(light.set(p.litWin),daylight?.56:Math.max(.82,p.litAlpha))
      if(grade){
        // A little urban bounce on street-facing material; no uniform blue veil.
        ambientLift.value=phase==='night'?1.32:phase==='dusk'?.17:0
        airMoisture.value=condition==='fog'?.83:condition==='rain'||condition==='heavy_rain'||condition==='thunder'?.74:.67
        aerial.value.set(p.mid).lerp(light.set(p.bot),phase==='night'?.39:.42)
        grade.soil.value.set('#878173').multiply(target[0])
      }
      if(immediate)materials.forEach((m,i)=>m.color.copy(target[i]))
    },
    tick(dt:number){
      materials.forEach((m,i)=>m.color.lerp(target[i],1-Math.exp(-dt*3)))
      if(seatedGround)seatedGround.material.color.copy(materials[0].color).multiply(groundTint)
      sourced?.update(Boolean(districtFocus.value),materials[0].color,balconyReady)
    },
    setActive(on:boolean){root.visible=on},
    setFocused(on:boolean,doorOpen=on){
      balconyReady=doorOpen
      if(!grade||!seatedGround||Boolean(districtFocus.value)===on)return
      districtFocus.value=on?1:0
      grade.mesh.visible=on
      seatedGround.visible=!on
      meshes.forEach((mesh,i)=>{mesh.count=on?instances[i].length:seatedCounts[i]})
    },
    breeze(dt:number,strength:number){
      if(strength)wind.value+=dt
      gust.value=strength
    },
    dispose(){
      parent.remove(root)
      for(const mesh of root.children)if(mesh instanceof T.InstancedMesh)mesh.dispose()
      sourced?.dispose();grade?.dispose();seatedGround?.material.dispose()
      box.dispose();crown.dispose();tube.dispose();materials.forEach(m=>m.dispose())
    },
  }
}

// Only visible and scheduled in deliberate balcony focus. All individual
// Vehicle subparts are merged. Only frustum-relevant cars draw, with one shared material.
function createStreetTraffic(parent:T.Group,onVisualChanged?:()=>void){
  const root=new T.Group()
  root.name='balcony_avenue_traffic';root.position.z=-BALCONY_STREET_SETBACK;root.userData.decoration=true;root.userData.excludeFit=true
  root.visible=false;parent.add(root)
  const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide})
  // Nonuniform headways with explicit between-car slots for the bus and auto.
  // Cars within a lane share its changing flow speed to prevent overtaking.
  const slots:[number,TravelDirection][]=[
    [.75,1],[-.61,-1],[1.48,1],[.69,-1],[-3.55,1],[-2.98,-1],
    [5.17,1],[3.56,-1],[-9.06,1],[-7.52,-1],[-14.44,1],[-14.51,-1],
    [-19.35,1],[-18.41,-1],[7.73,1],[7.62,-1],[-16.92,1],[-16.09,-1],[-11.72,1],[-12.02,-1],
    [-6.12,1],[-9.81,-1],[3.49,1],[-5.22,-1],[5.58,-1],[8.83,-1],
    [10.15,1],[11.45,-1],[12.80,1],[13.73,-1],
  ]
  // Preserve the historical random consumption before the weather particle setup.
  const looks=Array.from({length:2+3*3},()=>Math.random())
  const laneHalf=AVENUE_LANE_OFFSET
  const lengths=[.247,.282,.270,.247,.282] as const
  const widths=[.120,.120,.127,.120,.120] as const
  const cars=slots.map(([x,heading],i)=>{
    const lane=BALCONY_ROAD_Z-heading*laneHalf
    const shape=.92+looks[(i+3)%looks.length]*.14,variation=looks[(i+8)%looks.length]
    const mesh=createStreetCar(i%5,material,onVisualChanged)
    mesh.scale.set(shape,1,.95+variation*.11)
    mesh.rotation.y=heading>0?0:Math.PI
    mesh.position.set(x,BALCONY_STREET_LEVEL+.0051,lane)
    root.add(mesh)
    return {mesh,lane,heading,path:streetLoop(x,heading),length:lengths[i%5]*shape,width:widths[i%5]}
  })
  const bus=streetLoop(-2.14,-1),auto=streetLoop(-.53,1)
  const commute=createTechCommute(parent,BALCONY_STREET_LEVEL,BALCONY_ROAD_Z,BALCONY_STREET_SETBACK,onVisualChanged)
  const contacts=createStreetContact(parent,BALCONY_STREET_LEVEL,BALCONY_STREET_SETBACK,slots.length+2)
  const surfaces:StreetContactRow[]=[]
  const clock=streetClock(),framing=streetFrame(root)
  return {
    update(now:number,phase:DayPhase,active:boolean,animated:boolean,camera?:T.Camera){
      const dt=clock.advance(now,active&&animated)
      root.visible=active
      if(!active){commute.update(false,phase,bus.x,auto.x);contacts.update(false,phase,surfaces);return}
      framing.set(camera)
      const seconds=clock.seconds
      const eastDistance=dt*(.374+.056*Math.sin(seconds*.372+.61))
      const westDistance=dt*(.463+.062*Math.sin(seconds*.284+1.71))
      const height=BALCONY_STREET_LEVEL+.069
      const advance=(path:ReturnType<typeof streetLoop>,distance:number,lane:number,radius:number)=>{
        const visible=(x:number)=>framing.touches(x,height,lane,radius)
        const x=path.advance(distance,(exit,entry)=>!visible(exit)&&!visible(entry))
        return {x,visible:visible(x)}
      }
      const busLane=BALCONY_ROAD_Z+laneHalf, autoLane=BALCONY_ROAD_Z-laneHalf
      const busPose=advance(bus,westDistance,busLane,.367)
      const autoPose=advance(auto,eastDistance,autoLane,.135)
      surfaces.length=0
      surfaces.push({x:busPose.x,z:busLane,heading:-1,visible:busPose.visible,length:.67,width:.163},
        {x:autoPose.x,z:autoLane,heading:1,visible:autoPose.visible,length:.181,width:.090})
      commute.update(true,phase,busPose.x,autoPose.x,busPose.visible,autoPose.visible)
      material.color.set(phase==='night'?'#8e9bb3':phase==='dusk'?'#c6ab97':'#f3eee3')
      cars.forEach(({mesh,lane,heading,path,length,width})=>{
        const pose=advance(path,heading>0?eastDistance:westDistance,lane,.157)
        mesh.position.x=pose.x
        mesh.visible=pose.visible
        surfaces.push({x:pose.x,z:lane,heading,visible:pose.visible,length,width})
      })
      contacts.update(true,phase,surfaces)
    },
    dispose(){contacts.dispose();commute.dispose();parent.remove(root);cars.forEach(({mesh})=>mesh.geometry.dispose());material.dispose()},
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

export function createOutdoors(desk: Desk,onVisualChanged?:()=>void) {
  const { winSky, balcSky, plantU, plantL, bigPlant, win, balc } = desk.roomNodes
  const winMat = winSky.material as T.MeshBasicMaterial
  const balcMat = balcSky.material as T.MeshBasicMaterial

  // The weather canvas remains sky only. Drawing it first without a depth
  // write avoids it hiding terrain at either portal or from the room overview.
  winSky.position.set(.62,.20,-2.55);winSky.scale.set(6.8,4.6,1)
  balcSky.position.set(.03,.22,-2.48-BALCONY_STREET_SETBACK);balcSky.scale.set(13.6,8.8,1)
  winMat.depthWrite=balcMat.depthWrite=false
  winSky.renderOrder=balcSky.renderOrder=-100
  winSky.userData.decoration=balcSky.userData.decoration=true
  const skyTransform=new T.Matrix4(), inverseBalcony=new T.Matrix4()
  const fitBalconySky=(camera?:T.PerspectiveCamera)=>{
    if(!camera){
      if(!balcSky.matrixAutoUpdate){balcSky.matrixAutoUpdate=true;balcSky.updateMatrix()}
      return
    }
    // A wall-aligned card is clipped by far=10 on the grazing left rays.
    // Reuse the same two triangles, just face the deliberate balcony camera.
    const depth=Math.min(7.4,camera.far*.74)
    // Cover the asymmetric projection as well as the nominal field of view.
    // Phones offset the optical center to hold the balcony rail in frame.
    const projection=camera.projectionMatrix.elements
    const halfW=depth/projection[0],halfH=depth/projection[5]
    skyTransform.makeScale(halfW*2.15,halfH*2.15,1).setPosition(halfW*projection[8],halfH*projection[9],-depth)
    camera.updateWorldMatrix(true,false);balc.updateWorldMatrix(true,false)
    balcSky.matrixAutoUpdate=false
    balcSky.matrix.copy(inverseBalcony.copy(balc.matrixWorld).invert()).multiply(camera.matrixWorld).multiply(skyTransform)
    balcSky.matrixWorldNeedsUpdate=true
  }
  const maps=vistaSurfaces()
  const winVista = createVista(win, false, maps)
  const balcVista = createVista(balc, true, maps, onVisualChanged)
  const precinct=createBalconyPrecinct(balc,onVisualChanged)
  // Keep the city fixed in the same coordinates as the road and all movers.
  const horizon=createBalconyHorizon(precinct.district)
  let expandedCamera:{camera:T.PerspectiveCamera;far:number}|undefined
  function streetFar(camera?:T.PerspectiveCamera){
    if(expandedCamera&&expandedCamera.camera!==camera){
      expandedCamera.camera.far=expandedCamera.far;expandedCamera.camera.updateProjectionMatrix();expandedCamera=undefined
    }
    if(camera&&!expandedCamera){
      expandedCamera={camera,far:camera.far};camera.far=Math.max(29,camera.far);camera.updateProjectionMatrix()
    }
  }
  const traffic=createStreetTraffic(precinct.frame,onVisualChanged)
  const pedestrians=createBalconyPedestrians(precinct.frame,BALCONY_STREET_LEVEL,BALCONY_STREET_SETBACK,{frontage:true})
  const winRain = createRainField(0.46, 0.78, 42, -0.07)
  win.add(winRain.lines)
  const balcRain = createRainField(0.32, 0.74, 28, -0.04)
  balc.add(balcRain.lines)

  const bird = createBirdMesh()
  const winBird = bird.root
  win.add(winBird)

  let lastKey = ''
  let prevNow = 0
  let birdClock = 0, roostClock=0
  const headRest=bird.crown.position.clone()
  let wasWindowFocused = false, fleetPrefetched=false, stoneAsked=false, disposed=false
  let porchStone:T.Texture|undefined
  let rainTree:ReturnType<typeof addBalconyRaintree>|undefined

  function update(
    now: number,
    snap: WeatherSnapshot,
    opts: { reduced: boolean; rightOpen: boolean; balconyOpen: boolean; hidden: boolean; balconyFocus?:boolean; windowFocused?:boolean; rightVisible?:boolean; balconySkyCamera?:T.PerspectiveCamera },
  ) {
    const balconyActive=!!opts.balconyFocus&&opts.balconyOpen&&!opts.hidden
    if(typeof window!=='undefined'&&opts.balconyOpen&&!opts.hidden&&!fleetPrefetched){
      fleetPrefetched=true;preloadStreetFleet()
    }
    if(typeof document!=='undefined'&&typeof document.createElementNS==='function'&&opts.balconyOpen&&!opts.hidden&&!stoneAsked){
      stoneAsked=true
      new T.TextureLoader().load('/scene-art/balcony-sandstone.webp', map=>{
        if(disposed){map.dispose();return}
        const deck=balc.getObjectByName('balcony_terrace_deck')
        if(!(deck instanceof T.Mesh)||!(deck.material instanceof T.MeshStandardMaterial)){map.dispose();return}
        porchStone=map
        map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2.5,1);map.anisotropy=4
        deck.material.map=map;deck.material.bumpMap=map;deck.material.bumpScale=.0019
        deck.material.color.set('#c4b3a6');deck.material.roughness=.88;deck.material.needsUpdate=true
        onVisualChanged?.()
      },undefined,()=>{})
    }
    streetFar(balconyActive?opts.balconySkyCamera:undefined)
    fitBalconySky(balconyActive?opts.balconySkyCamera:undefined)
    horizon.update(opts.balconyOpen&&!opts.hidden,balconyActive?opts.balconySkyCamera:undefined,snap.dayPhase,snap.condition)
    balcVista.setFocused(false,false)
    balcVista.setActive(!balconyActive)
    precinct.update(balconyActive,opts.balconyOpen&&!opts.hidden,snap.dayPhase)
    if(opts.balconyOpen&&!opts.hidden&&!rainTree)rainTree=addBalconyRaintree(precinct.frame,{onVisualChanged})
    if(balconyActive)rainTree?.setLight(snap.dayPhase)
    const rainTreeAnimating=rainTree?.update(now,opts.reduced||opts.hidden||!balconyActive)??false
    // The right window's forced-perspective set stands on a different grade.
    // Its ground cube and sky cannot share the exposed balcony camera: they
    // would mask the real street and leave a floating strip across its view.
    winVista.setActive(!balconyActive)
    winSky.visible=!balconyActive
    const key = snap.dayPhase + '|' + snap.condition
    if (key !== lastKey) {
      const previous = lastKey
      lastKey = key
      const palette = skyPalette(snap.dayPhase, snap.condition)
      winVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced)
      balcVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced, snap.condition)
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
    const rightActive=!balconyActive&&animateWeather&&opts.rightOpen&&(opts.rightVisible??true)
    winVista.breeze(dt,rightActive&&(opts.windowFocused||snap.dayPhase!=='night'||rainy)?(rainy?1.24:snap.dayPhase==='night'?.73:1):0)
    balcVista.breeze(dt,animateWeather&&balconyActive?(rainy?1.22:.87):0)
    traffic.update(now,snap.dayPhase,!!opts.balconyFocus&&opts.balconyOpen&&!opts.hidden,animateWeather,opts.balconySkyCamera)
    pedestrians.update(now,snap.dayPhase,balconyActive,animateWeather,opts.balconySkyCamera)

    // Exterior rain particles only
    winRain.lines.visible = rainy && !balconyActive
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
      bigPlant.rotation.z = Math.sin(t * 0.9 + 1.1) * (amp * 0.7)
      plantU.rotation.z = Math.sin(t * 0.8 + 2.4) * (amp * 0.45)
      plantL.rotation.z = Math.cos(t * 0.85 + 0.7) * (amp * 0.5)
    } else {
      bigPlant.rotation.z = 0
      plantU.rotation.z = 0
      plantL.rotation.z = 0
    }

    // On reveal the pigeon is already grounded on its outer stone sill.
    const birdWeather=!balconyActive&&!rainy&&!opts.hidden&&opts.rightOpen
    const roosting=opts.reduced||snap.dayPhase==='night'
    const quietLook=birdWeather&&rightActive&&roosting&&!!opts.windowFocused
    if(quietLook)roostClock+=dt
    if(opts.windowFocused&&!wasWindowFocused)birdClock=0
    wasWindowFocused=!!opts.windowFocused
    if(birdWeather&&rightActive&&!roosting)birdClock+=dt
    const cycle=(birdClock+1.44)%30
    winBird.visible=birdWeather&&(roosting||cycle<12.5)
    if(winBird.visible){
      const landing=roosting?0:1-T.MathUtils.smoothstep(cycle,0,1.43)
      const launch=roosting?0:T.MathUtils.smoothstep(cycle,10.9,12.5)
      const flight=Math.max(landing,launch)
      const gather=roosting?0:T.MathUtils.smoothstep(cycle,10.55,10.89)*(1-T.MathUtils.smoothstep(cycle,10.89,11.19))
      const t=roosting?roostClock:cycle, looking=quietLook||(!roosting&&rightActive)
      winBird.position.set(-.134-landing*.31+launch*.49,-.394+flight*.122-gather*.0025,-.017-flight*.089)
      winBird.scale.setScalar(1.49)
      winBird.rotation.y=-.22+(launch-landing)*-.26
      winBird.rotation.z=flight*(launch>landing?.24:-.16)-gather*.13
      bird.crown.position.copy(headRest)
      bird.crown.position.x+=looking?.0013*Math.sin(t*2.2)*(1-flight):0
      bird.crown.position.y+=looking?.0012*Math.sin(t*2.65)*(1-flight):0
      bird.crown.rotation.y=looking?(.15*Math.sin(t*1.01)+.15*Math.sin(t*.63))*(1-flight):0
      bird.crown.rotation.z=looking?(.085*Math.sin(t*1.81)-gather*.20)*(1-flight):0
      bird.poseHead()
      const amplitude=T.MathUtils.smoothstep(flight,.015,.28)
      bird.wings.forEach((wing,i)=>{
        const side=i===0?-1:1
        wing.rotation.y=side*amplitude*.79
        wing.rotation.x=side*(amplitude*(.31+.49*Math.sin(cycle*28))+(looking?.016*Math.sin(t*2.65):0))
      })
    }

    const pal = skyPalette(snap.dayPhase, snap.condition)
    return {
      spillColor: pal.spillColor,
      spillMult: pal.spillMult,
      animating: rainTreeAnimating || (animateWeather && (rainy || (opts.rightOpen && !opts.hidden))),
    }
  }

  return {
    update,
    dispose() {
      disposed=true;streetFar();porchStone?.dispose();rainTree?.dispose();horizon.dispose();winVista.dispose(); balcVista.dispose();traffic.dispose();pedestrians.dispose();precinct.dispose()
      maps.leaf.dispose();maps.plaster.dispose()
      winRain.geo.dispose(); winRain.mat.dispose()
      balcRain.geo.dispose(); balcRain.mat.dispose()
      win.remove(winBird)
      bird.dispose()
    },
  }
}
