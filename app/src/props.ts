import * as T from 'three'
import { black, dark, ink, trim, pink, cyan, group, type Kit, type Vec } from './kit'
import type { Id } from './catalog'
import { paint } from './textures'
import { addLitter } from './litter'

export function keys(k:Kit,parent:T.Group,laptop=false){
  const {box}=k
  const width=laptop?.393:.422, depth=laptop?.119:.133
  const tray=group(parent,'key_deck',[0,laptop?.021:.016,laptop?-.021:0])
  tray.userData.proxyVisual=true
  box(tray,[0,.001,0],[width,.002,depth],laptop?'#54f2a4':cyan,0,'lit')
  const rows=laptop?Array.from({length:6},()=>Array(18).fill(1)):[
    [1,1,1,1,1,1,1,1,1,1,1,1,1,2,1],
    [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5,1],
    [1.75,1,1,1,1,1,1,1,1,1,1,1,2.25,1],
    [2.25,1,1,1,1,1,1,1,1,1,1,1.75,1,1],
    [1.25,1.25,1.25,6.25,1,1,1,1,1,1]]
  rows.forEach((row,j)=>{
    const unit=width/row.reduce((a,b)=>a+b,0), step=depth/rows.length
    let x=-width/2
    row.forEach((u,i)=>{
      const red=[[0,13],[2],[1,2,3,12],[0,12],[3,7,8,9]][j]?.includes(i)
      const keyColor=laptop?black:red?'#d12634':(i===0||i===row.length-1||j===4||j===3&&i===11)?'#142644':'#f5e7c9'
      box(tray,[x+u*unit/2,laptop?.0035:.009,(j+.5)*step-depth/2],[u*unit-.002,laptop?.004:.015,step-.002],keyColor,laptop?0:.002)
      x+=u*unit
    })
  })
}

export type PropParents={
  mat:T.Group
  shelfUpper:T.Group
  shelfLower:T.Group
}

export function addProps(k: Kit, parents:PropParents){
  const {mat,shelfUpper,shelfLower}=parents
  const {object,box,oval,cyl,cord,graphic,contact}=k
  const tag = <O extends T.Object3D>(o: O) => { o.userData.proxyVisual = true; return o }

  function rest(id:Id,parent:T.Group,x:number,y:number,z:number,w:number,depth:number,hit:Vec){
    const shadow=contact(parent,x,z,w*1.55,depth*1.57)
    shadow.position.y=y+.0003
    shadow.name='contact_'+id
    return object(id,parent,[x,y,z],hit)
  }

  // Separated real-use zones: drinks on the left, working input row kept clear, dock and case staggered.
  const keyboard=rest('keyboard',mat,-.048,0,.266,.442,.151,[0,.033,0])
  tag(box(keyboard,[0,.008,0],[.44,.016,.15],'#efe3ce',.005))
  keys(k,keyboard)

  const mouse=rest('mouse',mat,.262,0,.264,.085,.135,[0,.045,0])
  mouse.rotation.y=-.16
  for(const m of [
    oval(mouse,[0,.023,0],[.081,.046,.128],'#f4f1e8'),
    box(mouse,[0,.0105,0],[.062,.021,.097],'#c5c7cc',.01),
    box(mouse,[0,.044,-.014],[.0015,.003,.032],trim),
    oval(mouse,[0,.044,-.02],[.009,.011,.025],ink),
  ]) m.userData.proxyVisual=true

  // Pair the case and watch behind the mouse lane; the long band runs front-to-back.
  const watch=rest('watch',mat,.397,0,-.017,.084,.213,[0,.021,0])
  watch.rotation.y=.17
  tag(box(watch,[0,.004,0],[.025,.008,.186],'#3d2623',.004))
  tag(cyl(watch,[0,.009,0],.031,.016,'#b2afaa'))
  tag(cyl(watch,[0,.018,0],.026,.002,'#f2ebd7'))
  const hour=tag(group(watch,'proxy_watch_hour',[0,.020,0]))
  const minute=tag(group(watch,'proxy_watch_minute',[0,.021,0]))
  tag(box(hour,[0,0,-.007],[.002,.001,.016],ink))
  tag(box(minute,[0,0,-.010],[.0013,.0008,.022],ink))
  tag(cyl(watch,[0,.0217,0],.0018,.0016,'#b2afaa',16))

  const dock=rest('controller_dock',mat,-.056,0,-.065,.174,.107,[0,.019,.057])
  tag(box(dock,[0,.021,0],[.173,.042,.11],black,.009))
  const dockGlow=tag(box(dock,[0,.012,.055],[.147,.002,.001],pink,0,'lit'))
  dockGlow.material=dockGlow.material.clone()
  dockGlow.userData.accessoryAccent='controller_dock'
  tag(box(dock,[0,.0565,.001],[.081,.029,.041],dark,.006))
  const seat=group(dock,'seat',[0,.042,0])
  const controller=object('controller',seat,[0,0,0],[0,.071,.02])
  const body=tag(group(controller,'grips',[0,.067,0]))
  body.rotation.x=-.27
  box(body,[0,0,0],[.169,.068,.047],'#333448',.02)
  for(const side of [-1,1]){
    oval(body,[side*.071,-.018,0],[.049,.102,.057],'#303044').rotation.z=side*.27
    const stick=cyl(body,[side<0?-.052:.023,side<0?.009:-.014,.03],.013,.016,ink)
    stick.rotation.x=Math.PI/2
  }
  box(body,[-.026,-.012,.026],[.025,.008,.007],ink)
  box(body,[-.026,-.012,.026],[.008,.025,.007],ink)
  for(let i=0;i<4;i++)oval(body,[.055+.012*Math.cos(i*1.57),.008+.012*Math.sin(i*1.57),.029],[.009,.009,.008],'#aaa7b1')

  // Headphone stand placed in right cleared desk bay
  const stand=rest('headphone_stand',mat,.82,0,-.155,.165,.133,[0,.074,.012])
  tag(box(stand,[0,.009,0],[.155,.018,.121],black,.008))
  const standBaseGlow=tag(box(stand,[0,.009,.061],[.135,.003,.001],cyan,0,'lit'))
  standBaseGlow.material=standBaseGlow.material.clone()
  standBaseGlow.userData.accessoryAccent='headphone_stand'
  tag(box(stand,[0,.165,-.03],[.02,.315,.025],dark,.005))
  const standColumnGlow=tag(box(stand,[0,.16,-.017],[.004,.277,.001],pink,0,'lit'))
  standColumnGlow.material=standColumnGlow.material.clone()
  standColumnGlow.userData.accessoryAccent='headphone_stand'
  tag(box(stand,[0,.31,0],[.064,.013,.091],black,.006))
  tag(box(stand,[0,.32,.012],[.012,.008,.042],black,.003))
  const saddle=group(stand,'saddle',[0,.324,.012])
  const phones=object('headphones',saddle,[0,0,0],[.09,-.178,.031])
  tag(cord(phones,[[-.09,-.156,0],[-.09,-.062,0],[-.063,-.012,0],[-.016,.014,0],[0,.014,0],[.016,.014,0],[.063,-.012,0],[.09,-.062,0],[.09,-.156,0]],.014,black))
  for (const side of [-1,1]) {
    const cup=tag(group(phones,'cup',[side*.088,-.173,0]))
    cup.rotation.z=side*.24
    cup.rotation.y=side*.58
    oval(cup,[0,0,0],[.077,.12,.077],ink)
    oval(cup,[0,0,.022],[.072,.103,.05],dark)
    oval(cup,[0,0,.037],[.052,.084,.024],black)
  }

  const buds=rest('earbuds',mat,.279,0,.027,.079,.047,[0,.026,.016])
  buds.rotation.y=-.15
  tag(box(buds,[0,.023,0],[.075,.046,.048],'#edece9',.018))
  tag(box(buds,[0,.031,.024],[.061,.001,.0008],trim))

  // Far-left drinks: Monster can + neutral reusable water bottle (V3-08)
  const can=rest('monster_can',mat,-.866,0,-.110,.071,.071,[0,.094,.028])
  tag(cyl(can,[0,.084,0],.034,.168,ink))
  tag(cyl(can,[0,.169,0],.032,.004,'#a5a8ae'))
  for(let i=-1;i<=1;i++)tag(box(can,[i*.01,.09,.033],[.004,.066,.002],'#aef634',0,'lit')).rotation.z=-.09

  const bottle=rest('water_bottle',mat,-.737,0,-.167,.074,.074,[0,.11,.025])
  const glassBottleMat=new T.MeshStandardMaterial({color:'#34464e',roughness:.24,metalness:.1,transparent:true,opacity:.86})
  const bBody=tag(cyl(bottle,[0,.092,0],.035,.184,glassBottleMat as unknown as string,24))
  bBody.material=glassBottleMat
  tag(cyl(bottle,[0,.192,0],.024,.024,ink,20)) // cap
  tag(cyl(bottle,[0,.176,0],.0355,.012,trim,24)) // silicone ring
  tag(box(bottle,[0,.210,0],[.032,.014,.008],ink,.003)) // carry loop

  // V3-08: RGB pad relocated cleanly to former left tablet area
  const pad=rest('rgb_pad',mat,-.645,0,.270,.151,.089,[.03,.039,0])
  pad.rotation.y=.14
  tag(box(pad,[0,.015,0],[.15,.03,.093],dark,.008))
  tag(cyl(pad,[.035,.031,0],.029,.006,pink,28,'lit'))
  tag(cyl(pad,[.035,.042,0],.024,.019,black))
  for(const x of [-.049,-.018])tag(box(pad,[x,.033,0],[.024,.008,.024],trim,.003))

  // =========================================================================
  // UPPER SHELF PROPS (relocated originals — zero desk duplicates)
  // Top surface of shelfUpper plank is at y = +0.012
  // =========================================================================
  const shelfY=.012
  const star=rest('star_plush',shelfUpper,-.22,shelfY,.01,.08,.04,[0,.041,.02])
  const gold='#ffdf32'
  tag(box(star,[0,.037,0],[.049,.048,.036],gold,.007))
  tag(box(star,[0,.041,0],[.082,.022,.031],gold,.005))
  tag(box(star,[0,.065,0],[.023,.024,.031],gold,.005))
  for (const s of [-1,1]){
    tag(box(star,[s*.019,.011,0],[.023,.022,.032],gold,.005))
    tag(box(star,[s*.009,.04,.019],[.004,.015,.003],ink))
  }

  const figure=rest('gojo',shelfUpper,-.055,shelfY,.005,.119,.08,[0,.093,.03])
  tag(box(figure,[0,.01,0],[.112,.02,.082],black,.003))
  tag(oval(figure,[0,.049,0],[.058,.068,.051],ink))
  for(const s of [-1,1])tag(oval(figure,[s*.019,.03,.025],[.025,.022,.04],dark))
  tag(oval(figure,[0,.092,.002],[.077,.061,.065],'#efb895'))
  tag(oval(figure,[0,.096,.003],[.08,.031,.07],ink))
  tag(oval(figure,[0,.119,-.002],[.081,.043,.071],'#d5d8e7'))
  for(let i=-2;i<=2;i++){
    const tuft=new T.ConeGeometry(.016,.042,5)
    tag(k.mesh(figure,tuft,[i*.015,.139-Math.abs(i)*.004,0],'#e2e2e9')).rotation.z=-i*.32
  }

  const cat=rest('cat_plush',shelfUpper,.105,shelfY,.008,.074,.069,[0,.061,.018])
  tag(oval(cat,[0,.031,0],[.067,.062,.062],black))
  tag(oval(cat,[0,.072,0],[.078,.06,.063],ink))
  for(const s of [-1,1]){
    tag(k.mesh(cat,new T.ConeGeometry(.014,.032,4),[s*.023,.097,0],ink))
    tag(oval(cat,[s*.012,.075,.031],[.005,.01,.004],'#f9e9c9'))
    tag(oval(cat,[s*.017,.016,.024],[.026,.027,.023],dark))
  }

  // =========================================================================
  // LOWER SHELF PROPS (clock, perfume, compact BT speaker)
  // =========================================================================
  const clock=rest('clock',shelfLower,-.205,shelfY,.015,.157,.055,[0,.04,.03])
  clock.rotation.y=-.08
  tag(box(clock,[0,.038,0],[.153,.076,.056],ink,.011))
  graphic(clock,[0,.039,.0282],.136,.055,paint(384,152,c=>{
    c.fillStyle='#090917';c.fillRect(0,0,384,152);c.fillStyle='white';c.textAlign='center'
    c.font='bold 88px Consolas';c.fillText('--:--',192,83)
    c.font='bold 28px Consolas';c.fillText('BENGALURU, IN',192,132)
  })).name='clock_face'

  const bottle2=rest('perfume',shelfLower,-.035,shelfY,.015,.086,.048,[0,.062,.02])
  tag(box(bottle2,[0,.039,0],[.085,.078,.047],'#f56c98',.011))
  tag(box(bottle2,[0,.013,.001],[.084,.024,.048],'#a5114b',.006))
  tag(cyl(bottle2,[0,.083,0],.014,.01,'#f5c593'))
  const cap=tag(k.mesh(bottle2,new T.IcosahedronGeometry(.029,0),[0,.109,0],pink))
  cap.scale.y=.8
  const label=tag(graphic(bottle2,[0,.046,.0237],.062,.032,paint(384,160,c=>{
    c.fillStyle='#740831';c.textAlign='center';c.font='104px Impact, sans-serif'
    c.fillText('WONDERLAND',192,123,378)
  }),true))
  label.name='study_label'
  label.visible=false

  // Compact Bluetooth-style shelf speaker with distinct power & volume knobs
  const speaker=rest('speaker',shelfLower,.125,shelfY,.015,.185,.088,[0,.048,.042])
  speaker.rotation.y=-.08
  const spBody=tag(box(speaker,[0,.045,0],[.18,.084,.082],dark,.010))
  spBody.name='speaker_body'
  const spGrille=tag(box(speaker,[0,.048,.038],[.158,.064,.012],'#13141c',.004))
  spGrille.name='speaker_grille'
  const pwrKnob=tag(cyl(speaker,[-.052,.092,0],.013,.014,trim,18))
  pwrKnob.name='speaker_power_knob'
  const volKnob=tag(cyl(speaker,[.052,.092,0],.015,.016,black,18))
  volKnob.name='speaker_volume_knob'
  tag(box(volKnob,[0,.0085,-.006],[.003,.002,.008],'#e7ff38',0,'lit'))
  const ind=tag(box(speaker,[0,.088,.035],[.018,.004,.003],'#2d3345',0,'lit'))
  ind.name='speaker_indicator'

  addLitter(k,mat)
}
