import {createHmac,randomUUID} from 'node:crypto'

const LIMIT=100, WINDOW=40_000, DAILY_LIMIT=300
const noStore={'Cache-Control':'no-store'}
const reply=(content,status=200,headers=noStore)=>Response.json(content,{status,headers})
const bad=(message,status=400,headers=noStore)=>reply({error:message},status,headers)
const day=now=>new Date(now).toISOString().slice(0,10)
const sanitise=s=>s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim()
const rank=(a,b)=>b.wpm-a.wpm||a.createdAt.localeCompare(b.createdAt)
async function body(request){
  const reader=request.body?.getReader()
  if(!reader)throw new Error('No JSON body')
  const decoder=new TextDecoder()
  let bytes=0,text=''
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    bytes+=value.byteLength
    if(bytes>2048){await reader.cancel();throw new Error('Large JSON body')}
    text+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(text+decoder.decode())
}
export function cleanEntry(data){
  if(!data||typeof data.name!=='string'||typeof (data.comment??'')!=='string'||
    !Number.isSafeInteger(data.wpm)||data.wpm<1)return null
  const name=sanitise(data.name),comment=sanitise(data.comment??'')
  if(!name||Array.from(name).length>32||Array.from(comment).length>180)return null
  return {name,comment,wpm:data.wpm}
}
export function makeLeaderboard({load,save,secret,now=Date.now,makeId=randomUUID}){
  return async request=>{
    if(request.method==='GET'){
      try{
        const latest=await load(false)
        return reply({entries:latest?.data.entries??[]},200,{
          'Cache-Control':'public, max-age=0, must-revalidate',
          'Vercel-CDN-Cache-Control':'public, s-maxage=15, stale-while-revalidate=30',
          'X-Content-Type-Options':'nosniff',
        })
      }catch{return bad('The leaderboard is temporarily unavailable.',503)}
    }
    if(request.method!=='POST')return bad('Method not allowed.',405,{...noStore,Allow:'GET, POST'})
    const ownOrigin=new URL(request.url).origin
    if(request.headers.get('origin')!==ownOrigin)return bad('Post from Desk Archive.',403)
    if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return bad('Send a JSON entry.',415)
    let clean
    try{clean=cleanEntry(await body(request))}catch{return bad('Could not read the submission.')}
    if(!clean)return bad('Add a name of 1–32 characters, an optional short comment, and a positive WPM.')
    if(!secret)return bad('The leaderboard is temporarily unavailable.',503)
    const stamp=now(),today=day(stamp)
    // Vercel supplies this header. The raw address is never written to storage.
    const ip=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||'unknown'
    const actor=createHmac('sha256',secret).update(today+'\n'+ip).digest('hex').slice(0,28)
    const entry={id:makeId(),...clean,createdAt:new Date(stamp).toISOString()}
    for(let tries=0;tries<5;tries++){
      try{
        const current=await load(true)
        const board=current?.data??{entries:[],recent:{},day:today,count:0}
        const recent=Object.fromEntries(Object.entries(board.recent).filter(([,t])=>t>stamp-WINDOW))
        const count=board.day===today?board.count:0
        if(recent[actor])return bad('Give it a few seconds before posting again.',429,{...noStore,'Retry-After':'40'})
        if(count>=DAILY_LIMIT)return bad('The board is taking a breather. Try again tomorrow.',429)
        // Only the top entries are retained. There is no gameplay ceiling.
        const entries=[...board.entries,entry].sort(rank).slice(0,LIMIT)
        const placed=entries.some(e=>e.id===entry.id)
        if(!await save({entries,recent:{...recent,[actor]:stamp},day:today,count:count+1},current?.etag))continue
        return reply({entry,placed},201)
      }catch{return bad('Could not save this run. Try again.',503)}
    }
    return bad('The board is busy. Try again in a moment.',503)
  }
}
