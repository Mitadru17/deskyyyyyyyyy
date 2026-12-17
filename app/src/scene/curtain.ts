import * as T from 'three'

// A small mipmapped weave keeps closeups tactile without aliasing at the desk.
const weaveSize=32, weaveBytes=new Uint8Array(weaveSize*weaveSize)
for(let y=0;y<weaveSize;y++)for(let x=0;x<weaveSize;x++){
  const warp=Math.cos(x*Math.PI/4),weft=Math.cos(y*Math.PI/4)
  weaveBytes[y*weaveSize+x]=126+31*warp*(.55+.45*Math.sin(y*Math.PI/8))+23*weft*(.58-.42*Math.sin(x*Math.PI/8))
}
const weave=new T.DataTexture(weaveBytes,weaveSize,weaveSize,T.RedFormat)
weave.wrapS=weave.wrapT=T.RepeatWrapping
weave.repeat.set(9,23);weave.generateMipmaps=true
weave.minFilter=T.LinearMipmapLinearFilter;weave.magFilter=T.LinearFilter;weave.needsUpdate=true
const cloth=new T.MeshPhysicalMaterial({
  color:'#55506b',roughness:.94,sheen:.53,sheenRoughness:.91,sheenColor:new T.Color('#a19ab2'),
  side:T.DoubleSide,vertexColors:true,bumpMap:weave,bumpScale:.0009,
})
const track=new T.MeshStandardMaterial({color:'#31323d',metalness:.68,roughness:.39})

export function addDrape(panel:T.Group,width:number,height:number,folds:number){
  const nx=84, ny=28
  const geo=new T.PlaneGeometry(width,height,nx,ny)
  const pos=geo.attributes.position
  const colors=[]
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)/width+.5
    const v=.5-pos.getY(i)/height
    const edge=Math.min(u,1-u)
    const seam=edge<.012||Math.abs(v-.958)<.018
    const thread=Math.sin(i*1.9)*.018+Math.cos(i*.73)*.014
    const tone=(seam?.74:.91)+thread-.065*Math.cos(u*Math.PI*folds*2+.45*v)
    colors.push(tone*.98,tone,tone*1.035)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const fabric=new T.Mesh(geo,cloth)
  fabric.frustumCulled=false
  fabric.userData.excludeFit=true
  panel.add(fabric)
  const hooks:T.Mesh[]=[]
  const ringGeo=new T.TorusGeometry(.006,.00115,5,12)
  for(let i=0;i<=folds;i++){
    const hook=new T.Mesh(ringGeo,track)
    hook.rotation.y=Math.PI/2
    hook.userData.excludeFit=true
    hook.position.set((i/folds-.5)*width,height/2+.006,-.005)
    panel.add(hook);hooks.push(hook)
  }
  // These depend only on the sewn shape, not on slider progress.
  const base=new Float32Array(pos.count*6)
  for(let i=0;i<pos.count;i++){
    const u=(i%(nx+1))/nx, v=Math.floor(i/(nx+1))/ny
    const edge=Math.min(u,1-u), seam=Math.max(0,1-edge*30)+.65*Math.max(0,1-Math.abs(v-.967)*40)
    const phase=u*folds*Math.PI*2+.65*v*Math.sin(u*7)+.19*Math.sin(u*16)
    const fold=Math.cos(phase)+.27*Math.cos(phase*2+.46)
    const ph=phase-v*2.1, off=i*6
    base[off]=(u-.5)*width+.004*(u<.5?-1:1)*Math.pow(1-2*edge,9)*v*v
    base[off+1]=height*(.5-v)-.005*v*v*(.4+.6*Math.cos(phase))
    base[off+2]=.007+(.008+.004*v)*fold+.0028*seam
    base[off+3]=.009*fold
    base[off+4]=v*v*Math.sin(ph)
    base[off+5]=v*v*Math.cos(ph)
  }
  let last=-1
  return (progress:number) => {
    if(progress===last)return
    last=progress
    const wave=.0065*4*progress*(1-progress), shift=progress*Math.PI*5
    const waveX=wave*Math.cos(shift), waveY=wave*Math.sin(shift)
    for(let i=0;i<pos.count;i++){
      const off=i*6
      pos.setXYZ(i,base[off],base[off+1],
        base[off+2]+progress*base[off+3]+waveX*base[off+4]-waveY*base[off+5])
    }
    pos.needsUpdate=true;geo.computeVertexNormals()
    for(let i=0;i<hooks.length;i++)hooks[i].scale.x=1/(panel.scale.x||1)
  }
}


export function positionRightWindowCurtains(left:T.Group,right:T.Group,progress:number){
  // Gather the left drape into its jamb, instead of pushing the old wider
  // fabric stack past the frame and through the adjacent floating shelf.
  left.position.x=T.MathUtils.lerp(-.12,-.26,progress)
  left.scale.x=T.MathUtils.lerp(1.01,.32,progress)
  right.position.x=T.MathUtils.lerp(.12,.29,progress)
  right.scale.x=T.MathUtils.lerp(1.01,.42,progress)
}
