import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {Box3, Matrix4, Quaternion, Vector3} from 'three'

test('balcony uses a self-contained, web-budget PBR planter at porch scale',async()=>{
  const source=new URL('../public/models/decor/balcony-potted-plant-02.glb',import.meta.url)
  const glb=await readFile(source)
  assert.equal(glb.toString('ascii',0,4),'glTF')
  assert.equal(glb.readUInt32LE(4),2)
  assert.equal(glb.readUInt32LE(8),glb.byteLength)
  assert.ok(glb.byteLength<680_000)
  const d=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  const primitives=d.meshes.flatMap(m=>m.primitives)
  assert.equal(primitives.length,3)
  const triangles=primitives.reduce((sum,p)=>sum+d.accessors[p.indices].count/3,0)
  assert.ok(triangles>8000&&triangles<12800,`${triangles} triangles`)
  assert.ok(d.images.length>=6&&d.images.every(img=>Number.isInteger(img.bufferView)&&!img.uri))
  const bounds=new Box3()
  for(const node of d.nodes.filter(n=>n.mesh!==undefined)){
    const position=new Vector3().fromArray(node.translation??[0,0,0])
    const rotation=new Quaternion().fromArray(node.rotation??[0,0,0,1])
    const scale=new Vector3().fromArray(node.scale??[1,1,1])
    const transform=node.matrix?new Matrix4().fromArray(node.matrix):new Matrix4().compose(position,rotation,scale)
    for(const p of d.meshes[node.mesh].primitives){
      const a=d.accessors[p.attributes.POSITION]
      bounds.union(new Box3(new Vector3().fromArray(a.min),new Vector3().fromArray(a.max)).applyMatrix4(transform))
    }
  }
  assert.ok(Math.abs(bounds.min.y)<.003,`pot base: ${bounds.min.y}`)
  assert.ok(bounds.max.y*.69>.525&&bounds.max.y*.69<.57,`mounted height: ${bounds.max.y*.69}`)
  const cfg=await readFile(new URL('../src/config/models.ts',import.meta.url),'utf8')
  assert.match(cfg,/balcony-potted-plant-02\.glb'[^\n]+balcony_plant_asset'[^\n]+deferred:true/)
})
