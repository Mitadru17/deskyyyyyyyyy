export type LeaderboardEntry={
  id:string
  name:string
  comment:string
  wpm:number
  createdAt:string
}
export type LeaderboardScore=Pick<LeaderboardEntry,'name'|'comment'|'wpm'>
export type PublishedScore={entry:LeaderboardEntry;placed:boolean}

export const PSEUDONYM_LIMIT=32, COMMENT_LIMIT=180, LEADERBOARD_LIMIT=100
export const publicText=(value:string,max:number)=>Array.from(value).slice(0,max).join('')
const endpoint='/api/leaderboard'
function record(value:unknown):Record<string,unknown>|null{
  return value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null
}
function parse(value:unknown):LeaderboardEntry|null{
  const x=record(value)
  if(!x||typeof x.id!=='string'||typeof x.name!=='string'||!x.name.trim()
    ||typeof x.comment!=='string'||typeof x.wpm!=='number'||!Number.isFinite(x.wpm)||x.wpm<=0
    ||typeof x.createdAt!=='string'||!Number.isFinite(Date.parse(x.createdAt)))return null
  return {id:x.id,name:x.name,comment:x.comment,wpm:x.wpm,createdAt:x.createdAt}
}

export function rankLeaderboard(rows:LeaderboardEntry[]){
  return Array.from(new Map(rows.map(row=>[row.id,row])).values()).sort((a,b)=>
    b.wpm-a.wpm||Date.parse(a.createdAt)-Date.parse(b.createdAt)||a.id.localeCompare(b.id),
  )
}

async function readResponse(response:Response){
  const payload=record(await response.json().catch(()=>null))
  if(!response.ok){
    const error=payload?.error
    throw new Error(typeof error==='string'&&error.trim()?error:'Leaderboard is temporarily unavailable.')
  }
  if(!payload)throw new Error('Leaderboard returned an unreadable response.')
  return payload
}

export async function loadLeaderboard(signal?:AbortSignal){
  const response=await fetch(endpoint,{signal,cache:'no-store',headers:{Accept:'application/json'}})
  const payload=await readResponse(response)
  if(!Array.isArray(payload.entries))throw new Error('Leaderboard returned an unreadable response.')
  return rankLeaderboard(payload.entries.map(parse).filter((row):row is LeaderboardEntry=>!!row))
}

export async function publishScore({name,comment,wpm}:LeaderboardScore){
  name=name.trim().normalize('NFC');comment=comment.trim().normalize('NFC')
  if(!Number.isSafeInteger(wpm)||wpm<=0)throw new Error('Type first to record a score.')
  if(!name||Array.from(name).length>PSEUDONYM_LIMIT)throw new Error(`Use a pseudonym of 1–${PSEUDONYM_LIMIT} characters.`)
  if(Array.from(comment).length>COMMENT_LIMIT)throw new Error(`Keep the comment to ${COMMENT_LIMIT} characters or fewer.`)
  // Send only the explicit public fields, never the test input or key history.
  const response=await fetch(endpoint,{method:'POST',headers:{
    Accept:'application/json','Content-Type':'application/json',
  },body:JSON.stringify({name,comment,wpm})})
  const payload=await readResponse(response)
  const entry=parse(payload.entry)
  if(!entry)throw new Error('Leaderboard returned an unreadable score.')
  return {entry,placed:payload.placed!==false} satisfies PublishedScore
}
