import assert from 'node:assert/strict'
import {test} from 'node:test'
import {grossWpm} from '../src/scene/keyboardCaps.ts'
import {
  COMMENT_LIMIT,PSEUDONYM_LIMIT,loadLeaderboard,publishScore,rankLeaderboard,
} from '../src/ui/leaderboardClient.ts'

const row=(id,wpm,createdAt='2026-12-17T09:02:00Z')=>({id,name:'Night Shift',comment:'Hello.',wpm,createdAt})

test('scores are based on actual elapsed time after the warm-up, not a maximum WPM',()=>{
  assert.equal(grossWpm(1,800),0)
  assert.equal(grossWpm(200,60000),40)
  assert.equal(grossWpm(137,1096),1500)
  assert.equal(grossWpm(800,1),0)
})

test('ranked service uses positive scores without an arbitrary ceiling and filters malformed entries',async()=>{
  const old=globalThis.fetch
  try{
    const aged=row('older',210.25,'2026-12-16T09:02:00Z'),recent=row('recent',210.25)
    const highest=row('best',9375)
    globalThis.fetch=async(url,options)=>{
      assert.equal(url,'/api/leaderboard')
      assert.equal(options.cache,'no-store')
      return Response.json({entries:[recent,{...recent,id:'bad',wpm:0},highest,aged]})
    }
    assert.deepEqual(await loadLeaderboard(),[highest,aged,recent])
    assert.deepEqual(rankLeaderboard([aged,highest,aged,recent]).map(x=>x.id),['best','older','recent'])
  }finally{globalThis.fetch=old}
})

test('submit sends only the opted-in public fields and makes errors actionable',async()=>{
  const old=globalThis.fetch
  try{
    let calls=0
    globalThis.fetch=async(url,options)=>{
      calls++
      assert.equal(url,'/api/leaderboard')
      assert.equal(options.method,'POST')
      const body=JSON.parse(options.body)
      assert.deepEqual(body,{name:'Night Shift',comment:'Hello.',wpm:1876})
      return Response.json({entry:row('new',body.wpm)},{status:201})
    }
    await assert.rejects(publishScore({name:'Night Shift',comment:'Hello.',wpm:0}),/Type first/)
    await assert.rejects(publishScore({name:' '.repeat(2),comment:'Hello.',wpm:1}),/pseudonym/)
    await assert.rejects(publishScore({name:'Y'.repeat(PSEUDONYM_LIMIT+1),comment:'Hello.',wpm:1}),/pseudonym/)
    await assert.rejects(publishScore({name:'Z',comment:'?'.repeat(COMMENT_LIMIT+1),wpm:1}),/comment/)
    assert.equal(calls,0)
    assert.equal((await publishScore({name:' Night Shift ',comment:' Hello. ',wpm:1876,typingText:'not sent'})).entry.wpm,1876)
    assert.equal(calls,1)
    globalThis.fetch=async()=>Response.json({entry:row('other',1876),placed:false},{status:201})
    assert.equal((await publishScore({name:'Night Shift',comment:'Hello.',wpm:1876})).placed,false)
    globalThis.fetch=async()=>Response.json({error:'Try again in a minute.'},{status:429})
    await assert.rejects(loadLeaderboard(),/Try again in a minute/)
  }finally{globalThis.fetch=old}
})
