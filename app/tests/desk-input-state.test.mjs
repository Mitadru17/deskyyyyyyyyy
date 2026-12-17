import {test} from 'node:test'
import assert from 'node:assert/strict'
import {boot,initial,power} from '../src/state/boot.ts'
import {mousePulse,pointerMouseAction,resetMouseMotion,sampleMouse} from '../src/scene/mouseInput.ts'

test('independent laptop and monitor bank controls do not restart the opening sequence',()=>{
  const base=initial()
  assert.equal(boot(base,{type:'TOGGLE_LAPTOP'}),base)
  assert.equal(boot(base,{type:'TOGGLE_BANK'}),base)
  const ready=boot(base,{type:'CORE_READY',completed:true})
  assert.deepEqual(power(ready),{room:true,laptop:true,monitor:true,upper_monitor:true,tablet:true})
  const bank=boot(ready,{type:'TOGGLE_BANK'})
  assert.deepEqual(power(bank),{room:true,laptop:true,monitor:false,upper_monitor:false,tablet:true})
  const tablet=boot(bank,{type:'TOGGLE_TABLET'})
  assert.equal(power(tablet).tablet,false)
  assert.equal(power(boot(tablet,{type:'TOGGLE_BANK'})).tablet,false)
  const both=boot(bank,{type:'TOGGLE_LAPTOP'})
  assert.equal(both.phase,'explore')
  assert.equal(both.removed.size,5)
  assert.equal(both.bank,3)
  assert.equal(power(both).laptop,false)
  assert.equal(power(boot(both,{type:'TOGGLE_BANK'})).monitor,true)
  assert.deepEqual(power(boot(boot(both,{type:'REPLAY_SETUP'}),{type:'SKIP_SETUP'})),power(ready))
})
test('mouse maps all five hardware buttons and the brief response decays',()=>{
  assert.deepEqual([0,1,2,3,4,5].map(pointerMouseAction),['left','middle','right','back','forward',null])
  sampleMouse('right')
  assert.ok(mousePulse(performance.now()+65).roll>0)
  sampleMouse('left')
  assert.ok(mousePulse(performance.now()+65).roll<0)
  assert.equal(mousePulse(performance.now()+200),null)
  resetMouseMotion()
  assert.equal(mousePulse(performance.now()),null)
})
