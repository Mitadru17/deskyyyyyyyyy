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
  const grain=paint(256,256,c=>{
    c.fillStyle='#c7c1b5';c.fillRect(0,0,256,256)
    const rand=randomSequence(283)
    for(let i=0;i<3800;i++){
      c.fillStyle=i%3?'rgba(53,48,41,.19)':'rgba(253,240,220,.34)'
      c.fillRect(rand()*256,rand()*256,.4+rand()*1.7,.3+rand()*1.4)
    }
  })
  const stone=new T.MeshStandardMaterial({color:'#948e82',map:grain,bumpMap:grain,bumpScale:.0014,roughness:.89,envMapIntensity:.24})
  const grout=new T.MeshStandardMaterial({color:'#5d584e',roughness:.92})
  const stucco=new T.MeshStandardMaterial({color:'#a9a296',roughness:.92})
  const steel=new T.MeshStandardMaterial({color:'#34363a',roughness:.68,metalness:.24,envMapIntensity:.28})
  const guardPaint=new T.MeshStandardMaterial({color:'#292d2d',roughness:.55,metalness:.34,envMapIntensity:.38})
  const teak=new T.MeshStandardMaterial({color:'#79614d',roughness:.77})
  const rimY=floor-.45, topY=head-.45
  const deckSpan=2.41, deckMid=.26, deckLeft=deckMid-deckSpan/2, deckRight=deckMid+deckSpan/2
  const ext=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,r=0)=>{
    const mesh=box(balc,[x,y,z],[w,h,d],mat,r); mesh.name=name;mesh.userData.roomExtent=true;return mesh
  }
  ext('balcony_threshold',0,rimY+.007,.222,width,.022,.088,stone,.002)
  // The smooth strip is the sill saddle; the walking deck reads as separate
  // split-stone slabs rather than a single mapped ramp.
  for(const z of [.197,.205,.213])
    ext('balcony_sill_drain_groove',0,rimY+.018,z,width-.038,.001,.0018,grout)
  ext('balcony_sill_drip_edge',0,rimY-.006,.176,width,.011,.009,steel,.001)
  ext('balcony_terrace_slab',deckMid,rimY-.049,-.115,deckSpan+.065,.087,.706,stucco,.004)
  ext('balcony_terrace_deck',deckMid,rimY-.002,-.116,deckSpan+.03,.017,.670,stone,.002)
  for(let n=0;n<5;n++)ext('balcony_grout_joint',deckMid,rimY+.007,.165-n*.125,deckSpan+.024,.0015,.0018,grout)
  for(let row=0;row<5;row++){
    const z=.103-row*.125
    for(const u of row%2?[-.82,-.41,0,.41,.82]:[-1.02,-.61,-.20,.20,.61,1.02])
      ext('balcony_grout_joint',deckMid+u,rimY+.007,z,.0018,.0015,.124,grout)
  }
  // A recessed service drain sits inside the front guard, below eye height.
  ext('balcony_drain_recess',.29,rimY+.007,-.389,.096,.003,.04,grout,.001)
  for(let n=0;n<8;n++)
    ext('balcony_drain_grille_slit',.251+n*.011,rimY+.009,-.389,.003,.001,.035,steel)
  ext('balcony_under_slab_drip',deckMid,rimY-.087,-.453,deckSpan+.06,.004,.011,grout,.001)

  // Short reveals frame a walk-through opening, not a deep vertical surface across the sightline.
  for(const x of [-width/2-.021,width/2+.021])ext('balcony_portal_jamb',x,(rimY+topY)/2,.195,.042,topY-rimY,.105,stucco,.002)
  ext('balcony_lintel',0,topY+.029,.197,width+.083,.052,.108,stucco,.002)
  ext('balcony_soffit',0,topY+.018,.094,width+.061,.026,.292,teak,.003)
  // A small left overhang is a frame edge, not a ceiling across the city.
  const awnX=-width/2-.175
  ext('balcony_soffit_left_return',awnX,topY+.018,.013,.41,.026,.515,teak,.003)
  for(let n=0;n<7;n++)ext('balcony_soffit_seam',awnX-.18+n*.058,topY+.004,.013,.002,.002,.502,grout)

  const zGuard=-.443, yGuard=rimY+1.018
  ext('balcony_guard_top',deckMid,yGuard,zGuard,deckSpan+.025,.027,.030,guardPaint,.002)
  ext('balcony_guard_bottom',deckMid,rimY+.055,zGuard,deckSpan+.025,.015,.020,guardPaint,.002)
  for(let n=0;n<24;n++){
    const x=deckLeft+n*deckSpan/23
    const end=n===0||n===23
    ext('balcony_guard_picket',x,(yGuard+rimY+.049)/2,zGuard,end?.021:.008,.972,end?.018:.007,guardPaint,.001)
    if(end){
      ext('balcony_guard_anchor',x,rimY+.014,zGuard,.046,.010,.033,guardPaint,.002)
      for(const side of [-1,1])ext('balcony_guard_anchor_bolt',x+side*.013,rimY+.020,zGuard,.0045,.003,.0045,steel,.001)
    }
  }
  for(const x of [deckLeft,deckRight]){
    ext('balcony_guard_return',x,yGuard,-.126,.019,.022,.634,guardPaint,.002)
    for(const z of [-.35,-.25,-.15,-.05,.05,.15])ext('balcony_guard_side_picket',x,rimY+.492,z,.008,.973,.008,guardPaint)
  }

  // Counter the facade's visual rake locally so the ceramic pot stays round.
  // The planter is supported by a raised sandstone end ledge, as on a deep
  // apartment balcony. Keep its base physically supported in every view.
  const potX=-width/2-.12, potZ=-.386, ledgeH=.615
  ext('balcony_planter_ledge',potX,rimY+ledgeH*.5,potZ,.368,ledgeH,.235,stucco,.008)
  ext('balcony_planter_ledge_top',potX,rimY+ledgeH+.012,potZ,.392,.026,.255,stone,.006)
  const planter=group(balc,'balcony_floor_planter',[potX,rimY+ledgeH+.026,potZ])
  const ps=.69
  planter.matrixAutoUpdate=false
  planter.matrix.set(ps,0,-rake*ps,planter.position.x,0,ps,0,planter.position.y,
    0,0,ps/depthScale,planter.position.z,0,0,0,1)
  // Retain a synchronous proxy until the actual Poly Haven GLB is fetched.
  // The imported pot has its own base, rim, soil and leaves.
  const plantMount=group(planter,'balcony_plant_asset',[0,0,0])
  plantMount.userData.decoration=true
  const fallback=group(plantMount,'balcony_plant_fallback',[0,0,0])
  fallback.userData.proxyVisual=true
  const clay=k.cyl(fallback,[0,.009,0],.115,.018,'#665047',32)
  clay.name='unglazed drainage saucer'
  for(const x of [-.043,.043])
    k.box(fallback,[x,.004,.005],[.048,.008,.102],'#4f4540',.002).name='saucer foot'
  const ceramic=group(fallback,'planted ceramic',[0,.017,0])
  addPlant(k,ceramic,'floor','#957367',119)
  // A subtle contact tone anchors both versions without another cast light.
  const contact=k.haze(planter,[0,.001,0],.427,.427,'#2c2825',.46,true)
  contact.userData.excludeFit=true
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
