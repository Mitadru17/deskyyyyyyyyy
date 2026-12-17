import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import { createServer } from 'vite'

test('each Bengaluru vista stays lightweight, scenic-only and responds to time and weather',async(t)=>{
  const [win,balc,sillPot,plantU,plantL,bigPlant]=Array.from({length:6},()=>new T.Group())
  const winSky=new T.Mesh(new T.PlaneGeometry(.94,1),new T.MeshBasicMaterial())
  const balcSky=new T.Mesh(new T.PlaneGeometry(2.32,2.03),new T.MeshBasicMaterial())
  win.add(winSky);balc.add(balcSky)
  const server=await createServer({configFile:false,cacheDir:'.vite-city-plate-test',server:{middlewareMode:true,watch:null}})
  t.after(()=>server.close())
  const {createOutdoors}=await server.ssrLoadModule('/src/scene/outdoors.ts')
  const effect=createOutdoors({roomNodes:{win,balc,winSky,balcSky,sillPot,plantU,plantL,bigPlant}})
  const left=balc.getObjectByName('balcony_depth_layers'),right=win.getObjectByName('window_residential_depth_layers')
  const opts={reduced:true,rightOpen:true,balconyOpen:true,hidden:false}
  globalThis.HTMLCanvasElement=class {}
  function update(t,dayPhase,condition){effect.update(t,{dayPhase,condition},opts)}
  try {
    const total=[left,right].map(vista=>{
      assert(vista.userData.decoration && vista.userData.excludeFit)
      const batches=vista.children.filter(o=>o.isInstancedMesh)
      assert.equal(batches.length,4)
      if(vista===right)assert.equal(vista.children.length,4,'the approved window has no balcony-only nodes')
      else assert(vista.children.filter(o=>!o.isInstancedMesh).every(o=>o.userData.decoration&&o.userData.excludeFit),
        'additional balcony ground and source lot nodes remain non-interactive')
      const m=new T.Matrix4(), depth=new Set()
      const tris = batches.reduce((n,x)=>{
        assert(x.isInstancedMesh && !x.castShadow && !x.receiveShadow && x.boundingSphere.radius>0)
        for(let i=0;i<x.count;i++){x.getMatrixAt(i,m);depth.add(Math.round(m.elements[14]*1000))}
        return n+(x.geometry.index?.count ?? x.geometry.attributes.position.count)/3*x.count
      },0)
      assert(depth.size>=12,'city reads as layered geometry, not a flat backing')
      assert(tris<(vista===right?22000:45000),`base scenic batch budget: ${vista.name} has ${tris} triangles`)
      const foliage=vista.getObjectByName('tree_canopies')
      assert(foliage.material.map.isDataTexture)
      assert(foliage.material.alphaTest>.1)
      assert.equal(foliage.geometry.index.count,6,'leaf sprays replace solid crown spheres')
      return tris
    })
    assert.notEqual(total[0],total[1],'left and right are independently composed')
    assert.equal(left.getObjectByName('tree_canopies').material.map,right.getObjectByName('tree_canopies').material.map,'generated texture is shared')
    right.updateMatrixWorld(true)
    const localBounds=new T.Box3().setFromObject(right)
    assert(localBounds.min.z>winSky.position.z)
    const walls=right.getObjectByName('plaster_streets_and_facades')
    const lights=right.getObjectByName('lit_residential_windows')
    update(1000,'day','clear')
    const day=walls.material.color.clone().getHex()
    update(1100,'day','rain')
    assert.notEqual(walls.material.color.getHex(),day)
    assert(win.children.some(x=>x.isLineSegments && x.visible))
    update(1200,'night','clear')
    assert(walls.material.color.r+walls.material.color.g+walls.material.color.b<.45)
    assert(lights.material.color.r>walls.material.color.r)
    assert(!win.children.some(x=>x.isLineSegments && x.visible))
  } finally {effect.dispose();delete globalThis.HTMLCanvasElement}
  assert.equal(win.getObjectByName(right.name),undefined)
  assert.equal(balc.getObjectByName(left.name),undefined)
})
