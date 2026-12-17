import * as T from 'three'
import { group, type Kit } from '../kit'
import { paint } from '../textures'

export const BALCONY_OPENING={left:-1.90,right:-.86,floor:-.74,head:.98} as const

// Shaded apartment verandah: floor-level stone threshold, serviceable deck and steel guard.
// Reference: SR Homes, Bengaluru (MAP Architects); adapted, not a reconstruction.
export function addWalkoutBalcony(k:Kit,wall:T.Group){
  const {box,graphic,cyl,object}=k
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
  const balcSky=graphic(balc,[0,.12,-.67],2.70,2.42,paint(384,384,c=>{
    const g=c.createLinearGradient(0,0,0,384)
    g.addColorStop(0,'#24355e');g.addColorStop(.62,'#475a82');g.addColorStop(1,'#847892')
    c.fillStyle=g;c.fillRect(0,0,384,384)
  }))
  balcSky.name='balcony_sky'
  balcSky.userData.roomExtent=true
  const stone=new T.MeshStandardMaterial({color:'#6b6459',roughness:.85})
  const grout=new T.MeshStandardMaterial({color:'#403c38',roughness:.96})
  const stucco=new T.MeshStandardMaterial({color:'#afa496',roughness:.89})
  const steel=new T.MeshStandardMaterial({color:'#34383b',roughness:.51,metalness:.36})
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
  ext('balcony_guard_top',0,yGuard,zGuard,width+.09,.029,.026,steel,.003)
  ext('balcony_guard_bottom',0,rimY+.099,zGuard,width+.09,.021,.018,steel,.002)
  for(let n=0;n<13;n++){
    const x=-(width+.05)/2+n*(width+.05)/12
    const end=n===0||n===6||n===12
    ext('balcony_guard_picket',x,(yGuard+rimY+.09)/2,zGuard,end?.022:.009,.874,end?.018:.009,steel,.001)
    if(end)ext('balcony_guard_anchor',x,rimY+.021,zGuard,.052,.013,.044,steel,.002)
  }
  for(const x of [-(width+.07)/2,(width+.07)/2]){
    ext('balcony_guard_return',x,yGuard,-.126,.022,.025,.634,steel,.002)
    for(const z of [-.35,-.25,-.15,-.05,.05,.15])ext('balcony_guard_side_picket',x,rimY+.465,z,.01,.915,.009,steel)
  }

  // A compact floor planter parked at the far edge, never across the exit.
  const pot=cyl(balc,[-width/2+.14,rimY+.123,-.337],.083,.23,'#9a6c53',24)
  pot.name='balcony_floor_planter'
  pot.userData.roomExtent=true
  cyl(balc,[-width/2+.14,rimY+.237,-.337],.074,.014,'#38332d',20).userData.roomExtent=true
  for(let i=0;i<6;i++){
    const a=i*2.399
    const leaf=k.oval(balc,[-width/2+.14+Math.sin(a)*.043,rimY+.291+(i%3)*.035,-.337+Math.cos(a)*.029],[.068,.128,.031],i%2?'#647748':'#435737')
    leaf.rotation.z=Math.sin(a)*.64;leaf.userData.roomExtent=true
  }

  // Permanent legacy ID keeps the user's accessibility target and state unchanged.
  const ctr=(floor+head)/2
  const door=object('left_curtain',wall,[mid,ctr,.047],[.20,.035,.038])
  const leftPanels=group(door,'balcony_sliding_door',[0,0,0])
  leftPanels.userData.excludeFit=true
  const wood=new T.MeshStandardMaterial({color:'#7a5545',roughness:.78,map:paint(96,256,c=>{
    c.fillStyle='#eaded5';c.fillRect(0,0,96,256)
    for(let i=0;i<89;i++){
      const x=(i*37)%96
      c.strokeStyle=i%5?'rgba(67,38,22,.07)':'rgba(67,38,22,.20)'
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+Math.sin(i)*4,80,x+Math.cos(i)*4,172,x,256);c.stroke()
    }
  })})
  box(leftPanels,[0,0,0],[width+.052,1.72,.042],wood,.005).name='solid opaque timber door'
  for(const x of [-width/2+.008,width/2-.008])box(leftPanels,[x,0,.024],[.049,1.702,.008],'#533a30',.003)
  for(const y of [-.829,.829])box(leftPanels,[0,y,.023],[width-.061,.047,.009],'#533a30',.003)
  for(const y of [-.42,0,.42])box(leftPanels,[0,y,.023],[width-.065,.008,.003],'#634337',.001)
  box(leftPanels,[width/2-.08,.035,.023],[.044,.145,.008],'#4b352d',.003)
  box(leftPanels,[width/2-.078,.035,.031],[.017,.121,.017],steel,.003).name='recessed door pull'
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
