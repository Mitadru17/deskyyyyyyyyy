import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from './kit'
import {paint} from './textures'

export function addLounge(k:Kit,room:T.Group){
  const {box,mesh,cord}=k
  const weave=paint(64,64,c=>{
    c.fillStyle='#a7a29d';c.fillRect(0,0,64,64)
    for(let n=0;n<64;n+=2){
      c.fillStyle=n%4?'#c6bdb5':'#89827d';c.fillRect(n,0,1,64)
      c.fillStyle=n%4?'#e9d7bd45':'#554a4934';c.fillRect(0,n,64,1)
    }
  })
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(9,8)
  const fabric=(color:string)=>new T.MeshStandardMaterial({
    color,map:weave,bumpMap:weave,bumpScale:.0014,roughness:.93,envMapIntensity:.3,
  })
  // Original flatweave separates the lounge visually without narrowing the
  // walking aisle or adding an obstacle to furniture dragging.
  const rugDye=paint(512,384,c=>{
    c.fillStyle='#685b54';c.fillRect(0,0,512,384)
    c.fillStyle='#887363';c.fillRect(13,13,486,358)
    for(const [i,color,w] of [[0,'#534e51',5],[1,'#b39275',3],[2,'#5d5351',1]] as const){
      c.strokeStyle=color;c.lineWidth=w;c.strokeRect(22+i*6,23+i*6,468-i*12,338-i*12)
    }
    for(let row=0;row<5;row++)for(let col=0;col<7;col++){
      const x=62+col*64+(row%2)*13,y=67+row*62
      c.strokeStyle=(row+col)%3?'#655957':'#9f8775';c.lineWidth=2
      for(const r of [8,14,20]){
        c.beginPath();c.moveTo(x-r,y);c.lineTo(x,y-r*.8);c.lineTo(x+r,y);c.lineTo(x,y+r*.8);c.closePath();c.stroke()
      }
    }
    for(let y=0;y<384;y+=2){c.fillStyle=y%4?'#e6c9a427':'#29263828';c.fillRect(0,y,512,1)}
    for(let x=0;x<512;x+=3){c.fillStyle=x%2?'#2e233323':'#ddbbb323';c.fillRect(x,0,1,384)}
  })
  const rug=new T.MeshStandardMaterial({color:'#ded0c5',map:rugDye,bumpMap:rugDye,bumpScale:.002,roughness:.96,envMapIntensity:.25})
  const weaveRug=mesh(room,new T.PlaneGeometry(1.93,1.36),[-2.41,-.737,1.13],rug)
  weaveRug.rotation.x=-Math.PI/2;weaveRug.name='handwoven lounge rug'
  weaveRug.castShadow=false;weaveRug.userData.decoration=true;weaveRug.userData.excludeFit=true
  const sofa=group(room,'two_seat_linen_sofa',[-2.60,-.74,.04])
  const linen=fabric('#8a8078'),backFabric=fabric('#746b69'),terra=fabric('#92716b')
  k.contact(sofa,0,0,1.63,.80)
  const cushion=(parent:T.Group,pos:Vec,size:Vec,r:number,material:T.Material,roll=0,pitch=0)=>{
    const geo=new RoundedBoxGeometry(...size,5,r)
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const crown=Math.max(0,1-Math.pow(2*x/size[0],2))*Math.max(0,1-Math.pow(2*z/size[2],2))
      p.setY(i,y+y/(size[1]/2)*crown*.008)
    }
    geo.computeVertexNormals()
    const shape=mesh(parent,geo,pos,material);shape.rotation.z=roll;shape.rotation.x=pitch;return shape
  }
  cushion(sofa,[0,.193,0],[1.51,.21,.66],.055,backFabric)
  cushion(sofa,[0,.43,-.286],[1.49,.59,.15],.059,backFabric,0,-.09)
  for(const x of [-.706,.706]){
    cushion(sofa,[x,.365,-.012],[.153,.405,.685],.061,linen)
    const s=x<0?-1:1
    cord(sofa,[[x-s*.046,.562,-.248],[x-s*.05,.565,-.111],[x-s*.05,.565,.056],[x-s*.046,.56,.248]],.0020,'#877d76')
    for(const z of [-.245,.249]){
      const foot=box(sofa,[x*.915,.052,z],[.045,.104,.045],'#594438',.007)
      foot.rotation.z=.10*s
    }
  }
  for(const x of [-.311,.311]){
    cushion(sofa,[x,.322,.035],[.604,.120,.54],.052,linen)
    cord(sofa,[[x-.28,.328,.238],[x-.247,.332,.298],[x-.114,.334,.304],[x+.114,.334,.304],[x+.247,.332,.298],[x+.28,.328,.238]],.0026,'#73685e')
    cushion(sofa,[x,.512,-.184],[.594,.333,.154],.073,linen,x<0?-.015:.024,-.11)
  }
  cushion(sofa,[-.50,.47,.15],[.24,.243,.09],.042,terra,-.34,-.25).name='room_sofa_accent_cushion'

  // Side bouquet on a wall-supported ledge. No legs or vase in the balcony walking lane.
  const flowers=group(room,'lounge_side_flowers',[-3.27,-.10,-.25])
  flowers.userData.decoration=true
  box(flowers,[-.043,-.015,0],[.22,.030,.205],'#645248',.004).name='wall-mounted walnut flower ledge'
  box(flowers,[-.133,-.051,.031],[.022,.066,.057],'#3e3733',.002).name='concealed side ledge bracket'
  const foot=[[0,0],[.044,0],[.048,.012],[.046,.058],[.035,.096],[.022,.126],[.023,.143],
    [.020,.146],[.017,.142],[.018,.130]]
  const vase=group(flowers,'side_ceramic_vase',[.012,.001,.012])
  vase.userData.decoration=true
  const baseVase=mesh(vase,new T.LatheGeometry(foot.map(([r,y])=>new T.Vector2(r,y)),24),[0,0,0],
    new T.MeshStandardMaterial({color:'#747773',roughness:.34,metalness:.04}))
  baseVase.name='smoked-glaze stoneware vase';baseVase.userData.proxyVisual=true
  const heads=[[-.028,.260,.029],[.051,.289,.020],[-.043,.225,.074],[.069,.238,.070],[.014,.274,.090]] as const
  const base=new T.Vector3(.012,.122,.012),up=new T.Vector3(0,1,0),dummy=new T.Object3D()
  const instanced=(geometry:T.BufferGeometry,color:string,count:number,name:string)=>{
    const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color,roughness:.74}),count)
    m.name=name;flowers.add(m)
    return m
  }
  const stems=instanced(new T.CylinderGeometry(.0016,.0019,1,7),'#53664b',heads.length,'slender bouquet stems')
  const leaves=instanced(new T.SphereGeometry(.5,9,6),'#66805c',heads.length,'folded bouquet leaves')
  const petalGeo=new T.SphereGeometry(.5,9,6)
  const blush=instanced(petalGeo,'#bd7988',15,'muted bougainvillea petals')
  const cream=instanced(petalGeo,'#e2cfaa',10,'small warm ivory petals')
  const centers=instanced(new T.SphereGeometry(.5,8,6),'#b89b60',heads.length,'warm flower centers')
  let pinkId=0,whiteId=0
  heads.forEach(([x,y,z],i)=>{
    const head=new T.Vector3(x,y,z),axis=head.clone().sub(base)
    dummy.position.copy(base).lerp(head,.5);dummy.quaternion.setFromUnitVectors(up,axis.clone().normalize())
    dummy.scale.set(1,axis.length(),1);dummy.updateMatrix();stems.setMatrixAt(i,dummy.matrix)
    dummy.position.copy(base).lerp(head,.62).add(new T.Vector3(i%2?.016:-.016,-.002,.005))
    dummy.rotation.set(-.27,.44,i%2?-1.04:1.02);dummy.scale.set(.018,.043,.005)
    dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix)
    const pink=i===0||i===2||i===4
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5+i*.4,r=.012
      dummy.position.set(x+Math.sin(a)*r,y+Math.cos(a)*r*.69,z+.007+Math.cos(a)*r*.36)
      dummy.rotation.set(.38,-.24,-a);dummy.scale.set(.015,.023,.006);dummy.updateMatrix()
      ;(pink?blush:cream).setMatrixAt(pink?pinkId++:whiteId++,dummy.matrix)
    }
    dummy.position.set(x,y,z+.010);dummy.rotation.set(0,0,0);dummy.scale.set(.009,.009,.007)
    dummy.updateMatrix();centers.setMatrixAt(i,dummy.matrix)
  })
  for(const batch of [stems,leaves,blush,cream,centers])batch.instanceMatrix.needsUpdate=true

  function sack(name:string,at:Vec,tall:number,wide:number,deep:number,slant:number,material:T.Material,seamColor:string){
    const bag=group(room,name,at);k.contact(bag,0,0,wide*2.14,deep*2.15)
    const surface=(u:number,v:number)=>{
      const theta=u*2*Math.PI, fullness=Math.pow(Math.sin(Math.PI*v),.65)*(1.16-.5*v)
      const wrinkles=(.019*Math.sin(theta*5+v*8)+.014*Math.sin(theta*9-v*14))*(1-.75*v)
      return new T.Vector3(
        Math.cos(theta)*(fullness+wrinkles)*wide+slant*v*v,
        tall*v+.016*fullness*Math.cos(theta+v*4),
        Math.sin(theta)*(fullness+wrinkles)*deep+.065*v*v,
      )
    }
    const geo=new T.PlaneGeometry(1,1,48,36),p=geo.attributes.position
    for(let i=0;i<p.count;i++){const point=surface(p.getX(i)+.5,p.getY(i)+.5);p.setXYZ(i,point.x,point.y,point.z)}
    const ix=geo.index!
    for(let i=0;i<ix.count;i+=3){const a=ix.getX(i+1);ix.setX(i+1,ix.getX(i+2));ix.setX(i+2,a)}
    geo.computeVertexNormals()
    mesh(bag,geo,[0,0,0],material).name='asymmetric weighted fabric shell'
    for(const u of [.12,.52,.83]){
      const points:Vec[]=Array.from({length:15},(_,i)=>{
        const v=.07+i*.062,point=surface(u,v)
        point.x+=Math.cos(u*2*Math.PI)*.0018;point.z+=Math.sin(u*2*Math.PI)*.0018
        return [point.x,point.y,point.z]
      })
      cord(bag,points,.0019,seamColor).name='curved topstitched panel join'
    }
    return bag
  }
  sack('slouched_olive_bean_bag',[-2.57,-.74,.87],.39,.35,.30,.13,fabric('#666d61'),'#66675e')
  sack('upright_russet_bean_bag',[-1.80,-.74,1.21],.54,.31,.33,-.09,fabric('#8a6960'),'#856961')
  for(const name of ['two_seat_linen_sofa','slouched_olive_bean_bag','upright_russet_bean_bag']){
    room.getObjectByName(name)?.traverse(node=>{node.userData.roomExtent=true;node.userData.decoration=true})
  }
}
