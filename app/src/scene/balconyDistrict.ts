import * as T from 'three'
import {addTechSpine,reservesCampus} from './techSpine'
import {addBalconyFrontage} from './balconyFrontage'

// Architectural studies, not a geospatial reconstruction. Jayanagar avenue
// canopy and setbacks: TERI urban heat study, pp. 47–48. Pavement, planting
// pits, and crossings: BBMP's Namma Raste design guide.
export type DistrictBox=(k:number,c:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw?:number,roll?:number)=>void

export function addBalconyDistrict(
  add:DistrictBox, ground:number, avenue:number, random:()=>number,
  bough:(c:string,from:number[],to:number[],thickness:number)=>void,
){
  const asphalt='#595a5a', joint='#806f5e', foot='#ad9d87', curb='#c4b29d', lane='#a7a08e'
  const axes=[-6.76,-2.43,2.64,6.54], cross=[-2.66,-3.97,-5.67,-7.78]
  const mark=(x:number,z:number,w:number,d:number,y=.011)=>add(0,lane,x,ground+y,z,w,.0014,d)
  // Streets are connected, not a stripe ending underneath a row of apartments.
  for(const x of axes){
    add(0,asphalt,x,ground+.002,(avenue-9.7)/2,.30,.007,9.7+avenue)
    for(const side of [-1,1]){
      add(0,foot,x+side*.19,ground+.009,(avenue-9.7)/2,.079,.016,9.7+avenue)
      for(let row=0;row<27;row++){
        const z=avenue-.24-row*.28
        if(cross.some(v=>Math.abs(v-z)<.23))continue
        if(row%3===1)add(0,curb,x+side*.151,ground+.024,z,.014,.025,.165)
        add(0,joint,x+side*.196,ground+.0175,z,.069,.0012,.003)
        if(row%7===1)add(0,'#575951',x+side*.205,ground+.020,z+.046,.040,.003,.054)
      }
    }
    for(let i=0;i<27;i++){
      const z=avenue-.16-i*.28
      if(cross.every(v=>Math.abs(v-z)>.23))mark(x,z,.006,.087,.0063)
    }
    if(Math.abs(x)<3)for(let s=0;s<6;s++)mark(x+(s-2.5)*.045,avenue-.093,.018,.133,.010)
  }
  for(const [i,z] of cross.entries()){
    add(0,asphalt,-.34,ground+.006,z,22,.011,i%2?.24:.29)
    for(const s of [-1,1])add(0,foot,-.34,ground+.011,z+s*.19,22,.014,.096)
    for(let c=0;c<53;c++){
      const x=-10.9+c*.405
      if(axes.every(v=>Math.abs(v-x)>.27))mark(x,z,.14,.004,.013)
    }
  }
  // Extend the main avenue around the frontage and behind the camera wedge.
  add(0,asphalt,-11.04,ground,avenue,5.1,.010,.46)
  // The west end disappears at a real bend around a corner parcel. The
  // traffic lanes remain straight through the entire visible aperture.
  add(0,asphalt,-17.65,ground+.0004,avenue,8.16,.010,.46)
  add(0,asphalt,-21.62,ground+.0005,avenue-1.34,.46,.010,2.72)
  for(const side of [-1,1]){
    add(0,foot,-17.42,ground+.014,avenue+side*.305,7.68,.026,.15)
    add(0,foot,-21.62+side*.307,ground+.014,avenue-1.30,.15,.026,2.64)
  }
  const streetZ=-2.66
  add(0,asphalt,-16.65,ground+.005,streetZ,10.04,.011,.29)
  for(let i=0;i<32;i++)mark(-13.72-i*.249,avenue,.090,.006,.0063)
  add(0,'#a4967f',-20.49,ground+.010,avenue-.80,1.19,.026,.61)
  add(0,'#b7aa97',-20.56,ground+.36,avenue-.57,.87,.69,.48)
  add(0,'#a49a88',-20.56,ground+.715,avenue-.57,.92,.023,.53)
  add(0,asphalt,7.43,ground,avenue,5.06,.010,.46)
  for(const x of [-11.04,7.43])for(const s of [-1,1]){
    add(0,foot,x,ground+.014,avenue+s*.305,5.10,.026,.15)
    add(0,curb,x,ground+.025,avenue+s*.238,5.10,.024,.023)
  }
  for(let i=0;i<16;i++){
    mark(-8.58-i*.31,avenue,.11,.006,.0063)
    mark(4.95+i*.31,avenue,.11,.006,.0063)
  }

  // Narrow west-side service link from the avenue into the actual ward grid.
  // The alley occupies the lot gap, not the foreground railing or the road.
  const alley=-3.244
  const zMount=avenue-.232, zEnd=-2.66, span=zMount-zEnd
  add(0,asphalt,alley,ground+.003,(zMount+zEnd)/2,.219,.009,span)
  for(const side of [-1,1]){
    add(0,foot,alley+side*.132,ground+.014,(zMount+zEnd)/2,.044,.022,span)
    for(let j=0;j<5;j++)add(0,joint,alley+side*.132,ground+.025,zMount-.18-j*.21,.040,.002,.003)
  }
  add(0,'#777e6c',alley-.184,ground+.018,-2.324,.186,.026,.372)
  for(let i=0;i<4;i++)mark(alley,-2.10-i*.117,.003,.045,.0084)
  add(3,'#a58b6b',alley+.153,ground+.226,-1.84,.023,.015,.026)
  bough('#777064',[alley+.155,ground,-1.83],[alley+.155,ground+.241,-1.83],.007)

  add(0,asphalt,13.20,ground+.0005,avenue,6.53,.010,.46)
  add(0,asphalt,16.40,ground+.0006,avenue-1.30,.46,.010,2.64)
  for(const side of [-1,1]){
    add(0,foot,13.23,ground+.014,avenue+side*.305,6.52,.026,.15)
    add(0,curb,13.23,ground+.025,avenue+side*.238,6.52,.020,.023)
    add(0,foot,16.4+side*.305,ground+.014,avenue-1.26,.15,.026,2.66)
  }
  for(let i=0;i<22;i++)mark(10.00+i*.298,avenue,.108,.006,.0063)
  for(const [i,x] of [7.72,8.53,9.47,10.48,11.49,12.51,13.46,14.58,15.42].entries()){
    const z=-2.17+(i%3)*.091, w=.64+i%3*.091, h=.31+(i*13%7)*.045, d=.61
    const plasters=['#a99b89','#a9a697','#9c968d','#a79a8e']
    const y=ground+.016
    add(0,'#857f73',x,y,z,w+.083,.023,d+.110)
    add(0,plasters[i%4],x,y+h*.5,z,w,h,d)
    add(0,'#a8a197',x,y+h+.008,z,w+.039,.021,d+.036)
    const zz=z+d*.501+.006
    for(let floor=0;floor<3;floor++)for(const side of [-1,1])
      add((i+floor+side)%7===0?3:0,'#829088',x+w*.23*side,y+h*(.24+floor*.28),zz,w*.23,.045,.009)
  }

  const stucco=['#c6b9a4','#c6c0aa','#adaea0','#c5a393','#d0c2ad','#adafaf','#c2b49c']
  const trim=['#9a8773','#858879','#a17f6c','#a39a87','#8c9290']
  const glass=['#676b6d','#647075','#797b74','#686777']
  const lawn=['#81856b','#74785d','#8a886e']
  const plots=[[-10.14,-7.10],[-6.44,-2.78],[-2.10,2.30],[2.99,6.22],[6.89,10.22]]
  const hoods=[
    {z0:-2.94,z1:-3.72,depth:0},{z0:-4.23,z1:-5.42,depth:1},
    {z0:-5.96,z1:-7.49,depth:2},{z0:-8.06,z1:-9.55,depth:3},
  ]
  for(const {z0,z1,depth} of hoods){
    for(const [ward,[lo,hi]] of plots.entries()){
      // Some blocks are left open, some have two narrow terraces on one lot,
      // others a taller apartment behind a low shop. Never copy-paste roof lines.
      const lotDepth=z0-z1
      add(0,lawn[(ward+depth)%3],(lo+hi)/2,ground+.006,(z0+z1)/2,hi-lo,.015,lotDepth)
      let x=lo+.05, lot=0
      while(x<hi-.42){
        const mode=Math.floor(random()*7), plot=Math.min(hi-x,.38+random()*(depth===0?.46:.68))
        const base=ground+.012, xx=x+plot*.49, z=z0-lotDepth*(.51+random()*.18)
        const wide=plot*(.68+random()*.25), deep=lotDepth*(.52+random()*.21)
        let floors=2+Math.floor(random()*6)+(depth>=1?(lot+ward)%3:0)-(mode===0?2:0)
        floors=Math.max(1,floors)
        const unit=.164+random()*.024, height=unit*floors, top=base+height, front=z+deep/2
        const put:DistrictBox=reservesCampus(xx,z,wide,deep)?()=>{}:add
        const walls=stucco[(lot*23+ward+depth*3)%stucco.length]
        const shade=trim[(lot+ward*3+depth)%trim.length]
        const edge=xx+wide*.50
        put(0,walls,xx,base+height/2,z,wide,height,deep)
        put(0,shade,xx,top+.008,z,wide+.025,.018,deep+.021)
        if(mode%3!==2){
          put(0,walls,xx,top+.022,front,wide+.019,.035,.012)
          put(0,walls,xx+wide*.44,top+.022,z,.014,.035,deep)
          put(0,shade,xx,top+.039,front,wide+.019,.007,.016)
        }
        if(mode===3||mode===5){
          put(0,shade,xx+wide*.21,top+.093,z-.020,wide*.34,.166,deep*.59)
          put(0,walls,xx+wide*.21,top+.176,z-.020,wide*.38,.017,deep*.64)
        }else{
          put(0,walls,xx-wide*.13,top+.054,z-.034,wide*.33,.089,deep*.36)
          put(0,shade,xx-wide*.13,top+.103,z-.034,wide*.35,.011,deep*.41)
        }
        if(depth<2||lot%3===0){
          const tankX=xx+wide*.20, tankZ=z-deep*.19
          put(2,mode%2?'#484949':'#756751',tankX,top+.066,tankZ,.044,.066,.044)
          if(depth===0)put(2,'#989283',tankX,top+.101,tankZ,.046,.007,.046)
        }
        const dark=glass[(lot+depth+ward)%glass.length]
        const close=depth===0||depth===1
        const frontage=mode%5===0&&depth<=1
        const deepWindows=close?3:2
        if(frontage){
          put(0,'#74706a',xx,base+.065,front+.004,wide*.88,.123,.012)
          put(0,'#884c3d',xx,base+.122,front+.026,wide*.89,.020,.074)
          for(const k of [-1,1]){
            put(3,k>0?'#c2a273':'#aa8764',xx+k*wide*.21,base+.065,front+.010,wide*.30,.090,.006)
            put(0,'#777968',xx+k*.016,base+.043,front+.018,.006,.080,.006)
          }
          put(0,'#aa8d72',xx,base+.015,front+.065,wide*.85,.010,.130)
        }
        // Far buildings keep depth and evening windows but drop tiny rail/lintel
        // repeats well below a screen pixel. These are independently instanced streetside shells.
        for(let f=frontage?1:0;f<floors;f+=depth===3?2:1){
          const y=base+unit*(f+.60)
          if(close&&f>0&&(mode===1||mode===4||mode===6)){
            const bay=xx+(mode===4?-.12:.16)*wide
            put(0,shade,bay,y-unit*.29,front+.024,wide*.67,.019,.054)
            put(0,walls,bay,y-unit*.19,front+.046,wide*.62,.025,.008)
            put(0,'#585c60',bay,y-unit*.075,front+.046,wide*.64,.004,.010)
          }
          for(let n=0;n<deepWindows;n++){
            const wx=xx+((n+.5)/deepWindows-.5)*wide*.88, ww=(mode%3===1?.48:.60)*wide/deepWindows
            const open=random()<(depth>1?.11:.19)
            if(close)put(0,shade,wx,y,front+.003,ww*1.18,.073,.005)
            put(open?3:0,open?'#bc9d7a':dark,wx,y+.001,front+.006,ww,.056,.003)
            if(close&&mode%3===0)put(0,'#b9ae99',wx,y,front+.009,.0027,.057,.001)
          }
          if(close)for(const side of [-1,1])put((f+lot)%7===2?3:0,dark,
            xx+side*wide*.501,y,z+deep*.10,.007,.060,deep*.23)
          if(mode===2&&close)put(0,shade,edge-wide*.12,y+unit*.31,front+.013,wide*.20,.015,.028)
        }
        x+=plot+.021+random()*.057;lot++
      }
    }
  }

  // Right-hand corner ward, previously bare grade and miniature far roofs.
  // Stagger the medical office, corner shops and three walk-up apartments
  // across the intervening blocks, keeping sidewalk/driving lanes open.
  for(const [id,x,z,w,d,levels] of [
    [0,2.63,-1.99,.46,.52,3],
    [2,4.04,-2.02,.75,.59,3],
    [4,5.77,-1.95,.82,.53,3],[5,6.90,-1.99,.68,.60,3],
    [6,2.05,-2.44,.46,.19,1],[7,4.58,-2.43,.64,.20,1],
  ]){
    const base=ground+.014, unit=.143, height=levels*unit, front=z+d/2
    const warm=['#b8a18c','#bcb7a4','#a69083','#bab39d','#bcc1b9'][id%5]
    const trim=['#877163','#b2a293','#927e77','#9e9886','#929c96'][id%5]
    add(0,'#8b8275',x,base+.013,z,w+.082,.024,d+.105)
    add(0,warm,x,base+height*.5,z,w,height,d)
    add(0,trim,x,base+height+.009,z,w+.037,.018,d+.034)
    add(0,warm,x+w*.12,base+height+.052,z-d*.09,w*.37,.07,d*.54)
    if(levels>1)add(2,'#5e615a',x-w*.23,base+height+.049,z-.080,.043,.073,.043)
    add(0,'#5f5e56',x,base+.047,front+.003,w*.81,.086,.014)
    add(0,trim,x,base+.097,front+.035,w*.91,.018,.069)
    add(3,'#af946c',x+w*.19,base+.054,front+.011,w*.25,.055,.004)
    for(let f=1;f<levels;f++){
      const y=base+(f+.56)*unit
      for(const [j,dx] of [-.29,-.015,.27].entries()){
        add(0,trim,x+dx*w,y,front+.006,w*.197,.083,.009)
        add((id+f+j)%5===0?3:0,(id+f+j)%5===0?'#b09a7a':'#687477',x+dx*w,y+.001,front+.012,w*.154,.066,.003)
      }
      if((id+f)%2===0){
        add(0,trim,x-w*.16,y-.044,front+.023,w*.61,.012,.042)
        add(0,'#63665f',x-w*.16,y-.020,front+.043,w*.61,.004,.005)
      }
      add(0,'#777f7e',x+w*.501,y,z+.062,.005,.064,d*.21)
    }
  }
  // Planted lawn and a lateral service path occupy gaps without making a
  // continuous barricade from the balcony eye position.
  for(const [i,x] of [2.22,2.91,3.66,4.43,5.38,6.26,7.3].entries()){
    const z=avenue-.443
    add(0,'#a09584',x,ground+.018,z,.22,.024,.17)
    add(0,'#64715f',x,ground+.033,z,.18,.022,.135)
    if(i%2===0){
      const height=.28+i*.014
      bough('#786f5d',[x,ground+.05,z],[x-.012,ground+height,z],.009)
      for(let p=0;p<4;p++)add(1,['#637c59','#758463','#778256'][p%3],x+(p-1.5)*.049,ground+height+(p%3)*.026,z,.14,.10,1,(p-1.5)*.16)
    }
  }

  addTechSpine(add,ground)
  addBalconyFrontage(add,ground,avenue)

  // Foreground houses on this side of the traffic lane only at the edges.
  // Slight screening at either end keeps the view open along the main street.
  for(const [x,z,w,h,d] of [[-7.67,-.33,.84,.58,.61],[-6.67,-.33,.66,.46,.51],
    [-5.79,-.25,.65,.39,.51],[2.75,-.38,.49,.40,.44],[3.41,-.28,.54,.57,.55],[4.31,-.30,.78,.67,.52]]){
    add(0,'#9c9381',x,ground+h/2,z,w,h,d)
    add(0,'#b1a48c',x,ground+h+.012,z,w+.033,.027,d+.03)
    add(0,'#8a7a6c',x+w*.14,ground+h+.051,z,w*.28,.064,d*.56)
    for(let j=0;j<3;j++){
      const xx=x+(j-1)*w*.274
      add(0,'#b9aa93',xx,ground+h-.098,z+d*.499,w*.17,.127,.010)
      add(0,'#535a61',xx,ground+h-.095,z+d*.512,w*.13,.101,.009)
    }
  }

  // Utility poles are spaced on the public edge rather than inside private
  // lots. Their tiny warm patches are emissive-looking baked material, no lights.
  for(const [i,x] of [-7.63,-5.02,-2.17,.39,2.47,4.39,6.09].entries()){
    const z=avenue+.294, tall=.34+(i%3)*.026
    bough('#756c5e',[x,ground,z],[x-.008,ground+tall,z],.010)
    bough('#938774',[x-.008,ground+tall,z],[x+.021,ground+tall+.028,z-.082],.008)
    add(0,'#655d52',x+.021,ground+tall+.026,z-.087,.034,.014,.041)
    add(3,'#ddb986',x+.021,ground+tall+.018,z-.087,.027,.004,.034)
  }
  for(const [i,z] of [-2.95,-3.45,-4.35,-4.86,-5.19,-6.12,-6.66,-7.26,-7.99].entries()){
    for (const ax of axes){
      const x=ax+((i%2)?-.19:.19), r=.16+random()*.13, y=ground+.36+random()*.22
      bough('#736752',[x,ground,z],[x+.019,y-.02,z],.014)
      for(let s=0;s<6;s++){
        const a=s*2.39996, xx=x+Math.cos(a)*r*.62, yy=y+Math.sin(a*.87)*r*.31, zz=z+Math.sin(a)*r*.33
        add(1,['#60764e','#708159','#859061'][s%3],xx,yy,zz,r*(.94+random()*.26),r*.57,1,random()-.5,random()*.62-.31)
      }
    }
  }
}

// A single grade quad, below all sills, roads, and house footings. Fade out
// beyond the district instead of rendering a cliff along the far plane.
export function makeCityGrade(parent:T.Group,ground:number){
 const geometry=new T.PlaneGeometry(72,60)
 geometry.rotateX(-Math.PI/2)
 const soil={value:new T.Color()}, fade={value:new T.Vector2(5.2,9.7)}
 const material=new T.ShaderMaterial({
  name:'balcony grade with aerial falloff',uniforms:{soil,fade},
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`varying float viewDepth; varying vec2 lot;void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);viewDepth=-p.z;lot=position.xz;
    gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`uniform vec3 soil;uniform vec2 fade;varying float viewDepth;varying vec2 lot;
  void main(){
    float f=1.-smoothstep(fade.x,fade.y,viewDepth);
    float trace=.98+.046*sin(lot.x*21.+sin(lot.y*14.))+.035*sin(lot.y*35.+lot.x*17.);
    float wear=.96+.04*sin(lot.x*2.31+lot.y*4.72);
    gl_FragColor=vec4(soil*trace*wear,f);
    #include <colorspace_fragment>
  }`,
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='balcony_city_continuous_grade'
 mesh.position.set(-1,ground-.003,-22)
 mesh.userData.decoration=mesh.userData.excludeFit=true
 mesh.renderOrder=-90
 parent.add(mesh)
 return {soil,mesh,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}}
}
