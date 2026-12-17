import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {addDrape} from '../src/scene/curtain.ts'

test('woven drape keeps sill clearance and returns to the same folds after a full cycle',()=>{
  const panel=new Group()
  const deform=addDrape(panel,.244,.82,5)
  assert(panel.children.every(node=>node.userData.excludeFit))
  const positions=panel.children[0].geometry.attributes.position
  deform(0)
  const closed=Array.from(positions.array)
  deform(.5)
  assert.notDeepEqual(Array.from(positions.array),closed)
  for(let step=0;step<=100;step++){
    deform(step/100)
    for(let i=0;i<positions.count;i++){
      assert(Number.isFinite(positions.getX(i)+positions.getY(i)+positions.getZ(i)))
      assert(.13+positions.getZ(i)>.10,'fabric entered the sill zone')
    }
  }
  deform(0)
  assert.deepEqual(Array.from(positions.array),closed)
})
