import { api, BotApiError } from 'sdk'
import { profileFor, musicCard, inlineResults } from '../lib/card.js'
import { LastfmError } from '../lib/lastfm.js'

export default async function (query) {
  const answer = { inline_query_id: query.id, is_personal: true, cache_time: 0, results: [], next_offset: '' }
  if (!query.offset) {
    try {
      const profile = await profileFor(query.from.id)
      if (!profile) {
        answer.button = { text: 'Escolher meu perfil do Last.fm', start_parameter: 'vincular' }
      } else {
        const card = await musicCard(profile, query.query.trim())
        answer.results = inlineResults(card, query.id)
        answer.cache_time = 3
      }
    } catch (error) {
      console.error("Inline card unavailable", error)
      answer.button = { text: error instanceof LastfmError ? error.message : 'Abrir o bot para atualizar o card', start_parameter: 'atualizar' }
    }
  }
  try {
    await api.answerInlineQuery(answer)
  } catch (error) {
    const photoRejected = error instanceof BotApiError && error.code === 400 &&
      /photo|thumbnail|webpage_curl_failed|wrong (?:file|http)|failed to get http/i.test(error.description || '')
    if (!photoRejected || !answer.results.some(result => result.type === 'photo')) throw error
    console.warn('Telegram rejected inline photo', error.description)
    await api.answerInlineQuery({ ...answer, results: answer.results.filter(result => result.type === 'article') })
  }
}
