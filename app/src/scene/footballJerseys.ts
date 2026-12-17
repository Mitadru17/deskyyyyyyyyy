import * as T from 'three'
import {group,type Kit} from '../kit'
import {paint,randomSequence} from '../textures'

export const footballKits=[
  {id:'manchester_united',base:'#c91026',trim:'#161619',ink:'#f5efea',url:'https://www.adidas.co.in/manchester-united-25-26-home-jersey/JP3012.html'},
  {id:'real_madrid',base:'#eeeae2',trim:'#c8c4bd',ink:'#535259',url:'https://www.realmadrid.com/en-US/news/football/first-team/latest-news/asi-es-la-nueva-camiseta-para-la-temporada-2025-26-06-06-2025'},
  {id:'ac_milan',base:'#231d20',trim:'#211c20',ink:'#f1eeea',url:'https://www.acmilan.com/en/news/articles/media/2025-05-22/ac-milan-and-puma-unveil-new-home-kit-for-the-2025-26-season'},
] as const
const width=.70,height=.64,cols=24,rows=28
const mid=256
const outline=[[0,.214],[.055,.28],[.15,.345],[.24,.345],[.276,.323],[.325,.223],[.55,.222],[.80,.234],[1,.234]]
function span(t:number){
  for(let i=1;i<outline.length;i++){
    const [b,r]=outline[i], [a,l]=outline[i-1]
    if(t<=b)return T.MathUtils.lerp(l,r,(t-a)/(b-a))
  }
  return outline[outline.length-1][1]
}
function badge(ctx:CanvasRenderingContext2D,i:number){
  ctx.save();ctx.translate(331,139)
  if(i===2){
    ctx.strokeStyle='#e3243e';ctx.lineWidth=2.7;ctx.beginPath();ctx.ellipse(0,1,15,22,0,0,Math.PI*2);ctx.stroke()
    ctx.beginPath();ctx.ellipse(0,1,12,18,0,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle='#e3243e';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText('ACM',0,-7);ctx.fillText('1899',0,14)
    ctx.fillRect(-9,-2,18,6);ctx.fillRect(-2,-6,4,15)
  }else if(i===1){
    ctx.strokeStyle='#b99a43';ctx.lineWidth=2.5;ctx.fillStyle='#f7f2e6';ctx.beginPath();ctx.arc(0,3,14,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.strokeStyle='#665992';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-10,-3);ctx.lineTo(10,9);ctx.stroke()
    ctx.fillStyle='#b99a43';ctx.font='italic 12px Georgia';ctx.textAlign='center';ctx.fillText('MCF',0,7)
    ctx.fillStyle='#ae253c';ctx.beginPath();ctx.moveTo(-11,-12);ctx.lineTo(-12,-21);ctx.lineTo(-6,-18);ctx.lineTo(0,-25);ctx.lineTo(6,-18);ctx.lineTo(12,-21);ctx.lineTo(10,-12);ctx.fill();ctx.strokeStyle='#b99a43';ctx.lineWidth=1.7;ctx.stroke()
  }else{
    ctx.fillStyle='#ecb345';ctx.beginPath();ctx.ellipse(0,0,17,16,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#a90c23';ctx.beginPath();ctx.ellipse(0,0,15,13,0,0,Math.PI*2);ctx.fill()
    ctx.textAlign='center';ctx.fillStyle='#f4bf55';ctx.font='bold 5px sans-serif';ctx.fillText('MANCHESTER',0,-6);ctx.fillText('UNITED',0,9)
    ctx.fillRect(-3,-4,6,10);ctx.fillRect(-7,-1,13,3);ctx.fillRect(4,-5,1.5,8)
  }
  ctx.restore()
}
function weave(i:number){
  const k=footballKits[i], atlas=paint(512,512,c=>{
    c.fillStyle=k.base;c.fillRect(0,0,512,512)
    if(i===2){
      for(const x of [119,208,297,386]){
        c.fillStyle='#aa1027'; c.fillRect(x,0,38,512)
        const rng=randomSequence(49+x)
        c.strokeStyle='#dd1931';c.lineWidth=2
        for(let j=0;j<28;j++){
          const xx=x+rng()*37, y=rng()*512, f=8+rng()*22
          c.beginPath();c.moveTo(xx,y);c.quadraticCurveTo(xx+8,y-f*.53,xx-2,y-f);c.stroke()
        }
      }
    }
    if(i===0){
      for(const side of [-1,1]){
        c.save();c.translate(mid,0);c.scale(side,1)
        for(let j=0;j<18;j++){
          c.strokeStyle=j%2?'#a80e21':'#dd2133';c.lineWidth=1.5
          c.beginPath();c.moveTo(126+j*4,47);c.lineTo(166+j*4,150);c.lineTo(202+j*4,170);c.stroke()
        }
        c.restore()
      }
    }
    const rng=randomSequence(172+i)
    for(let n=0;n<4600;n++){
      c.fillStyle=n%2?'rgba(240,232,219,.12)':'rgba(28,15,20,.13)'
      c.fillRect(rng()*512,rng()*512,.6,1.8)
    }
    // Legacy side piping, shoulders and ribbed cuff; all on the draped cloth UV.
    for(const side of [-1,1]){
      c.save();c.translate(mid,0);c.scale(side,1)
      if(i!==2){
        c.strokeStyle=i===1?'#737174':'#f5eeea'
        for(let r=0;r<3;r++){
          c.lineWidth=4;c.beginPath();c.moveTo(58+r*8,4);c.quadraticCurveTo(124+r*6,6,177+r*4,37);c.lineTo(241+r*3,97);c.stroke()
        }
      }
      c.strokeStyle=i===1?'#e6c842':k.trim;c.lineWidth=i===1?3:9
      c.beginPath();c.moveTo(248,87);c.lineTo(241,129);c.lineTo(213,154);c.stroke()
      c.strokeStyle=i===0?'#f2e8df':i===2?'#ad1527':'#878388';c.lineWidth=2
      c.beginPath();c.moveTo(244,91);c.lineTo(237,126);c.lineTo(213,151);c.stroke()
      c.strokeStyle=i===1?'#ddc145':'rgba(30,21,23,.28)';c.lineWidth=i===1?3:2
      c.beginPath();c.moveTo(171,175);c.bezierCurveTo(152,244,174,391,161,502);c.stroke()
      c.restore()
    }
    c.strokeStyle=i===1?'#afa89f':'#242026';c.lineWidth=3;c.beginPath();c.moveTo(90,504);c.lineTo(422,504);c.stroke()
    c.fillStyle=k.ink;c.textAlign='center';c.textBaseline='middle'
    if(i===0){
      c.font='bold 37px Arial';c.fillText('Snapdragon',mid+10,238)
      c.beginPath();c.arc(142,238,17,0,Math.PI*2);c.strokeStyle=k.ink;c.lineWidth=4;c.stroke()
      c.beginPath();c.moveTo(138,248);c.bezierCurveTo(156,234,137,235,149,225);c.stroke()
    }else{
      c.font='bold 45px Georgia';c.fillText('Emirates',mid,233)
      c.font='bold 16px Arial';c.fillText('F L Y   B E T T E R',mid,264)
    }
    c.fillStyle=k.ink
    if(i<2){
      for(let n=0;n<3;n++){
        const x=161+n*9
        c.beginPath();c.moveTo(x,144);c.lineTo(x-7,144);c.lineTo(x-13,140-n*5);c.lineTo(x-7,137-n*5);c.closePath();c.fill()
      }
    }else{
      c.beginPath();c.moveTo(151,144);c.bezierCurveTo(148,136,164,139,170,130);c.bezierCurveTo(170,141,177,140,182,144);c.lineTo(174,148);c.lineTo(168,144);c.lineTo(159,148);c.fill()
    }
    badge(c,i)
  })
  return atlas
}

function cloth(){
  const coords:number[]=[],uv:number[]=[], index:number[]=[], waveA:number[]=[],waveB:number[]=[]
  const ring=(cols+1)*(rows+1)
  for(const front of [true,false]){
    for(let r=0;r<=rows;r++){
      const t=r/rows
      for(let u=0;u<=cols;u++){
        const s=u/cols*2-1,x=s*span(t)
        const throat=Math.abs(x)<.101 ? (1-(x/.101)**2)*(front?.085:.021) : 0
        const y=-t*height-(throat+.020*Math.abs(s))*Math.pow(1-t,8)
        const fall=t*t
        const z=(front?.028:-.014)+.011*Math.sin(x*38+t*3)*(.34+.66*fall)+.006*Math.sin(x*73-t*2)*fall
        const amp=T.MathUtils.smoothstep(t,.28,1)
        coords.push(x,y,z);uv.push(.5+x/width,1+y/height)
        waveA.push(.004*amp*Math.cos(x*14),0,.010*amp*Math.cos(x*11+t*4))
        waveB.push(.003*amp*Math.sin(x*14),0,.010*amp*Math.sin(x*11+t*4))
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
  geo.morphAttributes.position=[new T.Float32BufferAttribute(waveA,3),new T.Float32BufferAttribute(waveB,3)]
  geo.morphTargetsRelative=true
  geo.computeBoundingSphere()
  return geo
}

export function addFootballJerseys(k:Kit,parent:T.Group){
  const rack=group(parent,'room_football_jerseys',[3.577,1.51,2.27])
  rack.rotation.y=-Math.PI/2
  rack.userData.decoration=true
  const geometry=cloth()
  const kits=footballKits.map((item,i)=>{
    const jersey=group(rack,item.id,[(i-1)*.76,0,0])
    jersey.userData.kitReference=item.url
    const merch=k.mesh(jersey,geometry,[0,0,0],new T.MeshStandardMaterial({map:weave(i),roughness:.94,side:T.DoubleSide,envMapIntensity:.19}))
    merch.name='draped football jersey shell'
    merch.castShadow=false
    const hanger=k.cord(jersey,[[-.206,-.021,-.002],[-.138,-.009,-.002],[0,.035,-.003],[.137,-.009,-.002],[.206,-.022,-.002]],.009,'#b29774')
    hanger.castShadow=false
    const hook=k.cord(jersey,[[0,.028,-.004],[0,.053,-.004],[.014,.064,-.004],[.014,.081,-.010],[0,.086,-.018],[-.012,.078,-.025]],.0027,'#a6a39d')
    hook.castShadow=false
    k.box(jersey,[0,.081,-.039],[.034,.038,.018],'#79747a',.004).castShadow=false
    const collar=k.cord(jersey,[[-.108,-.004,.028],[-.083,-.033,.027],[-.042,-.072,.025],[0,-.083,.027],[.044,-.071,.029],[.085,-.035,.030],[.108,-.005,.030]],.0065,item.trim)
    collar.castShadow=false
    return merch
  })
  const frustum=new T.Frustum(),view=new T.Matrix4()
  return {
    update(camera:T.Camera,now:number,animate:boolean){
      if(animate)frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      let moving=false
      for(const [i,mesh] of kits.entries()){
        const visible=animate&&frustum.intersectsObject(mesh)
        const wave=mesh.morphTargetInfluences!
        const t=now*.00125+i*1.8
        wave[0]=visible?Math.cos(t):0
        wave[1]=visible?Math.sin(t):0
        moving ||= visible
      }
      return moving
    }
  }
}
