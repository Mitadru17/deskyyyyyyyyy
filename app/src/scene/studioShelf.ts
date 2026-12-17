import * as T from 'three'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'

/** A narrow, wall-hugging home for notebooks and design supplies. */
export function addStudioShelf(k:Kit,room:T.Group){
  const shelf=group(room,'studio_reference_shelf',[3.48,-.74,1.40])
  shelf.rotation.y=-Math.PI/2
  shelf.userData.decoration=true
  const grain=paint(256,96,c=>{
    const r=randomSequence(412)
    c.fillStyle='#746052';c.fillRect(0,0,256,96)
    for(let i=0;i<120;i++){
      const y=r()*96,a=r()*.18
      c.strokeStyle='rgba(26,16,11,'+a.toFixed(3)+')';c.lineWidth=.5+r()
      c.beginPath();c.moveTo(0,y);c.bezierCurveTo(66,y+4*r(),151,y-4*r(),256,y);c.stroke()
    }
  })
  const wood=new T.MeshStandardMaterial({color:'#ae9985',roughness:.82,map:grain,bumpMap:grain,bumpScale:.001})
  const edge='#94826d', iron='#333239'
  for(const y of [.055,.39,.725,1.06])k.box(shelf,[0,y,0],[.66,.028,.225],wood,.005)
  for(const x of [-.322,.322]){
    k.box(shelf,[x,.553,-.091],[.018,1.092,.018],iron)
    k.box(shelf,[x,.553,.098],[.019,1.092,.019],iron)
  }
  const spines=paint(432,192,c=>{
    const colors=['#bda588','#312e36','#72817b','#826370','#c6bf99','#48485b','#9b785f','#5b5f53','#68546a']
    for(let i=0;i<9;i++){
      const x=i*48
      c.fillStyle=colors[i];c.fillRect(x,0,48,192)
      c.strokeStyle='#d5cbb143';c.strokeRect(x+3,3,42,186)
      c.fillStyle='#dad3bb';c.fillRect(x+7,20,34,4)
      c.save();c.translate(x+26,161);c.rotate(-Math.PI/2)
      c.fillStyle=i===0||i===4?'#22232a':'#e7dcca';c.font='700 14px monospace'
      c.fillText(['TYPE','MOTION','LIGHT','LAYOUT','FILM','PRINT','FORM','COLOR','NOTES'][i],0,0,107);c.restore()
    }
  })
  const geo=new T.BufferGeometry(),position:number[]=[],uv:number[]=[],indices:number[]=[]
  const books=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:'#fff8ed',roughness:.89}),27)
  const edges=paint(64,128,c=>{
    c.fillStyle='#dccfb7';c.fillRect(0,0,64,128)
    const rng=randomSequence(256)
    for(let y=1;y<128;y+=2){
      c.fillStyle='rgba(74,55,40,'+(.05+rng()*.11).toFixed(3)+')'
      c.fillRect(0,y,64,1)
    }
  })
  const pages=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:'#eee6d9',roughness:.96,map:edges}),9)
  books.name='hardcase book covers and spines';pages.name='bound and stacked page blocks'
  const transform=new T.Object3D(),ink=new T.Color()
  for(let i=0;i<9;i++){
    const row=i<5?0:1,x=(i%5)*.097-.218,y=row*.335+.405,z=.021
    const w=.070+(i%3)*.008,h=.145+(i%4)*.027,d=.136
    const cover=ink.set(['#bda588','#524b54','#72817b','#826370','#c6bf99','#5f5d70','#9b785f','#5b5f53','#68546a'][i])
    const board=i%3===1?.004:.006
    for(const side of [-1,1]){
      transform.position.set(x+side*(w-board)*.5,y+h/2,z-.001)
      transform.scale.set(board,h,d);transform.updateMatrix()
      const index=i*3+(side===-1?0:1)
      books.setMatrixAt(index,transform.matrix);books.setColorAt(index,cover)
    }
    transform.position.set(x,y+h/2,z+(d-.008)/2)
    transform.scale.set(w,h,.006);transform.updateMatrix()
    books.setMatrixAt(i*3+2,transform.matrix);books.setColorAt(i*3+2,cover)
    transform.position.set(x,y+h/2,z-.001)
    transform.scale.set(w-2*board,h-.007,d-.012);transform.updateMatrix()
    pages.setMatrixAt(i,transform.matrix)
    const base=position.length/3
    position.push(x-w/2,y,z+d/2+.0005,x+w/2,y,z+d/2+.0005,x-w/2,y+h,z+d/2+.0005,x+w/2,y+h,z+d/2+.0005)
    uv.push(i/9,0,(i+1)/9,0,i/9,1,(i+1)/9,1)
    indices.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  shelf.add(pages,books)
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  k.mesh(shelf,geo,[0,0,0],new T.MeshStandardMaterial({map:spines,roughness:.93}))
  const portfolio=k.box(shelf,[.14,.111,.022],[.24,.084,.156],'#56505b',.008)
  portfolio.name='small canvas materials case'
  k.box(shelf,[.144,.107,.101],[.043,.022,.002],edge)
  const cap=k.box(shelf,[.20,1.095,-.014],[.208,.068,.154],'#6c5753',.008)
  cap.name='stacked analog archive box'
  k.box(shelf,[.200,1.098,.065],[.092,.020,.002],edge)
  shelf.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.userData.excludeFit=true}})
  return shelf
}
