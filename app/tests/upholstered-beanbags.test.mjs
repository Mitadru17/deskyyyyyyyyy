import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noOp})

test('both beanbags have an ergonomic seat well, a raised back and an unchanged drag footprint',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-upholstered-beanbags-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const desk=createScene()
    desk.root.updateMatrixWorld(true)
    for(const [id,width,height,depth] of [
      ['slouched_olive_bean_bag',.6516,.39,.5615],
      ['upright_russet_bean_bag',.5863,.54,.6173],
    ]){
      const bag=desk.root.getObjectByName(id),shell=bag.getObjectByName('asymmetric weighted fabric shell')
      const bounds=new Box3().setFromObject(shell,true)
      const size=bounds.getSize(new Vector3()),base=bag.getWorldPosition(new Vector3())
      assert(Math.abs(size.x-width)<.001&&Math.abs(size.y-height)<.001&&Math.abs(size.z-depth)<.001,
        'original drag envelope kept for '+id)
      assert(Math.abs(bounds.min.y+.74)<.0007,'weighted base actually touches the floor')
      const heightAt=(x,z)=>{
        const ray=new Raycaster(base.clone().add(new Vector3(x,1,z)),new Vector3(0,-1,0))
        const hit=ray.intersectObject(shell)[0]
        assert(hit,'real fabric is hit from above in '+id)
        return hit.point.y-base.y
      }
      const back=heightAt(0,-.185),seat=heightAt(0,0),front=heightAt(0,.17)
      assert(back>seat+.095&&back>front+.10,'raised back shapes a distinct seat, not a balloon')
      assert(seat<height*.5,'deep, slouched center rather than a pointed top')
      assert(shell.material.map&&shell.material.bumpMap&&shell.material.roughness>.85,'woven, matte upholstery')
      assert(shell.geometry.index.count/3<4500,'close-up silhouette stays in a modest geometry budget')
      for(const trim of ['continuous upholstered base welt','fine stitch along seat panel','concealed rear zipper cloth welt','tucked flat zipper pull']){
        assert(bag.getObjectByName(trim),trim+' is modeled on the actual fabric')
      }
    }
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
