import * as T from 'three'
import {group,type Kit,type Vec} from '../kit'
import {paint,randomSequence} from '../textures'

export const footballKits=[
  {id:'real_madrid',club:'REAL MADRID',era:'2016/17 HOME',player:'RONALDO',number:'7',base:'#eae7e0',trim:'#75619b',ink:'#564372',url:'https://static.realmadrid.com/StaticFiles/RealMadridResponsive/especiales/en/shirts-and-kits/duodecima.html'},
  {id:'ac_milan',club:'AC MILAN',era:'2006/07 HOME',player:'KAKÁ',number:'22',base:'#252026',trim:'#c01e36',ink:'#f6eddb',url:'https://www.acmilan.com/en/news/articles/history/2022-12-02/onthisday-kaka-wins-the-ballon-d-or'},
  {id:'santos',club:'SANTOS FC',era:'2011 HOME',player:'NEYMAR JR',number:'11',base:'#e6e7dc',trim:'#22252a',ink:'#25272b',url:'https://www.fifadata.com/document/fcwc/2011/pdf/FCWC_2011_SquadLists.pdf#page=7'},
] as const
const width=.70,height=.64,cols=24,rows=28
const outline=[[0,.214],[.055,.28],[.15,.345],[.24,.345],[.276,.323],[.325,.223],[.55,.222],[.80,.234],[1,.234]]
function span(t:number){
  for(let i=1;i<outline.length;i++){
    const [b,r]=outline[i], [a,l]=outline[i-1]
    if(t<=b)return T.MathUtils.lerp(l,r,(t-a)/(b-a))
  }
  return outline[outline.length-1][1]
}

// Original display-back artwork: the shirt name/number are readable; no photo textures.
function weave(i:number){
  const kit=footballKits[i]
  return paint(768,768,c=>{
    c.fillStyle=kit.base;c.fillRect(0,0,768,768)
    if(i===1)for(const x of [84,183,282,381,480,579,678]){
      c.fillStyle='#aa162a';c.fillRect(x,0,59,768)
      c.fillStyle='#d02238';c.fillRect(x+2,0,1,768)
    }
    const rng=randomSequence(172+i)
    for(let n=0;n<6400;n++){
      c.fillStyle=n%2?'rgba(248,238,224,.16)':'rgba(31,16,23,.12)'
      c.fillRect(rng()*768,rng()*768,1,2.1)
    }
    for(const side of [-1,1]){
      c.save();c.translate(384,0);c.scale(side,1)
      c.strokeStyle=i===1?'#eee7d7':kit.trim
      for(let j=0;j<(i===2?1:3);j++){
        c.lineWidth=i===2?3:6;c.beginPath();c.moveTo(93+j*13,5)
        c.quadraticCurveTo(161+j*12,11,246+j*9,55);c.lineTo(329+j*10,131);c.stroke()
      }
      c.strokeStyle=kit.trim;c.lineWidth=10
      c.beginPath();c.moveTo(376,128);c.lineTo(359,190);c.lineTo(336,213);c.stroke()
      c.strokeStyle=i===1?'#a21a31':'rgba(26,22,31,.2)';c.lineWidth=2
      c.beginPath();c.moveTo(376,132);c.lineTo(355,190);c.lineTo(332,213);c.stroke()
      c.beginPath();c.moveTo(246,265);c.bezierCurveTo(213,368,241,587,238,759);c.stroke()
      c.restore()
    }
    c.strokeStyle='rgba(26,22,31,.25)';c.lineWidth=2
    c.beginPath();c.moveTo(74,753);c.lineTo(694,753);c.stroke()
    c.fillStyle=kit.ink;c.textAlign='center';c.textBaseline='alphabetic'
    c.font='bold 62px Arial';c.fillText(kit.player,384,227,379)
    c.font='bold 338px Arial';c.fillText(kit.number,384,586,372)
    if(i===1){
      c.globalAlpha=.33;c.strokeStyle='#fedb9a';c.lineWidth=1.8;c.strokeText(kit.number,384,586,372)
    }
  })
}

function cloth(){
  const coords:number[]=[],uv:number[]=[], index:number[]=[]
  const ring=(cols+1)*(rows+1)
  for(const front of [true,false]){
    for(let r=0;r<=rows;r++){
      const t=r/rows
      for(let u=0;u<=cols;u++){
        const s=u/cols*2-1,x=s*span(t)
        const throat=Math.abs(x)<.101 ? (1-(x/.101)**2)*(front?.042:.021) : 0
        const y=-t*height-(throat+.020*Math.abs(s))*Math.pow(1-t,8)
        const fall=t*t
        const z=(front?.028:-.014)+.011*Math.sin(x*38+t*3)*(.34+.66*fall)+.006*Math.sin(x*73-t*2)*fall
        coords.push(x,y,z);uv.push(.5+x/width,1+y/height)
        if(r<rows&&u<cols){
          const a=(front?0:ring)+r*(cols+1)+u,b=a+1,d=a+cols+1,e=d+1
          if(front)index.push(a,d,b,b,d,e)
          else index.push(a,b,d,b,e,d)
        }
      }
    }
  }
  function join(a:number,b:number){index.push(a,b,a+ring,b,b+ring,a+ring)}
  for(let r=0;r<rows;r++){
    if(r/rows>.145&&r/rows<.283)continue // leave open rolled cuffs
    const a=r*(cols+1),b=a+cols
    join(a+cols+1,a);join(b,b+cols+1)
  }
  for(let u=0;u<cols;u++){
    if(Math.abs(coords[u*3])>.101&&Math.abs(coords[(u+1)*3])>.101)join(u,u+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function addFootballJerseys(k:Kit,parent:T.Group){
  const rack=group(parent,'room_football_jerseys',[0,0,0])
  rack.userData.decoration=true
  const placements:Vec[]=[[-3.403,1.50,.94],[-3.403,1.50,2.37],[3.613,.99,2.89]]
  const geometry=cloth()
  const ebony=new T.MeshStandardMaterial({color:'#292326',roughness:.73})
  const wood=new T.MeshStandardMaterial({color:'#665042',roughness:.73})
  const backing=new T.MeshStandardMaterial({color:'#3a3639',roughness:1})
  footballKits.forEach((item,i)=>{
    const frame=group(rack,item.id,placements[i])
    frame.rotation.y=i===2?-Math.PI/2:Math.PI/2
    frame.userData.kitReference=item.url
    frame.userData.extent=[.610,.695]
    k.box(frame,[0,0,.013],[.610,.695,.025],ebony,.004).name='shadow box back'
    k.box(frame,[0,0,.029],[.571,.655,.007],backing,.002).name='linen mounting board'
    for(const s of [-1,1]){
      k.box(frame,[s*.293,0,.055],[.023,.695,.068],wood,.003)
      k.box(frame,[0,s*.335,.055],[.570,.024,.068],wood,.003)
      k.box(frame,[s*.279,0,.083],[.004,.652,.009],ebony,.001)
    }
    const jersey=k.mesh(frame,geometry,[0,.252,.047],new T.MeshStandardMaterial({
      map:weave(i),roughness:.91,side:T.DoubleSide,envMapIntensity:.22,
    }))
    jersey.scale.set(.745,.745,.77)
    jersey.name='draped football jersey shell'
    const collar=k.cord(frame,[[-.075,.246,.069],[-.046,.232,.069],[0,.221,.069],[.045,.232,.069],[.075,.247,.069]],.003,item.trim)
    collar.name='rib-knit collar'
    const label=paint(400,74,c=>{
      c.fillStyle='#282526';c.fillRect(0,0,400,74)
      c.fillStyle='#b99c78';c.fillRect(16,17,2,40)
      c.fillStyle='#e8d9c6';c.font='600 26px Arial';c.fillText(item.club,30,34)
      c.fillStyle='#c5b198';c.font='15px monospace';c.fillText(item.era+' / KIT STUDY',30,56)
    })
    k.mesh(frame,new T.PlaneGeometry(.324,.060),[0,-.285,.058],new T.MeshStandardMaterial({map:label,roughness:.75}),'lit').name='club and era exhibit plate'
    k.mesh(frame,new T.PlaneGeometry(.554,.650),[0,0,.085],new T.MeshPhysicalMaterial({
      color:'#cfdae8',roughness:.235,metalness:.16,transparent:true,opacity:.045,depthWrite:false,
    }),'lit').name='subtle anti-glare display pane'
    frame.traverse(node=>{node.userData.decoration=true;if(node instanceof T.Mesh)node.castShadow=false})
  })
  return {update(_camera:T.Camera,_now:number,_animate:boolean){return false}}
}
