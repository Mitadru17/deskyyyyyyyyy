import * as T from 'three'
import { group, type Kit } from '../kit'

const HINGE_ANGLE=-Math.PI*.57
const FRIDGE='lounge_minibar'
type Fridge={hinge:T.Group,goods:T.Group,sockets:T.Group[],light:T.PointLight,open:boolean,
  progress:number,from:number,start:number|null,stocked:boolean}
const controls=new WeakMap<T.Object3D,Fridge>()
function find(root:T.Object3D){
  const known=controls.get(root)
  if(known)return known
  const fixture=root.getObjectByName(FRIDGE)
  const state=fixture&&controls.get(fixture)
  if(state)controls.set(root,state)
  return state
}

// Against the far-right back-wall return, beyond the window and clear of the lounge route.
export function addMinibar(k: Kit, parent: T.Object3D) {
  const root = group(parent, FRIDGE, [2.73, -.74, -.193])
  root.userData.decoration = true
  const { box, cyl } = k
  const oak = k.swatch('#635041') as T.MeshStandardMaterial
  const enamel = k.swatch('#767c77') as T.MeshStandardMaterial
  const steel = k.swatch('#4f5456') as T.MeshStandardMaterial
  const edge = '#403733', toe = '#2b2827'
  const add = (x:number,y:number,z:number,w:number,h:number,d:number,mat:string|T.Material,r=0)=>
    box(root,[x,y,z],[w,h,d],mat,r)

  // Casework, recessed plinth, stone worktop and spill-resistant upstand.
  add(0,.039,-.008,.708,.067,.390,toe,.004)
  add(-.362,.370,0,.025,.655,.441,oak,.003)
  add(.359,.370,0,.027,.655,.441,oak,.003)
  add(0,.381,-.205,.728,.630,.02,edge)
  add(0,.705,0,.764,.032,.484,'#776e64',.005)
  add(0,.741,-.218,.764,.048,.028,'#776e64',.004)
  add(0,.070,.164,.708,.020,.09,edge)

  // Insulated cavity: an open front, wraparound liner and two tempered shelf trays.
  const liner=new T.MeshStandardMaterial({color:'#8c9694',roughness:.59})
  const glass=new T.MeshStandardMaterial({color:'#7c9a9d',roughness:.24,metalness:.12})
  add(-.141,.369,-.182,.402,.531,.036,liner,.005)
  add(-.337,.371,.007,.026,.563,.391,steel,.005)
  add(.055,.371,.007,.026,.563,.391,steel,.005)
  add(-.141,.635,.007,.387,.043,.392,liner,.006)
  add(-.141,.110,.007,.387,.048,.392,liner,.006)
  for(const y of [.137,.362]){
    add(-.141,y,.016,.366,.013,.320,glass,.003)
    add(-.141,y+.002,.176,.369,.015,.016,'#adbbb8',.002)
    for(const x of [-.317,.035])add(x,y-.009,.019,.012,.029,.324,steel,.003)
  }

  // Pivot is fixed to the left jamb. Gasket, liner, pull and face travel as one door.
  const hinge=group(root,'minibar_hinge',[-.349,.371,.207])
  const panel=(x:number,y:number,z:number,w:number,h:number,d:number,mat:string|T.Material,r=0)=>
    box(hinge,[x+.349,y-.371,z-.207],[w,h,d],mat,r)
  panel(-.141,.372,.214,.410,.563,.018,toe,.009)
  panel(-.141,.372,.235,.399,.545,.033,enamel,.012)
  panel(-.141,.371,.199,.371,.522,.014,liner,.004)
  const chrome = new T.MeshStandardMaterial({color:'#b0b3b1',roughness:.31,metalness:.54})
  for(const y of [.474,.578])panel(.008,y,.254,.012,.012,.024,chrome,.003)
  panel(.008,.526,.267,.014,.119,.013,chrome,.004)
  panel(-.293,.577,.253,.041,.009,.005,steel,.002)
  panel(-.141,.092,.238,.381,.026,.015,steel,.003)
  for(let i=0;i<9;i++)panel(-.293+i*.038,.095,.247,.025,.005,.002,toe)

  // Stock is modeled, not a texture on the backboard. Park the white desk can
  // clones on sockets, keeping quiet pale cans as an immediate/offline fallback.
  const goods=group(root,'minibar_contents',[0,0,0])
  const sockets=[[-.263,.369,.071],[-.165,.369,.073],[-.076,.143,.077]]
    .map((p,i)=>group(goods,'minibar_can_'+i,p as [number,number,number]))
  const tin=new T.MeshStandardMaterial({color:'#e5e6de',roughness:.38,metalness:.23})
  const tab=new T.MeshStandardMaterial({color:'#afb8b8',roughness:.27,metalness:.48})
  for(const socket of sockets){
    const proxy=group(socket,'minibar_can_proxy',[0,0,0])
    cyl(proxy,[0,.074,0],.033,.144,tin as unknown as string,22)
    cyl(proxy,[0,.145,0],.030,.006,tab as unknown as string,22)
    box(proxy,[0,.148,.000],[.014,.002,.023],tab,.002)
  }
  const pet=new T.MeshStandardMaterial({color:'#7c99a2',roughness:.25,metalness:.13})
  for(const [x,z,tall] of [[-.265,.059,.177],[-.181,.018,.186]]){
    const retail=group(goods,'shelf_water',[x,.143,z])
    const pts=[[0,0],[.027,0],[.030,.012],[.027,.025],[.028,tall-.048],
      [.022,tall-.037],[.014,tall-.027],[.012,tall-.014],[.013,tall-.012]]
    const bottle=new T.Mesh(new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),16),pet)
    retail.add(bottle)
    cyl(retail,[0,tall-.008,0],.013,.015,'#b2b5b0',16)
    cyl(retail,[0,.078,0],.0285,.044,'#a8bab9',16)
  }
  const cup=group(goods,'juice_carton',[-.078,.369,.018])
  cup.userData.decoration=true
  for(const part of [
    box(cup,[0,.070,0],[.054,.140,.054],'#c38e58',.004),
    box(cup,[0,.061,.027],[.052,.042,.003],'#ded0b8',.002),
    cyl(cup,[.009,.147,-.010],.009,.013,'#e4e0cd',12),
  ])part.userData.proxyVisual=true
  const lamp=new T.PointLight('#d5edff',0,.60,2)
  lamp.position.set(-.140,.606,.161);root.add(lamp)
  const diffuser=new T.MeshBasicMaterial({color:'#dbe3df'})
  box(goods,[-.141,.603,.128],[.237,.006,.023],diffuser,.002)
  goods.visible=false
  controls.set(root,{hinge,goods,sockets,light:lamp,open:false,progress:0,from:0,start:null,stocked:false})

  add(.220,.372,.188,.254,.568,.039,oak,.006)
  add(.220,.531,.210,.234,.129,.012,oak,.002)
  add(.220,.461,.211,.23,.006,.012,edge)
  add(.220,.576,.225,.075,.010,.016,chrome,.003)
  add(.220,.405,.225,.075,.010,.016,chrome,.003)

  // Small tray and reusable drinkware; all original geometry.
  add(.150,.732,.082,.289,.019,.197,toe,.009)
  for(const x of [.012,.288])add(x,.744,.082,.013,.024,.197,edge,.004)
  const bottle = new T.MeshPhysicalMaterial({color:'#9aa69d', roughness:.24, metalness:.10, clearcoat:.55})
  const carafe = new T.Mesh(
    new T.LatheGeometry([new T.Vector2(.001,0),new T.Vector2(.039,0),new T.Vector2(.044,.008),
      new T.Vector2(.044,.091),new T.Vector2(.030,.116),new T.Vector2(.024,.123),
      new T.Vector2(.024,.139),new T.Vector2(.029,.146),new T.Vector2(.025,.149),
      new T.Vector2(.020,.143),new T.Vector2(.020,.134)],24),
    bottle,
  )
  carafe.position.set(.192,.742,.074);root.add(carafe)
  for(const [x,z,colour] of [[.055,.115,'#c3b095'],[.107,.026,'#9a816b']] as const){
    const mat=k.swatch(colour)
    const mug=new T.Mesh(new T.LatheGeometry([
      new T.Vector2(.001,0),new T.Vector2(.023,0),new T.Vector2(.026,.006),
      new T.Vector2(.030,.048),new T.Vector2(.028,.052),new T.Vector2(.025,.049),
      new T.Vector2(.021,.011),new T.Vector2(.001,.010),
    ],20),mat)
    mug.position.set(x,.741,z);root.add(mug)
    const handle=new T.Mesh(new T.TorusGeometry(.012,.0035,6,14),mat)
    handle.position.set(x+.030,.771,z);root.add(handle)
  }
  const coaster=cyl(root,[-.240,.730,.048],.054,.010,'#876b55',18)
  coaster.rotation.y=.26
  // Decor stays out of target picking and must not reframe the seated desk.
  root.traverse(node=>{if(node instanceof T.Mesh)node.userData.roomExtent=true})
  return root
}


export function minibarHit(root:T.Object3D,ray:T.Raycaster){
  const state=find(root)
  if(!state)return false
  state.hinge.updateWorldMatrix(true,true)
  return ray.intersectObject(state.hinge,true).length>0
}

export function setMinibarOpen(root:T.Object3D,open:boolean){
  const state=find(root)
  if(!state||state.open===open)return
  state.open=open
  state.from=state.progress
  state.start=null
}

export function toggleMinibar(root:T.Object3D){
  const state=find(root)
  if(!state)return false
  setMinibarOpen(root,!state.open)
  return state.open
}

function restock(state:Fridge,source:T.Object3D){
  // Only this clone's transform changes. Keep loaded mesh geometry/materials shared.
  const template=source.clone(true)
  template.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(template,true)
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
  if(bounds.isEmpty()||!size.y||!Number.isFinite(size.y))return
  const scale=Math.min(.145/size.y,.064/Math.max(size.x,size.z,.0001))
  for(const [i,socket] of state.sockets.entries()){
    const carrier=new T.Group()
    carrier.name='minibar_existing_monster'
    carrier.rotation.y=[.18,-.26,.39][i]
    const visual=template.clone(true)
    visual.scale.multiplyScalar(scale)
    visual.position.multiplyScalar(scale).sub(new T.Vector3(center.x,bounds.min.y,center.z).multiplyScalar(scale))
    visual.traverse(node=>{
      node.userData.decoration=true
      if(node instanceof T.Mesh){node.castShadow=false;node.receiveShadow=false}
    })
    carrier.add(visual)
    socket.add(carrier)
    const proxy=socket.getObjectByName('minibar_can_proxy')
    if(proxy)proxy.visible=false
  }
  state.stocked=true
}

export function updateMinibar(root:T.Object3D,monster:T.Object3D|undefined,now:number,reduced:boolean){
  const state=find(root)
  if(!state)return false
  if(monster&&!state.stocked&&(state.open||state.progress>0))restock(state,monster)
  const goal=state.open?1:0
  if(state.progress===goal)return false
  state.start??=now
  const t=reduced?1:Math.min(1,Math.max(0,(now-state.start)/530))
  state.progress=T.MathUtils.lerp(state.from,goal,t*t*(3-2*t))
  state.hinge.rotation.y=state.progress?HINGE_ANGLE*state.progress:0
  state.goods.visible=state.progress>.015
  state.light.intensity=.15*T.MathUtils.smoothstep(state.progress,.02,.50)
  return t<1
}
