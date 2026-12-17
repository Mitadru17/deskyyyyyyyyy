import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createShadowRefresh} from '../src/scene/shadowRefresh.ts'

test('dark wake queues shadow work and the first lit frame repays it once',()=>{
  const shadow=createShadowRefresh()
  for(let i=0;i<140;i++){
    if(i%35===0)shadow.request()
    assert.equal(shadow.take(false),false)
  }
  assert.equal(shadow.take(true),true,'new key light draws the requested depth map')
  for(let i=0;i<120;i++)assert.equal(shadow.take(true),false,'a camera or material fade does not change depth')
  assert.equal(shadow.take(true,true),true,'a caster movement refreshes immediately in light')
  assert.equal(shadow.take(true),false)
  assert.equal(shadow.take(false,true),false,'dark geometric edits remain pending')
  assert.equal(shadow.take(true),true,'the next lit frame includes all queued edits')
  assert.equal(shadow.take(true),false)
})
