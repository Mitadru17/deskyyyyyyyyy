import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('every pedestrian envelope clears the real precinct and both soles have continuous pavement',async()=>{
  const server=await createServer({configFile:false,cacheDir:'.vite-precinct-walk',server:{middlewareMode:true,watch:null,ws:false}})
  try{
    const [{createBalconyPrecinct,PRECINCT_WALK_EDGES},{BALCONY_PEOPLE,BALCONY_WALKWAYS},
      {STREET_WEST,STREET_EAST},{BALCONY_STREET_LEVEL:ground}]=await Promise.all([
      '/src/scene/balconyPrecinct.ts','/src/scene/balconyPedestrians.ts','/src/scene/streetMotion.ts','/src/scene/walkoutBalcony.ts'
    ].map(path=>server.ssrLoadModule(path)))
    const p=createBalconyPrecinct(new T.Group())
    try{
      const district=p.frame.getObjectByName('bengaluru_photo_matched_precinct')
      const surfaces=district.children.filter(mesh=>mesh.isMesh)
      assert(surfaces.length>=5,'test must use the actual precinct geometry')
      const triangle=new T.Triangle(), normal=new T.Vector3()
      for(const person of BALCONY_PEOPLE){
        const radius=BALCONY_WALKWAYS.bodyRadius, y=ground+person.grade
        const [lo,hi]=person.z>-1?PRECINCT_WALK_EDGES.near:PRECINCT_WALK_EDGES.far
        assert(person.z-radius>=lo&&person.z+radius<=hi,person.name+' outside its reserved strip')
        const body=new T.Box3(new T.Vector3(STREET_WEST,y+.004,person.z-radius),new T.Vector3(STREET_EAST,y+person.height+.005,person.z+radius))
        const collisions=[]
        const groundHits=[]
        for(const mesh of surfaces){
          const pos=mesh.geometry.getAttribute('position'), idx=mesh.geometry.index
          for(let i=0;i<(idx?.count??pos.count); i+=3){
            triangle.a.fromBufferAttribute(pos,idx?idx.getX(i):i)
            triangle.b.fromBufferAttribute(pos,idx?idx.getX(i+1):i+1)
            triangle.c.fromBufferAttribute(pos,idx?idx.getX(i+2):i+2)
            if(body.intersectsTriangle(triangle))collisions.push({batch:mesh.name,i,points:triangle.a.toArray().map(x=>+x.toFixed(3))})
            if(Math.max(triangle.a.y,triangle.b.y,triangle.c.y)>=y-.0003&&Math.min(triangle.a.y,triangle.b.y,triangle.c.y)<=y+.001&&triangle.getNormal(normal).y>.99){
              const low=Math.min(triangle.a.z,triangle.b.z,triangle.c.z), high=Math.max(triangle.a.z,triangle.b.z,triangle.c.z)
              if(low<=person.z-radius&&high>=person.z+radius)groundHits.push(triangle.clone())
            }
          }
        }
        assert.deepEqual(collisions.filter((v,i,a)=>a.findIndex(w=>w.batch===v.batch&&Math.floor(w.i/36)===Math.floor(v.i/36))===i),[],person.name+' intersects an authored mesh')
        const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)), point=new T.Vector3()
        for(let x=STREET_WEST;x<=STREET_EAST;x+=.089)for(const z of [person.z-radius*.7,person.z+radius*.7]){
          ray.origin.set(x,y+.003,z)
          assert(groundHits.some(t=>ray.intersectTriangle(t.a,t.b,t.c,false,point)&&Math.abs(point.y-y)<.0008),
            `${person.name} has no pavement beneath x=${x.toFixed(3)} z=${z.toFixed(3)}`)
        }
      }
    }finally{p.dispose()}
  }finally{await server.close()}
})
