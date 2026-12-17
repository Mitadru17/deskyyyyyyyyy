import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {Box3,Group,Vector3} from 'three'
import {createServer} from 'vite'

test('rain tree has physically branching canopy and a fixed outdoor draw budget',async()=>{
  const server=await createServer({configFile:false,cacheDir:'.vite-rain-tree',server:{middlewareMode:true,watch:null}})
  try{
    const {addBalconyRaintree}=await server.ssrLoadModule('/src/scene/balconyRaintree.ts')
    const holder=new Group()
    const tree=addBalconyRaintree(holder)
    try{
      assert.equal(holder.children.length,1)
      assert.equal(tree.root.children.length,3)
      assert.ok(tree.root.userData.excludeFit)
      assert.ok(tree.root.position.z>=-.76&&tree.root.position.z<=-.71)
      const tris=tree.root.children.map(o=>o.geometry.index.count/3)
      assert.ok(tris[0]>9000&&tris[1]>30000&&tris[2]>1200)
      assert.ok(tris.reduce((a,b)=>a+b,0)<56000,)
      const bounds=new Box3().setFromObject(tree.root)
      const size=bounds.getSize(new Vector3())
      assert.ok(size.x>size.y*1.44,`expected umbrella growth, got ${size.toArray()}`)
      assert.ok(Math.abs(bounds.min.y+1.86)<.09,'root should enter grade rather than float')
      assert.ok(tree.setLight('day'))
      assert.equal(tree.setLight('day'),false)
      assert.ok(tree.update(1000,false))
      assert.ok(tree.update(1100,true),'one frame required to reset breeze')
      assert.equal(tree.update(1200,true),false)
      holder.visible=false
      assert.equal(tree.update(1300,false),false)
      const color=tree.root.children[1].material.color.getHex()
      assert.ok(tree.setLight('night'))
      assert.notEqual(tree.root.children[1].material.color.getHex(),color)
      const tex=await Promise.all(['raintree-textured-bark.jpg','raintree-deep-compound.webp'].map(name=>readFile(new URL('../public/scene-art/'+name,import.meta.url))))
      assert.ok(tex[0].byteLength+tex[1].byteLength<112000,'texture payload scope')
      assert.equal(tex[0].readUInt16BE(0),0xffd8)
      assert.equal(tex[1].toString('ascii',8,12),'WEBP')
    }finally{
      tree.dispose()
      assert.equal(holder.children.length,0)
    }
  }finally{await server.close()}
})
