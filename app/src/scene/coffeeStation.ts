import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit} from '../kit'

export function addCoffeeStation(k:Kit,parent:T.Group){
  const {box,cyl,mesh}=k
  const station=group(parent,'left_wall_coffee_station',[-3.191,-.74,2.65])
  station.rotation.y=Math.PI/2
  k.contact(station,0,0,.49,.46)
  const black=new T.MeshStandardMaterial({color:'#292c34',metalness:.28,roughness:.61})
  const midnight=new T.MeshStandardMaterial({color:'#424753',metalness:.44,roughness:.51})
  const steel=new T.MeshStandardMaterial({color:'#8c9296',metalness:.67,roughness:.49})
  const walnut=new T.MeshStandardMaterial({color:'#694b3c',roughness:.77})
  const ceramic=new T.MeshStandardMaterial({color:'#ddd0bd',roughness:.62})
  const lid=(r:number,h:number,x:number,y:number,z:number,m:T.Material)=>mesh(station,new T.CylinderGeometry(r,r,h,24),[x,y,z],m)
  for(const x of [-.176,.176])for(const z of [-.149,.149]){
    const leg=box(station,[x,.295,z],[.026,.59,.028],black,.003)
    leg.rotation.z=x*.105
  }
  box(station,[0,.594,0],[.46,.027,.392],walnut,.009).name='walnut coffee side table'
  box(station,[0,.117,0],[.398,.019,.318],walnut,.004).name='lower coffee table shelf'
  box(station,[.021,.149,-.013],[.163,.048,.171],'#36353c',.006).name='low storage box'

  const housing=new RoundedBoxGeometry(.258,.270,.178,4,.026)
  const p=housing.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i), z=p.getZ(i)
    if(z>.04&&y>0)p.setZ(i,z+.009*Math.sin((y/.135)*Math.PI))
  }
  housing.computeVertexNormals()
  mesh(station,housing,[-.025,.754,-.063],midnight).name='satin midnight-steel espresso housing'
  box(station,[-.025,.746,.023],[.225,.155,.012],black,.010).name='recessed brew-wall liner'
  box(station,[-.025,.831,.044],[.265,.104,.227],midnight,.024).name='curved overhanging espresso group casing'
  box(station,[-.025,.837,.150],[.214,.052,.012],black,.010).name='dark inset espresso fascia'
  box(station,[-.025,.852,.157],[.215,.004,.008],steel,.002).name='brushed drip-edge trim'
  const grate=new T.InstancedMesh(new T.BoxGeometry(.007,.003,.093),steel,12)
  const gratePlacement=new T.Matrix4()
  for(let i=0;i<12;i++)grate.setMatrixAt(i,gratePlacement.makeTranslation(-.12+i*.017,.886,.015))
  grate.name='cup-warming grate relief';station.add(grate)
  box(station,[-.026,.837,.157],[.100,.024,.007],'#22252b',.004).name='blank espresso touch inset'
  for(const x of [-.057,-.027,.003]){
    const button=lid(.006,.003,x,.837,.162,steel)
    button.rotation.x=Math.PI/2
  }
  const amber=new T.MeshStandardMaterial({color:'#c4aa80',emissive:'#9a7140',emissiveIntensity:.15,roughness:.75})
  box(station,[.018,.837,.163],[.003,.0025,.0018],amber,.0005)
  box(station,[-.025,.636,.052],[.257,.029,.214],black,.008).name='espresso drip tray base'
  box(station,[-.025,.654,.060],[.232,.009,.169],steel,.006).name='brushed drip plate'
  for(let i=0;i<6;i++)box(station,[-.118+i*.0372,.659,.068],[.010,.0019,.112],'#414650',.0005)
  lid(.039,.019,-.041,.776,.124,steel)
  lid(.030,.010,-.041,.762,.124,black)
  box(station,[-.014,.763,.166],[.086,.010,.012],black,.004).name='espresso portafilter handle'
  lid(.009,.023,-.053,.750,.127,steel)
  k.cord(station,[[.060,.795,.118],[.073,.770,.124],[.078,.737,.134],[.075,.711,.143]],.0034,'#7d858e').name='steam wand'
  const cup=[new T.Vector2(0,0),new T.Vector2(.017,0),new T.Vector2(.023,.010),new T.Vector2(.027,.039),new T.Vector2(.0245,.040),new T.Vector2(.0207,.015),new T.Vector2(.015,.008),new T.Vector2(0,.008)]
  mesh(station,new T.LatheGeometry(cup,27),[-.052,.659,.129],ceramic).name='tiny ceramic espresso cup'
  const handle=new T.TorusGeometry(.0125,.0032,6,18,Math.PI*1.86)
  mesh(station,handle,[-.081,.680,.129],ceramic).name='espresso cup loop handle'
  lid(.020,.0011,-.052,.689,.129,new T.MeshStandardMaterial({color:'#845e45',roughness:.78})).name='small crema surface'
  // These finishes read as room dressing, not an unimplemented interactive prop.
  station.traverse(n=>{n.userData.decoration=true;n.userData.roomExtent=true;if(n instanceof T.Mesh)n.castShadow=false})
  return station
}
