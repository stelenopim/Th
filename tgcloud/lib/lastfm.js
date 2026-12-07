import { fetch } from 'sdk'
import { byClass, elements, first, hasClass, parseHTML, textContent } from './html.js'

const site = 'https://www.last.fm'
export const usernamePattern = /^[A-Za-z0-9_-]{1,64}$/

export class LastfmError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.status = status
  }
}

function pathOf(url) {
  return (url || '').replace(/^https?:\/\/(?:www\.)?last\.fm(?=\/)/i, '').split(/[?#]/, 1)[0].replace(/\/$/, '')
}

function comparable(path) {
  try {
    return decodeURIComponent(path.replace(/\+/g, ' ')).normalize('NFC').toLowerCase()
  } catch {
    return path.toLowerCase()
  }
}

async function page(path) {
  const response = await fetch(site + path, { headers: { 'Accept-Language': 'en', Accept: 'text/html' } })
  if (response.status === 404) throw new LastfmError('Página não encontrada no Last.fm.', 404)
  if (!response.ok) throw new LastfmError('O Last.fm está indisponível. Tente novamente.')
  if (comparable(pathOf(response.url)) !== comparable(path)) {
    throw new LastfmError('O Last.fm não exibiu a página pública solicitada.')
  }
  return parseHTML(await response.text())
}

export async function userPage(username) {
  if (!usernamePattern.test(username)) throw new LastfmError('Confira seu nome de usuário do Last.fm.')
  const doc = await page('/user/' + encodeURIComponent(username))
  const valid = first(doc, node =>
    node.attrs.id === 'recent-tracks-section' ||
    (node.tag === 'h1' && textContent(node).toLowerCase() === username.toLowerCase()) ||
    hasClass(node, 'header-title') && textContent(node).toLowerCase() === username.toLowerCase()
  )
  if (!valid) throw new LastfmError('Não consegui ler esse perfil público do Last.fm.')
  return doc
}

function spotifyId(root) {
  for (const node of elements(root)) {
    for (const [name, value] of Object.entries(node.attrs)) {
      if (/^data-spotify-(?:track-)?id$/.test(name) && /^[A-Za-z0-9]{22}$/.test(value)) return value
      const match = /^(?:spotify:track:|https?:\/\/open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?track\/)([A-Za-z0-9]{22})(?:[/?#]|$)/i.exec(value)
      if (match) return match[1]
    }
  }
  return null
}

function trackPath(link) {
  const path = pathOf(link).replace(/^\/music\/\+noredirect\//, '/music/')
  if (!/^\/music\/[^/\\\s]+\/_\/[^/\\\s]+$/u.test(path)) return null
  const segments = path.split('/').slice(2)
  if (segments.some(segment => /^\.\.?$/.test(comparable(segment)))) return null
  return path
}

function fold(value) {
  return value.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase()
}

export function recentTrack(doc, query) {
  const section = first(doc, node => node.attrs.id === 'recent-tracks-section' || node.attrs.id === 'recent-tracks')
  const words = fold(query).trim().split(/\s+/).filter(Boolean)
  const rows = []
  for (const row of elements(section || doc)) {
    if (row.tag !== 'tr' || !hasClass(row, 'chartlist-row')) continue
    if (!section && !byClass(row, 'chartlist-timestamp')) continue
    const link = first(byClass(row, 'chartlist-name'), node => node.tag === 'a')
    const path = trackPath(link?.attrs.href)
    const title = textContent(link)
    const artist = textContent(first(byClass(row, 'chartlist-artist'), node => node.tag === 'a'))
    if (!path || !title || !artist || !words.every(word => fold(title + ' ' + artist).includes(word))) continue
    const art = first(byClass(row, 'chartlist-image'), node => node.tag === 'img')
    const live = hasClass(row, 'chartlist-row--now-scrobbling') || hasClass(row, 'now-scrobbling') ||
      Boolean(byClass(row, 'chartlist-now-scrobbling'))
    rows.push({ path, title, artist, live, image: art?.attrs['data-src'] || art?.attrs.src, spotify: spotifyId(row) })
    if (live) break
  }
  const track = rows.find(item => item.live) || rows[0]
  if (track) return track
  throw new LastfmError(words.length ? 'Nenhuma faixa recente corresponde à busca.' : 'Nenhuma faixa recente visível nesse perfil.')
}

function exactCount(value) {
  const match = /^(\d+|\d{1,3}(?:[,\s]\d{3})+)(?:\s+scrobbles?)?$/i.exec((value || '').trim())
  if (!match) return null
  const count = Number(match[1].replace(/[,\s]/g, ''))
  return Number.isSafeInteger(count) ? count : null
}

function libraryCount(main) {
  for (const item of elements(main)) {
    if (!hasClass(item, 'metadata-item')) continue
    const label = textContent(byClass(item, 'metadata-title'))
    if (!/^(?:total )?scrobbles?$/i.test(label)) continue
    const value = byClass(item, 'metadata-display')
    for (const child of elements(value)) {
      const count = exactCount(child.attrs.title) ?? exactCount(textContent(child))
      if (count !== null) return count
    }
  }
  for (const node of elements(main)) {
    if (!/^h[1-4]$/.test(node.tag) && !hasClass(node, 'library-header-metadata')) continue
    const label = textContent(node)
    if (/scrobbles?$/i.test(label)) {
      const count = exactCount(label)
      if (count !== null) return count
    }
  }
  return null
}

export async function personalScrobbles(username, track) {
  const library = '/user/' + encodeURIComponent(username) + '/library'
  try {
    const doc = await page(library + track.path)
      const count = libraryCount(byClass(doc, 'library-header'))
    if (count !== null) return count
  } catch (error) {
    if (error.status !== 404) throw error
  }
  const artistTracks = library + track.path.split('/_/')[0] + '/+tracks'
  const doc = await page(artistTracks)
  for (const row of elements(doc)) {
    if (row.tag !== 'tr' || !hasClass(row, 'chartlist-row')) continue
    const anchor = first(byClass(row, 'chartlist-name'), node => node.tag === 'a')
    const href = pathOf(anchor?.attrs.href)
    const path = trackPath(href.startsWith(library + '/') ? href.slice(library.length) : href)
    if (comparable(path || '') !== comparable(track.path)) continue
    const value = byClass(row, 'chartlist-count-bar-value')
    const count = exactCount(value?.attrs.title) ?? exactCount(textContent(value))
    if (count !== null) return count
  }
  return null
}

export async function trackDetails(track) {
  const doc = await page(track.path)
  const tagList = byClass(doc, 'tags-list--global') || byClass(doc, 'tags-list')
  const tags = new Set()
  for (const node of elements(tagList)) {
    if (node.tag !== 'a' || !pathOf(node.attrs.href).startsWith('/tag/')) continue
    const tag = textContent(node).normalize('NFC').toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '')
    if (tag) tags.add('#' + [...tag].slice(0, 60).join(''))
    if (tags.size === 3) break
  }
  let spotify = track.spotify
  if (!spotify) {
    for (const node of elements(doc)) {
      if (!/(?:^|\s)(?:play-this-track|header-new-playlink|catalogue-playlink|playlink--spotify)(?:[-\s]|$)/i.test(node.attrs.class || '')) continue
      spotify = spotifyId(node)
      if (spotify) break
    }
  }
  const album = byClass(doc, 'source-album')
  const image = first(album, node => node.tag === 'img')?.attrs
  return { tags: [...tags], spotify, image: image?.['data-src'] || image?.src }
}
