import { integer, table, text } from 'sdk/db'

export const limits = table('lastfm_limits', {
  id: integer('id').primaryKey(),
  nextAt: integer('next_at').notNull()
})

export const legacyProfiles = table('lastfm_profiles', {
  telegramId: integer('telegram_id').primaryKey(),
  username: text('username').notNull(),
  snapshot: text('snapshot'),
  checkedAt: integer('checked_at').notNull().default(0)
}).deprecated('Perfil persistente removido; confirme a exclusão dos dados antigos na migração.')
