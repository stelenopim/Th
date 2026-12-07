import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {albumCover} from './tgcloud/lib/artwork.js'
import {musicCard,inlineResults} from './tgcloud/lib/card.js'
import {parseHTML} from './tgcloud/lib/html.js'
import {personalScrobbles} from './tgcloud/lib/lastfm.js'
const art='https://lastfm.freetls.fastly.net/i/u/300x300/0123456789abcdef0123456789abcdef.jpg'
const src=art.replace('/300x300/','/')
const track={image:art,path:'/music/Artist/_/Song'}
const details=Promise.resolve({tags:[]})
const valid=readFileSync('valid.jpg'), wide=readFileSync('wide.jpg'), bigger=readFileSync('bigger.jpg')
const jpeg=(b)=>new Response(b,{headers:{'content-type':'image/jpeg'}})
const nope=()=>new Response('',{status:404})
const result=async(name,fn)=>{await fn(); console.log('PASS '+name)}
await result('original JPEG actual 512×384 dimensions',async()=>{globalThis.mockFetch=async u=>u===src?jpeg(valid):nope();assert.deepEqual(await albumCover(track,details),{url:src,width:512,height:384,original:true})})
await result('fake JPEG MIME rejected',async()=>{globalThis.mockFetch=async()=>jpeg(new Uint8Array([1,2,3,4]));assert.equal(await albumCover(track,details),null)})
await result('JPEG truncated before scan rejected',async()=>{const truncated=Buffer.concat([valid.subarray(0,valid.indexOf(Buffer.from([255,218]))),Buffer.from([255,217])]);globalThis.mockFetch=async()=>jpeg(truncated);assert.equal(await albumCover(track,details),null)})
await result('extreme aspect rejected',async()=>{globalThis.mockFetch=async()=>jpeg(wide);assert.equal(await albumCover(track,details),null)})
await result('oversize rejected despite no length header',async()=>{globalThis.mockFetch=async()=>jpeg(new Uint8Array(5000001));assert.equal(await albumCover(track,details),null)})
await result('converted artwork measured from its own bytes',async()=>{globalThis.mockFetch=async u=>u.startsWith('https://wsrv.nl')?jpeg(bigger):nope();const c=await albumCover(track,details);assert.equal(c.width,900);assert.equal(c.height,900);assert.equal(c.original,false)})
const html='<section id="recent-tracks-section"><tr class="chartlist-row"><td class="chartlist-name"><a href="/music/Artist/_/Song">Song</a></td><td class="chartlist-artist"><a>Artist</a></td></tr></section>'
const doc=parseHTML(html)
const response=(u,html)=>({ok:true,url:u,text:async()=>html})
const count='<div class="library-header"><div class="metadata-item"><div class="metadata-title">Scrobbles</div><div class="metadata-display">42</div></div></div>'
globalThis.mockFetch=async u=>response(u,u.includes('/library/')?count:u.endsWith('/user/user')?html:'<html></html>')
for(const snapshot of ['{','null','{"card":{"text":"wrong"}}']) await result('malformed/obsolete cache recomputed '+snapshot,async()=>{const c=await musicCard({username:'user',telegramId:1,checkedAt:Date.now(),snapshot});assert.equal(c.text,'Song ∙ 42 ♫\nArtist');assert.equal(inlineResults(c,'id').length,1)})
await result('cache write failure does not lose result',async()=>{globalThis.failWrite=true;try{const c=await musicCard({username:'user',telegramId:1,checkedAt:0},'',doc);assert.equal(c.count,42)}finally{globalThis.failWrite=false}})
await result('unrelated aggregate count not accepted',async()=>{globalThis.mockFetch=async u=>response(u,'<main><div class="metadata-item"><div class="metadata-title">Scrobbles</div><div class="metadata-display">999</div></div></main>');assert.equal(await personalScrobbles('user',track),null)})

await result('fresh valid cache reused without fetching',async()=>{
  const now=Date.now(); const card={text:'cached song',name:'cached',live:false,count:null,cover:null};const snapshot=JSON.stringify({version:2,username:'user',card,media:{tags:[],cover:null},mediaKey:'key',mediaAt:now});globalThis.mockFetch=async()=>{throw Error('network must not be reached')};assert.deepEqual(await musicCard({username:'user',telegramId:1,checkedAt:now,snapshot}),card)
})
await result('profile HTTP failure propagates instead of fabricated card',async()=>{globalThis.mockFetch=async()=>new Response('',{status:503});await assert.rejects(()=>musicCard({username:'user',telegramId:1,checkedAt:0}),/indisponível/)})
