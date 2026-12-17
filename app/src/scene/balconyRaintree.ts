import * as T from 'three'
import type {DayPhase} from '../env/weatherProvider'

/** Rain-tree silhouette after Bengaluru specimens, not a backdrop. Only the
 * bark and a residual compound-leaf atlas are adapted from scans (see credits).
 * All trunk architecture and near compound leaves are actual 3D surfaces. */
type TreeArgs={x?:number,z?:number,grade?:number,scale?:number,width?:number,yaw?:number,onVisualChanged?:()=>void}
type RGB=readonly [number,number,number]
type MeshData={xyz:number[],uv:number[],colors:number[],idx:number[]}
const make=():MeshData=>({xyz:[],uv:[],colors:[],idx:[]})
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=v(0,1,0)
const ease=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b)
const coord=(d:MeshData,p:T.Vector3,color:RGB,u=0,w=0)=>{
  const i=d.xyz.length/3
  d.xyz.push(p.x,p.y,p.z); d.uv.push(u,w); d.colors.push(...color)
  return i
}
const quad=(d:MeshData,a:number,b:number,c:number,e:number)=>{d.idx.push(a,b,c,a,c,e)}
function rng(){
  let s=28331
  return ()=>{s=Math.imul(1664525,s)+1013904223|0;return (s>>>0)/4294967296}
}
function layout(){
  const rand=rng(),bark=make(),leaves=make(),sprays=make()
  const tint=(x:number):RGB=>[x,x*.985,x*.946]
  const vertical=v(-.36,.79,.48).normalize()
  const greens=[
    new T.Color('#4a6133'),new T.Color('#627a42'),new T.Color('#3e5a34'),
    new T.Color('#708849'),new T.Color('#345031'),new T.Color('#597245'),
    new T.Color('#6f7d43'),new T.Color('#4e643c'),new T.Color('#526f46'),
  ]
  function wood(points:T.Vector3[],fat:number,tip:number,segments:number,sides:number,grooved=false){
    const path=new T.CatmullRomCurve3(points)
    const frames=path.computeFrenetFrames(segments,false)
    let previous=-1
    const len=path.getLength(), rot=rand()*6.283, texOff=rand()
    for(let j=0;j<=segments;j++){
      const u=j/segments, p=path.getPointAt(u), ring=bark.xyz.length/3
      const r=T.MathUtils.lerp(fat,tip,u**.82)
      for(let i=0;i<=sides;i++){
        const ang=2*Math.PI*(i/sides)+rot
        const radial=frames.normals[j].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[j],Math.sin(ang))
        const seams=grooved?1+.088*Math.sin(ang*5+u*4)+.048*Math.cos(ang*8-u*.9):1+.036*Math.sin(ang*3+u*5)
        const flare=grooved?1+.27*(1-ease(0,.20,u)):1
        const face=.63+.33*(radial.dot(vertical)*.5+.5)+.08*u
        coord(bark,p.clone().addScaledVector(radial,r*seams*flare),tint(face),i/sides,texOff+u*len*.93)
        if(previous>=0&&i>0)quad(bark,previous+i-1,previous+i,ring+i,ring+i-1)
      }
      previous=ring
    }
    return path
  }
  function blade(base:T.Vector3,dir:T.Vector3,length:number,width:number,g:T.Color){
    // Four folded triangles per blade, full contour rather than scenery cards.
    const dx=dir.clone().normalize()
    const lift=v(dx.y*.5,.94-rand()*.13,(rand()-.5)*.23).normalize()
    const side=lift.clone().cross(dx).normalize().applyAxisAngle(dx,(rand()-.50)*1.86), normal=dx.clone().cross(side).normalize()
    const tip=base.clone().addScaledVector(dx,length).addScaledVector(normal,-length*.16)
    const middle=base.clone().addScaledVector(dx,length*.46)
    const center=middle.clone().addScaledVector(normal,length*(.06+rand()*.05))
    const sheen=.64+.34*Math.max(0,normal.dot(vertical))+.11*rand()
    const shade=(f:number):RGB=>[g.r*sheen*f,g.g*sheen*f,g.b*sheen*f]
    const b=coord(leaves,base,shade(.66)),t=coord(leaves,tip,shade(1.07))
    const s=coord(leaves,center,shade(1.23))
    const left=coord(leaves,middle.clone().addScaledVector(side,-width*.55),shade(.89))
    const right=coord(leaves,middle.clone().addScaledVector(side,width*.51),shade(.77))
    leaves.idx.push(b,left,s,left,t,s,b,s,right,right,s,t)
  }
  function pairFrond(origin:T.Vector3,azimuth:number,len:number,clump:number){
    const forward=v(Math.cos(azimuth),.05+(rand()-.5)*.42,Math.sin(azimuth)).normalize()
    const spread=forward.clone().cross(up).normalize()
    const elev=.021+(rand()-.5)*.03
    const tip=origin.clone().addScaledVector(forward,len).addScaledVector(up,-elev)
    const center=origin.clone().lerp(tip,.50).addScaledVector(up,elev*.8)
    const track=new T.QuadraticBezierCurve3(origin,center,tip)
    // Thin petiole supports the silhouette when viewed a few centimetres away.
    if(clump%3===0)wood([origin,center,tip],.00155,.00049,2,3)
    const pairs=5+Math.floor(rand()*3)
    const g=greens[(clump+Math.floor(rand()*4))%greens.length]
    for(let i=0;i<pairs;i++){
      const t=(i+1)/(pairs+1)
      for(const sign of [-1,1]){
        const node=track.getPoint(T.MathUtils.clamp(t+(rand()-.5)*.021,0,1))
        const d=forward.clone().multiplyScalar(.39+.22*rand()).addScaledVector(spread,sign*(.72+.31*rand()))
        d.y+=(rand()-.72)*.49
        const length=(.023+len*.19)*(.51+.49*Math.sin(Math.PI*t)**.73)*(.77+rand()*.42)
        blade(node,d,length,length*(.40+rand()*.17),g)
      }
    }
    blade(tip,forward,(.030+len*.06)*(.70+rand()*.37),.012,g)
  }
  function distantSpray(origin:T.Vector3,angle:number,l:number,width:number,index:number){
    // A small curved CC0 compound scan deep in the canopy, never the primary edge.
    const dir=v(Math.cos(angle),.33+(rand()-.58)*.65,Math.sin(angle)).normalize()
    const side=dir.clone().cross(up).normalize().addScaledVector(up,(index%2===0?1:-1)*(.38+rand()*.67)).normalize()
    const color=.69+rand()*.36, shade:RGB=[color*.91,color*.99,color*.84]
    const start=sprays.xyz.length/3
    for(let i=0;i<4;i++){
      const t=i/3,p=origin.clone().addScaledVector(dir,t*l)
      p.y+=.048*Math.sin(t*Math.PI)-.042*t*t
      const sweep=Math.sin((t*.86+.10)*Math.PI)**.45
      for(const sign of [-1,1])coord(sprays,p.clone().addScaledVector(side,sign*width*.5*sweep),shade,t,sign===-1?0:1)
      if(i>0)quad(sprays,start+i*2-2,start+i*2,start+i*2+1,start+i*2-1)
    }
  }
  const trunk=wood([v(0,-.045,0),v(.015,.29,-.016),v(.12,.69,.015),v(.22,1.02,.04),
    v(.185,1.28,.085),v(.22,1.57,.102),v(.34,1.90,.09)],.084,.020,20,12,true)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.3*rand()
    const e=v(Math.cos(a)*(.117+.063*rand()),-.008,Math.sin(a)*(.117+.058*rand()))
    wood([v(.01,.16+.049*rand(),.003),e.clone().multiplyScalar(.56).setY(.018),e],.037,.003,5,6)
  }
  // Layered umbrella: near old arm, far crown, lateral arch, then sparse fill.
  // Relative coordinates avoid eating the opening towards the right buildings.
  const branches=[
    [.39,-.96,1.91,.24,.050], [.43,1.61,1.42,-.61,.055],
    [.54,1.87,1.78,-.95,.053], [.62,-.61,2.06,-.40,.042],
    [.68,-.93,2.22,-.13,.037], [.70,1.74,2.13,-.89,.043],
    [.80,.15,2.38,.22,.029], [.88,.49,2.46,-.19,.026],
    [.63,.58,1.70,.53,.030], [.51,-.53,1.61,.48,.029],
  ]
  let frond=0
  for(let n=0;n<branches.length;n++){
    const [t,x,y,z,r]=branches[n],a=trunk.getPointAt(t),b=v(x,y,z)
    const delta=b.clone().sub(a)
    const knee=a.clone().addScaledVector(delta,.36).addScaledVector(up,-.065-r*.9)
    const path=wood([a,knee,a.clone().addScaledVector(delta,.70).add(v(.01,.049,-.025)),b],r,.006,11,8)
    const angle=Math.atan2(delta.z,delta.x)
    for(let j=0;j<5;j++){
      const t=.35+j*.15, base=path.getPointAt(t)
      const s=j%2?1:-1
      const a=angle+s*(.47+rand()*.96)
      const distance=.157+rand()*.229
      const ext=v(Math.cos(a)*distance,.045+rand()*.085,Math.sin(a)*distance)
      if(n>6)ext.y*=.66
      const center=base.clone().addScaledVector(ext,.52).addScaledVector(up,-.028)
      const end=base.clone().add(ext)
      const small=wood([base,center,end],r*(.34-.028*j),.0022,7,6)
      for(let tier=0;tier<8;tier++){
        const a2=a+(tier%2?-1:1)*(.55+rand()*1.04)
        const station=small.getPointAt(.39+.61*(tier/7))
        const ext2=v(Math.cos(a2)*(.024+rand()*.071),(rand()-.2)*.076,Math.sin(a2)*(.026+rand()*.073))
        const joint=station.clone().add(ext2)
        if(tier%2===0)wood([station,station.clone().lerp(joint,.44),joint],.0026,.0009,2,4)
        const len=.078+rand()*.105
        pairFrond(joint,a2,len,frond++)
        if(tier%2===1)pairFrond(joint,a2-.9+rand()*.6,len*.79,frond++)
        if(tier%2===0){
          distantSpray(station,a2+.38,len+.16,.126+rand()*.080,n)
          if(j>1)distantSpray(station.clone().add(v(-.025,.028,-.026)),a2-1.20,len+.137,.126+rand()*.053,n)
        }
      }
    }
    // The broad crown is volumetric: staggered overlapping, differently
    // oriented compound fronds gather along real upper fork growth. Open
    // sky low between the main arms; irregular shade higher and farther in.
    if(n===1||n===2||n===5||n===6){
      for(let j=0;j<7;j++){
        const t=.51+.47*j/6, p=path.getPointAt(t)
        const lobe=.70+.30*Math.cos(j*1.82+n*.61)
        for(let k=0;k<5;k++){
          const d=angle+(k-2)*.49+(j%2?-.14:.17)
          const sign=k%2?1:-1
          const off=(.053+.065*rand())*sign
          const spot=p.clone().add(v(-off*Math.sin(angle),.036+(k%3)*.033,off*Math.cos(angle)))
          distantSpray(spot,d,.247+.13*lobe,.159+.096*lobe,k)
          if(k===1&&j%2===0)pairFrond(spot,d+.61,.115+.06*lobe,frond++)
        }
      }
    }
    // Tufts pick out irregular crown crests without blank plastic lobes.
    for(let j=0;j<12;j++){
      const a=angle+j*2.39996,r=.045+.12*rand()
      const station=b.clone().add(v(r*Math.cos(a),(rand()-.55)*.07,r*Math.sin(a)))
      pairFrond(station,a,.071+rand()*.1,frond++)
      if(j%2===1)distantSpray(station,a+.25,.237,.153,j)
    }
  }
  return {bark,leaves,sprays}
}
function convert(d:MeshData){
  const b=new T.BufferGeometry()
  b.setAttribute('position',new T.Float32BufferAttribute(d.xyz,3))
  b.setAttribute('color',new T.Float32BufferAttribute(d.colors,3))
  b.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2))
  b.setIndex(d.idx);b.computeBoundingBox();b.computeBoundingSphere()
  return b
}
export function addBalconyRaintree(parent:T.Group,opt:TreeArgs={}){
  const root=new T.Group()
  root.name='Bengaluru rain tree, layered crown and branching'
  root.position.set(opt.x??-1.12,(opt.grade??-1.86)+.040,opt.z??-.739)
  root.rotation.y=opt.yaw??-.13
  const scale=opt.scale??.55
  root.scale.set(scale*(opt.width??1.39),scale,scale)
  root.userData.decoration=true;root.userData.excludeFit=true
  parent.add(root)
  const chunks=layout()
  const materials=[
    new T.MeshBasicMaterial({vertexColors:true,color:'#b3ad9d',toneMapped:false}),
    new T.MeshBasicMaterial({vertexColors:true,color:'#d2d7bf',side:T.DoubleSide,toneMapped:false}),
    new T.MeshBasicMaterial({vertexColors:true,color:'#a7b791',alphaTest:.47,side:T.DoubleSide,toneMapped:false}),
  ]
  const seconds={value:0}, breeze={value:0}
  // Coherent displacement for wood and leaves at the same position keeps
  // petioles attached. The root and lower trunk never shift or rotate.
  for(const material of materials){
    material.customProgramCacheKey=()=> 'balcony-raintree-light-breeze-v1'
    material.onBeforeCompile=shader=>{
      shader.uniforms.raintreeSeconds=seconds
      shader.uniforms.raintreeBreeze=breeze
      shader.vertexShader='uniform float raintreeSeconds; uniform float raintreeBreeze;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        float crown=smoothstep(0.42,2.4,position.y);
        float leafPhase=position.x*2.6+position.z*3.2+position.y*1.3;
        float swing=0.015*sin(raintreeSeconds*1.72+leafPhase)
                   +0.006*sin(raintreeSeconds*3.83+leafPhase*1.71);
        transformed.x+=crown*raintreeBreeze*swing;
        transformed.z+=crown*raintreeBreeze*0.009*sin(raintreeSeconds*1.52+leafPhase+1.6);
        transformed.y+=crown*crown*raintreeBreeze*0.0037*sin(raintreeSeconds*2.25+leafPhase);
        `)
    }
  }
  const meshes=[chunks.bark,chunks.leaves,chunks.sprays].map((d,i)=>{
    const mesh=new T.Mesh(convert(d),materials[i])
    if(mesh.geometry.boundingSphere)mesh.geometry.boundingSphere.radius+=.025
    mesh.name=['Scanned-bark root flare and asymmetrical forked arms',
      'Actual 3D leaves, fitted to curved compound stems',
      'Deep secondary compound leaves, light-cutout scanned mesh'][i]
    root.add(mesh);return mesh
  })
  // Textures are locally bundled. Full 3D leaves remain visible if either fetch fails.
  let stopped=false
  meshes[2].visible=false
  if(typeof document!=='undefined'&&typeof document.createElementNS==='function'){
    const loader=new T.TextureLoader()
    const acquire=(url:string,i:number)=>{
      loader.load(url,t=>{
        if(stopped){t.dispose();return}
        t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
        if(i===0)t.wrapS=t.wrapT=T.RepeatWrapping
        materials[i].map=t;materials[i].needsUpdate=true
        meshes[i].visible=true;opt.onVisualChanged?.()
      },undefined,()=>{})
    }
    acquire('/scene-art/raintree-textured-bark.jpg',0)
    acquire('/scene-art/raintree-deep-compound.webp',2)
  }
  let light:DayPhase|undefined
  function setLight(phase:DayPhase){
    if(phase===light)return false
    light=phase
    const palettes={day:['#dddbd0','#e6efd8','#c8d7b6'],
      dusk:['#b1adaa','#b9c9b3','#9eaf94'],
      dawn:['#b9b0a3','#c3cdb9','#a7b49a'],
      night:['#776f76','#82948e','#738681']}
    for(let i=0;i<3;i++)materials[i].color.set(palettes[phase][i])
    return true
  }
  function update(t:number,reduced:boolean,wind=.68){
    const active=!stopped&&!reduced&&root.visible&&parent.visible
    const last=breeze.value
    breeze.value=active?T.MathUtils.clamp(wind,0,1):0
    if(active)seconds.value=t*.001
    return breeze.value>0||last!==breeze.value
  }
  function dispose(){
    stopped=true;root.removeFromParent()
    for(const mesh of meshes){mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose()}
  }
  return {root,setLight,update,dispose}
}
