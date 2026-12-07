import { mkdtempSync, cpSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const base = fileURLToPath(new URL('.', import.meta.url))
const work = mkdtempSync(join(tmpdir(), 'music-card-verification-'))
try {
  cpSync(join(base, '..', 'tgcloud'), join(work, 'tgcloud'), { recursive: true })
  mkdirSync(join(work, 'node_modules'))
  cpSync(join(base, 'sdk-double'), join(work, 'node_modules', 'sdk'), { recursive: true })
  cpSync(join(base, 'fixtures'), work, { recursive: true })
  cpSync(join(base, 'cases.mjs'), join(work, 'cases.mjs'))
  writeFileSync(join(work, 'package.json'), '{"type":"module"}')
  const run = spawnSync(process.execPath, ['cases.mjs'], { cwd: work, stdio: 'inherit' })
  if (run.error) throw run.error
  process.exitCode = run.status ?? 1
} finally {
  rmSync(work, { recursive: true, force: true })
}
