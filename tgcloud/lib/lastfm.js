import { db, fetch } from 'sdk'
import { config } from './config.js'

const endpoint = 'https://ws.audioscrobbler.com/2.0/'
export class LastfmError extends Error {}
export const parseRequest = value => {
  const match = /^([A-Za-z0-9_-]{1,64})\s+aceito(?:\s+([^\r\n]{1,128}))?$/.exec(value.trim())
  return match ? { username: match[1], query: match[2] || '' } : null
}
export function configured() {
  return config.publicUseApproved === true && /^[a-f0-9]{32}$/i.test(config.apiKey)
}
async function reserve() {
  if (!configured()) throw new LastfmError('Serviço ainda não autorizado ou configurado.')
  const now = Date.now(), until = now + 10000
  const r = await db.run('INSERT INTO lastfm_limits (id, next_at) VALUES (1, :until) ON CONFLICT(id) DO UPDATE SET next_at = excluded.next_at WHERE lastfm_limits.next_at <= :now', { ':until': until, ':now': now })
  if (r.rowsAffected !== 1) throw new LastfmError('Serviço ocupado. Tente depois.')
  return until
}
async function block(ms) {
  await db.run('INSERT INTO lastfm_limits (id, next_at) VALUES (1, :until) ON CONFLICT(id) DO UPDATE SET next_at = MAX(lastfm_limits.next_at, excluded.next_at)', { ':until': Date.now() + ms })
}
function encode(s) {
  return encodeURIComponent(String(s)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}
async function request(lease, method, params) {
  const limit = await db.get('SELECT next_at FROM lastfm_limits WHERE id = 1')
  if (Date.now() >= lease || limit?.next_at !== lease) throw new LastfmError('Consulta expirada. Tente depois.')
  const query = Object.entries({ method, ...params, api_key: config.apiKey, format: 'json' }).map(([k,v]) => encode(k) + '=' + encode(v)).join('&')
  const url = endpoint + '?' + query
  let response
  try { response = await fetch(url, { redirect: 'error', headers: { Accept: 'application/json', 'User-Agent': 'ThMusicCard/2.0 (+https://github.com/stelenopim/Th)' } }) }
  catch { await block(60000); throw new LastfmError('Last.fm indisponível.') }
  if (response.status === 429) {
    const raw = response.headers.get('retry-after') || ''
    const delay = /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - Date.now()
    await block(Math.max(60000, Number.isSafeInteger(delay) ? delay : 60000))
    throw new LastfmError('Limite do Last.fm atingido.')
  }
  if (!response.ok) {
    if ([401, 403].includes(response.status)) await block(86400000)
    else if (response.status >= 500) await block(60000)
    throw new LastfmError('Consulta recusada pelo Last.fm.')
  }
  if (response.url !== url) throw new LastfmError('Origem da resposta não confirmada.')
  let data
  try {
    const raw = await response.text()
    if (raw.length > 262144) throw new Error('Response too large')
    data = JSON.parse(raw)
  } catch { throw new LastfmError('Resposta inválida do Last.fm.') }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LastfmError('Resposta inválida do Last.fm.')
  if (data.error !== undefined) {
    const code = Number(data.error)
    if (code === 29 || [11, 16].includes(code)) await block(60000)
    if ([4, 10, 26].includes(code)) await block(86400000)
    throw new LastfmError(code === 29 ? 'Limite do Last.fm atingido.' : 'Consulta recusada pelo Last.fm.')
  }
  return data
}
const identity = s => s.normalize('NFC').toLowerCase()
const fold = s => identity(s).normalize('NFD').replace(/\p{M}+/gu, '')
const text = s => typeof s === 'string' ? s.trim() : ''
export async function lookup(input) {
  if (!input || !/^[A-Za-z0-9_-]{1,64}$/.test(input.username) || typeof input.query !== 'string' || input.query.length > 128) throw new LastfmError('Consulta inválida.')
  const lease = await reserve()
  const { username, query } = input
  const recent = (await request(lease, 'user.getRecentTracks', { user: username, limit: 20 })).recenttracks
  if (identity(text(recent?.['@attr']?.user)) !== identity(username) || !Array.isArray(recent?.track)) throw new LastfmError('Perfil não confirmado pelo Last.fm.')
  const words = fold(query).split(/\s+/).filter(Boolean)
  const rows = recent.track.map(row => ({ title: text(row?.name), artist: text(row?.artist?.['#text']), live: row?.['@attr']?.nowplaying === 'true' }))
  const track = rows.find(row => row.title && row.artist && row.title.length <= 512 && row.artist.length <= 512 && words.every(w => fold(row.title + ' ' + row.artist).includes(w)))
  if (!track) throw new LastfmError('Nenhuma faixa recente correspondente.')
  const info = (await request(lease, 'track.getInfo', { username, artist: track.artist, track: track.title, autocorrect: 0 })).track
  if (!info || identity(text(info.name)) !== identity(track.title) || identity(text(info.artist?.name)) !== identity(track.artist)) throw new LastfmError('Metadados da faixa não confirmados.')
  const raw = info.userplaycount
  const count = (typeof raw === 'string' || typeof raw === 'number') && /^\d+$/.test(String(raw)) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null
  const tags = new Set()
  for (const tag of Array.isArray(info.toptags?.tag) ? info.toptags.tag : []) {
    const name = text(tag?.name).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '')
    if (name) tags.add('#' + [...name].slice(0, 40).join(''))
    if (tags.size === 3) break
  }
  return { ...track, count, tags: [...tags], username }
}
