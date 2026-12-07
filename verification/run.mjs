import { mkdtempSync, cpSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const base = fileURLToPath(new URL('.', import.meta.url))
const work = mkdtempSync(join(tmpdir(), 'th-verification-'))
try {
  cpSync(join(base, '..', 'tgcloud'), join(work, 'tgcloud'), { recursive: true })
  mkdirSync(join(work, 'node_modules'))
  cpSync(join(base, 'sdk-double'), join(work, 'node_modules', 'sdk'), { recursive: true })
  cpSync(join(base, 'cases.mjs'), join(work, 'cases.mjs'))
  writeFileSync(join(work, 'package.json'), '{"type":"module"}')
  for (const mode of ['disabled', 'enabled']) {
    if (mode === 'enabled') writeFileSync(join(work, 'tgcloud/lib/config.js'), 'export const config = ' + JSON.stringify({ apiKey: '0'.repeat(32), publicUseApproved: true }))
    const run = spawnSync(process.execPath, ['cases.mjs', mode], { cwd: work, stdio: 'inherit' })
    if (run.error) throw run.error
    if (run.status !== 0) { process.exitCode = run.status ?? 1; break }
  }
} finally { rmSync(work, { recursive: true, force: true }) }
