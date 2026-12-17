import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DESKTOPS,desktopStore} from '../src/state/desktops.ts'
import {drawLaptopIcon,laptopIconPaths} from '../src/apps/laptopIcons.ts'

test('each laptop shortcut has its own geometric artwork without changing its app action',()=>{
  const local=DESKTOPS.laptop.icons.map(icon=>[icon,laptopIconPaths(icon.id)])
  assert.deepEqual(local.map(([icon])=>icon.id),[
    'about','contact','links','general','resume','unfinished_ideas','one_more_revision',
  ])
  assert(local.every(([,paths])=>paths?.length===2))
  assert.equal(new Set(local.map(([,paths])=>paths.join(';'))).size,7)
  assert.equal(laptopIconPaths('not-a-real-app'),undefined)
  assert.equal(laptopIconPaths('__proto__'),undefined)
  for(const [icon] of local){
    desktopStore.closeApp('laptop')
    desktopStore.openApp('laptop',icon.id)
    const {openAppId,easterNote}=desktopStore.getSnapshot().laptop
    assert.equal(openAppId,icon.kind==='app'?icon.id:null)
    assert.equal(easterNote,icon.kind==='easter_egg'?icon.note:null)
  }
  desktopStore.closeApp('laptop')
})

test('the laptop canvas uses the exact same vector paths as the desktop',()=>{
  const previous=globalThis.Path2D
  globalThis.Path2D=class{constructor(d){this.d=d}}
  try{
    const calls=[]
    const ctx={save:()=>calls.push('save'),restore:()=>calls.push('restore'),
      translate:(...v)=>calls.push(v),scale:(...v)=>calls.push(v),stroke:p=>calls.push(p.d)}
    const paths=laptopIconPaths('contact')
    assert(drawLaptopIcon(ctx,paths,3,4,48))
    assert.deepEqual(calls,['save',[3,4],[2,2],...paths,'restore'])
  }finally{globalThis.Path2D=previous}
})


test('all display launchers have distinct shared vector marks instead of placeholder abbreviations',()=>{
  const icons=Object.values(DESKTOPS).flatMap(display=>display.icons)
  const marks=icons.map(icon=>laptopIconPaths(icon.id))
  assert(marks.every(mark=>mark?.length>=1))
  assert.equal(new Set(marks.map(mark=>mark.join(';'))).size,icons.length)
})
