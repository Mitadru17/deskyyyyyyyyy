import {BlobError,BlobPreconditionFailedError,get,put} from '@vercel/blob'
import {makeLeaderboard} from '../server/leaderboard.mjs'

const key=process.env.VERCEL_ENV==='production'?'wpm/leaderboard.json':'wpm/preview-leaderboard.json'
async function load(fresh){
  const data=await get(key,{access:'private',useCache:!fresh})
  if(!data)return null
  if(!data.stream)throw new Error('Missing leaderboard content')
  return {data:await new Response(data.stream).json(),etag:data.blob.etag}
}
async function save(board,etag){
  try{
    await put(key,JSON.stringify(board),{
      access:'private',addRandomSuffix:false,contentType:'application/json',
      cacheControlMaxAge:60,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),
    })
    return true
  }catch(e){
    if(e instanceof BlobPreconditionFailedError||(!etag&&e instanceof BlobError&&/already exists/i.test(e.message)))return false
    throw e
  }
}
export default {fetch:makeLeaderboard({load,save,secret:process.env.LEADERBOARD_RATE_SECRET})}
