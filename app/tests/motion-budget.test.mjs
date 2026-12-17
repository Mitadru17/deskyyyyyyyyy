import {test} from 'node:test'
import assert from 'node:assert/strict'
import {motionDpr,motionSampler} from '../src/scene/motionBudget.ts'

test('pixel budget drops only in camera motion and restores still detail',()=>{
  assert.equal(motionDpr(2,false,false),1.5)
  assert.equal(motionDpr(3,true,false,true),1.25)
  assert.equal(motionDpr(2,false,true),1)
  assert.equal(motionDpr(1,false,true,true),.84)
  assert(Math.abs((1-(1/1.5)**2)-.55555)<.001)
})
test('adaptive tier ignores initial stalls and detects sustained pressure',()=>{
  const sample=motionSampler(0)
  assert.equal(sample(80),false)
  assert.equal(sample(100),false)
  assert.equal(sample(135),false)
  assert.equal(sample(151),false)
  assert.equal(sample(187),false)
  assert.equal(sample(223),true)
  assert.equal(sample(230),true)
})
