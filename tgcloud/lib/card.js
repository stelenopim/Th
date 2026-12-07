import { db } from 'sdk'
import { and, eq, lte } from 'sdk/db'
import { profiles } from '../schema.js'
import { userPage, recentTrack, personalScrobbles, trackDetails } from './lastfm.js'
import { albumCover } from './artwork.js'

export function profileFor(telegramId) {
  return db.select().from(profiles).where(eq(profiles.telegramId, telegramId)).get()
}

function shorten(value, limit) {
  if (value.length <= limit) return value
  return value.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, '') + '…'
}

async function trackMedia(track) {
  const details = trackDetails(track).catch(error => { console.warn("Track metadata unavailable", error); return { tags: [], spotify: track.spotify } })
  const [info, cover] = await Promise.all([details, albumCover(track, details).catch(error => { console.warn("Artwork unavailable", error); return null })])
  return { tags: info.tags, cover }
}

function validCover(cover) {
  if (cover === null) return true
  if (!cover || typeof cover.url !== 'string' || !/^https:\/\//.test(cover.url)) return false
  const { width, height } = cover
  return Number.isSafeInteger(width) && Number.isSafeInteger(height) && width > 0 && height > 0 &&
    width + height <= 10000 && Math.max(width, height) <= 20 * Math.min(width, height)
}

function readSnapshot(profile, now) {
  if (!profile.snapshot) return null
  try {
    const value = JSON.parse(profile.snapshot)
    const card = value?.card
    const media = value?.media
    if (value?.version !== 2 || value.username !== profile.username ||
        typeof card?.text !== 'string' || !card.text || card.text.length > 1024 ||
        typeof card.name !== 'string' || typeof card.live !== 'boolean' ||
        !(card.count === null || Number.isSafeInteger(card.count) && card.count >= 0) ||
        !validCover(card.cover) || !validCover(media?.cover) ||
        !Array.isArray(media?.tags) || !media.tags.every(tag => typeof tag === 'string') ||
        typeof value.mediaKey !== 'string' || !Number.isSafeInteger(value.mediaAt) || value.mediaAt < 0 ||
        !Number.isSafeInteger(profile.checkedAt) || profile.checkedAt < value.mediaAt || profile.checkedAt > now) {
      throw new Error('Invalid snapshot')
    }
    return value
  } catch {
    console.warn('Ignoring invalid or obsolete music snapshot')
    return null
  }
}

export async function musicCard(profile, query = '', doc = null) {
  const started = Date.now()
  const previous = readSnapshot(profile, started)
  if (!query && !doc && previous && started - profile.checkedAt < 12000) return previous.card
  const track = recentTrack(doc || await userPage(profile.username), query)
  const mediaKey = JSON.stringify([track.path, track.image || '', track.spotify || ''])
  const reuseMedia = previous?.mediaKey === mediaKey && previous.media.cover && previous.media.tags.length &&
    started - previous.mediaAt < 6 * 60 * 60 * 1000
  const [count, media] = await Promise.all([
    personalScrobbles(profile.username, track).catch(error => { console.warn("Scrobble count unavailable", error); return null }),
    reuseMedia ? previous.media : trackMedia(track)
  ])
  const firstLine = shorten(track.title, 370) + (count === null ? '' : ' ∙ ' + count + ' ♫')
  const lines = [firstLine, shorten(track.artist, 300)]
  if (media.tags.length) lines.push(shorten(media.tags.join(' '), 300))
  const card = { text: lines.join('\n'), name: shorten(track.title + ' · ' + track.artist, 180), live: track.live, count, cover: media.cover }
  if (!query) {
    const snapshot = { version: 2, username: profile.username, card, media, mediaKey, mediaAt: reuseMedia ? previous.mediaAt : started }
    try { await db.update(profiles).set({ snapshot: JSON.stringify(snapshot), checkedAt: started }).where(and(
      eq(profiles.telegramId, profile.telegramId), eq(profiles.username, profile.username), lte(profiles.checkedAt, started)
    )).run() } catch (error) { console.error("Snapshot persistence failed", error) }
  }
  return card
}

export function inlineResults(card, queryId) {
  const id = String(queryId).replace(/[^A-Za-z0-9_-]/g, '').slice(-48)
  const state = card.live ? 'Tocando agora' : 'Última reprodução'
  const suffix = card.count === null ? ' · sem contagem disponível' : ''
  const description = state + ' · ' + card.name
  const results = [{
    type: 'article', id: 'texto-' + id, title: 'Sem capa' + suffix, description,
    input_message_content: { message_text: card.text, link_preview_options: { is_disabled: true } }
  }]
  if (card.cover) {
    const photo = {
      type: 'photo', id: 'capa-' + id, title: 'Com capa' + suffix, description, caption: card.text,
      photo_url: card.cover.url, thumbnail_url: card.cover.url, show_caption_above_media: false
    }
    if (card.cover.width && card.cover.height) {
      photo.photo_width = card.cover.width
      photo.photo_height = card.cover.height
    }
    results.unshift(photo)
  }
  return results
}
