import * as T from 'three'
import { group, type Kit } from '../kit'
import { paint, randomSequence } from '../textures'
import { addPlant } from './plants'

export const BALCONY_STREET_SETBACK=.27
export const BALCONY_STREET_LEVEL=-1.86
export const BALCONY_OPENING={left:-1.90,right:-.86,floor:-.74,head:.98} as const

// Shaded apartment verandah: floor-level stone threshold, serviceable deck and steel guard.
// Reference: SR Homes, Bengaluru (MAP Architects); adapted, not a reconstruction.
export function addWalkoutBalcony(k:Kit,wall:T.Group){
  const {box,graphic,object}=k
  const {left,right,floor,head}=BALCONY_OPENING
  const mid=(left+right)/2, width=right-left
  const balc=group(wall,'balcony_exterior',[mid,.45,-.384])
  balc.userData.decoration=true
  // The terrace opens diagonally from this wall to preserve the seated sightline.
  const rake=.68, depthScale=1.6, near=.24
  balc.matrixAutoUpdate=false
  balc.matrix.set(
    1,0,rake*depthScale,mid-rake*depthScale*near,
    0,1,0,.45,
    0,0,depthScale,-near*depthScale,
    0,0,0,1,
  )
  const balcSky=graphic(balc,[0,-.17,-.72-BALCONY_STREET_SETBACK],3.55,3.40,paint(384,384,c=>{
    const g=c.createLinearGradient(0,0,0,384)
    g.addColorStop(0,'#24355e');g.addColorStop(.62,'#475a82');g.addColorStop(1,'#847892')
    c.fillStyle=g;c.fillRect(0,0,384,384)
  }))
  balcSky.name='balcony_sky'
  balcSky.userData.roomExtent=true
  const grain=paint(128,128,c=>{
    c.fillStyle='#d2c8b8';c.fillRect(0,0,128,128)
    const rand=randomSequence(283)
    for(let i=0;i<1450;i++){
      c.fillStyle=i%3?'rgba(53,48,41,.16)':'rgba(253,240,220,.28)'
      c.fillRect(rand()*128,rand()*128,.3+rand()*1.2,.3+rand()*1.1)
    }
  })
  const stone=new T.MeshStandardMaterial({color:'#8d8374',map:grain,roughness:.94,envMapIntensity:.24})
  const grout=new T.MeshStandardMaterial({color:'#403c38',roughness:.96})
  const stucco=new T.MeshStandardMaterial({color:'#afa496',roughness:.89})
  const steel=new T.MeshStandardMaterial({color:'#34363a',roughness:.68,metalness:.24,envMapIntensity:.28})
  const guardPaint=new T.MeshStandardMaterial({color:'#242824',roughness:.79,metalness:.12,envMapIntensity:.18})
  const teak=new T.MeshStandardMaterial({color:'#8b6447',roughness:.74})
  const rimY=floor-.45, topY=head-.45
  const ext=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,r=0)=>{
    const mesh=box(balc,[x,y,z],[w,h,d],mat,r); mesh.name=name;mesh.userData.roomExtent=true;return mesh
  }
  ext('balcony_threshold',0,rimY+.007,.222,width,.022,.088,stone,.002)
  ext('balcony_terrace_slab',0,rimY-.049,-.115,width+.094,.087,.706,stucco,.004)
  ext('balcony_terrace_deck',0,rimY-.002,-.116,width+.037,.017,.670,stone,.002)
  for(let n=0;n<5;n++)ext('balcony_grout_joint',0,rimY+.007,.165-n*.125,width+.032,.0015,.0018,grout)
  for(const x of [-width/4,width/4])ext('balcony_grout_joint',x,rimY+.007,-.118,.0018,.0015,.663,grout)

  // Short reveals frame a walk-through opening, not a deep vertical surface across the sightline.
  for(const x of [-width/2-.021,width/2+.021])ext('balcony_portal_jamb',x,(rimY+topY)/2,.195,.042,topY-rimY,.105,stucco,.002)
  ext('balcony_lintel',0,topY+.029,.197,width+.083,.052,.108,stucco,.002)
  ext('balcony_soffit',0,topY+.018,-.113,width+.061,.026,.695,teak,.003)
  for(let n=0;n<10;n++)ext('balcony_soffit_seam',-width/2+.015+n*(width-.03)/9,topY+.004,-.113,.0018,.002,.69,grout)

  const zGuard=-.443, yGuard=rimY+.96
  ext('balcony_guard_top',0,yGuard,zGuard,width+.09,.022,.021,guardPaint,.002)
  ext('balcony_guard_bottom',0,rimY+.055,zGuard,width+.09,.014,.016,guardPaint,.002)
  for(let n=0;n<12;n++){
    const x=-(width+.05)/2+n*(width+.05)/11
    const end=n===0||n===11
    ext('balcony_guard_picket',x,(yGuard+rimY+.049)/2,zGuard,end?.021:.008,.914,end?.018:.007,guardPaint,.001)
    if(end)ext('balcony_guard_anchor',x,rimY+.014,zGuard,.046,.010,.033,guardPaint,.002)
  }
  for(const x of [-(width+.07)/2,(width+.07)/2]){
    ext('balcony_guard_return',x,yGuard,-.126,.019,.022,.634,guardPaint,.002)
    for(const z of [-.35,-.25,-.15,-.05,.05,.15])ext('balcony_guard_side_picket',x,rimY+.465,z,.008,.915,.008,guardPaint)
  }

  // Counter the facade's visual rake locally so the ceramic pot stays round.
  const planter=group(balc,'balcony_floor_planter',[-width/2+.18,rimY+.010,-.350])
  const ps=.69
  planter.matrixAutoUpdate=false
  planter.matrix.set(ps,0,-rake*ps,planter.position.x,0,ps,0,planter.position.y,
    0,0,ps/depthScale,planter.position.z,0,0,0,1)
  k.cyl(planter,[0,.009,0],.115,.018,'#725044',28).name='unglazed drainage saucer'
  const ceramic=group(planter,'planted ceramic',[0,.017,0])
  addPlant(k,ceramic,'floor','#957367',119)
  planter.traverse(obj=>{obj.userData.roomExtent=true})

  // Permanent legacy ID keeps the user's accessibility target and state unchanged.
  const ctr=(floor+head)/2
  const door=object('left_curtain',wall,[mid,ctr,.047],[.20,.035,.038])
  const leftPanels=group(door,'balcony_sliding_door',[0,0,0])
  leftPanels.userData.excludeFit=true
  const stile=new T.MeshStandardMaterial({color:'#383a38',roughness:.42,metalness:.49})
  const gasket=new T.MeshStandardMaterial({color:'#161b1d',roughness:.88})
  const glass=new T.MeshPhysicalMaterial({
    color:'#b9d2cc', roughness:.19, metalness:.09, transparent:true, opacity:.19,
    side:T.DoubleSide, depthWrite:false, clearcoat:.35, clearcoatRoughness:.28,
  })
  const pane=new T.Mesh(new T.PlaneGeometry(width-.021,1.628),glass)
  pane.name='balcony_glass_pane';pane.renderOrder=2
  leftPanels.add(pane)
  const edge=width/2+.016
  for(const x of [-edge,edge]){
    box(leftPanels,[x,0,0],[.048,1.724,.058],stile,.003).name='balcony_aluminium_stile'
    box(leftPanels,[x-Math.sign(x)*.025,0,.007],[.007,1.632,.015],gasket,.001)
  }
  for(const y of [-.835,.835]){
    box(leftPanels,[0,y,0],[width+.079,.054,.058],stile,.003)
    box(leftPanels,[0,y-Math.sign(y)*.029,.007],[width-.013,.007,.015],gasket,.001)
  }
  const handleX=edge-.008
  for(const side of [-1,1]){
    for(const y of [-.076,.105])box(leftPanels,[handleX,y,side*.035],[.020,.020,.028],steel,.004)
    box(leftPanels,[handleX,.014,side*.049],[.016,.203,.016],steel,.005).name='balcony_glass_pull'
  }
  const track=box(door,[-width/2-.04,.887,-.001],[2*width+.23,.023,.039],steel,.003)
  track.name='balcony_sliding_track';track.userData.excludeFit=true
  for(const x of [-width*1.53,-width,-width/2,.04,width/2])box(door,[x,.887,.023],[.020,.036,.009],steel,.002).userData.excludeFit=true
  for(const x of [-.28,.28])box(leftPanels,[x,.873,0],[.025,.031,.016],steel,.003)
  function shapeLeft(open:number){
    leftPanels.position.x=-open*(width+.084)
    leftPanels.scale.x=1
  }
  shapeLeft(0)
  return {balc,balcSky,leftPanels,shapeLeft}
}
