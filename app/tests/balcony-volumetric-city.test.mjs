import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('the 3D city is solid, is separated from traffic, and retains real height and depth',async()=>{
  const s=await createServer({configFile:false,cacheDir:'.vite-3d-skyline',server:{hmr:false,middlewareMode:true,watch:null,ws:false}})
  try{
    const [{createBalconyPrecinct},{createBalconyHorizon},{AVENUE_CENTER,AVENUE_LANE_OFFSET,AVENUE_HALF_WIDTH,STREET_WEST,STREET_EAST},
      {BALCONY_STREET_LEVEL:grade}]=await Promise.all([
      'balconyPrecinct','balconyHorizon','streetMotion','walkoutBalcony'
    ].map(n=>s.ssrLoadModule('/src/scene/'+n+'.ts')))
    const parent=new T.Group(), precinct=createBalconyPrecinct(parent), city=createBalconyHorizon(precinct.district)
    try{
      const camera=new T.PerspectiveCamera()
      precinct.update(true,false,'dusk')
      city.update(true,camera,'dusk','clear')
      assert.equal(city.root.visible,true)
      assert.equal(city.root.children.length,4)
      const mat=new T.Matrix4(), size=new T.Vector3(), p=new T.Vector3(), q=new T.Quaternion()
      let minZ=Infinity,maxZ=-Infinity, maxY=-Infinity
      for(const mesh of city.root.children){
        assert(mesh instanceof T.InstancedMesh)
        assert.equal(mesh.material.depthWrite,true)
        assert.equal(mesh.material.depthTest,true)
        assert.equal(mesh.material.transparent,false)
        assert.equal(mesh.material.map,null,'no image painted onto a billboard')
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,mat);mat.decompose(p,q,size)
          assert(size.x>0&&size.y>0&&size.z>0)
          const dz=size.z*(mesh.name.includes('canopy')?1:.5)
          minZ=Math.min(minZ,p.z-dz);maxZ=Math.max(maxZ,p.z+dz)
          maxY=Math.max(maxY,p.y+size.y)
        }
      }
      assert(minZ<-6.15&&maxZ>-3,'skyline has multiple distance bands')
      assert(maxY>grade+1.5,'office towers rise above apartments')
      assert(maxZ<AVENUE_CENTER-AVENUE_HALF_WIDTH-.7,'distant buildings cannot intersect either lane')
      const asphalt=precinct.district.getObjectByName('precinct_asphalt')
      parent.updateMatrixWorld(true)
      const ray=new T.Raycaster()
      for(let x=STREET_WEST-.35;x<=STREET_EAST+.36;x+=.31){
        for(const direction of [-1,1]){
          const lane=AVENUE_CENTER+direction*AVENUE_LANE_OFFSET
          for(const tire of [-.075,.075]){
            ray.set(precinct.district.localToWorld(new T.Vector3(x,grade+.12,lane+tire)),new T.Vector3(0,-1,0))
            assert(ray.intersectObject(asphalt).some(hit=>Math.abs(precinct.district.worldToLocal(hit.point.clone()).y-grade-.0045)<.0025),'both tire traces remain supported')
          }
        }
      }
      city.update(false,undefined,'night','clear')
      assert.equal(city.root.visible,false)
    }finally{city.dispose();precinct.dispose()}
  }finally{await s.close()}
})
