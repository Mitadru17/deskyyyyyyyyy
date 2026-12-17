import * as T from 'three'

const cloth=new T.MeshPhysicalMaterial({
  color:'#303047',roughness:.87,sheen:1,sheenRoughness:.8,sheenColor:new T.Color('#746886'),
  side:T.DoubleSide,vertexColors:true,
})
const track=new T.MeshStandardMaterial({color:'#31323d',metalness:.68,roughness:.39})

export function addDrape(panel:T.Group,width:number,height:number,folds:number){
  const geo=new T.PlaneGeometry(width,height,52,24)
  const pos=geo.attributes.position
  const colors=[]
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)/width+.5
    const hem=Math.min(u,1-u)<.034||pos.getY(i)<-height*.46
    const tone=hem?.73:.91+.09*Math.cos(u*Math.PI*folds*2)
    colors.push(tone,tone,tone)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const fabric=new T.Mesh(geo,cloth)
  fabric.frustumCulled=false
  fabric.userData.excludeFit=true
  panel.add(fabric)
  const hooks:T.Mesh[]=[]
  for(let i=0;i<=folds;i++){
    const hook=new T.Mesh(new T.TorusGeometry(.006,.00115,5,12),track)
    hook.rotation.y=Math.PI/2
    hook.userData.excludeFit=true
    hook.position.set((i/folds-.5)*width,height/2+.006,-.005)
    panel.add(hook);hooks.push(hook)
  }
  let last=-1
  return (progress:number) => {
    if(progress===last)return
    last=progress
    const wave=4*progress*(1-progress)
    for(let i=0;i<pos.count;i++){
      const u=(i%53)/52, v=Math.floor(i/53)/24
      const hem=Math.max(0,1-Math.min(u,1-u)*19)
      const phase=u*folds*Math.PI*2+.32*v
      const ripple=.0045*wave*v*Math.sin(phase-progress*Math.PI*5-v*2.1)
      pos.setXYZ(i,(u-.5)*width+(u-.5)*.0015*v,height*(.5-v)-.002*v*Math.cos(phase),
        .005+.006*Math.cos(phase)+.008*progress*Math.cos(phase-.17)+ripple+.0028*hem)
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
    for(let i=0;i<hooks.length;i++)hooks[i].scale.x=1/(panel.scale.x||1)
  }
}
