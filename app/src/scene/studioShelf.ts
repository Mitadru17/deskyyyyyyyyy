import * as T from 'three'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'
import {studioBooks} from '../config/studioArchive'

export const KEEPSAKE_NAME='studio_keepsake_box'
const LID_NAME='studio_keepsake_hinge'

/** Actual bound 3D books under one authored atlas, not imported jackets. */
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
  const spines=paint(studioBooks.length*64,256,c=>{
    const rand=randomSequence(73)
    for(const [i,book] of studioBooks.entries()){
      const x=i*64
      c.fillStyle=book.color;c.fillRect(x,0,64,256)
      for(let j=0;j<130;j++){
        c.fillStyle=rand()>.54?'#d8bc9c19':'#19162324'
        c.fillRect(x+rand()*63,rand()*255,1+rand()*5,.65)
      }
      c.fillStyle='#14141b34';c.fillRect(x,0,4,256);c.fillRect(x+60,0,4,256)
      c.strokeStyle='#f5dfba65';c.lineWidth=.75;c.strokeRect(x+6,6,52,244)
      c.fillStyle=book.letter
      c.fillRect(x+10,28,44,1);c.fillRect(x+10,229,44,1)
      c.font='700 13px monospace';c.textAlign='center'
      c.fillText(String(i+1).padStart(2,'0'),x+32,22)
      c.save();c.translate(x+32,129);c.rotate(-Math.PI/2)
      c.fillStyle=book.letter;c.font='700 19px Georgia, serif';c.textBaseline='middle'
      c.fillText(book.spine,0,-2,179);c.restore()
      c.fillStyle=book.letter;c.fillRect(x+30,238,4,4)
    }
  })
  const geo=new T.BufferGeometry(),position:number[]=[],uv:number[]=[],indices:number[]=[]
  const books=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:'#fff8ed',roughness:.89}),studioBooks.length*3)
  const edges=paint(64,128,c=>{
    c.fillStyle='#dccfb7';c.fillRect(0,0,64,128)
    const rng=randomSequence(256)
    for(let y=1;y<128;y+=2){
      c.fillStyle='rgba(74,55,40,'+(.05+rng()*.11).toFixed(3)+')'
      c.fillRect(0,y,64,1)
    }
  })
  const pages=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:'#eee6d9',roughness:.96,map:edges}),studioBooks.length)
  books.name='hardcase book covers and spines';pages.name='bound and stacked page blocks'
  const transform=new T.Object3D(),ink=new T.Color()
  for(const [i,book] of studioBooks.entries()){
    const row=i<5?0:1,x=(i%5)*.097-.218,y=row*.335+.405,z=.021
    const w=.070+(i%3)*.008,h=.145+(i%4)*.027,d=.136
    const cover=ink.set(book.color)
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
    uv.push(i/studioBooks.length,0,(i+1)/studioBooks.length,0,i/studioBooks.length,1,(i+1)/studioBooks.length,1)
    indices.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  shelf.add(pages,books)
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  k.mesh(shelf,geo,[0,0,0],new T.MeshStandardMaterial({map:spines,roughness:.93}))
  addKeepsake(k,shelf)
  const cap=k.box(shelf,[.20,1.095,-.014],[.208,.068,.154],'#6c5753',.008)
  cap.name='stacked lens sleeve'
  k.box(shelf,[.200,1.098,.065],[.092,.020,.002],edge)
  shelf.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.userData.excludeFit=true}})
  return shelf
}


function addKeepsake(k:Kit,shelf:T.Group){
  const box=group(shelf,KEEPSAKE_NAME,[.06,.069,.037])
  const leather=new T.MeshStandardMaterial({color:'#65514e',roughness:.92})
  const liner=new T.MeshStandardMaterial({color:'#28202e',roughness:.99})
  const brass=new T.MeshStandardMaterial({color:'#bda680',roughness:.46,metalness:.27})
  const tag=paint(256,104,c=>{
    c.fillStyle='#b7aa91';c.fillRect(0,0,256,104)
    const r=randomSequence(31)
    for(let j=0;j<210;j++){
      c.fillStyle=r()>.43?'#4a373520':'#fbe9c341'
      c.fillRect(r()*256,r()*104,1+r()*6,.6)
    }
    c.strokeStyle='#5d4641';c.lineWidth=2;c.strokeRect(6,6,244,92)
    c.textAlign='center';c.fillStyle='#33292d'
    c.font='700 25px Georgia';c.fillText('A N A L O G',128,46)
    c.font='700 15px monospace';c.fillText('MURY  /  0 1',128,75)
  })
  // Hollow, drawable when open; the shell is not a hidden solid block.
  k.box(box,[0,.011,0],[.444,.022,.184],leather,.004).name='keepsake base with rounded binding'
  const shell=new T.InstancedMesh(new T.BoxGeometry(),leather,4)
  const piece=new T.Object3D()
  const panels=[
    [0,.064,-.082,.422,.090,.020],[0,.064,.084,.422,.090,.020],
    [-.213,.064,0,.018,.090,.183],[.213,.064,0,.018,.090,.183],
  ]
  for(const [i,[x,y,z,w,h,d]] of panels.entries()){
    piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.updateMatrix()
    shell.setMatrixAt(i,piece.matrix)
  }
  shell.name='hollow leather keepsake walls';box.add(shell)
  k.box(box,[0,.027,.001],[.396,.010,.144],liner,.002).name='velvet keepsake liner'
  k.box(box,[0,.070,.094],[.045,.025,.007],brass,.002).name='brass keepsake clasp'
  const lid=group(box,LID_NAME,[0,.113,-.090])
  k.box(lid,[0,0,.092],[.449,.019,.185],leather,.004).name='beveled keepsake lid'
  k.box(lid,[0,-.010,.090],[.417,.005,.154],liner,.002).name='purple felt lid lining'
  const plate=k.graphic(lid,[0,.010,.103],.155,.068,tag)
  plate.rotation.x=-Math.PI/2
  plate.name='original analog archive lid label'
  for(const x of [-.143,.143])k.box(box,[x,.110,-.088],[.025,.014,.012],brass,.001).name='brass hinge keeper'
  // Blank archival sleeves. Personal images are never read or baked into canvas.
  const paper=new T.MeshStandardMaterial({color:'#d6c1a5',roughness:.93})
  const slot=new T.MeshStandardMaterial({color:'#68586a',roughness:.93})
  for(const [i,x] of [-.112,0,.112].entries()){
    const card=group(box,'empty archival sleeve '+(i+1),[x,.039,.003])
    card.rotation.y=[-.09,.06,-.045][i]
    k.box(card,[0,0,0],[.084,.004,.113],paper,.001)
    k.box(card,[0,.0025,-.007],[.073,.001,.082],slot)
  }
}

/** Demand-rendered lid: update only while opening/closing; never invalidates its own frame. */
export function createKeepsakeLid(root:T.Object3D){
  const hinge=root.getObjectByName(LID_NAME)
  let amount=0,last=0
  return {
    update(open:boolean,now:number,reduced:boolean){
      if(!hinge)return false
      const dt=Math.max(0,Math.min(36,now-last||16));last=now
      const to=Number(open)
      const next=reduced||Math.abs(amount-to)<.002?to:T.MathUtils.lerp(amount,to,1-Math.exp(-dt/95))
      if(next!==amount){amount=next;hinge.rotation.x=amount===0?0:-amount*1.11}
      return amount!==to
    },
  }
}
