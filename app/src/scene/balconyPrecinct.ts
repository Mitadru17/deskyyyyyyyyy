import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AVENUE_HALF_WIDTH,AVENUE_CENTER,STREET_EAST,STREET_WEST} from './streetMotion'
import {BALCONY_STREET_LEVEL as GRADE,BALCONY_STREET_SETBACK as SETBACK} from './walkoutBalcony'

export const PRECINCT_WALK_EDGES={near:[-.895,-.797],far:[-1.515,-1.375],y:.027} as const
const URL='/models/bengaluru-precinct/'
type Phase='day'|'dawn'|'dusk'|'night'
type Batch='asphalt'|'pavers'|'plaster'|'dark'|'light'|'green'
const R=AVENUE_CENTER
const ANGLE=-.43

export function createBalconyPrecinct(parent:T.Group,onVisualChanged?:()=>void){
  const frame=new T.Group()
  frame.name='balcony_precinct_frame'
  frame.userData.decoration=frame.userData.excludeFit=true
  frame.visible=false
  // Undo the parent veranda's architectural shear/elongation for all
  // street furniture/traffic, then deliberately recede down the left.
  // The avenue pivot stays where the old centered street actually appeared.
  frame.matrixAutoUpdate=false
  const physicalScale=2.35, nearerGrade=.60
  const inverseRake=new T.Matrix4().set(1,0,-.68,0,0,1,0,0,0,0,1/1.6,0,0,0,0,1)
  frame.matrix.copy(inverseRake)
    .multiply(new T.Matrix4().makeTranslation(.80,GRADE+nearerGrade,(R-SETBACK)*1.6-.78))
    .multiply(new T.Matrix4().makeRotationY(ANGLE))
    .multiply(new T.Matrix4().makeScale(physicalScale,physicalScale,physicalScale))
    .multiply(new T.Matrix4().makeTranslation(-1.005,-GRADE,-(R-SETBACK)))
  parent.add(frame)
  const district=new T.Group()
  district.name='bengaluru_photo_matched_precinct'
  district.position.z=-SETBACK;frame.add(district)
  const builder:Record<Batch,T.BufferGeometry[]>={asphalt:[],pavers:[],plaster:[],dark:[],light:[],green:[]}
  const material:Partial<Record<Batch,T.MeshBasicMaterial>>={}
  const matFiles={asphalt:'avenue-asphalt.webp',pavers:'slab-pavement.webp',plaster:'mottled-plaster.webp'} as const
  const v=new T.Vector3(), c=new T.Color()
  let p=1988263
  const rnd=()=>{p=(Math.imul(p,1664525)+1013904223)>>>0;return p/4294967296}
  function add(g:T.BufferGeometry,b:Batch,color:string,x:number,y:number,z:number,rotate=0,axis=true){
    if(rotate)g.rotateY(rotate)
    g.translate(x,GRADE+y,z)
    const pos=g.getAttribute('position'), norm=g.getAttribute('normal'), uv=g.getAttribute('uv')
    const colors=new Float32Array(pos.count*3)
    c.set(color)
    for(let j=0;j<pos.count;j++){
      v.fromBufferAttribute(norm,j)
      const frontShade=.79+.24*Math.max(0,v.y)+.11*Math.max(0,-v.x)+.05*Math.max(0,v.z)
      const tint=b==='light'?1:frontShade
      colors.set([c.r*tint,c.g*tint,c.b*tint],j*3)
      if((b==='asphalt'||b==='pavers')&&axis)uv.setXY(j,pos.getX(j)/(b==='asphalt'?.48:.119),pos.getZ(j)/(b==='asphalt'?.48:.119))
      if(b==='plaster'&&axis)uv.setXY(j,(Math.abs(v.z)>.5?pos.getX(j):pos.getZ(j))/.35,pos.getY(j)/.35)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    builder[b].push(g.index?g.toNonIndexed():g)
    if(g.index)g.dispose()
  }
  const box=(b:Batch,color:string,x:number,y:number,z:number,w:number,h:number,d:number,rotate=0)=>add(new T.BoxGeometry(w,h,d),b,color,x,y,z,rotate)
  function limb(a:number[],b:number[],r:number,trunk=true){
    const from=new T.Vector3(a[0],a[1],a[2]), to=new T.Vector3(b[0],b[1],b[2]), size=to.clone().sub(from)
    const geo=new T.CylinderGeometry(r*(trunk?.60:.88),r,size.length(),7)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),size.normalize()))
    const m=from.lerp(to,.5)
    add(geo,'dark',trunk?'#5c513e':'#806a4f',m.x,m.y,m.z)
  }
  // Road where the vehicles actually are: asphalt continues under both
  // ends and through the block. Sidewalk roofs do not mask the road.
  box('dark','#878370',-1.90,-.022,-7.3,44,.031,24.8)
  const roadWidth=STREET_EAST-STREET_WEST+3.85,roadMiddle=(STREET_EAST+STREET_WEST)/2+.825
  box('asphalt','#afa9a1',roadMiddle,0,R,roadWidth,.009,AVENUE_HALF_WIDTH*2)
  for(const side of [-1,1]){
    const z=R+side*.304
    box('pavers','#c4b19a',-2.1,.015,z,38.8,.024,side>0?.146:.153)
    box('dark','#9c9586',-2.1,.013,R+side*.227,38.8,.028,.013)
    for(let j=0;j<80;j++){
      const x=-12.9+j*.315
      box('dark',j%3===1?'#8f8776':'#b4ab96',x,.027,R+side*.230,.31,.010,.025)
      if(j%6===1)box('dark','#554f46',x,.028,R+side*.281,.064,.003,.043)
    }
  }
  for(let j=0;j<62;j++){
    const x=-19+j*.565
    box('dark','#ada48a',x,.0058,R,.136+(j%3)*.014,.0014,.006)
    if(j%5===2)box('asphalt','#908a82',x+.07,.0054,R+.104,.085,.0008,.142,-.22)
  }
  box('pavers','#aaa08a',-1.4,.009,-1.67,19.0,.017,.45)
  box('pavers','#92836e',-1.4,.009,-.62,19.0,.017,.32)
  for(const [i,x] of [-4.64,-2.40,-.49,.81,2.08,3.65,5.4].entries()){
    box('dark','#6e685a',x,.017,-.751,.18,.025,.108)
    box('green','#677f40',x,.032,-.748,.155,.012,.088)
    if(i%2===0)box('dark','#918b78',x-.14,.044,-.722,.086,.029,.046)
  }

  // continuous low frontages with stone caps and real gates, all behind the
  // broad walking strip. The nearest building is not a background billboard.
  const plots=[
    [-3.74,.72,-2.03,.62,.68,3,'#b1ad9c','#7f8879'],
    [-2.81,.84,-2.07,.73,.71,3,'#b0b1a1','#898777'],
    [-1.76,.92,-2.08,.82,.79,4,'#adaba4','#817766'],
    [-.59,1.12,-2.10,.90,.88,4,'#e3d5b7','#805b42'],
    [.63,1.19,-2.12,.98,.93,4,'#dbd8bd','#a6ad92'],
    [2.09,1.62,-2.11,1.04,1.78,6,'#e4d7b8','#95917b'],
    [3.82,1.23,-2.13,.94,1.39,5,'#cdbea6','#a18070'],
    [5.28,1.38,-2.17,1.00,1.36,5,'#bcb7a3','#879185'],
  ] as const
  for(const [i,[x,w,z,d,h,floors,wall,accent]] of plots.entries()){
    const front=z+d/2, side=x-w/2, storey=(h-.08)/floors
    const main=i===5, sage=i===4
    const stoopFront=Math.min(-1.497,front+.235),stoopBack=front-.015
    if(stoopFront>stoopBack)box('pavers','#d1c6ae',x,.040,(stoopFront+stoopBack)*.5,w+.078,.034,stoopFront-stoopBack)
    box('plaster','#948573',x,.087,z,w+.025,.15,d+.015)
    box('plaster',wall,x,(h+.13)*.5,z,w,h-.13,d)
    if(!main&&!sage)box('plaster',accent,x+w*.338,h*.49,front+.003,w*.307,h*.88,.007)
    if(sage){
      // Rounded-looking projected stair bay with shallow angled cheeks. It
      // is a different house typology, not another stacked balcony strip.
      box('plaster',wall,x-w*.085,h*.52,front+.039,w*.53,h*.86,.085)
      for(const flank of [-1,1])box('plaster',accent,x-w*.085+flank*w*.284,h*.52,front+.035,w*.11,h*.86,.051,flank*.46)
      box('plaster',wall,x-w*.085,h*.982,front+.039,w*.62,.023,.13)
    }
    box('dark','#8b8678',x,h+.015,z,w+.035,.029,d+.041)
    box('plaster',wall,x,h+.064,front,w,.083,.030)
    box('plaster',wall,side,h+.064,z,.031,.083,d)
    box('plaster',accent,x+w*.24,h+.116,z-d*.17,w*.31,.188,d*.42)
    box('plaster',wall,x+w*.24,h+.217,z-d*.17,w*.33,.027,d*.44)
    for(let tank=0;tank<(sage?2:1);tank++)
      add(new T.CylinderGeometry(.049,.049,.079,14),'dark',i===3?'#ae8343':'#4b4c45',x-w*.22+tank*.114,h+.071,z-d*.065)
    // Express the building mass before adding surface treatment: vertical
    // concrete bays, real roof coping and a recessed ventilated service core.
    if(main){
      for(const side of [-1,1]){
        const tx=x+side*w*.452
        box('plaster','#c8bd9e',tx,h*.55,front+.019,w*.060,h*.88,.049)
        box('dark','#8c8270',tx-w*.034,h*.55,front+.045,.009,h*.87,.006)
      }
      box('plaster','#c9bda3',x-w*.16,h+.070,front+.015,w*.73,.045,.075)
      box('dark','#83796b',x+w*.32,h*.595,front+.016,w*.164,h*.83,.019)
      for(let panel=0;panel<5;panel++)
        box('plaster',panel%2?'#aaa38d':'#bdb499',x+w*(.255+panel*.032),h*.595,front+.032,.014,h*.824,.016)
    }else if(!sage){
      const tx=x+w*.435
      box('plaster',i%2?'#b9ad92':'#aaa891',tx,h*.534,front+.014,w*.072,h*.83,.034)
      box('dark','#7d786c',tx-w*.049,h*.534,front+.030,.007,h*.83,.007)
      for(let f=0;f<floors;f++){
        const y=.115+storey*(f+.12)
        box('plaster',i%2?'#c0ad91':'#c1bfab',x+w*.327,y,front+.012,w*.272,.018,.034)
      }
    }
    for(let f=0;f<floors;f++){
      const yy=.12+storey*(f+.55), isLit=main?(f===1||f===3||f===5):((f+2*i)%7===2)
      // Right focal building: truly inset warm window bays; deep thin cast
      // shadow, grillwork and planter boxes below the original balcony slab.
      const bx=main?x-w*.115:sage?x-w*.087:x-w*(i===3&&f%2===0?.19:.14)
      const bw=main?w*.58:sage?w*.41:w*(i===3&&f%2===0?.46:.52), bh=Math.min(.198,storey*.69)
      if(sage){
        const railY=yy-bh*.52, z=front+.084
        box('plaster','#adb2a1',bx,railY,z,bw+.049,.021,.041)
        box('dark','#747a70',bx,yy,z,bw,bh,.009)
        for(let j=0;j<4;j++){
          const tx=bx+(j-1.5)*bw*.246
          box(f===2&&j===1?'light':'dark',f===2&&j===1?'#e3b38a':'#9a9c8f',tx,yy,z+.010,bw*.221,bh*.90,.009)
          box('dark','#c2c2b4',tx-bw*.114,yy,z+.018,.010,bh,.006)
        }
        box('dark','#6a6b5d',x+w*.351,yy,front+.009,w*.104,bh*.81,.028)
        continue
      }
      box('dark','#4c4a40',bx,yy,front+.003,bw+.024,bh+.025,.009)
      box('dark',isLit?'#836957':'#788078',bx,yy,front+.012,bw*.94,bh*.92,.003)
      if(isLit){
        // Separated household lights, with broad grey daylight glass beside
        // warm curtains. Do not light the entire floor as one yellow panel.
        const shift=(i+f)%2===0?.15:-.11
        box('light','#dbac72',bx+bw*shift,yy,front+.015,bw*.46,bh*.87,.004)
        for(let curt=0;curt<6;curt++)box('dark',curt%3===1?'#bc9c7d':'#e3c19c',bx+bw*(shift+(curt-2.5)*.051),yy,front+.019,bw*.015,bh*.86,.003)
      }
      for(let j=0;j<5;j++)box('dark',j===2?'#61645b':'#514f43',bx+(j-2)*bw*.204,yy,front+.015,.005,bh,.006)
      // Each floor has a separated second opening in a white stone frame.
      if(!main&&i%3!==0){
        const tx=x+w*.272
        box('plaster','#beb8a1',tx,yy,front+.006,w*.186,bh*.79,.011)
        box('dark','#777a74',tx,yy,front+.014,w*.142,bh*.68,.010)
        box('dark','#968f7c',tx,yy,front+.023,.004,bh*.63,.007)
      }
      if(main||i%2!==0){
        const deep=main?.107:.061
        box('plaster',wall,bx,yy-bh*.58,front+deep*.42,bw+.075,.043,deep)
        box('dark',main?'#817964':'#8e7d65',bx,yy-bh*.70,front+deep*.36,bw+.065,.009,deep*.81)
        box('dark','#5a5649',bx,yy-bh*.23,front+deep*.93,bw+.046,.008,.008)
        for(const returnSide of [-1,1]){
          box('plaster',wall,bx+returnSide*bw*.56,yy-bh*.40,front+deep*.47,.027,bh*.37,deep*.82)
          box('dark','#777264',bx+returnSide*bw*.56,yy-bh*.22,front+deep*.47,.031,.007,deep*.86)
        }
        for(let bar=0;bar<9;bar++)
          box('dark','#57594f',bx+(bar-4)*bw*.127,yy-bh*.40,front+deep*.93,.004,bh*.35,.005)
        if((f+i)%3!==0){
          const tx=bx+bw*.25
          box('dark','#807761',tx,yy-bh*.47,front+deep*.76,bw*.23,.020,.035)
          for(let n=0;n<5;n++){
            const stemX=tx+(n-2)*bw*.039,stemY=yy-bh*.36
            const g=new T.IcosahedronGeometry(.012+rnd()*.008,1)
            g.scale(1,1.48,.64)
            add(g,'green',n%2?'#687d48':'#788854',stemX,stemY+.019*rnd(),front+deep*.79)
          }
        }
      }else box('plaster',accent,bx,yy+bh*.57,front+.022,bw+.055,.019,.050)
      const small=x+w*.35
      box('dark','#615c51',small,yy+.012,front+.008,w*.133,bh*.81,.009)
      for(let n=0;n<4;n++)box('dark','#938b79',small,yy+(.12+n*.24-.5)*bh,front+.014,w*.126,.003,.004)
      for(let n=0;n<3;n++){
        const zz=z+(n-1)*d*.27
        box('dark','#746f61',side-.006,yy,zz,.010,bh*.88,d*.13)
        box((i+f+n)%9===0?'light':'dark',(i+f+n)%9===0?'#bc9a67':'#777c77',side-.013,yy,zz,.004,bh*.72,d*.10)
      }
    }
    // Rain pipes, blank plaster between apertures and damp shadow shaped
    // below each ledge break up the profile of the neighbouring walls.
    for(const a of [-1,1]){
      const tx=x+a*w*.456
      limb([tx,.104,front+.012],[tx,h*.976,front+.012],.004,false)
      box('plaster',wall,tx-a*w*.015,h*.899,front+.020,w*.075,.016,.013)
    }
    const edge=-1.535
    const gateWidth=w*.43, gx=x+w*.18
    box('plaster',wall,x-w*.32,.052,edge,w*.316,.104,.039)
    box('plaster',wall,x+w*.42,.052,edge,w*.19,.104,.039)
    for(const end of [-1,1]){
      box('plaster','#aba28e',gx+end*gateWidth*.52,.074,edge,.034,.148,.045)
      box('dark','#544c3e',gx+end*gateWidth*.52,.151,edge,.044,.015,.053)
    }
    for(let gate=0;gate<7;gate++)
      box('dark','#5c5b4f',gx,.022+gate*.014,edge-.011,gateWidth,.008,.005)
    if(i%2===1)box('light','#d59b52',gx-gateWidth*.55,.116,edge+.021,.023,.020,.006)
  }
  // Low older houses follow the westward road into the canopy. These
  // connect the foreground continuously into the farther tree canopy.
  for(const [i,x] of [-8.4,-7.55,-6.68,-5.77,-4.93,-4.27].entries()){
    const z=-1.98, w=.57+(i*11%3)*.072, h=.26+(i*17%6)*.028
    const plaster=['#c3b9a1','#d4c3a6','#c7bea3','#b9b7a5','#d9c5a9','#bdac90'][i]
    const awning=['#a17c62','#988b70','#b29c7f','#7e8375','#a89f82','#877561'][i]
    box('plaster',plaster,x,h/2,z,w,h,.535)
    box('plaster',awning,x,h+.022,z,w+.075,.033,.595)
    box('plaster',plaster,x+w*.21,h+.087,z-.12,w*.26,.105,.215)
    box('dark','#7f776a',x+.12,.058,z+.273,.135,.116,.016)
    for(const side of [-1,1]){
      box('dark','#7f776a',x+side*w*.24,h*.57,z+.275,w*.197,.088,.016)
      box(side===(-1)**i?'light':'dark',side===(-1)**i?'#d4ae7e':'#9d9f8c',x+side*w*.24,h*.57,z+.284,w*.169,.068,.008)
    }
    const capping='#aaa087'
    box('plaster',capping,x,.042,-1.552,w+.090,.084,.035)
    box('dark','#807762',x,.083,-1.552,w+.090,.010,.041)
  }

  // Warm kirana under its low corrugated canopy. Separate CC0 interior
  // shop GLB mounts inside the same footprint as the proxy shelving.
  box('plaster','#867765',1.31,.133,-1.648,.62,.24,.050)
  box('light','#edc57d',1.31,.110,-1.615,.53,.171,.008)
  add(new T.BoxGeometry(.67,.025,.155).rotateX(.32),'plaster','#d0c0a5',1.31,.244,-1.615)
  for(let n=0;n<20;n++){
    const x=1.31+(n-9.5)*.031, stripe=n%3===1?'#ae9772':'#c2ac88'
    add(new T.BoxGeometry(.026,.010,.159).rotateX(.32),'dark',stripe,x,.254,-1.614)
    box('dark',stripe,x,.214,-1.539,.028,.025,.012)
  }
  for(const x of [1.020,1.600])limb([x,.026,-1.550],[x,.216,-1.550],.005,false)
  for(let n=0;n<42;n++){
    const col=['#ac6340','#bdad64','#91492c','#8d9270','#ba9e76','#667350'][n%6]
    box('dark',col,1.31+(n%14-6.5)*.032,.051+Math.floor(n/14)*.042,-1.604,.014+.009*rnd(),.013+.01*rnd(),.009)
  }

  const focalPools:Array<[number,number]>=[]
  for(const [i,x] of [-3.85,-2.49,-1.02,.18,1.85,3.15,5.04].entries()){
    const z=i%2===0?-1.54:-.77, h=.345+(i%3)*.046
    limb([x,.024,z],[x,h,z],.007,false)
    limb([x,h,z],[x+.026,h+.028,z+(i%2?-.09:.09)],.004,false)
    const tipZ=z+(i%2?-.092:.092)
    box('dark','#665b49',x+.027,h+.025,tipZ,.038,.012,.023)
    box('light','#ffd496',x+.027,h+.020,tipZ,.030,.004,.016)
    focalPools.push([x+.027,tipZ+(i%2?-.063:.063)])
  }
  // Continuous cables silhouette against the farther tree crowns while
  // a small trunk rhythm gives authentic irregular visual depth.
  const wire=(x0:number,x1:number,z:number,yy:number)=>{
    for(let j=0;j<12;j++){
      const s=j/12,t=(j+1)/12
      const y=(u:number)=>yy-.07*Math.sin(u*Math.PI)
      const a=x0+(x1-x0)*s,b=x0+(x1-x0)*t
      limb([a,y(s),z],[b,y(t),z],.0016,false)
    }
  }
  for(const y of [.62,.64])wire(-3.6,3.70,-1.54,y)
  for(const [i,x] of [-3.39,-1.65,-.44,.98,2.93,4.21,4.94].entries()){
    const z=-1.542-(i%2)*.19,h=.42+(i*11%5)*.092
    limb([x,0,z],[x+.05,h,z-.069],.016,true)
    for(let l=0;l<4;l++){
      const angle=l*2.4, cx=x+.05+Math.cos(angle)*.13, cz=z-.09+Math.sin(angle)*.10
      limb([x+.016,h*.65,z],[cx,h+.008,cz],.007,true)
      for(let n=0;n<27;n++){
        const radius=.155*Math.sqrt(rnd()),theta=rnd()*6.283
        const tx=cx+Math.cos(theta)*radius, tz=cz+Math.sin(theta)*radius*.69
        const ty=h+(rnd()-.35)*.132+(1-radius/.155)*.027
        const r=.022+.019*rnd(), w=r*(.41+.29*rnd())
        const leaf=new T.BufferGeometry()
        leaf.setAttribute('position',new T.Float32BufferAttribute([-r,0,0, -r*.16,0,w, 0,w*.27,0, r,0,0, -r*.16,0,-w],3))
        leaf.setAttribute('uv',new T.Float32BufferAttribute([0,.5,.4,1,.45,.5,1,.5,.4,0],2))
        leaf.setIndex([0,2,1,2,3,1,0,4,2,4,3,2])
        leaf.computeVertexNormals()
        leaf.rotateX((rnd()-.5)*1.45)
        leaf.rotateZ((rnd()-.4)*1.45)
        add(leaf,'green',['#61734d','#4c6646','#6e7e50','#5b7144','#73825b','#516047'][n%6],tx,ty,tz,rnd()*6.283)
      }
    }
  }
  for(const batch of Object.keys(builder) as Batch[]){
    const geometries=builder[batch]
    const geometry=mergeGeometries(geometries)
    for(const g of geometries)g.dispose()
    const m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:batch==='green'?T.DoubleSide:T.FrontSide})
    material[batch]=m
    const mesh=new T.Mesh(geometry,m)
    mesh.name='precinct_'+batch
    mesh.userData.decoration=mesh.userData.excludeFit=true
    district.add(mesh)
  }
  const glows=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{gain:{value:.19}},
    vertexShader:`varying vec2 pt;void main(){pt=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pt;uniform float gain;void main(){float a=pow(max(0.,1.-dot(pt,pt)),2.35);gl_FragColor=vec4(.92,.54,.20,a*gain); #include <colorspace_fragment> }`.replace(' #include','\n#include').replace('fragment> }','fragment>\n}'),
  }),focalPools.length)
  glows.name='precinct_soft_amber_pools'
  glows.userData.decoration=glows.userData.excludeFit=true
  for(const [i,[x,z]] of focalPools.entries()){
    const poolPose=new T.Matrix4().makeRotationX(-Math.PI/2).scale(new T.Vector3(.25,.24,1)).setPosition(x,GRADE+.029,z)
    glows.setMatrixAt(i,poolPose)
  }
  district.add(glows)

  const shade=new T.Color(), colors:Record<Batch,string>={asphalt:'#e5e0d8',pavers:'#f4eee5',plaster:'#fff9ee',dark:'#f1ecdc',light:'#ffe5bc',green:'#eef1ce'}
  const sourced:T.MeshBasicMaterial[]=[]
  let requested=false, disposed=false,lastPhase:Phase|undefined
  function setTone(phase:Phase){
    if(lastPhase===phase)return
    lastPhase=phase
    glows.material.uniforms.gain.value=phase==='night'?.24:phase==='day'?0:.13
    glows.visible=phase!=='day'
    const tone=phase==='night'?'#a8acb0':phase==='day'?'#ffffff':'#dedee5'
    for(const [key,m] of Object.entries(material)){
      const b=key as Batch
      m.color.set(colors[b]).multiply(shade.set(b==='light'?'#ffffff':tone))
    }
    for(const m of sourced)m.color.copy(m.userData.tint).multiply(shade.set(tone))
  }
  function preload(){
    if(requested||typeof window==='undefined')return
    requested=true
    const loader=new T.TextureLoader()
    for(const [name,file] of Object.entries(matFiles)){
      const m=material[name as Batch]
      loader.load(URL+file,tex=>{
        if(disposed){tex.dispose();return}
        tex.colorSpace=T.SRGBColorSpace
        tex.wrapS=tex.wrapT=T.RepeatWrapping
        tex.anisotropy=4
        if(m){m.map=tex;m.needsUpdate=true}
        onVisualChanged?.()
      },undefined,()=>{})
    }
    const gltf=new GLTFLoader()
    const records=[
      ['market-row-lod.glb',-2.63,-1.70,.57,.29,.20,0],
    ] as const
    for(const [file,x,z,w,h,d,yaw] of records)gltf.load(URL+file,out=>{
      const mesh=out.scene
      if(disposed){destroy(mesh);return}
      const bounds=new T.Box3().setFromObject(mesh,true), size=bounds.getSize(new T.Vector3()), ctr=bounds.getCenter(new T.Vector3())
      const normalize=new T.Group()
      normalize.name='precinct_imported_'+file
      normalize.userData.decoration=normalize.userData.excludeFit=true
      normalize.position.set(x,GRADE+.027,z)
      normalize.rotation.y=yaw
      mesh.scale.divide(size).multiply(new T.Vector3(w,h,d))
      mesh.position.set(-ctr.x*mesh.scale.x,-bounds.min.y*mesh.scale.y,-ctr.z*mesh.scale.z)
      mesh.traverse(n=>{
        n.userData.decoration=n.userData.excludeFit=true
        if(!(n instanceof T.Mesh))return
        function convert(m:T.MeshStandardMaterial){
          const base=new T.MeshBasicMaterial({map:m.map,color:m.color,toneMapped:false})
          const image=m.map
          for(const value of Object.values(m))if(value instanceof T.Texture&&value!==image)value.dispose()
          base.userData.tint=m.color.clone()
          if(lastPhase!==undefined)base.color.multiply(shade.set(lastPhase==='night'?'#a8acb0':lastPhase==='day'?'#ffffff':'#dedee5'))
          m.dispose()
          sourced.push(base)
          return base
        }
        n.material=Array.isArray(n.material)?n.material.map(convert):convert(n.material)
      })
      normalize.add(mesh);district.add(normalize)
      onVisualChanged?.()
    },undefined,()=>{})
  }
  function destroy(current:T.Object3D){
    const disposedGeometry=new Set<T.BufferGeometry>(),disposedMaterials=new Set<T.Material>(),disposedMaps=new Set<T.Texture>()
    current.traverse(n=>{
      if(!(n instanceof T.Mesh))return
      disposedGeometry.add(n.geometry)
      for(const m of (Array.isArray(n.material)?n.material:[n.material])){
        disposedMaterials.add(m)
        if(m.map)disposedMaps.add(m.map)
      }
    })
    disposedMaps.forEach(x=>x.dispose());disposedGeometry.forEach(x=>x.dispose());disposedMaterials.forEach(x=>x.dispose())
  }
  return {
    frame,district,
    update(active:boolean,open:boolean,phase:Phase){
      frame.visible=active
      if(open)preload()
      if(active)setTone(phase)
    },
    dispose(){
      disposed=true
      frame.removeFromParent()
      glows.dispose()
      destroy(district)
    },
  }
}
