import * as T from 'three'
import type {WeatherSnapshot} from '../env/weatherProvider'

// Small, view-gated sunlight motes: one static vertex buffer, one draw and no
// new light/shadow source. They never intercept the room's pointer hit tests.
export function mountRoomMotes(window:T.Object3D){
  const geometry=new T.BufferGeometry()
  const coords:number[]=[], seeds:number[]=[]
  const frac=(v:number)=>v-Math.floor(v)
  for(let i=0;i<18;i++){
    const a=frac((i+1)*.61803398875), b=frac((i+3)*.41421356237), c=frac((i+4)*.73205080757)
    const depth=.20+b*.82
    coords.push(-.57*depth+(a-.5)*.31,.20-.70*depth+(c-.5)*.52,depth)
    seeds.push(frac(i*.754877666))
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
    uniforms:{time:{value:0},strength:{value:0},scale:{value:1},tint:{value:new T.Color('#d9bb91')}},
    vertexShader:`
      attribute float seed; uniform float time; uniform float scale; varying float pulse;
      void main(){
        vec3 p=position;float phase=time*.78+seed*24.;
        p.x+=.018*sin(phase);p.y+=.026*cos(phase*.7);p.z+=.019*sin(phase*.84);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        pulse=.28+.72*pow(.5+.5*sin(time*.93+seed*34.),2.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.8+seed*1.8)*scale/max(.85,-mv.z),1.,3.7*scale);
      }`,
    fragmentShader:`
      uniform float strength;uniform vec3 tint; varying float pulse;
      void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,strength*pulse*(1.-smoothstep(.08,.49,d)));}
    `,
  })
  const points=new T.Points(geometry,material)
  points.name='room_sunlit_motes';points.userData.decoration=true;points.visible=false;points.raycast=()=>{}
  window.add(points)
  const projected=new T.Vector3()
  let previousPhase=''
  return {
    update(camera:T.Camera,now:number,weather:WeatherSnapshot,enabled:boolean,pixelRatio:number){
      const viable=enabled&&weather.dayPhase!=='night'&&(weather.condition==='clear'||weather.condition==='partly_cloudy')
      if(viable){window.getWorldPosition(projected).project(camera)}
      const visible=viable&&projected.z>-1&&projected.z<1&&Math.abs(projected.x)<1.18&&Math.abs(projected.y)<1.15
      points.visible=visible
      if(!visible)return false
      if(previousPhase!==weather.dayPhase){
        material.uniforms.tint.value.set(weather.dayPhase==='dusk'?'#eb9a65':weather.dayPhase==='dawn'?'#efba94':'#ffe6ba')
        previousPhase=weather.dayPhase
      }
      material.uniforms.time.value=(now%3600000)*.001
      material.uniforms.strength.value=weather.condition==='clear'?.40:.24
      material.uniforms.scale.value=pixelRatio
      return true
    },
    dispose(){points.removeFromParent();geometry.dispose();material.dispose()},
  }
}
