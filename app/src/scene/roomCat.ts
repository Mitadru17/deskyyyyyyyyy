import * as T from 'three'
import {CAT_BOWL,CAT_FLOOR,makeCat,makeCatHouse} from './roomCatModel'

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
  const {actor,body,head,legs,tail,eyes}=model
  const box=new T.Box3(),fallback=new T.Vector3(),headWorld=new T.Vector3(),projected=new T.Vector3()
  const pointer=new T.Vector2(),ray=new T.Raycaster()
  let obstacles:Box[]=[],checkedAt=-Infinity,last=NaN,walkCycle=0,stage='Resting' as CatStatus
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
      if(reduced)head.rotation.y=.14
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
      else if(now>=petUntil&&stage==='Enjoying the scratches')status('Resting')
      return false
    }
    const happy=now<petUntil
    if(!happy){
      if(feeding&&now>=arrival)rest(now)
      else if(!route.length&&!feeding){
        if(now>=arrival)nextDestination(now)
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
          if(d>0){actor.position.x+=dx/d*step;actor.position.z+=dz/d*step;walkCycle+=step*44}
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
    const moving=route.length>0&&!happy
    const breathe=Math.sin(now*.0027)
    body.position.y=lerp(body.position.y,.172+(moving?.006*Math.sin(walkCycle*2):breathe*.0025),.34)
    body.rotation.z=lerp(body.rotation.z,moving?.049*Math.cos(walkCycle):.011*breathe,.35)
    body.rotation.x=lerp(body.rotation.x,feeding?.12:0,.29)
    head.rotation.x=lerp(head.rotation.x,happy?-.15:feeding?.88+.024*Math.sin(now*.018):Math.sin(now*.0013)*.055,.28)
    head.rotation.y=lerp(head.rotation.y,happy?.16+.07*Math.sin(now*.004):moving?0:Math.sin(now*.0012)*.19,.2)
    head.rotation.z=lerp(head.rotation.z,happy?-.135:0,.20)
    for(const l of legs){
      const wave=walkCycle+(l.front?0:Math.PI)+(l.side<0?Math.PI:0),s=Math.sin(wave)
      const flex=moving?Math.max(0,Math.cos(wave))*.59:0
      l.upper.rotation.x=lerp(l.upper.rotation.x,moving?.47*s:feeding?-.09:0,.42)
      l.shin.rotation.x=lerp(l.shin.rotation.x,l.front?-flex:flex,.43)
      l.paw.rotation.x=-l.upper.rotation.x-l.shin.rotation.x
    }
    tail.forEach((t,i)=>{
      t.rotation.x=(i===0?.41:.09)+Math.sin(now*.0028-i*.32)*(.07+i*.017)
      t.rotation.y=Math.sin(now*.0037-i*.61)*(happy?.24:.13)
    })
    const blink=(now+680)%5170
    for(const e of eyes)e.scale.y=feeding?.48:blink<164?1-Math.sin(Math.PI*blink/164)*.95:1
    return true
  }
  function bind(canvas:HTMLCanvasElement,camera:T.Camera,invoke:(action:CatAction)=>void){
    let rubbing=false,previous=0,startX=0,startY=0,pointerId=-1
    function headHit(e:PointerEvent){
      if(!visible||!actor.visible)return false
      const surface=canvas.getBoundingClientRect()
      pointer.set((e.clientX-surface.left)*2/surface.width-1,1-(e.clientY-surface.top)*2/surface.height)
      ray.setFromCamera(pointer,camera)
      head.getWorldPosition(headWorld)
      if(ray.ray.distanceSqToPoint(headWorld)>(e.pointerType==='touch'?.086:.065)**2)return false
      const max=ray.ray.origin.distanceTo(headWorld)-.042
      const blocking=fixed.concat(movers).some(id=>{
        const n=root.getObjectByName(id)
        return !!n&&n.visible&&ray.intersectObject(n,true).some(x=>x.distance<max&&x.object.visible&&
          !(x.object instanceof T.Mesh&&x.object.material instanceof T.MeshBasicMaterial&&x.object.material.transparent))
      })
      return !blocking
    }
    function start(e:PointerEvent){
      if(!e.isPrimary||e.button!==0||!headHit(e))return
      pointerId=e.pointerId;rubbing=true;previous=performance.now()
      startX=e.clientX;startY=e.clientY
      e.stopImmediatePropagation()
    }
    function stroke(e:PointerEvent){
      const now=performance.now()
      if(rubbing&&e.pointerId===pointerId&&now-previous>220&&headHit(e)&&Math.hypot(e.clientX-startX,e.clientY-startY)>=2.5){
        previous=now;startX=e.clientX;startY=e.clientY;invoke('pet')
      }
    }
    function end(e:PointerEvent){
      if(!rubbing||e.pointerId!==pointerId)return
      const tap=e.type==='pointerup'&&headHit(e)
      rubbing=false;pointerId=-1
      if(tap)invoke('pet')
      e.stopImmediatePropagation()
    }
    function leave(){rubbing=false;pointerId=-1}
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
    resident.traverse(n=>{if(n instanceof T.Mesh)n.geometry.dispose();if(n instanceof T.SkinnedMesh)n.skeleton.dispose()})
  }
  return {resident,model,fixture,action,update,bind,dispose}
}
