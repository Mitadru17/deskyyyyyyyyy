import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bindKeyboardCaps,grossWpm,tapKey,releaseKeys} from '../src/scene/keyboardCaps.ts'

test('the real wireless GLB maps 68 physical keycaps; one motion depresses only the pressed cap',async()=>{
  const self=globalThis.self,bitmap=globalThis.createImageBitmap
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
  try{
    const raw=await readFile(new URL('../public/models/objects/keyboard.glb',import.meta.url))
    const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
    const caps=scene.getObjectByName('keycaps_68'), actual=bindKeyboardCaps(scene)
    assert.equal(actual.keys.size,68)
    const all=caps.children.filter(o=>o.isMesh).map(o=>o.geometry.attributes.position)
    assert.equal(all.length,4)
    const origins=all.map(a=>new Float32Array(a.array))
    const changes=()=>all.flatMap((a,j)=>Array.from({length:a.count},(_,i)=>i).filter(i=>a.getY(i)!==origins[j][i*3+1]).map(i=>[a.getX(i),a.getZ(i)]))
    tapKey('KeyA',20);actual.update(45,false)
    const hits=changes()
    assert(hits.length>=10&&hits.length<80)
    assert(hits.every(([x,z])=>x<-.137&&x>-.165&&Math.abs(z)<.014))
    actual.update(260,false)
    assert.equal(changes().length,0)
    tapKey('Space',300);actual.update(325,true)
    assert(changes().every(([,z])=>z>.04&&z<.068))
    actual.reset()
    assert.equal(changes().length,0)
    assert.equal(grossWpm(200,60000),40)
  }finally{
    releaseKeys();globalThis.self=self;globalThis.createImageBitmap=bitmap
  }
})
