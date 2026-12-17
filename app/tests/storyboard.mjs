// Print a review sheet from actual browser screenshots. No production imports.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'

const dir='../evidence/phase-3/boot/v01/'
const selected=[
  ['03-dark','Room switch'],['04-dirty','Three papers, three screens'],
  ['05-partial','First laptop wipe'],['06-clean','Desk cleared'],
  ['08-legion','Laptop on'],['12-complete','Bank and tablet on']
]
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><title>MURY / Boot proof</title>
<style>
*{box-sizing:border-box}body{background:#f1efe9;color:#121218;font:700 16px Consolas,monospace;margin:0 auto;max-width:1440px;padding:2%}
h1{font:normal clamp(30px,4vw,64px)/1 Impact,sans-serif;margin:0;text-transform:uppercase}
h1 span{background:#ff408d;padding:0 .1em;display:inline-block;transform:rotate(-2deg)}
header{display:flex;align-items:end;justify-content:space-between;border-bottom:3px solid;padding-bottom:18px}
section{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:20px 0}
a{color:inherit;text-decoration:none}a:hover{color:#174cff}
img{width:100%;display:block;margin-bottom:10px}
b{background:#171721;color:#e6ff35;padding:3px 7px;margin-right:9px}
@media(max-width:720px){section{grid-template-columns:1fr}header{display:block}h1{margin-bottom:16px}}
</style>
<header><h1>Mury / <span>Boot sequence</span></h1><div>VOL. 01 &nbsp; / &nbsp; PHASE 03</div></header>
<section>${selected.map(([file,label],i)=>`<a href="screens/${file}.png"><img alt="${label}" src="screens/${file}.png"><b>0${i+1}</b>${label}</a>`).join('')}</section>
</html>`
await writeFile(dir+'storyboard.html',html)
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.goto(pathToFileURL(dir+'storyboard.html').href)
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await page.screenshot({path:dir+'storyboard.png',fullPage:true})
}finally{await browser.close()}
