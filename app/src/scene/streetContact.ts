import * as T from 'three'
import type {DayPhase} from '../env/weatherProvider'

export interface StreetContactRow {x:number;z:number;heading:1|-1;visible:boolean;length:number;width:number}

/** One draw for low-cost tyre contact and optically shaped light on asphalt. */
export function createStreetContact(parent:T.Group,ground:number,setback:number,capacity:number){
  const geo=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,opacity:.7,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,side:T.DoubleSide,
    uniforms:{phase:{value:0}},
    vertexShader:`
      varying vec2 slip;
      void main(){
        slip=uv*2.0-1.0;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      uniform float phase;
      varying vec2 slip;
      void main(){
        float tyre=pow(abs((slip.x+.24)/.51),3.0)+pow(abs(slip.y/.72),3.0);
        float body=exp(-1.96*tyre)*mix(.48,.56,phase);
        float beamX=smoothstep(.23,.42,slip.x)*(1.0-smoothstep(.46,.97,slip.x));
        float beamW=mix(.12,.41,clamp((slip.x-.20)*1.18,0.,1.));
        float twin=exp(-pow((abs(slip.y)-.26)/beamW,2.0)*2.1);
        float beam=beamX*twin*phase*.32;
        float pool=body+beam*(1.0-body);
        vec3 c=mix(vec3(.022,.027,.025),vec3(.76,.55,.28),beam/max(body+beam,.001));
        if(pool<.007)discard;
        gl_FragColor=vec4(c,pool);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new T.InstancedMesh(geo,material,capacity),o=new T.Object3D()
  mesh.name='vehicle contact and headlight spill on actual avenue'
  mesh.position.z=-setback
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.userData.decoration=true;mesh.userData.excludeFit=true;mesh.visible=false
  parent.add(mesh)
  return {
    update(active:boolean,phase:DayPhase,rows:readonly StreetContactRow[]){
      mesh.visible=active
      if(!active)return
      material.uniforms.phase.value=phase==='night'?1:phase==='dusk'?.77:phase==='dawn'?.54:0
      let ix=0
      for(const row of rows){
        if(!row.visible||ix>=capacity)continue
        o.position.set(row.x+row.heading*row.length*.25,ground+.0067,row.z)
        o.rotation.set(0,row.heading>0?0:Math.PI,0)
        o.scale.set(row.length*.96,1,row.width*.73)
        o.updateMatrix();mesh.setMatrixAt(ix++,o.matrix)
      }
      mesh.count=ix;mesh.instanceMatrix.needsUpdate=true
    },
    dispose(){mesh.removeFromParent();mesh.dispose();material.dispose();geo.dispose()}
  }
}
