import { fetch } from 'sdk'
import { elements, parseHTML } from './html.js'

const maxBytes = 5000000
const missing = new Set(['2a96cbd8b46e442fc41c2b86b821562f', 'c6f59c1e5e7240a4c0d427abd71f3dbb', '4128a6eb29f94943c9d206c08e625904'])
const spotifyCDN = /^https:\/\/(?:i\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com)\/image\/[a-z0-9]+(?:[?][^#\s]*)?$/i

function lastfmArt(raw) {
  const match = /^(?:https?:)?\/\/(?:lastfm\.freetls\.fastly\.net|lastfm-img2\.akamaized\.net)\/i\/u\/(?:[\w-]+\/)?([a-f0-9]{32})(\.(?:jpe?g|png|webp|gif))?(?:[?#].*)?$/i.exec(raw || '')
  if (!match || missing.has(match[1].toLowerCase())) return null
  return {
    url: 'https://lastfm.freetls.fastly.net/i/u/' + match[1] + (match[2] || ''),
    thumbnail: raw.replace(/^(?:http:)?\/\//, 'https://')
  }
}

async function spotifyArt(id) {
  if (!/^[A-Za-z0-9]{22}$/.test(id || '')) return []
  const url = 'https://open.spotify.com/track/' + id
  const [openGraph, embed] = await Promise.all([
    fetch(url).then(async response => {
      if (!response.ok) return []
      const metas = {}
      for (const tag of elements(parseHTML(await response.text()))) {
        if (tag.tag === 'meta' && tag.attrs.property?.startsWith('og:image')) metas[tag.attrs.property] = tag.attrs.content
      }
      const image = metas['og:image:secure_url'] || metas['og:image']
      return [{ url: image, width: Number(metas['og:image:width']), height: Number(metas['og:image:height']) }]
    }).catch(error => { console.warn("Spotify page unavailable", error); return [] }),
    fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(url)).then(async response => {
      if (!response.ok) return []
      const data = await response.json()
      return [{ url: data.thumbnail_url, width: data.thumbnail_width, height: data.thumbnail_height }]
    }).catch(error => { console.warn("Spotify oEmbed unavailable", error); return [] })
  ])
  return [...openGraph, ...embed].filter(source => spotifyCDN.test(source.url || ''))
}

function proxy(url) {
  return 'https://wsrv.nl/?url=' + encodeURIComponent(url)
}

// Read the actual response, not metadata advertised for a different image.
async function inspectJPEG(url) {
  const response = await fetch(url)
  if (!response.ok || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'image/jpeg') return null
  const declared = Number(response.headers.get('content-length'))
  if (declared > maxBytes || !response.body) return null
  const chunks = []
  let length = 0
  for await (const chunk of response.body) {
    if (length + chunk.length > maxBytes) return null
    chunks.push(chunk)
    length += chunk.length
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  if (length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[length - 2] !== 255 || bytes[length - 1] !== 217) return null
  let i = 2
  let frame = null
  while (i < length - 2) {
    if (bytes[i++] !== 255) return null
    while (i < length && bytes[i] === 255) i++
    const marker = bytes[i++]
    if (marker === 217 || i + 2 > length) return null
    const size = bytes[i] * 256 + bytes[i + 1]
    if (size < 2 || i + size > length) return null
    if (marker === 218) return frame && size >= 6 && i + size < length - 2 ? frame : null
    if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
      if (size < 8) return null
      const height = bytes[i + 3] * 256 + bytes[i + 4]
      const width = bytes[i + 5] * 256 + bytes[i + 6]
      if (!width || !height || width + height > 10000 || Math.max(width, height) > 20 * Math.min(width, height)) return null
      if (frame) return null
      frame = { url, width, height }
    }
    i += size
  }
  return null
}

async function compatible(source) {
  const direct = await inspectJPEG(source.url).catch(error => { console.warn('Original artwork unavailable', error); return null })
  if (direct) return { ...direct, original: true }
  for (const size of [5000, 3072, 2048, 1280, 640]) {
    const url = proxy(source.url) + '&output=jpg&q=95&fit=inside&we&w=' + size + '&h=' + size
    const image = await inspectJPEG(url).catch(error => { console.warn('Converted artwork unavailable', error); return null })
    if (image) return { ...image, original: false }
  }
  return null
}

export async function albumCover(track, details) {
  const recordedArt = lastfmArt(track.image)
  const origin = details.then(info => recordedArt || lastfmArt(info.image))
  const trackId = track.spotify ? Promise.resolve(track.spotify) : details.then(info => info.spotify)
  const [lastfm, spotify] = await Promise.all([
    origin.then(async source => {
      if (!source) return null
      const candidate = await compatible(source)
      return candidate || (source.thumbnail !== source.url ? await compatible({ url: source.thumbnail }) : null)
    }).catch(error => { console.warn('Last.fm artwork unavailable', error); return null }),
    trackId.then(spotifyArt).then(async sources => {
      const unique = new Map()
      for (const source of sources) {
        if (!unique.has(source.url) || source.width > (unique.get(source.url).width || 0)) unique.set(source.url, source)
      }
      return Promise.all([...unique.values()].map(source => compatible(source).catch(error => { console.warn("Spotify artwork unavailable", error); return null })))
    }).catch(error => { console.warn("Spotify artwork lookup failed", error); return [] })
  ])
  const candidates = [lastfm, ...spotify].filter(Boolean)
  candidates.sort((a, b) => b.width * b.height - a.width * a.height || Number(b.original) - Number(a.original))
  const best = candidates[0]
  return best || null
}
