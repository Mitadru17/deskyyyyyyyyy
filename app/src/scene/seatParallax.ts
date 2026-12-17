import {Euler,MathUtils,PerspectiveCamera,Quaternion,Vector2,Vector3} from 'three'

const YAW=MathUtils.degToRad(1.55),PITCH=MathUtils.degToRad(.85)
const X=.011,Y=.006,DEAD=.08,EPS=.001

function pointerAxis(value:number){
  if(!Number.isFinite(value))return 0
  const v=MathUtils.clamp(value,-1,1)
  return Math.sign(v)*Math.max(0,(Math.abs(v)-DEAD)/(1-DEAD))
}

/** Capture the unmodified seated pose after fitting the current viewport. */
export function createSeatParallax(){
  const eye=new Vector3(),heading=new Quaternion()
  const shift=new Vector3(),aim=new Quaternion(),angles=new Euler(0,0,0,'YXZ')
  const current=new Vector2(),target=new Vector2()
  let ready=false

  function capture(camera:PerspectiveCamera){
    eye.copy(camera.position)
    heading.copy(camera.quaternion)
    current.set(0,0)
    ready=true
  }

  function restore(camera:PerspectiveCamera){
    if(!ready)return
    current.set(0,0)
    camera.position.copy(eye)
    camera.quaternion.copy(heading)
    camera.updateMatrixWorld()
    ready=false
  }

  // Coordinates are normalized viewport x (right) and y (up). Upstream gates touch,
  // reduced motion, cleaning, standing and screen zoom before calling this controller.
  function update(camera:PerspectiveCamera,x:number,y:number,deltaMs:number){
    if(!ready)return false
    target.set(pointerAxis(x),pointerAxis(y))
    const dt=Number.isFinite(deltaMs)?MathUtils.clamp(deltaMs,0,64):0
    current.lerp(target,1-Math.exp(-dt/105))
    if(current.distanceToSquared(target)<EPS*EPS)current.copy(target)

    shift.set(X*current.x,Y*current.y,0).applyQuaternion(heading)
    camera.position.copy(eye).add(shift)
    angles.set(PITCH*current.y,-YAW*current.x,0,'YXZ')
    camera.quaternion.copy(heading).multiply(aim.setFromEuler(angles))
    camera.updateMatrixWorld()
    return !current.equals(target)
  }

  return {capture,update,restore}
}
