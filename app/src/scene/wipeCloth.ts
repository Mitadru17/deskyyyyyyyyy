import { CanvasTexture, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3, type Object3D } from 'three'

export function createWipeCloth(root:Object3D){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#708377';ctx.fillRect(0,0,64,64)
  for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=4){
    ctx.fillStyle=((x/4+y/2)%2===0)?'#8b9d8c':'#50695a'
    ctx.fillRect(x,y,3,1.3)
  }
  const fabric=new CanvasTexture(canvas)
  fabric.colorSpace=SRGBColorSpace
  fabric.wrapS=fabric.wrapT=RepeatWrapping
  fabric.repeat.set(4,4)
  const mat=new MeshStandardMaterial({color:'#9ab3a0',map:fabric,roughness:.98,side:DoubleSide})
  const seam=new MeshStandardMaterial({color:'#b3c4ae',roughness:1,side:DoubleSide})
  const pad=new PlaneGeometry(.092,.065,16,12)
  const pos=pad.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    const u=x/.046,v=y/.0325
    pos.setXYZ(i,x*(1-.075*v*v)+.004*Math.sin(v*2.5),y*(1-.060*u*u),
      .0026*Math.cos(u*5.4-v*4)+.004*(u*u+v*v))
  }
  pad.computeVertexNormals()
  // A thin folded hem catches monitor light without resembling an on-screen icon.
  const hem=new PlaneGeometry(.088,.0023)
  const patch=new Mesh(pad,mat), stitch=new Mesh(hem,seam)
  stitch.position.set(0,-.028,.010)
  const tip=new Group(), cloth=new Group()
  tip.add(patch,stitch)
  cloth.add(tip)
  cloth.name='microfiber cloth'
  cloth.visible=false
  root.add(cloth)
  const x=new Vector3(),y=new Vector3(),z=new Vector3(),center=new Vector3(),frame=new Matrix4()
  return {
    move(surface:Object3D,u:number,v:number,dx:number,dy:number){
      const clamp=(n:number)=>Math.max(-.49,Math.min(.49,n-.5))
      surface.updateWorldMatrix(true,false)
      center.set(clamp(u),clamp(v),0).applyMatrix4(surface.matrixWorld)
      x.setFromMatrixColumn(surface.matrixWorld,0).normalize()
      y.setFromMatrixColumn(surface.matrixWorld,1).normalize()
      z.crossVectors(x,y).normalize()
      cloth.position.copy(root.worldToLocal(center.addScaledVector(z,.009)))
      cloth.quaternion.setFromRotationMatrix(frame.makeBasis(x,y,z))
      const movement=Math.min(1,Math.hypot(dx,dy)*16)
      tip.rotation.z+=((-.23+.29*Math.tanh(dx*15))-tip.rotation.z)*.50
      tip.rotation.x=.07+movement*.17
      cloth.visible=true
    },
    hide(){cloth.visible=false},
    dispose(){cloth.removeFromParent();pad.dispose();hem.dispose();mat.dispose();seam.dispose();fabric.dispose()},
  }
}
