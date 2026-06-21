const fs = require('fs')
const path = require('path')

const root = process.cwd()
const standaloneDir = path.join(root, '.next', 'standalone')

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return
  fs.mkdirSync(dest, { recursive: true })
  fs.cpSync(src, dest, { recursive: true, force: true })
}

if (!fs.existsSync(standaloneDir)) {
  console.warn('[postbuild] Standalone output not found, skipping static asset copy.')
  process.exit(0)
}

copyDir(path.join(root, '.next', 'static'), path.join(standaloneDir, '.next', 'static'))
copyDir(path.join(root, 'public'), path.join(standaloneDir, 'public'))

const envFile = path.join(root, '.env')
if (fs.existsSync(envFile)) {
  fs.copyFileSync(envFile, path.join(standaloneDir, '.env'))
}

console.log('[postbuild] Copied .next/static and public into .next/standalone')
