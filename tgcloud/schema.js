import { integer, table, text } from 'sdk/db'

export const profiles = table('lastfm_profiles', {
  telegramId: integer('telegram_id').primaryKey(),
  username: text('username').notNull(),
  snapshot: text('snapshot'),
  checkedAt: integer('checked_at').notNull().default(0)
})
