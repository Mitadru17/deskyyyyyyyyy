import * as T from 'three'
import type {CeilingAccent} from '../state/ceilingAccent'

export function ceilingAccentSample(settings:CeilingAccent,now:number,side:number,reduced:boolean){
  const dynamic=!reduced&&settings.brightness>0&&(settings.mode==='rgb'||settings.mode==='breathe')
  const gain=settings.mode==='off'?0:settings.brightness*(settings.mode==='breathe'&&dynamic
    ?.64+.36*Math.sin(now*.00174+1.56):1)
  const hue=((dynamic?now/8500:0)+side*.17)%1
  return {gain,hue,dynamic}
}

// The perimeter follows the interior plaster, just below the y=2.12 ceiling.
export const CEILING_RUN={left:-3.389,right:3.604,back:-.451,front:4.564,y:2.087,radius:.046} as const
export const CEILING_WASH='roomPerimeterLightReceiver'

function continuousDiffuser(){
  const {left,right,back,front,y,radius:r}=CEILING_RUN
  const v=(x:number,z:number)=>new T.Vector3(x,y,z)
  const path=new T.CurvePath<T.Vector3>()
  const base=v(left+r,back),a=v(right-r,back),b=v(right,back+r)
  const c=v(right,front-r),d=v(right-r,front),e=v(left+r,front),f=v(left,front-r),g=v(left,back+r)
  const line=(x:T.Vector3,z:T.Vector3)=>path.add(new T.LineCurve3(x,z))
  const turn=(x:T.Vector3,control:T.Vector3,z:T.Vector3)=>path.add(new T.QuadraticBezierCurve3(x,control,z))
  line(base,a);turn(a,v(right,back),b);line(b,c);turn(c,v(right,front),d)
  line(d,e);turn(e,v(left,front),f);line(f,g);turn(g,v(left,back),base)
  return new T.TubeGeometry(path,384,.0059,5,true)
}

const paletteGLSL=`
uniform float roomLedPhase;
uniform float roomLedGain;
uniform float roomLedRainbow;
uniform vec3 roomLedTint;
vec3 roomLedColor(float t) {
  vec3 c=clamp(abs(fract(t+roomLedPhase+vec3(0.,.6666667,.3333333))*6.-3.)-1.,0.,1.);
  return .035+.865*c*c*(3.-2.*c);
}
`
const {left,right,back,front,y}=CEILING_RUN
const float=(n:number)=>`(${n.toFixed(6)})`
const washGLSL=`
varying vec3 vRoomPlasterPoint;
${paletteGLSL}
vec3 roomPerimeterWash(vec3 p) {
  // The existing wall/ceiling draw takes the light. No transparent planes
  // can brighten the camera cutaway or paint across an opening.
  float height=1.-clamp(abs(p.y-${float(y)})/.74,0.,1.);
  if(roomLedGain<.002||height<=0.)return vec3(0.);
  vec2 r=clamp(p.xz,vec2(${float(left)},${float(back)}),vec2(${float(right)},${float(front)}));
  vec4 d=abs(vec4(p.z-${float(back)},p.x-${float(right)},p.z-${float(front)},p.x-${float(left)}));
  vec4 w=1.-smoothstep(vec4(0.),vec4(.50),d);
  w*=w;
  float total=dot(w,vec4(1.));
  if(total<.001)return vec3(0.);
  vec3 tint=roomLedTint;
  if(roomLedRainbow>.5){
    float across=${float(right-left)}, along=${float(front-back)};
    float circuit=2.*(across+along);
    vec4 s=vec4(r.x-${float(left)},across+r.y-${float(back)},across+along+${float(right)}-r.x,
      2.*across+along+${float(front)}-r.y)/circuit;
    tint=(roomLedColor(s.x)*w.x+roomLedColor(s.y)*w.y+roomLedColor(s.z)*w.z+roomLedColor(s.w)*w.w)/total;
  }
  // Roll off both intensity and the reflected color at the corner instead of
  // welding two independently colored rectangles together.
  float gain=total/(1.+.56*total);
  return tint*(.43*roomLedGain*height*height*height*gain);
}
`

export function attachCeilingAccent(room:T.Object3D){
  const parent=new T.Group()
  parent.name='continuous recessed ceiling perimeter'
  parent.userData.decoration=true
  parent.visible=false
  room.add(parent)
  const uniforms={
    roomLedGain:{value:0},roomLedPhase:{value:0},
    roomLedRainbow:{value:0},roomLedTint:{value:new T.Color()},
  }
  const diffuser=new T.ShaderMaterial({
    uniforms,toneMapped:false,
    vertexShader:`
      varying float vPerimeter;
      void main(){
        vPerimeter=uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying float vPerimeter;
      ${paletteGLSL}
      void main(){
        vec3 tint=roomLedRainbow>.5?roomLedColor(vPerimeter):roomLedTint;
        gl_FragColor=vec4(tint*(.10+1.26*roomLedGain),1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const strip=new T.Mesh(continuousDiffuser(),diffuser)
  strip.name='single continuous opal LED diffuser'
  strip.userData.decoration=true
  parent.add(strip)

  const receivers=new Set<T.MeshStandardMaterial>()
  room.traverse(node=>{
    if(!(node instanceof T.Mesh))return
    for(const m of Array.isArray(node.material)?node.material:[node.material])
      if(m instanceof T.MeshStandardMaterial&&m.userData[CEILING_WASH])receivers.add(m)
  })
  const restore=Array.from(receivers,m=>{
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 vRoomPlasterPoint;\n'+shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n  vRoomPlasterPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\n'+washGLSL)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n  totalEmissiveRadiance+=roomPerimeterWash(vRoomPlasterPoint);')
    }
    m.customProgramCacheKey=function(){return key.call(this)+'|continuous-room-perimeter-v1'}
    m.needsUpdate=true
    return ()=>{m.onBeforeCompile=previous;m.customProgramCacheKey=key;m.needsUpdate=true}
  })

  let lastColor=''
  function update(settings:CeilingAccent,now:number,reduced:boolean,visible:boolean,viewAnimating:boolean){
    const {gain,hue,dynamic}=ceilingAccentSample(settings,now,0,reduced||!viewAnimating)
    const show=visible&&gain>.002
    parent.visible=show
    uniforms.roomLedGain.value=show?gain:0
    if(!show)return false
    uniforms.roomLedPhase.value=hue
    uniforms.roomLedRainbow.value=settings.mode==='rgb'?1:0
    if(settings.color!==lastColor){
      lastColor=settings.color;uniforms.roomLedTint.value.set(lastColor)
    }
    return dynamic
  }
  return {update,dispose(){
    parent.removeFromParent();strip.geometry.dispose();diffuser.dispose()
    for(const undo of restore)undo()
  }}
}
