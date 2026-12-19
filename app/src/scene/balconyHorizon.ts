import * as T from 'three'
import type {DayPhase,WeatherCondition} from '../env/weatherProvider'
import {BALCONY_STREET_LEVEL as GRADE} from './walkoutBalcony'

/** World-fixed apartment and office silhouettes behind the avenue. Every
 * column, window, rooftop and tree has a view-dependent silhouette. The
 * background weather stays separate; none of these materials uses an image. */
type ColorCube=[x:number,y:number,z:number,w:number,h:number,d:number,color:string]
const bodyPalette=['#929ca7','#888f9a','#a0a3a7','#7990a2','#849a98','#9d9f9e']
const leaves=['#496052','#536b59','#637661','#45645b','#60735a','#536773']

export function createBalconyHorizon(parent:T.Group){
  const root=new T.Group()
  root.name='balcony_volumetric_district'
  root.userData.decoration=root.userData.excludeFit=true
  root.visible=false
  parent.add(root)
  const shells:ColorCube[]=[], fenestration:ColorCube[]=[], lit:ColorCube[]=[], treeRows:ColorCube[]=[]
  const material=(name:string)=>new T.MeshBasicMaterial({name,toneMapped:false,depthWrite:true,depthTest:true})
  const shellMat=material('distant plaster'), fogGlassMat=material('distant glass'), litMat=material('distant offices lit'), leavesMat=material('distant tree crowns')
  const box=new T.BoxGeometry(1,1,1), sphere=new T.IcosahedronGeometry(1,1)
  // Transfer face-dependent baked shading into the shared cube, so volume is
  // legible without a dynamic outdoor light, transparency or a shadow map.
  const normals=box.getAttribute('normal')
  const color=new Float32Array(normals.count*3)
  for(let i=0;i<normals.count;i++){
    const k=.78+.22*Math.max(0,normals.getY(i))+.13*Math.max(0,normals.getZ(i))+.04*Math.max(0,-normals.getX(i))
    color.set([k,k,k],i*3)
  }
  box.setAttribute('color',new T.BufferAttribute(color,3))
  for(const m of [shellMat,fogGlassMat,litMat])m.vertexColors=true
  let seed=85497
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const cube=(out:ColorCube[],x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>out.push([x,GRADE+y,z,w,h,d,c])
  function house(x:number,z:number,w:number,d:number,floors:number,theme:number,layer:number){
    const storey=.139+next()*.035, h=floors*storey
    const façade=bodyPalette[theme%bodyPalette.length], trim=bodyPalette[(theme+2)%bodyPalette.length]
    cube(shells,x,h*.5,z,w,h,d,façade)
    cube(shells,x,h+.029,z,w*1.05,.058,d*1.04,trim)
    if(theme%3!==1)cube(shells,x-w*.208,h+.081,z-d*.16,w*.29,.119,d*.41,trim)
    if(theme%2===0)cube(shells,x+w*.24,h+.086,z+d*.14,w*.14,.087,d*.20,'#667e87')
    const front=z+d*.502
    for(let row=0;row<floors;row++){
      const y=(row+.52)*storey
      if(theme%3===0)cube(shells,x,y-storey*.32,front+.017,w*.89,.017,.035,trim)
      for(let c=0;c<3;c++){
        const xx=x+(c-1)*w*.283
        const bright=(row+theme+c*3)%11===3&&layer<2
        cube(bright?lit:fenestration,xx,y,front+.002,w*.187,storey*.45,.005,bright?'#b8a489':c%2?'#697b90':'#758897')
        if(theme%5===0&&row%2===1)cube(shells,xx,y-storey*.26,front+.018,w*.213,.016,.037,trim)
      }
    }
    if(theme%4===2){
      cube(shells,x+w*.27,h*.55,z+d*.5+.023,w*.16,h*.87,.047,'#7d909b')
      for(let row=0;row<floors;row++)cube(fenestration,x+w*.272,(row+.54)*storey,z+d*.5+.048,w*.065,storey*.50,.006,'#728393')
    }
  }
  function office(x:number,z:number,w:number,d:number,floors:number,turn:number){
    const step=.127, h=floors*step, base=.13
    const front=z+d*.5, left=x-w*.5
    // Both façades have opaque glazing, shallow slab ribs and irregular
    // occupancy. Distinct volume and rooftop details are visible on pans.
    cube(shells,x,base*.5,z,w*1.15,base,d*1.11,'#656e7a')
    cube(shells,x,base+h*.5,z,w,h,d,turn?'#60778d':'#61788c')
    cube(shells,x,base+h+.026,z,w*1.035,.051,d*1.047,'#8696a5')
    cube(shells,x+w*.19,base+h+.088,z-d*.17,w*.31,.10,d*.49,'#7a8b9d')
    cube(shells,x-w*.27,base+h+.061,z+d*.14,w*.17,.056,d*.27,'#8a9aac')
    for(let f=0;f<floors;f++){
      const y=base+(f+.53)*step
      cube(shells,x,y-step*.49,front+.010,w*1.006,.013,.024,'#7a8fa4')
      cube(shells,left-.010,y-step*.49,z,.023,.013,d*1.006,'#728b9f')
      for(let n=0;n<8;n++){
        const t=next(), xx=x+(n-3.5)*w*.121
        cube(t>.64?lit:fenestration,xx,y,front+.006,w*.110,step*.68,.005,t>.84?'#dfc39b':t>.64?'#a99d8d':n%3===1?'#748fa4':'#6c849b')
      }
      for(let n=0;n<4;n++){
        const t=next(), zz=z+(n-1.5)*d*.239
        cube(t>.79?lit:fenestration,left-.006,y,zz,.005,step*.68,d*.220,t>.9?'#d7bc96':t>.79?'#a5a295':'#607b95')
      }
    }
    for(let n=0;n<9;n++)cube(shells,x+(n-4)*w*.121,base+h*.5,front+.010,.009,h,.019,'#7b91a6')
    for(let n=0;n<5;n++)cube(shells,left-.010,base+h*.5,z+(n-2)*d*.239,.018,h,.008,'#72879d')
    cube(shells,x-w*.37,base+h+.075,z+.052,.012,.104,.012,'#9aacb7')
  }
  // The road takes priority: the nearest skyline volume backs onto local
  // z=-2.98 and all tiers sit east/west across it, never in a moving-car lane.
  for(const [layer,[z,span,count]] of [[-3.15,12.7,26],[-4.38,15.5,28],[-6.20,18.2,25]].entries()){
    for(let i=0;i<count;i++){
      const x=-6.2+(i+.45)*span/count+(next()-.5)*.17
      const zz=z-next()*.23, w=.28+next()*.22,d=.28+next()*.18
      const atOffice=(layer===1&&Math.abs(x+2.20)<.61)||(layer===2&&Math.abs(x-.04)<.70)
      if(!atOffice)house(x,zz,w,d,2+Math.floor(next()*(layer===2?4:3)),i+layer*9,layer)
      for(let n=0;n<(layer===0?3:2);n++){
        const tx=x+(next()-.5)*.54,tz=zz+.29+(next()-.5)*.29
        const rr=.12+next()*.13, y=.17+next()*.21
        cube(treeRows,tx,y,tz,rr,rr*(.65+.25*next()),rr*.93,leaves[(i+layer+n)%leaves.length])
      }
    }
  }
  office(-2.42,-4.16,.71,.53,10,0)
  office(-.07,-5.94,1.02,.58,13,1)
  // Small setback wings break up the blocks, like the two masses of a tech campus.
  office(-1.85,-4.45,.42,.35,6,1)
  office(.63,-6.18,.56,.39,7,0)

  const transform=new T.Matrix4(),pos=new T.Vector3(),scale=new T.Vector3(),tint=new T.Color(),falloff=new T.Color('#99a9bf'),identity=new T.Quaternion()
  const place=(list:ColorCube[],g:T.BufferGeometry,m:T.MeshBasicMaterial,name:string)=>{
    const meshes=new T.InstancedMesh(g,m,list.length)
    meshes.name=name
    meshes.userData.decoration=meshes.userData.excludeFit=true
    for(const [i,[x,y,z,w,h,d,c]] of list.entries()){
      transform.compose(pos.set(x,y,z),identity,scale.set(w,h,d))
      meshes.setMatrixAt(i,transform)
      // Baked atmospheric perspective by actual depth, without a fog card
      // or a frame-by-frame material/instance update.
      const haze=T.MathUtils.clamp((-z-3.4)*.075,0,.24)
      tint.set(c).lerp(falloff,m===litMat?haze*.42:haze)
      meshes.setColorAt(i,tint)
    }
    meshes.computeBoundingSphere()
    root.add(meshes)
  }
  place(shells,box,shellMat,'skyline_plaster_solid')
  place(fenestration,box,fogGlassMat,'skyline_fenestration_solid')
  place(lit,box,litMat,'skyline_occupied_offices')
  place(treeRows,sphere,leavesMat,'skyline_canopy_volume')
  let colorKey=''
  return {
    root,
    update(doorOpen:boolean,camera:T.PerspectiveCamera|undefined,phase:DayPhase,weather:WeatherCondition){
      root.visible=doorOpen&&!!camera
      if(!root.visible)return
      const key=phase+'|'+weather
      if(key===colorKey)return
      colorKey=key
      const storm=weather==='rain'||weather==='heavy_rain'||weather==='thunder'||weather==='fog'||weather==='overcast'
      shellMat.color.set(phase==='night'?'#8599ba':phase==='dusk'?'#b8b9ca':phase==='dawn'?'#e3c7c4':'#d0deeb')
      fogGlassMat.color.copy(shellMat.color)
      leavesMat.color.set(phase==='night'?'#afc7d7':phase==='dusk'?'#b8c0c2':'#dce2d7')
      litMat.color.set(phase==='night'?'#fff3e3':phase==='dusk'?'#f9e9d5':phase==='dawn'?'#bfcbd4':'#9badc1')
      if(storm){shellMat.color.lerp(tint.set('#a6b5c2'),.42);fogGlassMat.color.copy(shellMat.color);leavesMat.color.lerp(tint.set('#acbaca'),.42)}
    },
    dispose(){
      for(const mesh of root.children)if(mesh instanceof T.InstancedMesh)mesh.dispose()
      root.removeFromParent();box.dispose();sphere.dispose()
      for(const m of [shellMat,fogGlassMat,litMat,leavesMat])m.dispose()
    },
  }
}
