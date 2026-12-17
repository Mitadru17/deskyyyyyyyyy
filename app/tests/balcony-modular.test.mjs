import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {createServer} from 'vite'
import {Group,Color} from 'three'

test('public-domain architecture remains independently editable, embedded and on budget',async()=>{
  let bytes=0,tris=0
  for(const file of ['mint-apartment-lod','mint-kirana-lod','kenney-terrace-d']){
    const b=await readFile(new URL('../public/models/city/'+file+'.glb',import.meta.url))
    bytes+=b.length
    assert.equal(b.toString('ascii',0,4),'glTF')
    const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
    assert.equal(g.meshes.length,1)
    assert.equal(g.materials.length,1)
    assert.equal(g.images.length,1)
    assert.ok(g.images.every(i=>typeof i.bufferView==='number'))
    tris+=g.meshes[0].primitives.reduce((sum,p)=>sum+g.accessors[p.indices].count/3,0)
  }
  assert.ok(bytes<335000)
  assert.ok(tris<=5510)
})

test('modular infill only displays from balcony focus, and both road corridors stay covered',async()=>{
  const s=await createServer({configFile:false,server:{middlewareMode:true,watch:null,hmr:false}})
  try{
    const [{loadBalconyModular},{addBalconyDistrict}]=await Promise.all([s.ssrLoadModule('/src/scene/balconyModular.ts'),s.ssrLoadModule('/src/scene/balconyDistrict.ts')])
    const g=new Group(), lots=loadBalconyModular(g,-1.5)
    lots.update(false,new Color('white'))
    assert.equal(g.children[0].visible,false)
    lots.update(true,new Color('#938376'))
    assert.equal(g.children[0].children.length,3)
    assert.equal(g.children[0].visible,true)
    lots.dispose()
    assert.equal(g.children.length,0)
    const rows=[]
    addBalconyDistrict((k,c,x,y,z,w,h,d)=>rows.push({x,y,z,w,h,d}),-1.5,-1.145,()=>.64,()=>{})
    for(const x of [-20.4,-16,-13.7,-10,10.1,14.55,16]){
      for(const z of [-1.145,-.840,-1.45])assert.ok(rows.some(r=>r.w>=2&&Math.abs(r.x-x)<=r.w/2&&Math.abs(r.z-z)<=r.d/2),`Missing road or pavement at ${x}, ${z}`)
    }
  }finally{await s.close()}
})
