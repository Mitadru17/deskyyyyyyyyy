import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {ceilingAccentSample,attachCeilingAccent,CEILING_WASH,CEILING_RUN} from '../src/scene/ceilingAccent.ts'
import {restoreCeilingAccent,ceilingDefault} from '../src/state/ceilingAccent.ts'

test('static, breathing and RGB ceiling patterns use the requested brightness and honor reduced motion',()=>{
  const cfg={mode:'rgb',color:'#32c4d0',brightness:.8}
  assert.deepEqual(restoreCeilingAccent(cfg),cfg)
  assert.deepEqual(restoreCeilingAccent({mode:'unsafe',color:'invalid',brightness:NaN}),ceilingDefault)
  assert.equal(restoreCeilingAccent({...cfg,brightness:15}).brightness,1)
  assert.equal(ceilingAccentSample({...cfg,mode:'off'},900,2,false).gain,0)
  assert.notEqual(ceilingAccentSample(cfg,100,2,false).hue,ceilingAccentSample(cfg,200,2,false).hue)
  assert.equal(ceilingAccentSample(cfg,100,2,true).hue,ceilingAccentSample(cfg,200,2,true).hue)
  assert.notEqual(ceilingAccentSample({...cfg,mode:'breathe'},300,0,false).gain,ceilingAccentSample({...cfg,mode:'breathe'},700,0,false).gain)
  assert.equal(ceilingAccentSample({...cfg,mode:'breathe'},700,0,true).gain,.8)
  const root=new T.Group(),wallMat=new T.MeshStandardMaterial()
  wallMat.userData[CEILING_WASH]=true
  const wall=new T.Mesh(new T.BoxGeometry(),wallMat)
  const before=wallMat.onBeforeCompile
  root.add(wall)
  const js=attachCeilingAccent(root),parts=root.children[1]
  assert.equal(parts.children.length,1,'single opal diffuser draw; plaster itself receives bounce')
  assert(parts.children[0].geometry.isBufferGeometry&&!parts.children[0].castShadow)
  assert(!root.getObjectsByProperty('isLight',true).length,'never adds a realtime light')
  const shader={vertexShader:'#include <worldpos_vertex>',fragmentShader:`#include <common>
#include <emissivemap_fragment>`,uniforms:{}}
  wallMat.onBeforeCompile(shader,{})
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\+=roomPerimeterWash/)
  assert.match(shader.vertexShader,/modelMatrix\*vec4\(transformed/)
  assert.equal(CEILING_RUN.y,2.087)
  assert.equal(js.update(cfg,100,false,false,true),false)
  assert(!parts.visible)
  assert(js.update(cfg,800,false,true,true))
  assert(parts.visible)
  assert.equal(shader.uniforms.roomLedGain.value,.8)
  assert.equal(shader.uniforms.roomLedRainbow.value,1)
  assert.equal(js.update(cfg,900,true,true,true),false)
  js.dispose()
  assert.equal(root.children.length,1)
  assert.equal(wallMat.onBeforeCompile,before)
})
