import { api } from 'sdk'
import { parseRequest, LastfmError } from '../lib/lastfm.js'
import { musicCard, inlineResults } from '../lib/card.js'

export default async function (query) {
  const answer = { inline_query_id: query.id, is_personal: true, cache_time: 0, results: [], next_offset: '' }
  if (!query.offset) {
    const input = parseRequest(query.query)
    if (!input) answer.button = { text: 'Consultar meu perfil Last.fm', start_parameter: 'ajuda' }
    else {
      try { answer.results = inlineResults(await musicCard(input)) }
      catch (error) {
        console.warn('Music lookup failed')
        answer.button = { text: error instanceof LastfmError ? error.message : 'Consulta indisponível.', start_parameter: 'ajuda' }
      }
    }
  }
  await api.answerInlineQuery(answer)
}
