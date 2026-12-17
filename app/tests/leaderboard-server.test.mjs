import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cleanEntry,makeLeaderboard} from '../server/leaderboard.mjs'

const origin='https://desk.example'
const request=(data,ip='192.0.2.1',other=origin)=>new Request(origin+'/api/leaderboard',{
  method:'POST',headers:{origin:other,'content-type':'application/json','x-vercel-forwarded-for':ip},
  body:JSON.stringify(data),
})
const listing=()=>new Request(origin+'/api/leaderboard')
test('shared leaderboard merges simultaneous clients, keeps arbitrary score, and does not expose typing or identity metadata',async()=>{
  let record,version=0,clock=Date.parse('2026-12-17T16:30:00Z')
  const opts={
    secret:'test-only',now:()=>clock,
    load:async()=>structuredClone(record),
    save:async(data,etag)=>{
      if(etag!==record?.etag)return false
      record={data,etag:String(++version)}
      return true
    },
  }
  const f=makeLeaderboard(opts)
  const results=await Promise.all([
    f(request({name:' Random ',comment:'<b>plain text</b>',wpm:1234567890,keystrokes:'do not keep'})),
    f(request({name:'Keycap 2',comment:'hi',wpm:84},'192.0.2.2')),
  ])
  assert.deepEqual(results.map(r=>r.status),[201,201])
  const g=makeLeaderboard(opts)
  const {entries}=await (await g(listing())).json()
  assert.deepEqual(entries.map(x=>x.wpm),[1234567890,84])
  assert.equal(entries[0].comment,'<b>plain text</b>')
  assert.equal(entries[0].name,'Random')
  assert(!JSON.stringify(record).includes('192.0.2.'))
  assert(!JSON.stringify(record).includes('do not keep'))
  assert.equal((await g(request({name:'Second',wpm:20}))).status,429)
  clock+=41_000
  assert.equal((await g(request({name:'Second',wpm:20}))).status,201)
})
test('rejects invalid input and cross-site posts without writing',async()=>{
  let writes=0
  const f=makeLeaderboard({secret:'test',load:async()=>undefined,save:async()=>{writes++;return true}})
  assert.equal((await f(request({name:'N',wpm:22},'192.0.2.1','https://elsewhere.example'))).status,403)
  assert.equal((await f(request({name:'N',wpm:0}))).status,400)
  assert.equal((await f(request({name:'N',wpm:20,comment:'a'.repeat(2100)}))).status,400)
  assert.equal(writes,0)
  assert.equal(cleanEntry({name:' Mit\u202eadru ',wpm:100}).name,'Mit adru')
  assert.equal(cleanEntry({name:'N',wpm:'900'}),null)
})
