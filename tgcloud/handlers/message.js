import { api, db } from 'sdk'
import { eq } from 'sdk/db'
import { profiles } from '../schema.js'
import { musicCard, profileFor } from '../lib/card.js'
import { LastfmError, usernamePattern, userPage } from '../lib/lastfm.js'

const help = 'Envie /lastfm seguido do seu nome no Last.fm. Depois, em qualquer conversa, digite o @ deste bot e um espaço. Você escolhe o card com ou sem capa. Use /desvincular para remover o perfil.'
const chooseChat = { inline_keyboard: [[{ text: 'Escolher conversa', switch_inline_query: '' }]] }

export default async function (message) {
  if (message.chat.type !== 'private' || !message.from || !message.text) return
  const command = /^\/(start|lastfm|desvincular|atualizar)(?:@[\w]+)?(?:\s+([\s\S]*))?$/i.exec(message.text.trim())
  if (!command) return
  const name = command[1].toLowerCase()
  const argument = (command[2] || '').trim()
  const telegramId = message.from.id
  const send = (text, buttons) => api.sendMessage({ chat_id: message.chat.id, text, ...(buttons ? { reply_markup: chooseChat } : {}) })
  if (name === 'desvincular') {
    await db.delete(profiles).where(eq(profiles.telegramId, telegramId)).run()
    return send('O vínculo com o Last.fm foi removido.')
  }
  if (name === 'start' && argument !== 'atualizar') return send(help)
  if (name === 'lastfm' && !usernamePattern.test(argument)) return send('Use /lastfm seguido do nome do seu perfil público. Exemplo: /lastfm meu_usuario')
  let doc = null
  let profile
  if (name === 'lastfm') {
    try {
      doc = await userPage(argument)
    } catch (error) {
      return send(error instanceof LastfmError ? error.message : 'O Last.fm não respondeu. Tente vincular o perfil novamente.')
    }
    const saved = { username: argument, checkedAt: Date.now(), snapshot: null }
    await db.insert(profiles).values({ telegramId, ...saved }).onConflictDoUpdate({ target: profiles.telegramId, set: saved }).run()
    profile = { telegramId, ...saved }
  } else {
    profile = await profileFor(telegramId)
    if (!profile) return send(help)
  }
  try {
    const card = await musicCard({ ...profile, snapshot: null }, '', doc)
    return send('Perfil ' + profile.username + ' · ' + (card.live ? 'Tocando agora' : 'Última reprodução') + '\n' + card.name, true)
  } catch (error) {
    const reason = error instanceof LastfmError ? error.message : 'Não consegui atualizar o card agora.'
    return send('Perfil escolhido: ' + profile.username + '. ' + reason + ' Use /atualizar para consultar de novo.', true)
  }
}
