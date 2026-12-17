import * as T from 'three'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'

const notes=[
  {at:[1.263,.382,.024] as const,roll:.075,lines:['Keep it','clean.'],tone:'#dbd89f',ink:'#353624'},
  {at:[1.237,.257,.024] as const,roll:-.11,lines:['Render. Review.','Repeat.'],tone:'#d8b3a4',ink:'#482c33'},
  {at:[1.266,.132,.024] as const,roll:.065,lines:['Okay, looks','better.'],tone:'#b6c3a5',ink:'#2a3c34'},
]

/** Original hand-written-style wall notes. Geometry curls away from wall, no floating HTML. */
export function addWorkNotes(k:Kit,wall:T.Group){
  const root=group(wall,'mury_after_hours_notes',[0,0,0])
  root.userData.decoration=true
  for(const [i,{at,roll,lines,tone,ink}] of notes.entries()){
    const pinned=group(root,lines.join(' '),[...at])
    pinned.rotation.z=roll
    const paper=new T.PlaneGeometry(.149,.097,9,7)
    const vertices=paper.attributes.position
    for(let n=0;n<vertices.count;n++){
      const x=vertices.getX(n)/.0745,y=vertices.getY(n)/.0485
      vertices.setZ(n,.007*Math.max(0,-y)**3*(.47+x*x*.53))
    }
    paper.computeVertexNormals()
    const map=paint(420,284,c=>{
      const rand=randomSequence(760+i)
      c.fillStyle=tone;c.fillRect(0,0,420,284)
      const shade=c.createLinearGradient(0,0,420,284)
      shade.addColorStop(0,'#fff6d7a6');shade.addColorStop(.52,'#f0e4d426');shade.addColorStop(1,'#2d2e3a22')
      c.fillStyle=shade;c.fillRect(0,0,420,284)
      c.fillStyle='#79675722'
      for(let n=0;n<580;n++)c.fillRect(rand()*420,rand()*284,1+rand()*1.5,.75)
      c.fillStyle=ink;c.font='italic 800 51px "Trebuchet MS", sans-serif'
      for(const [line,text] of lines.entries())c.fillText(text,32,119+line*67,360)
      c.strokeStyle=i===1?'#985b71':'#697b4a';c.lineWidth=5;c.lineCap='round'
      c.beginPath();c.moveTo(32,207);c.quadraticCurveTo(98,195,155+13*i,200);c.stroke()
    })
    const surface=k.mesh(pinned,paper,[0,0,0],new T.MeshStandardMaterial({map,roughness:.95,metalness:0,side:T.DoubleSide}))
    surface.name='slightly curled paper';surface.userData.excludeFit=true
    const tape=k.box(pinned,[i===1?-.021:.016,.045,.002],[.049,.014,.0014],'#bcae91',.0006)
    tape.name='muted masking tape';tape.rotation.z=i%2?-.22:.19;tape.castShadow=false
  }
  return root
}
