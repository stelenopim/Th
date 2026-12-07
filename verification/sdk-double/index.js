import { DatabaseSync } from 'node:sqlite'
export const sqlite = new DatabaseSync(':memory:')
sqlite.exec('CREATE TABLE lastfm_limits (id INTEGER PRIMARY KEY, next_at INTEGER NOT NULL)')
export const db = {
  run: async (sql, params = {}) => ({ rowsAffected: Number(sqlite.prepare(sql).run(params).changes) }),
  get: async (sql, params = {}) => sqlite.prepare(sql).get(params)
}
export const calls = []
export const api = { sendMessage: async x => { calls.push(x) }, answerInlineQuery: async x => { calls.push(x) } }
export const fetch = (...args) => globalThis.mockFetch(...args)
