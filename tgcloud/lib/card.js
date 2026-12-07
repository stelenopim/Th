import { lookup } from './lastfm.js'

const shorten = (s, n) => [...s].slice(0, n).join('')
const urlPart = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
export async function musicCard(input) {
  const track = await lookup(input)
  const lines = [shorten(track.title, 240) + (track.count === null ? '' : ' ∙ ' + track.count + ' ♫'), shorten(track.artist, 200)]
  if (track.tags.length) lines.push(track.tags.join(' '))
  const trackUrl = 'https://www.last.fm/music/' + urlPart(track.artist) + '/_/' + urlPart(track.title)
  lines.push('Dados Last.fm: https://www.last.fm/user/' + urlPart(track.username), 'Faixa: ' + trackUrl, 'Licença: https://www.last.fm/api/tos')
  const text = lines.join('\n')
  if (text.length > 4096 || trackUrl.length > 2000) throw new Error('Card exceeds supported length')
  return { text, title: shorten(track.title, 100), live: track.live, trackUrl }
}
export function inlineResults(card) {
  return [{ type: 'article', id: 'lastfm', title: card.title, description: card.live ? 'Tocando agora' : 'Última reprodução', reply_markup: { inline_keyboard: [[{ text: 'Powered by AudioScrobbler', url: card.trackUrl }]] }, input_message_content: { message_text: card.text, link_preview_options: { is_disabled: true } } }]
}
