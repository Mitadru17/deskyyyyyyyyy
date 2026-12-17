import * as T from 'three'
import { group, type Kit } from '../kit'

// Against the far-right back-wall return, beyond the window and clear of the lounge route.
export function addMinibar(k: Kit, parent: T.Object3D) {
  const root = group(parent, 'lounge_minibar', [2.73, -.74, -.193])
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

  // The thick inset door, gasket and short offset pull read as separate parts.
  add(-.141,.371,.003,.420,.575,.412,steel,.012)
  add(-.141,.372,.218,.411,.563,.015,toe,.010)
  add(-.141,.372,.231,.393,.548,.025,enamel,.012)
  const chrome = new T.MeshStandardMaterial({ color:'#b0b3b1', roughness:.31, metalness:.54 })
  for(const y of [.474,.578]) add(.008,y,.254,.012,.012,.024,chrome,.003)
  add(.008,.526,.267,.014,.119,.013,chrome,.004)
  add(-.293,.577,.247,.041,.009,.005,steel,.002)
  add(-.141,.092,.230,.381,.033,.015,steel,.003)
  for(let i=0;i<9;i++)add(-.293+i*.038,.093,.239,.025,.005,.002,toe)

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
