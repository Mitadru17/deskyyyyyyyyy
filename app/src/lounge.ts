import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,type Kit,type Vec} from './kit'
import {paint,randomSequence} from './textures'
import {addCouchRemote,COUCH_BACK,COUCH_SEAT} from './scene/couchReveal'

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
    const seat=cushion(sofa,[x,.322,.035],[.604,.120,.54],.052,linen)
    if(x>0)seat.name=COUCH_SEAT
    cord(sofa,[[x-.28,.328,.238],[x-.247,.332,.298],[x-.114,.334,.304],[x+.114,.334,.304],[x+.247,.332,.298],[x+.28,.328,.238]],.0026,'#73685e')
    const back=cushion(sofa,[x,.512,-.184],[.594,.333,.154],.073,linen,x<0?-.015:.024,-.11)
    if(x>0)back.name=COUCH_BACK
  }
  cushion(sofa,[-.50,.47,.15],[.24,.243,.09],.042,terra,-.34,-.25).name='room_sofa_accent_cushion'
  addCouchRemote(k,sofa)

  // The shelf sits above the couch back, anchored to the left wall rather than passing through upholstery.
  const flowers=group(room,'lounge_side_flowers',[-3.263,.062,-.258])
  flowers.userData.decoration=true
  box(flowers,[-.039,-.018,.004],[.246,.036,.221],'#645248',.004).name='wall-mounted walnut flower ledge'
  box(flowers,[-.141,-.052,.031],[.027,.071,.058],'#3e3733',.002).name='concealed side ledge bracket'
  const foot=[[0,0],[.044,0],[.048,.012],[.046,.058],[.035,.096],[.022,.126],[.023,.143],
    [.020,.146],[.017,.142],[.018,.130]]
  const vase=group(flowers,'side_ceramic_vase',[.012,0,.012])
  vase.userData.decoration=true
  k.haze(flowers,[.012,.0003,.012],.108,.095,'#201b1e',.54,true).name='vase foot contact on walnut'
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

  // A tightly woven upholstery, shared by both bags. Uneven staple fibers
  // break reflections without retessellating the soft seat when it moves.
  const bagWeave=paint(128,128,c=>{
    const rand=randomSequence(566)
    c.fillStyle='#ada8a0';c.fillRect(0,0,128,128)
    for(let y=0;y<128;y+=3)for(let x=0;x<128;x+=4){
      c.fillStyle=((x/4+y/3)%2===0)?'#ccc6bb':'#8e8a85'
      c.fillRect(x,y,3.8,1.25+rand()*.45)
      c.fillStyle='#c2bcb0aa';c.fillRect(x+2,y,1.05,2.8)
    }
    for(let i=0;i<190;i++){
      c.fillStyle=rand()>.42?'#e0d9cc7d':'#5a55517f'
      c.fillRect(rand()*128,rand()*128,.35+rand()*1.5,.34)
    }
  })
  bagWeave.wrapS=bagWeave.wrapT=T.RepeatWrapping;bagWeave.repeat.set(12,10)
  const upholstery=(color:string)=>new T.MeshPhysicalMaterial({
    color,map:bagWeave,bumpMap:bagWeave,bumpScale:.00085,roughness:.91,
    sheen:.44,sheenRoughness:.86,sheenColor:new T.Color('#b9afa4'),envMapIntensity:.32,
  })

  function loungeBag(name:string,at:Vec,min:Vec,max:Vec,highBack:boolean,color:string,weltDye:string,threadDye:string){
    const bag=group(room,name,at)
    const wide=(max[0]-min[0])/2,deep=(max[2]-min[2])/2
    k.contact(bag,(max[0]+min[0])/2,(max[2]+min[2])/2,wide*2.28,deep*2.29)
    function raw(u:number,v:number){
      const a=u*2*Math.PI,x=Math.cos(a),z=Math.sin(a)
      const lower=v<.40,t=lower?v/.40:(v-.40)/.60
      const r=lower?Math.sin(t*Math.PI/2)**.62:Math.cos(t*Math.PI/2)**.78
      const back=T.MathUtils.smoothstep(-z*r,.11,.73)
      const shoulder=T.MathUtils.smoothstep(1-r,0,.22)
      const flank=T.MathUtils.smoothstep(Math.abs(x*r),.33,.79)*shoulder
      const front=T.MathUtils.smoothstep(z*r,.27,.76)*shoulder
      const easeFloor=lower?Math.pow(t,3.8):1
      // The top is a deep seat well and padded side rolls, not a pointed crown.
      const crown=lower?0:.208*Math.sin(t*Math.PI/2)
        +(highBack?.82:.69)*back*shoulder+.172*flank*(1-.72*back)+.090*front
      const ripple=.008*Math.sin(a*7+v*17)*Math.sin(v*Math.PI)*Math.min(1,2*r)
      const frontWide=1+.07*z*r-.035*(z<0?back:0)
      return new T.Vector3(
        x*(r+ripple)*frontWide+(highBack?-.038:.027)*back*shoulder,
        .137*easeFloor+crown+ripple*.17,
        z*(r+ripple)+.035*r*r*(1-z*z),
      )
    }
    const nx=64,ny=34
    // Normalize to the previous bag envelopes so drag footprint and settling
    // contacts still agree with the actual visible model.
    const extent=new T.Box3()
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)extent.expandByPoint(raw(i/nx,j/ny))
    const size=extent.getSize(new T.Vector3())
    const surface=(u:number,v:number)=>{
      const p=raw(u,v).sub(extent.min).divide(size)
      return new T.Vector3(T.MathUtils.lerp(min[0],max[0],p.x),
        T.MathUtils.lerp(0,max[1],p.y),T.MathUtils.lerp(min[2],max[2],p.z))
    }
    const shape=new T.PlaneGeometry(1,1,nx,ny),p=shape.attributes.position,uv=shape.attributes.uv
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5,q=surface(u,v)
      p.setXYZ(i,q.x,q.y,q.z)
      if(v>.43)uv.setXY(i,(q.x-min[0])/(max[0]-min[0]),(q.z-min[2])/(max[2]-min[2]))
    }
    const ix=shape.index!
    for(let i=0;i<ix.count;i+=3){const a=ix.getX(i+1);ix.setX(i+1,ix.getX(i+2));ix.setX(i+2,a)}
    shape.computeVertexNormals()
    // Eliminate the UV wrap's lighting seam without adding vertices.
    const normals=shape.attributes.normal
    for(let j=0;j<=ny;j++){
      const first=j*(nx+1),last=first+nx
      const n=new T.Vector3().fromBufferAttribute(normals,first)
        .add(new T.Vector3().fromBufferAttribute(normals,last)).normalize()
      normals.setXYZ(first,n.x,n.y,n.z);normals.setXYZ(last,n.x,n.y,n.z)
    }
    mesh(bag,shape,[0,0,0],upholstery(color)).name='asymmetric weighted fabric shell'

    const seam=(u:number,v:number,top=false)=>{
      const a=u*2*Math.PI,p=surface(u,v)
      return p.add(top?new T.Vector3(0,.002,0):new T.Vector3(Math.cos(a)*.0018,.0005,Math.sin(a)*.0018))
    }
    const welt=(name:string,points:T.Vector3[],color:string,radius:number,closed=false)=>{
      const path=new T.CatmullRomCurve3(points,closed)
      const geo=new T.TubeGeometry(path,points.length, radius,5,closed)
      const trim=mesh(bag,geo,[0,0,0],color)
      trim.name=name;trim.castShadow=false
    }
    welt('continuous upholstered base welt',Array.from({length:64},(_,i)=>seam(i/64,.40)),weltDye,.0024,true)
    for(const side of [.57,.91]){
      const panel=Array.from({length:18},(_,i)=>seam(side+.09*(i/17),.43+(i/17)*.26,true))
      welt('swept side panel join',panel,weltDye,.00155)
    }
    const stitches:number[]=[]
    for(let i=0;i<84;i++){
      const u=i/84,a=u*Math.PI*2,sa=seam(u,.575,true),sb=seam(u+.0058,.575,true)
      const pa=sa.clone().add(new T.Vector3(Math.cos(a)*.0015,0,Math.sin(a)*.0015))
      const pb=sb.clone().add(new T.Vector3(Math.cos(a)*.0015,0,Math.sin(a)*.0015))
      for(const q of [sa,sb,pa,pa,sb,pb])stitches.push(...q.toArray())
    }
    const stitchGeo=new T.BufferGeometry()
    stitchGeo.setAttribute('position',new T.Float32BufferAttribute(stitches,3));stitchGeo.computeVertexNormals()
    const thread=mesh(bag,stitchGeo,[0,0,0],new T.MeshStandardMaterial({color:threadDye,roughness:.88,side:T.DoubleSide}))
    thread.name='fine stitch along seat panel';thread.castShadow=false
    const rear=Array.from({length:15},(_,i)=>seam(.718+i*.004,.342))
    welt('concealed rear zipper cloth welt',rear,weltDye,.0027)
    welt('zip track below the rear fabric flap',rear.map(q=>q.clone().add(new T.Vector3(0,-.0037,.0005))),'#4c4645',.0012)
    const pull=rear.at(-1)!
    const tab=box(bag,[pull.x,pull.y-.0062,pull.z+.0019],[.011,.003,.006],'#6a6058',.0015)
    tab.name='tucked flat zipper pull';tab.castShadow=false
  }
  loungeBag('slouched_olive_bean_bag',[-2.57,-.74,.87],[-.3025,0,-.2708],[.3491,.39,.2907],false,'#697665','#596252','#8c9880')
  loungeBag('upright_russet_bean_bag',[-1.80,-.74,1.21],[-.3092,0,-.2988],[.2771,.54,.3185],true,'#966d62','#775850','#b19081')
  for(const name of ['two_seat_linen_sofa','slouched_olive_bean_bag','upright_russet_bean_bag']){
    room.getObjectByName(name)?.traverse(node=>{node.userData.roomExtent=true;node.userData.decoration=true})
  }
}
