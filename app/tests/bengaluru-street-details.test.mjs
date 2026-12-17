import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

test('Bengaluru street details are a grounded, low-draw set visible only on the balcony',async()=>{
  const server=await createServer({configFile:false,cacheDir:'.vite-wayfinding',server:{middlewareMode:true,hmr:false,watch:null}})
  try{
    const {createBengaluruStreetDetails}=await server.ssrLoadModule('/src/scene/bengaluruStreetDetails.ts')
    const parent=new T.Group()
    const street=createBengaluruStreetDetails(parent,-1.86,.27)
    assert.equal(parent.getObjectByName('balcony_bengaluru_wayfinding'),street.root)
    assert.equal(street.root.visible,false)
    street.update(true,'dusk');assert.equal(street.root.visible,true)
    assert.equal(street.root.children.length,3,'sign atlas, shell, and single pooled lighting batch')
    assert.equal(street.root.children[2].visible,true)
    street.update(true,'day');assert.equal(street.root.children[2].visible,false)
    const mesh=street.root.children[0];const b=new T.Box3().setFromObject(mesh)
    assert(Math.abs(b.min.y+1.86)<.05,'the shelter has real bases touching the ground')
    assert(mesh.geometry.index.count/3<380,'keep street details subcritical to frame budget')
    assert(street.root.userData.decoration&&street.root.userData.excludeFit)
    street.update(false,'night');assert.equal(street.root.visible,false)
    street.dispose();assert.equal(parent.children.length,0)
    const png=await readFile(new URL('../public/scene-art/bengaluru-wayfinding.png',import.meta.url))
    assert(png.length<45_000,'one small atlas, downloaded only on balcony focus')
    assert.equal(png.readUInt32BE(16),512)
  }finally{await server.close()}
})
