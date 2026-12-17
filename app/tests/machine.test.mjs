import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,boot,power,remaining,threshold,papers,masks,stroke,timeline,wipe,total} from '../src/state/boot.ts'

const step=(s,type,data={})=>boot(s,{type,...data})
const finish=s=>step(s,timeline(s)[0],{token:s.token})
const ready=step(initial(),'CORE_READY',{completed:false})
const blink=finish(ready)
const rising=finish(blink)
const preLight=finish(rising)
const standing=step(preLight,'ROOM_ON')
const seating=step(standing,'SEAT_DOWN')
const room=finish(seating)
const clear=papers.reduce((s,id)=>step(s,'REMOVE_TRASH',{id}),room)
const clean=masks.reduce((s,id)=>boot(s,wipe(id)),clear)
const starting=step(clean,'LAPTOP_ON')
const bank=step(finish(starting),'BANK_ON')

test('Ordered switches and boot timers. No early power, repeated events or stale callbacks',()=>{
  const states=[initial(),ready,blink,rising,preLight,standing,seating,room,clean,starting,finish(starting),bank,finish(bank),finish(finish(bank)),finish(finish(finish(bank)))]
  assert.deepEqual(states.map(s=>s.phase),['loading','blackout','blink','rising','room_ready','seat_ready','seating','cleaning','laptop_ready','laptop_booting','monitors_ready','monitors_booting','monitors_booting','monitors_booting','explore'])
  assert.deepEqual(states.map(s=>s.bank),[0,0,0,0,0,0,0,0,0,0,0,1,2,3,3])
  for(const [i,s] of states.entries()){
    assert.equal(power(s).room,i>=5)
    assert.equal(power(s).laptop,i>=9)
    assert.equal(power(s).monitor,i>=11)
    assert.equal(power(s).upper_monitor,i>=12)
    assert.equal(power(s).tablet,i>=13)
    for(const [name,valid] of Object.entries({SEAT_DOWN:5,ROOM_ON:4,LAPTOP_ON:8,BANK_ON:10,REPLAY_SETUP:14,SKIP_SETUP:0})){
      if(name==='SKIP_SETUP'?i===0||i===14:i!==valid)assert.equal(step(s,name),s)
    }
    for(const type of ['BLACKOUT_DONE','INTRO_DONE','WAKE_DONE','SEAT_DONE','LAPTOP_BOOT_DONE','UPPER_ON','TABLET_ON','BANK_BOOT_DONE','STAMP_DONE']){
      assert.equal(step(s,type,{token:s.token-1}),s)
      if(type!==timeline(s)?.[0])assert.equal(step(s,type,{token:s.token}),s)
    }
    if(i!==7){
      assert.equal(boot(s,wipe(masks[0])),s)
      assert.equal(step(s,'REMOVE_TRASH',{id:papers[0]}),s)
    }
    assert.equal(step(s,'CLEAN_COMPLETE'),s)
    assert.equal(step(s,'RGB_ON'),s)
  }
})
test('Unique coverage, protected objects, malformed cells and independent 65% threshold',()=>{
  assert.equal(threshold,188)
  for(const id of ['monster_can','watch','switch_laptop','trash_06','__proto__']){
    assert.equal(step(room,'REMOVE_TRASH',{id}),room)
    assert.equal(boot(room,wipe(id)),room)
  }
  assert.equal(step(clear,'REMOVE_TRASH',{id:papers[0]}),clear)
  const id=masks[2]
  assert.equal(step(clear,'WIPE_SURFACE',{id,cells:[-1,NaN,total,.1]}),clear)
  let s=boot(boot(clear,wipe(masks[0])),wipe(masks[1]))
  const cells=Array.from({length:threshold-1},(_,i)=>i)
  s=step(s,'WIPE_SURFACE',{id,cells})
  assert.deepEqual(remaining(s),{dust:1,trash:0})
  assert.equal(step(s,'WIPE_SURFACE',{id,cells}),s)
  assert.equal(step(s,'LAPTOP_ON'),s)
  assert.equal(step(s,'WIPE_SURFACE',{id,cells:[threshold-1]}).phase,'laptop_ready')
  const reverse=masks.reduce((s,id)=>boot(s,wipe(id)),room)
  assert.equal(reverse.phase,'cleaning')
  assert.equal(papers.reduce((s,id)=>step(s,'REMOVE_TRASH',{id}),reverse).phase,'laptop_ready')
  for(const touch of [true,false]){
    const pass=y=>stroke({x:.04,y},{x:.96,y},touch)
    assert(pass(.25).length<threshold)
    assert(new Set([...pass(.25),...pass(.75)]).size>=threshold)
  }
})
test('Atomic skip from every active stage, replay isolation and completed resume',()=>{
  for(const s of [ready,blink,rising,preLight,standing,seating,room,clear,clean,starting,finish(starting),bank,finish(bank),finish(finish(bank))]){
    const skipped=step(s,'SKIP_SETUP')
    assert.equal(skipped.phase,'explore')
    assert(Object.values(power(skipped)).every(Boolean))
    assert.deepEqual(remaining(skipped),{trash:0,dust:0})
    const replay=step(skipped,'REPLAY_SETUP')
    assert.equal(replay.phase,'blackout')
    assert.deepEqual(remaining(replay),{trash:papers.length,dust:3})
    assert(!Object.values(power(replay)).some(Boolean))
    assert.equal(step(replay,'BLACKOUT_DONE',{token:ready.token}),replay)
  }
  const returning=step(initial(),'CORE_READY',{completed:true})
  assert.equal(returning.phase,'explore')
  assert.equal(returning.stamp,false)
})
