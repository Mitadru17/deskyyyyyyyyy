// Local review only. The source JPEG is never copied to public/ or requested from Vite.
import {readFile} from 'node:fs/promises'
import { chromium } from 'playwright-core'
const dir='../evidence/phase-2/blockout/v01/'
const info=JSON.parse(await readFile(dir+'measurements.json'))
const photo=(await readFile('../references/originals/IMG_3370.jpeg')).toString('base64')
const proxy=(await readFile('public/studio.png')).toString('base64')
// Reuse the hand trace of the visible boundaries in Phase 1, page 10.
const trace=await readFile('../evidence/phase-1/composition/v01/vectors/10-trace-1600x1000.svg','utf8')
const paths=[...trace.matchAll(/<path d="([^"]+)" fill="(#263b85|#4e5235)"/g)]
if(paths.length!==9) throw Error('Expected nine traced objects')
const [tl,tr,br,bl]=info.surfaces.monitor.projected
const [cx,cy]=[(tl[0]+br[0])/2,(tl[1]+br[1])/2]
const scale=(tr[0]-tl[0])/775
const outline=paths.map(([,d])=>'<path d="'+d+'" fill="none" stroke="#e6ff35" stroke-width="4" stroke-linejoin="round"/>').join('')
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1920,height:880}})
  await page.setContent(`<style>body{margin:0}</style><svg xmlns="http://www.w3.org/2000/svg" width="1920" height="880">
  <rect width="1920" height="880" fill="#15151a"/>
  <g fill="#f4f0e6" font-family="Consolas,monospace" font-weight="bold" font-size="22">
    <text x="42" y="54">MURY   /   DESK ARCHIVE</text><text x="1878" text-anchor="end" y="54">GATE 02    /    PROXY COMPARISON</text>
    <text x="42" y="151" font-family="Impact" font-size="76" font-weight="normal">THE ORIGINAL DESK</text>
    <text x="984" y="151" font-family="Impact" font-size="76" font-weight="normal">THE WIDER FRAME</text>
    <image x="42" y="195" width="894" height="503" href="data:image/jpeg;base64,${photo}"/>
    <g transform="translate(984 190) scale(0.6208333333)">
      <image width="1440" height="824" href="data:image/png;base64,${proxy}"/>
      <g transform="translate(${cx} ${cy}) scale(${scale}) translate(-1022 -289)">${outline}</g>
    </g>
    <text x="42" y="761">IMG_3370  /  SOURCE PHOTOGRAPH</text>
    <text x="984" y="761" fill="#e6ff35">LIME  /  SOURCE OUTLINES ALIGNED TO THE MAIN DISPLAY</text>
    <g font-family="Arial" font-weight="normal" font-size="23">
      <text x="42" y="814">The original pair fills the frame. The mouse and keyboard sit close to the camera.</text>
      <text x="984" y="814">Extra space above the desk holds the stack. The tablet shifts the keyboard right.</text>
    </g>
  </g></svg>`)
  await page.waitForFunction(()=>document.querySelectorAll('image').length===2)
  await page.waitForTimeout(250)
  await page.screenshot({path:dir+'comparison.png'})
}finally{await browser.close()}
