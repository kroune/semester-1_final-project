import { spawn } from 'node:child_process'

const preview = process.argv.includes('--preview')
const server = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, HOST: process.env.HOST || '127.0.0.1' },
})
const vite = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', ...(preview ? ['preview'] : [])],
  { stdio: 'inherit', env: process.env },
)

let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  server.kill('SIGTERM')
  vite.kill('SIGTERM')
}

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop)
server.on('exit', (code) => {
  if (!stopping && code) {
    vite.kill('SIGTERM')
    process.exitCode = code
  }
})
vite.on('exit', (code) => {
  if (!stopping) {
    server.kill('SIGTERM')
    process.exitCode = code ?? 0
  }
})
