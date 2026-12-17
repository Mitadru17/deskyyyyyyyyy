import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createServer } from 'vite'

test('outdoor vistas are separate depth layers and remain compatible with rain', async(t) => {
  const win = new T.Group(), balc = new T.Group()
  const winSky = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
  const balcSky = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
  const [sillPot, plantU, plantL, bigPlant] = Array.from({ length: 4 }, () => new T.Group())
  const server=await createServer({configFile:false,cacheDir:'.vite-city-depth-test',server:{middlewareMode:true,watch:null}})
  t.after(()=>server.close())
  const {createOutdoors}=await server.ssrLoadModule('/src/scene/outdoors.ts')
  const effect = createOutdoors({ roomNodes: { win, balc, winSky, balcSky, sillPot, plantU, plantL, bigPlant } })
  globalThis.HTMLCanvasElement = class {}
  try {
    effect.update(1000, { dayPhase: 'night', condition: 'rain' }, { reduced: true, rightOpen: true, balconyOpen: true, hidden: false })
    for (const group of [win, balc]) {
      const vista = group.children.find(n => n.name.endsWith('depth_layers'))
      const batches=vista.children.filter(n=>n.isInstancedMesh)
      assert.equal(batches.length,4)
      assert(batches.every(n=>n.count>1&&n.boundingSphere.radius>0))
      if(group===win)assert.equal(vista.children.length,4)
      else assert(!vista.getObjectByName('balcony_sourced_modular_buildings').visible,'sourced city stays hidden in the room')
      assert(group.children.some(n => n.isLineSegments && n.visible))
    }
    assert.notEqual(win.children[0].name, balc.children[0].name)
  } finally {
    effect.dispose()
    delete globalThis.HTMLCanvasElement
  }
  assert(!win.getObjectByName('window_residential_depth_layers'))
  assert(!balc.getObjectByName('balcony_depth_layers'))
})
