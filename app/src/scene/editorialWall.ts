import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, randomSequence } from '../textures'

export const editorialPrints=[
  ['room_poster_01','Afterimage'],
  ['room_poster_02','Blue Hour'],
  ['room_poster_03','Counterform'],
  ['room_poster_04','Field Notes'],
  ['room_poster_05','Soft Circuit'],
  ['room_poster_06','No. 06'],
] as const
export type EditorialPrint=typeof editorialPrints[number][0]

const W=280,H=368,GAP=8,STRIDE_X=W+GAP*2,STRIDE_Y=H+GAP*2
const ATLAS_W=STRIDE_X*3,ATLAS_H=STRIDE_Y*2
const prints=[
  ['Afterimage','#c496a7','#332731','COLOR STUDY / 01'],
  ['Blue Hour','#363a62','#ddd5ba','LIGHT STUDY / 02'],
  ['Counterform','#a8a3bd','#262534','TYPE STUDY / 03'],
  ['Field Notes','#c4b698','#3b473c','OBJECT STUDY / 04'],
  ['Soft Circuit','#323145','#c095a9','SIGNAL STUDY / 05'],
  ['No. 06','#75606b','#e1c6ac','LAYOUT STUDY / 06'],
] as const

function artwork(c:CanvasRenderingContext2D,index:number){
  const [title,bg,ink,credit]=prints[index]
  const rand=randomSequence(717+index)
  c.fillStyle=bg;c.fillRect(0,0,W,H)
  c.fillStyle=ink
  c.font='700 10px monospace'
  c.fillText(credit,16,22)
  c.fillText('DESK STUDIES',16,350)
  c.textAlign='right';c.fillText(String(index+1).padStart(2,'0')+' / 06',264,350);c.textAlign='left'
  c.lineWidth=1;c.strokeStyle=ink
  c.beginPath();c.moveTo(16,31);c.lineTo(264,31);c.moveTo(16,332);c.lineTo(264,332);c.stroke()
  c.save()
  c.translate(16,42)
  switch(index){
    case 0:
      // Overprinted motion traces; solid halftone interruption shades the same ink.
      for(let i=0;i<13;i++){
        c.save();c.translate(95+i*4,117+i*3);c.rotate(-.43+i*.033)
        c.strokeStyle=i%4===0?'#f1d6bd':ink;c.lineWidth=i%4===0?4:2
        c.beginPath();c.ellipse(0,0,75-i*2,37+i,0,0,Math.PI*2);c.stroke();c.restore()
      }
      c.fillStyle=ink;c.font='italic 700 39px Georgia';c.fillText(title,3,252,241)
      break
    case 1:
      // Cyanotype-like crescent and stepped exposure bars.
      c.fillStyle='#242940';c.fillRect(0,36,248,167)
      for(let i=0;i<18;i++){
        c.strokeStyle=i%4===0?'#b9a8b8':'#595b80'
        c.beginPath();c.moveTo(0,45+i*9);c.lineTo(248,45+i*9);c.stroke()
      }
      c.fillStyle='#dad0b8';c.beginPath();c.arc(146,116,62,0,Math.PI*2);c.fill()
      c.fillStyle='#242940';c.beginPath();c.arc(169,97,60,0,Math.PI*2);c.fill()
      c.fillStyle=ink;c.font='700 37px Georgia';c.fillText(title,0,256,248)
      break
    case 2:
      // Deliberately oversized hand-set type, distinct from the other image-led prints.
      c.fillStyle=ink;c.font='900 155px Georgia';c.fillText('Aa',-4,153,246)
      c.strokeStyle=ink;c.lineWidth=1
      for(const x of [4,79,164,243]){
        c.beginPath();c.moveTo(x,16);c.lineTo(x,176);c.stroke()
      }
      c.beginPath();c.moveTo(0,170);c.lineTo(248,170);c.stroke()
      c.font='700 35px sans-serif';c.fillText(title,0,255,248)
      break
    case 3:
      // Abstract specimen drawn as a printmaker's registration plate.
      c.strokeStyle=ink;c.lineWidth=2
      for(let i=0;i<9;i++){
        const t=i/8,y=185-155*t
        const dx=89*Math.sin(t*Math.PI*.91)
        c.beginPath();c.moveTo(121,199);c.bezierCurveTo(123-dx*.2,y+14,115-dx,y+48,111-dx,y);c.stroke()
        c.beginPath();c.moveTo(121,199);c.bezierCurveTo(131+dx*.2,y,123+dx,y+62,136+dx,y+16);c.stroke()
      }
      c.font='italic 42px Georgia';c.fillText(title,0,254,248)
      break
    case 4:
      // Mono synthesizer patch routes cross at visibly different depths.
      for(let i=0;i<6;i++){
        c.strokeStyle=i%3===0?'#c095a9':i%3===1?'#9b98b2':'#d8be92'
        c.lineWidth=2+i%3;c.beginPath();c.moveTo(17,40+i*29)
        c.lineTo(62+i*13,40+i*29);c.lineTo(104+i*12,193-i*23);c.lineTo(220,193-i*23);c.stroke()
        for(const [x,y] of [[17,40+i*29],[220,193-i*23]]){
          c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.stroke()
        }
      }
      c.fillStyle=ink;c.font='700 40px monospace';c.fillText(title,0,255,248)
      break
    case 5:
      // Offset registrations echo a risograph but do not imitate any real poster.
      for(let i=0;i<7;i++){
        c.fillStyle=['#322938','#c28a99','#dec1a5'][i%3]
        c.save();c.translate(43+i*26,75+i*15);c.rotate(.38+i*.09);c.fillRect(-18,-31,36,110-i*7);c.restore()
      }
      c.fillStyle=ink;c.font='700 53px Georgia';c.fillText(title,2,259,230)
      break
  }
  c.restore()
  for(let i=0;i<6400;i++){
    c.fillStyle=rand()>.50?'#f6edd51e':'#201b2119'
    c.fillRect(rand()*W,rand()*H,1+rand(),1)
  }
}

// Keep artworks on a two-draw-call atlas. Invisible transforms identify the exact
// paper planes for gallery navigation without individual rendered proxy meshes.
export function addEditorialWall(wall:T.Group){
  const group=new T.Group()
  group.name='studio_editorial_prints'
  group.userData={decoration:true,roomExtent:true}
  wall.add(group)
  const map=paint(ATLAS_W,ATLAS_H,c=>{
    for(let i=0;i<prints.length;i++){
      const x=i%3*STRIDE_X+GAP,y=Math.floor(i/3)*STRIDE_Y+GAP
      c.fillStyle=prints[i][1];c.fillRect(x-GAP,y-GAP,STRIDE_X,STRIDE_Y)
      c.save();c.translate(x,y);artwork(c,i);c.restore()
    }
  })
  // The side wall inner surface is x=-3.415; art ends before the media area z=1.2.
  const placements:[number,number,number,number,number][]=[
    [-2.94,.63,.013,.30,-.008],[-2.56,.71,.013,.36,.012],
    [-2.10,.65,.013,.35,-.009],[-2.08,1.095,.013,.245,.010],
    [-3.404,.65,.78,.37,Math.PI/2],[-3.404,.57,1.17,.31,Math.PI/2],
  ]
  const art:T.BufferGeometry[]=[],frames:T.BufferGeometry[]=[]
  for(let i=0;i<placements.length;i++){
    const [x,y,z,w,rotation]=placements[i], side=i>=4, h=w*H/W
    const marker=new T.Object3D()
    marker.name=editorialPrints[i][0]
    marker.position.set(x+(side?.008:0),y,z+(side?0:.008))
    if(side)marker.rotation.y=rotation
    else marker.rotation.z=rotation
    marker.userData.extent=[w,h]
    group.add(marker)
    const orient=(g:T.BufferGeometry,depth:number)=>{
      if(side)g.rotateY(rotation)
      else g.rotateZ(rotation)
      return g.translate(x+(side?depth:0),y,z+(side?0:depth))
    }
    const print=new T.PlaneGeometry(w,h), uv=print.attributes.uv
    for(let v=0;v<uv.count;v++){
      const u=(i%3*STRIDE_X+GAP+.5+uv.getX(v)*(W-1))/ATLAS_W
      const t=(Math.floor(i/3)*STRIDE_Y+GAP+.5+(1-uv.getY(v))*(H-1))/ATLAS_H
      uv.setXY(v,u,1-t)
    }
    art.push(orient(print,.008))
    frames.push(orient(new T.BoxGeometry(w+.015,h+.015,.018),-.003))
  }
  const frame=new T.Mesh(mergeGeometries(frames),new T.MeshStandardMaterial({color:'#2a2832',roughness:.81}))
  const paper=new T.Mesh(mergeGeometries(art),new T.MeshStandardMaterial({map,roughness:.90}))
  frame.receiveShadow=true;paper.receiveShadow=true
  group.add(frame,paper)
  for(const geo of [...art,...frames])geo.dispose()
  return group
}
