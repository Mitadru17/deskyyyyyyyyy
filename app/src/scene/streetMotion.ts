import * as T from 'three'

// Section from the finished western approach to the existing eastern approach.
// The visible avenue is an interior slice of this route, never its ends.
export const STREET_WEST=-20.40
export const STREET_EAST=14.55
export const AVENUE_CENTER=-1.145
export const AVENUE_HALF_WIDTH=.230
export const AVENUE_LANE_OFFSET=.095
export const STREET_NEAR_SIDEWALK=-.879
export const STREET_FAR_SIDEWALK=-1.446

export type TravelDirection=-1|1
export function streetLoop(start:number,heading:TravelDirection,west=STREET_WEST,east=STREET_EAST){
  let position=start
  return {
    get x(){return position},
    advance(distance:number,canTransfer:(exit:number,entry:number)=>boolean){
      if(!Number.isFinite(distance)||distance<=0)return position
      const proposed=position+heading*Math.min(.25,distance)
      const exit=heading>0?east:west,entry=heading>0?west:east
      if((proposed-exit)*heading<=0){position=proposed;return position}
      // Guard the whole object on both ends, not just its center. When a
      // widened/aspect-shifted lens reveals a seam, defer instead of popping.
      position=canTransfer(exit,entry)?entry+(proposed-exit):exit
      return position
    },
  }
}

export function streetClock(){
  let last:number|undefined,seconds=0
  return {
    get seconds(){return seconds},
    advance(now:number,running:boolean){
      const step=running&&last!==undefined?T.MathUtils.clamp((now-last)/1000,0,.115):0
      last=running?now:undefined
      seconds+=step
      return step
    },
  }
}

/** Conservative sphere including the complete mover + sway/size margin. */
export function streetFrame(parent:T.Object3D){
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),ball=new T.Sphere()
  let available=false,worldScale=1
  return {
    set(camera?:T.Camera){
      available=!!camera
      if(!camera)return
      camera.updateWorldMatrix(true,false)
      parent.updateWorldMatrix(true,false)
      worldScale=parent.matrixWorld.getMaxScaleOnAxis()*1.17
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    },
    touches(x:number,y:number,z:number,radius:number){
      if(!available)return true
      ball.center.set(x,y,z).applyMatrix4(parent.matrixWorld)
      // A small additional margin protects moving parallax during the next render.
      ball.radius=radius*worldScale+.075
      return frustum.intersectsSphere(ball)
    },
  }
}
