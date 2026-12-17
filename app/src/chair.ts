import * as T from 'three'
import {group,type Kit,type Vec} from './kit'
import {paint} from './textures'

// Parametric upholstery sections: center and two radii along the chair's local axis.
type Section=[number,number,number,number]
function loft(sections:Section[],axis:'y'|'z'){
  const sides=24,positions:number[]=[],uv:number[]=[],indices:number[]=[]
  sections.forEach(([along,center,wide,soft],j)=>{
    for(let i=0;i<=sides;i++){
      const a=i/sides*Math.PI*2,x=Math.sin(a)*wide,side=center+Math.cos(a)*soft
      positions.push(...(axis==='y'?[x,along,side]:[x,side,along]))
      uv.push(i/sides,j/(sections.length-1))
      if(j===0||i===sides)continue
      const p=(j-1)*(sides+1)+i,q=p+sides+1
      if(axis==='y')indices.push(p,p+1,q,p+1,q+1,q)
      else indices.push(p,q,p+1,p+1,q,q+1)
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function addGamingChair(k:Kit,floor:T.Group){
  const {box,cyl,oval,cord,mesh}=k
  const chair=group(floor,'gaming_chair',[.085,-.74,1.28]);chair.rotation.y=.11
  chair.visible=false
  k.contact(chair,0,0,.74,.75)
  const weave=paint(64,64,c=>{
    c.fillStyle='#d0ced1';c.fillRect(0,0,64,64)
    for(let i=0;i<64;i+=2){
      c.fillStyle=i%4?'#d9d8da':'#bebabe';c.fillRect(i,0,1,64)
      c.fillStyle=i%4?'#e7e5e638':'#746a743b';c.fillRect(0,i,64,1)
    }
  })
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(8,10)
  const fabric=new T.MeshStandardMaterial({color:'#4f5261',map:weave,bumpMap:weave,bumpScale:.0008,roughness:.93,side:T.DoubleSide})
  const vinyl=new T.MeshStandardMaterial({color:'#242632',roughness:.44,metalness:.025,side:T.DoubleSide})
  const shell='#292a38', rubber='#14151d', steel='#848894', stitching='#b65c76', grayStitch='#555767'
  function cushion(parent:T.Group,name:string,rows:Section[],axis:'y'|'z',mat:T.Material,pos:Vec=[0,0,0]){
    const m=mesh(parent,loft(rows,axis),pos,mat);m.name=name;return m
  }

  const swivel=group(chair,'chair_swivel',[0,.320,0])
  cyl(chair,[0,.168,0],.039,.26,shell,20)
  cyl(chair,[0,.269,0],.024,.10,steel,20)
  cyl(chair,[0,.060,0],.084,.06,shell,24)
  for(let i=0;i<5;i++){
    const spoke=group(chair,'five_star_spoke',[0,0,0]);spoke.rotation.y=i*Math.PI*.4
    const arm=box(spoke,[0,.066,.170],[.056,.035,.286],shell,.014);arm.rotation.x=.05
    box(spoke,[0,.083,.179],[.028,.008,.182],'#414352',.004)
    cyl(spoke,[0,.051,.298],.014,.042,steel,12)
    for(const x of [-.020,.020]){
      const wheel=cyl(spoke,[x,.031,.300],.031,.022,rubber,18);wheel.rotation.z=Math.PI/2
      cyl(spoke,[x*1.65,.031,.300],.012,.003,shell,14).rotation.z=Math.PI/2
    }
  }
  box(swivel,[0,.069,.015],[.275,.042,.313],shell,.013)
  const lift=cord(swivel,[[.079,.06,.091],[.19,.065,.093],[.234,.080,.10]],.007,steel)
  lift.name='height adjustment lever'
  box(swivel,[.237,.081,.103],[.030,.019,.045],rubber,.005)

  const seat=group(swivel,'chair_seat',[0,.157,-.002])
  cushion(seat,'Seat upholstery and waterfall edge',[
    [-.268,-.008,.035,.004],[-.254,-.004,.20,.030],[-.212,0,.253,.048],[-.130,.004,.257,.055],
    [.005,.000,.238,.054],[.136,-.006,.215,.049],[.209,-.003,.187,.032],[.228,-.004,.025,.004],
  ],'z',vinyl)
  cushion(seat,'Textured perforation-free seat insert',[
    [-.228,.031,.10,.004],[-.205,.043,.183,.012],[-.136,.048,.188,.015],[-.025,.045,.166,.013],
    [.091,.043,.150,.010],[.166,.037,.124,.008],[.183,.030,.02,.003],
  ],'z',fabric)
  for(const side of [-1,1]){
    const seam=cord(seat,[[side*.166,.029,-.237],[side*.233,.038,-.202],[side*.233,.048,-.093],[side*.207,.047,.047],[side*.174,.034,.167]],.0021,stitching)
    seam.name='Seat edge piping'
    const arm=group(swivel,'adjustable_armrest',[side*.273,0,-.008]);arm.rotation.y=side*.065
    box(arm,[0,.192,.052],[.027,.240,.039],shell,.009)
    box(arm,[0,.231,.052],[.017,.173,.023],steel,.005)
    box(arm,[0,.357,-.028],[.074,.035,.254],rubber,.013)
    box(arm,[0,.371,-.032],[.052,.008,.211],'#343743',.004)
  }

  const back=group(swivel,'gaming_chair_backrest',[0,.176,.190]);back.rotation.x=.115
  cushion(back,'Sculpted high-back shell with shoulder bolsters',[
    [-.012,.004,.046,.008],[.026,.015,.165,.039],[.104,.016,.200,.053],[.23,.025,.219,.062],
    [.41,.022,.227,.067],[.58,.013,.232,.062],[.679,.008,.257,.057],[.752,.009,.214,.053],
    [.805,.013,.141,.041],[.832,.012,.094,.025],[.838,.013,.013,.004],
  ],'y',vinyl)
  cushion(back,'Breathable graphite front insert',[
    [.055,-.021,.070,.007],[.111,-.036,.142,.019],[.224,-.039,.163,.024],[.42,-.044,.162,.022],
    [.575,-.042,.169,.021],[.677,-.043,.153,.019],[.753,-.036,.111,.014],[.787,-.026,.027,.006],
  ],'y',fabric)
  cushion(back,'Shallow padded lumbar roll',[
    [.093,-.046,.047,.006],[.120,-.059,.144,.024],[.162,-.070,.160,.039],
    [.210,-.052,.138,.025],[.233,-.039,.044,.006],
  ],'y',fabric)
  cushion(back,'Contoured removable head cushion',[
    [.645,-.049,.047,.005],[.673,-.064,.144,.021],[.718,-.068,.153,.028],
    [.753,-.068,.142,.024],[.788,-.047,.073,.009],
  ],'y',fabric)
  for(const side of [-1,1]){
    cord(back,[[side*.128,.03,-.016],[side*.176,.16,-.035],[side*.191,.36,-.045],[side*.203,.547,-.040],[side*.221,.653,-.033],[side*.185,.743,-.028],[side*.104,.795,-.014]],.0022,stitching)
    cord(back,[[side*.122,.042,.041],[side*.167,.18,.066],[side*.188,.39,.080],[side*.199,.562,.068],[side*.216,.656,.052],[side*.153,.748,.049],[side*.080,.807,.036]],.0017,grayStitch)
    const accent=oval(back,[side*.182,.600,.055],[.032,.172,.012],shell);accent.rotation.z=side*.19
    const adjust=cyl(swivel,[side*.177,.160,.192],.049,.016,shell,24);adjust.rotation.z=Math.PI/2
  }
  const badge=box(back,[0,.710,.059],[.099,.017,.006],'#454857',.003)
  badge.name='Unbranded stitched rear tab'
  group(back,'chair_pick_point',[0,.47,.073])
  const courtesy=new T.PointLight('#bac5f9',1.15,2.15,2)
  courtesy.position.set(.63,1.05,.57);chair.add(courtesy)
  return chair
}
