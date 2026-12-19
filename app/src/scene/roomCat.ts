import * as T from 'three'
import {CAT_BOWL,CAT_FLOOR,makeCat,makeCatHouse,poseCatLeg} from './roomCatModel'

export type CatAction='pet'|'feed'
export type CatStatus='Roaming'|'Resting'|'Coming to eat…'|'Eating'|'Enjoying the scratches'|'The path to the bowl is blocked.'
type Point={x:number,z:number}
type Box={minX:number,maxX:number,minZ:number,maxZ:number}
const X0=-3.37,X1=3.40,Z0=-.30,Z1=4.36
const R=.179, STEP=.23
const W=1+Math.floor((X1-X0)/STEP), H=1+Math.floor((Z1-Z0)/STEP)
const D=Math.PI*2
const movers=['slouched_olive_bean_bag','upright_russet_bean_bag','gaming_chair']
const fixed=['room_cat_house','left_wall_coffee_station','media_cabinet','tv_lamp_left','tv_lamp_right','two_seat_linen_sofa','desk','bedroom_bed','bedside_walnut_table','studio_reference_shelf','lounge_minibar','floor_plant','obj_floor_lamp','cleaning_bucket','waste_bin']
const waypoints=[[-2.23,3.25],[-1.60,2.82],[-2.39,2.02],[-1.74,1.18],[-1.11,.55],[.50,1.28],[1.65,1.76],[2.24,2.51],[1.11,3.67],[.12,3.12],[-.82,3.92],[-2.17,4.04]] as const
const bowlGoal={x:CAT_BOWL.x+.241,z:CAT_BOWL.z}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const hypot=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

export function catClear(p:Point, boxes:readonly Box[],r=R){
  if(p.x<X0+r||p.x>X1-r||p.z<Z0+r||p.z>Z1-r)return false
  for(const b of boxes){
    if(Math.hypot(p.x-T.MathUtils.clamp(p.x,b.minX,b.maxX),p.z-T.MathUtils.clamp(p.z,b.minZ,b.maxZ))<r)return false
  }
  return true
}
function canCross(a:Point,b:Point,boxes:readonly Box[]){
  const n=Math.ceil(hypot(a,b)/.084)
  for(let i=1;i<=n;i++){
    const s=i/n;if(!catClear({x:lerp(a.x,b.x,s),z:lerp(a.z,b.z,s)},boxes))return false
  }
  return true
}
// A small in-room occupancy grid, generated only when choosing or replanning a route.
// A direct sightline is used where possible; no diagonal corner cuts.
export function catRoute(start:Point,dest:Point,boxes:readonly Box[]):Point[]|null{
  if(!catClear(dest,boxes))return null
  if(canCross(start,dest,boxes))return [dest]
  const cells=Array.from({length:W*H},(_,i)=>({x:X0+(i%W)*STEP,z:Z0+Math.floor(i/W)*STEP}))
  const free=new Uint8Array(cells.length)
  cells.forEach((p,i)=>{free[i]=Number(catClear(p,boxes))})
  function nearest(p:Point){
    let best=-1,min=.68
    for(let i=0;i<cells.length;i++){
      const cell=cells[i],d=hypot(p,cell)
      if(free[i]&&d<min&&canCross(p,cell,boxes)){best=i;min=d}
    }
    return best
  }
  const a=nearest(start),b=nearest(dest)
  if(a<0||b<0)return null
  const from=new Int16Array(cells.length).fill(-1)
  const open=[a];from[a]=a
  for(let idx=0;idx<open.length&&from[b]===-1;idx++){
    const i=open[idx],x=i%W,z=Math.floor(i/W)
    for(const [dx,dz] of [[0,-1],[-1,0],[0,1],[1,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
      if(x+dx<0||x+dx>=W||z+dz<0||z+dz>=H)continue
      const j=i+dx+dz*W
      if(!free[j]||from[j]>=0)continue
      if(dx&&dz&&(!free[i+dx]||!free[i+dz*W]))continue
      from[j]=i;open.push(j)
    }
  }
  if(from[b]<0)return null
  const path:Point[]=[dest]
  for(let i=b;i!==a;i=from[i])path.push(cells[i])
  path.push(cells[a])
  path.reverse()
  const smooth:Point[]=[]
  let origin=start
  while(path.length){
    let step=path.length-1
    while(step>0&&!canCross(origin,path[step],boxes))step--
    origin=path[step];smooth.push(origin);path.splice(0,step+1)
  }
  return smooth
}

export function createRoomCat(root:T.Object3D,report:(status:CatStatus)=>void){
  const resident=new T.Group();resident.name='room_cat_corner';resident.userData.decoration=true;root.add(resident)
  const model=makeCat(resident),fixture=makeCatHouse(resident)
  const {actor,body,head,legs,tail,eyes,ears,jaw}=model
  const box=new T.Box3(),fallback=new T.Vector3(),headWorld=new T.Vector3(),dishWorld=new T.Vector3(),projected=new T.Vector3()
  const pointer=new T.Vector2(),ray=new T.Raycaster()
  let obstacles:Box[]=[],checkedAt=-Infinity,last=NaN,walkCycle=0,strideAmount=0,restUntil=0,stage='Resting' as CatStatus
  let route:Point[]=[],goal:Point|null=null,arrival=1200,away=0,feeding=false,pending=false,petUntil=-Infinity
  let visible=false
  function status(next:CatStatus){if(next===stage)return;stage=next;report(next)}
  function scan(now:number){
    checkedAt=now;obstacles=[]
    for(const name of [...movers,...fixed]){
      const object=root.getObjectByName(name)
      if(!object||!object.visible)continue
      if(movers.indexOf(name)>=0&&name!=='gaming_chair'){
        // Actor-box bounds follow beanbags as they are dragged/settled without traversing them.
        const p=object.getWorldPosition(fallback)
        obstacles.push({minX:p.x-.235,maxX:p.x+.235,minZ:p.z-.235,maxZ:p.z+.235})
        continue
      }
      if(name==='tv_lamp_left'||name==='tv_lamp_right'){
        // Lighting decals and the high lampshade are not furniture on the
        // floor. A whole-group Box3 can cover the doorway and immobilize
        // the cat even when the light is off (hidden children count).
        const p=object.getWorldPosition(fallback),r=.112
        obstacles.push({minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r})
        continue
      }
      box.setFromObject(object)
      if(box.isEmpty()||box.min.y>CAT_FLOOR+.224)continue
      obstacles.push({minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z})
    }
  }
  function plan(now:number,next:Point){
    scan(now)
    const options=catRoute(actor.position,next,obstacles)
    if(!options)return false
    route=options;goal=next;return true
  }
  function action(id:CatAction,now:number,reduced:boolean){
    if(id==='pet'){
      petUntil=now+2600
      status('Enjoying the scratches')
      if(reduced){head.rotation.y=.17;head.rotation.z=-.045;eyes.forEach(e=>e.scale.y=.61)}
      return true
    }
    if((feeding||pending))return false
    if(reduced){
      // Reduced motion skips locomotion, while feeding still has immediate, durable feedback.
      fixture.food.visible=true;arrival=now+1700;feeding=true;status('Eating');return true
    }
    if(!plan(now,bowlGoal)){status('The path to the bowl is blocked.');return false}
    fixture.food.visible=true;pending=true;status('Coming to eat…');return true
  }
  function rest(now:number){
    if(feeding){fixture.food.visible=false;feeding=false}
    arrival=now+1200+(away*317%1500)
    status('Resting')
  }
  function nextDestination(now:number){
    for(let i=0;i<waypoints.length;i++){
      const [x,z]=waypoints[(away*7+2)%waypoints.length];away++
      if(hypot(actor.position,{x,z})>.60&&plan(now,{x,z})){status('Roaming');return}
    }
    rest(now)
  }
  function angle(a:number,b:number){return T.MathUtils.euclideanModulo(b-a+Math.PI,D)-Math.PI}
  function update(now:number,reduced:boolean,animated:boolean,camera:T.Camera){
    const dt=Number.isFinite(last)?Math.min(.08,Math.max(0,(now-last)*.001)):0
    last=now
    actor.getWorldPosition(projected).project(camera)
    visible=projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<1.19&&Math.abs(projected.y)<1.18
    if(!animated){
      if(!reduced)return false
      if(feeding&&now>=arrival)rest(now)
      if(now>=petUntil){
        if(stage==='Enjoying the scratches')status(feeding?'Eating':pending?'Coming to eat…':'Resting')
        head.rotation.y=0;head.rotation.z=0
        eyes.forEach(e=>e.scale.y=1)
      }
      return false
    }
    const happy=now<petUntil
    let traveled=0
    if(!happy){
      if(feeding&&now>=arrival){rest(now);restUntil=now+2000}
      else if(!route.length&&!feeding){
        if(now>=Math.max(arrival,restUntil))nextDestination(now)
        else if(stage==='Enjoying the scratches')status(pending?'Coming to eat…':'Resting')
      }
      if(route.length){
        if(now-checkedAt>520){
          scan(now)
          if(!canCross(actor.position,route[0],obstacles)){
            const repaired=goal&&catRoute(actor.position,goal,obstacles)
            if(repaired)route=repaired
            else if(pending){pending=false;route=[];fixture.food.visible=false;rest(now);status('The path to the bowl is blocked.')}
            else{route=[];rest(now)}
          }
        }
        const target=route[0]
        if(target){
          const dx=target.x-actor.position.x,dz=target.z-actor.position.z,d=Math.hypot(dx,dz)
          const turn=angle(actor.rotation.y,Math.atan2(dx,dz))
          actor.rotation.y+=T.MathUtils.clamp(turn,-dt*3.7,dt*3.7)
          const step=Math.min(d,dt*.32*(Math.abs(turn)>.6?.19:1))
          if(d>0){actor.position.x+=dx/d*step;actor.position.z+=dz/d*step;traveled=step;walkCycle+=step/.169}
          if(d<.023)route.shift()
          if(!route.length){
            if(pending){pending=false;feeding=true;arrival=now+4100;status('Eating')}
            else rest(now)
          }else if(stage==='Enjoying the scratches')status(pending?'Coming to eat…':'Roaming')
        }
      }
    }
    if(feeding)actor.rotation.y+=T.MathUtils.clamp(angle(actor.rotation.y,-Math.PI/2),-dt*4,dt*4)
    if(!visible)return false
    // Distance-driven four-beat walk with ≥2 feet planted across the
    // stance phase. A stance foot travels backward exactly as fast as the
    // actor moves forward; only the swing portion lifts off the floor.
    const moving=route.length>0&&!happy&&!feeding
    const targetStride=moving&&dt>0?T.MathUtils.clamp(traveled/(dt*.32),0,1):0
    const k=1-Math.exp(-dt*15)
    strideAmount=lerp(strideAmount,targetStride,k)
    const breathe=Math.sin(now*.0027),feetCycle=walkCycle*D
    const crouching=feeding&&!happy
    const sniff=now%11300>10100
    const happyRoll=-.085-.047*Math.sin(now*.009)
    body.position.y=lerp(body.position.y,crouching?.118:.172+(moving?.006*Math.sin(feetCycle*2)*strideAmount:breathe*.0027),k)
    body.rotation.z=lerp(body.rotation.z,moving?.041*Math.cos(feetCycle)*strideAmount:happy?.019*Math.sin(now*.008):.008*breathe,k)
    body.rotation.x=lerp(body.rotation.x,crouching?.16:happy?-.035:0,k)
    head.position.y=lerp(head.position.y,crouching?.020:.047,k)
    head.rotation.x=lerp(head.rotation.x,happy?-.23+.039*Math.sin(now*.009):crouching?1.10+.030*Math.sin(now*.025):sniff?.18:Math.sin(now*.0013)*.048,k)
    head.rotation.y=lerp(head.rotation.y,happy?.125+.074*Math.sin(now*.008):moving||crouching?0:Math.sin(now*.0012)*.18,k*.7)
    head.rotation.z=lerp(head.rotation.z,happy?happyRoll:0,k)
    jaw.rotation.x=lerp(jaw.rotation.x,crouching?-.09-.11*(.5+.5*Math.sin(now*.027)):0,k)
    for(const l of legs){
      const offset=(l.front?.23:0)+(l.side<0?.5:0)
      const p=T.MathUtils.euclideanModulo(walkCycle+offset,1)
      if(p<.62){
        poseCatLeg(l,(.5-p/.62)*.105*strideAmount,0,moving?1:k)
      }else{
        const swing=(p-.62)/.38,blend=swing*swing*(3-2*swing)
        poseCatLeg(l,(blend-.5)*.105*strideAmount,Math.sin(swing*Math.PI)*.022*strideAmount,moving?1:k)
      }
    }
    tail.forEach((t,i)=>{
      const vertical=(i===0?(happy?.62:.37):.071)+Math.sin(now*.00265-i*.38)*(.064+i*.016)
      t.rotation.x=lerp(t.rotation.x,vertical,k)
      t.rotation.y=lerp(t.rotation.y,Math.sin(now*.0035-i*.65)*(happy?.23:.11),k)
    })
    ears.forEach((e,i)=>{
      const flick=(now+2500+i*3190)%8600
      const twitch=flick<310?Math.sin(flick/310*Math.PI)*.20:0
      e.rotation.y=lerp(e.rotation.y,(i?1:-1)*(twitch+(happy?.075:0)),k)
      e.rotation.x=lerp(e.rotation.x,crouching?-.085:0,k)
    })
    const blink=(now+680)%5170
    const openness=happy?.39+.13*Math.sin(now*.0042):crouching?.58:1
    for(const e of eyes)e.scale.y=openness*(blink<168?1-Math.sin(Math.PI*blink/168)*.92:1)
    return true
  }
  function bind(canvas:HTMLCanvasElement,camera:T.Camera,invoke:(action:CatAction)=>void){
    let pressed:CatAction|null=null,previous=0,startX=0,startY=0,pointerId=-1,stroked=false
    function hit(e:PointerEvent):CatAction|null {
      const surface=canvas.getBoundingClientRect()
      if(!surface.width||!surface.height)return null
      pointer.set((e.clientX-surface.left)*2/surface.width-1,1-(e.clientY-surface.top)*2/surface.height)
      ray.setFromCamera(pointer,camera)
      head.getWorldPosition(headWorld);fixture.dish.getWorldPosition(dishWorld);dishWorld.y+=.018
      const tolerance=e.pointerType==='touch'?.094:.067
      const bowlTolerance=e.pointerType==='touch'?.092:.076
      const headDistance=visible&&actor.visible?ray.ray.distanceSqToPoint(headWorld)/(tolerance*tolerance):Infinity
      const bowlDistance=fixture.dish.visible?ray.ray.distanceSqToPoint(dishWorld)/(bowlTolerance*bowlTolerance):Infinity
      const target=Math.min(headDistance,bowlDistance)>=1?null:headDistance<=bowlDistance?'pet':'feed'
      if(!target)return null
      const point=target==='pet'?headWorld:dishWorld
      const surfaceDepth=ray.ray.origin.distanceTo(point)-.042
      const blocked=fixed.concat(movers).some(id=>{
        const n=root.getObjectByName(id)
        return !!n&&n.visible&&ray.intersectObject(n,true).some(x=>x.distance<surfaceDepth&&x.object.visible&&!x.object.userData.excludeFit&&
          !(x.object instanceof T.Mesh&&x.object.material instanceof T.MeshBasicMaterial&&x.object.material.transparent))
      })
      return blocked?null:target
    }
    function start(e:PointerEvent){
      if(!e.isPrimary||e.button!==0)return
      const target=hit(e)
      if(!target)return
      pointerId=e.pointerId;pressed=target;stroked=false;previous=performance.now()
      startX=e.clientX;startY=e.clientY
      e.stopImmediatePropagation()
    }
    function stroke(e:PointerEvent){
      if(pressed!=='pet'||e.pointerId!==pointerId)return
      const now=performance.now()
      if(now-previous>190&&Math.hypot(e.clientX-startX,e.clientY-startY)>=2.5&&hit(e)==='pet'){
        previous=now;startX=e.clientX;startY=e.clientY;stroked=true;invoke('pet')
      }
    }
    function end(e:PointerEvent){
      if(!pressed||e.pointerId!==pointerId)return
      const match=e.type==='pointerup'&&hit(e)===pressed
      if(match&&!stroked&&Math.hypot(e.clientX-startX,e.clientY-startY)<12)invoke(pressed)
      leave()
      e.stopImmediatePropagation()
    }
    function leave(){pressed=null;pointerId=-1;stroked=false}
    canvas.addEventListener('pointerdown',start,true)
    canvas.addEventListener('pointermove',stroke,true)
    canvas.addEventListener('pointerup',end,true)
    canvas.addEventListener('pointercancel',end,true)
    canvas.addEventListener('pointerleave',leave)
    return ()=>{
      canvas.removeEventListener('pointerdown',start,true)
      canvas.removeEventListener('pointermove',stroke,true)
      canvas.removeEventListener('pointerup',end,true)
      canvas.removeEventListener('pointercancel',end,true)
      canvas.removeEventListener('pointerleave',leave)
    }
  }
  function dispose(){
    root.remove(resident)
    model.disposeSurface()
    resident.traverse(n=>{if(n instanceof T.Mesh)n.geometry.dispose();if(n instanceof T.SkinnedMesh)n.skeleton.dispose()})
  }
  return {resident,model,fixture,action,update,bind,dispose}
}
