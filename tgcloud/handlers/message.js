import { api, db } from 'sdk'
import { configured, parseRequest } from '../lib/lastfm.js'

const help = 'Use /lastfm seu_usuario aceito para preparar uma consulta ao seu próprio perfil público Last.fm. O nome e a faixa são enviados ao Last.fm; não gravamos perfis ou histórico no banco. O card inclui o link do perfil e será visível aos destinatários. Ao escrever aceito, confirme que autoriza esta consulta e o compartilhamento. Política: https://github.com/stelenopim/Th/blob/main/PRIVACIDADE.md'
export default async function (message) {
  if (message.chat.type !== 'private' || !message.from || typeof message.text !== 'string') return
  const match = /^\/(start|lastfm|privacidade|desvincular)(?:@[\w]+)?(?:\s+([\s\S]*))?$/i.exec(message.text.trim())
  if (!match) return
  const cmd = match[1].toLowerCase(), input = parseRequest(match[2] || '')
  const send = (text, reply_markup) => api.sendMessage({ chat_id: message.chat.id, text, link_preview_options: { is_disabled: true }, ...(reply_markup ? { reply_markup } : {}) })
  if (cmd === 'desvincular') {
    const legacy = await db.get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'lastfm_profiles'")
    if (legacy) await db.run('DELETE FROM lastfm_profiles WHERE telegram_id = :id', { ':id': message.from.id })
    return send('Nenhum vínculo ativo é mantido por esta versão; os registros antigos desta conta foram removidos do banco ativo, se existentes.')
  }
  if (cmd !== 'lastfm' || !input) return send(help)
  if (!configured()) return send('Serviço ainda não autorizado ou configurado.')
  const query = input.username + ' aceito' + (input.query ? ' ' + input.query : '')
  return send('Consulta preparada. Escolha uma conversa para consultar e enviar o card.', { inline_keyboard: [[{ text: 'Escolher conversa', switch_inline_query: query }]] })
}
