import assert from 'node:assert/strict'
import { sqlite, calls } from 'sdk'
import { lookup, parseRequest } from './tgcloud/lib/lastfm.js'
import { musicCard } from './tgcloud/lib/card.js'
import message from './tgcloud/handlers/message.js'
import inline from './tgcloud/handlers/inline_query.js'
const test = async (name, fn) => { await fn(); console.log('PASS ' + name) }
const input = { username: 'alice', query: '' }
const msg = text => ({ chat: { id: 1, type: 'private' }, from: { id: 1 }, text })
const q = query => ({ id: '1', query, offset: '', from: { id: 1 } })
const reset = () => sqlite.exec('DELETE FROM lastfm_limits')
const next = () => sqlite.prepare('SELECT next_at FROM lastfm_limits WHERE id = 1').get()?.next_at
const recent = user => ({ recenttracks: { '@attr': { user }, track: [{ name: 'Song', artist: { '#text': 'Artist' }, '@attr': { nowplaying: 'true' }, image: [{ '#text': 'https://example.com/cover.jpg' }] }] } })
const details = count => ({ track: { name: 'Song', artist: { name: 'Artist' }, playcount: '999', userplaycount: count, toptags: { tag: [{ name: 'Pop Rock' }] } } })
const response = (url, data, status = 200, headers = {}) => ({ url, status, ok: status >= 200 && status < 300, headers: new Headers(headers), text: async () => JSON.stringify(data) })
let count = 0
const normal = async (url, opts) => {
  count++
  const u = new URL(url)
  assert.equal(u.origin + u.pathname, 'https://ws.audioscrobbler.com/2.0/')
  assert.equal(opts.redirect, 'error')
  assert.match(opts.headers['User-Agent'], /ThMusicCard/)
  assert.equal(u.searchParams.get('api_key'), '0'.repeat(32))
  assert.equal(u.searchParams.get('format'), 'json')
  const method = u.searchParams.get('method')
  if (method === 'user.getRecentTracks') { assert.equal(u.searchParams.get('user'), 'alice'); return response(url, recent('alice')) }
  assert.equal(method, 'track.getInfo'); assert.equal(u.searchParams.get('username'), 'alice')
  return response(url, details('42'))
}
if (process.argv[2] === 'disabled') {
  await test('unconfigured or unapproved service makes no HTTP call or DB reservation', async () => {
    globalThis.mockFetch = async () => { count++; throw Error('unexpected') }
    await assert.rejects(() => lookup(input), /autorizado/); assert.equal(count, 0); assert.equal(next(), undefined)
    await message(msg('/lastfm alice aceito')); assert.match(calls.at(-1).text, /autorizado/)
  })
} else {
  globalThis.mockFetch = normal
  await test('explicit per-query consent required', async () => {
    assert.equal(parseRequest('alice'), null); assert.deepEqual(parseRequest('alice aceito song'), { username: 'alice', query: 'song' })
    const n = count; await inline(q('alice')); assert.equal(count, n); assert.equal(calls.at(-1).results.length, 0)
  })
  await test('private shortcut does not persist any profile or call Last.fm', async () => {
    const n = count; await message(msg('/lastfm alice aceito')); assert.equal(count, n)
    assert.equal(calls.at(-1).reply_markup.inline_keyboard[0][0].switch_inline_query, 'alice aceito')
    assert.equal(sqlite.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='lastfm_profiles'").get().n, 0)
  })
  await test('official API card, personal count, attribution and no cover', async () => {
    reset(); const n = count; await inline(q('alice aceito')); const a = calls.at(-1)
    assert.equal(count - n, 2); assert.equal(a.cache_time, 0); assert.equal(a.is_personal, true); assert.equal(a.results.length, 1)
    const result = a.results[0]; assert.equal(result.type, 'article'); assert.match(result.input_message_content.message_text, /Song ∙ 42 ♫\nArtist\n#pop_rock/)
    assert.match(result.input_message_content.message_text, /last\.fm\/user\/alice/); assert.match(result.input_message_content.message_text, /last\.fm\/api\/tos/)
    assert.equal(result.reply_markup.inline_keyboard[0][0].url, 'https://www.last.fm/music/Artist/_/Song')
  })
  await test('concurrent queries reserve only one DB slot', async () => {
    reset(); const n = count; const r = await Promise.allSettled(Array.from({ length: 10 }, () => lookup(input)))
    assert.equal(r.filter(x => x.status === 'fulfilled').length, 1); assert.equal(count - n, 2)
  })
  await test('HTTP rate limit blocks additional calls and respects retry delay', async () => {
    reset(); let n = 0; globalThis.mockFetch = async url => { n++; return response(url, {}, 429, { 'Retry-After': '120' }) }
    await assert.rejects(() => lookup(input), /Limite/); assert.ok(next() >= Date.now() + 119000)
    await assert.rejects(() => lookup(input), /ocupado/); assert.equal(n, 1)
  })
  await test('suspended API key blocks requests for 24 hours without retry', async () => {
    reset(); globalThis.mockFetch = async url => response(url, { error: 26 })
    await assert.rejects(() => lookup(input), /recusada/); assert.ok(next() >= Date.now() + 86399000)
  })
  await test('profile mismatch prevents metadata request', async () => {
    reset(); let n = 0; globalThis.mockFetch = async url => { n++; return response(url, recent('bob')) }
    await assert.rejects(() => lookup(input), /não confirmado/); assert.equal(n, 1)
  })
  await test('unrelated track metadata rejected', async () => {
    reset(); globalThis.mockFetch = async url => response(url, url.includes('user.getRecentTracks') ? recent('alice') : { track: { name: 'Other', artist: { name: 'Artist' } } })
    await assert.rejects(() => lookup(input), /não confirmados/)
  })
  await test('missing personal count does not use global total', async () => {
    reset(); globalThis.mockFetch = async url => response(url, url.includes('user.getRecentTracks') ? recent('alice') : details(undefined))
    const c = await musicCard(input); assert.doesNotMatch(c.text, /999|♫/)
  })
  await test('unexpected response origin rejected', async () => {
    reset(); globalThis.mockFetch = async () => response('https://example.com/', recent('alice'))
    await assert.rejects(() => lookup(input), /Origem/)
  })
  await test('legacy deletion affects only requesting user', async () => {
    sqlite.exec("CREATE TABLE lastfm_profiles (telegram_id INTEGER PRIMARY KEY, username TEXT); INSERT INTO lastfm_profiles VALUES (1,'alice'), (2,'bob')")
    await message(msg('/desvincular')); assert.deepEqual(sqlite.prepare('SELECT telegram_id FROM lastfm_profiles').all().map(x => x.telegram_id), [2])
  })
}
