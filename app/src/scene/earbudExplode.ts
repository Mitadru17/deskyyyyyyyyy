import * as T from 'three'

// 3D transforms are synchronized with the native disclosure button. Only a
// mounted, live inspector owns these values; the desk always rests closed.
let expanded=false
let rigLoaded=false
const watchers=new Set<()=>void>()
function wake(){watchers.forEach(listener=>listener())}
export const isEarbudExpanded=()=>expanded
export const isEarbudRigLoaded=()=>rigLoaded
export function onEarbudMotion(fn:()=>void){watchers.add(fn);return ()=>{watchers.delete(fn)}}
export function setEarbudExpanded(next:boolean){if(next===expanded)return;expanded=next;wake()}
export function setEarbudRigLoaded(next:boolean){if(next===rigLoaded)return;rigLoaded=next;wake()}

export function bindEarbudExplode(model:T.Object3D){
  const lid=model.getObjectByName('earbuds_lid_pivot')
  const pair=[model.getObjectByName('earbud_left_pivot'),model.getObjectByName('earbud_right_pivot')]
  if(!lid||!pair[0]||!pair[1])return null
  const buds=[pair[0],pair[1]]
  const hingeNode=lid
  const lidBase=lid.quaternion.clone()
  const rests=buds.map(node=>({position:node.position.clone(),q:node.quaternion.clone()}))
  const axis=new T.Vector3(1,0,0)
  const q=new T.Quaternion(),angles=new T.Euler()
  let value=0,last:number|undefined
  function pose(progress:number){
    const hinge=T.MathUtils.smoothstep(progress,0,.54)
    hingeNode.quaternion.copy(lidBase).multiply(q.setFromAxisAngle(axis,-1.74*hinge))
    for(let index=0;index<buds.length;index++){
      const node=buds[index],base=rests[index],side=index===0?-1:1
      // Lift clear of the molded pockets first, then splay out to the sides.
      const lift=T.MathUtils.smoothstep(progress,.37+index*.055,.83+index*.055)
      const spread=T.MathUtils.smoothstep(progress,.60+index*.035,.965+index*.035)
      node.position.copy(base.position)
      node.position.x+=side*.0295*spread
      node.position.y+=.047*lift
      node.position.z+=.018*spread
      angles.set(-.27*lift,side*.55*spread,-side*.25*spread)
      node.quaternion.copy(base.q).multiply(q.setFromEuler(angles))
    }
    model.updateMatrixWorld(true)
  }
  return {
    update(now:number,target:boolean,reduced:boolean){
      const goal=target?1:0
      const dt=last===undefined?0:Math.min(64,Math.max(0,now-last))
      last=now
      const next=reduced?goal:T.MathUtils.clamp(value+Math.sign(goal-value)*dt/(target?1080:640),0,1)
      if(value!==next){value=next;pose(value)}
      return value!==goal
    },
    reset(){last=undefined;value=0;pose(0)},
  }
}
