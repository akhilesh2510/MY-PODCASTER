import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const python = process.platform === 'win32'
  ? resolve(root, '.venv', 'Scripts', 'python.exe')
  : resolve(root, '.venv', 'bin', 'python')

export async function launch(development) {
  if (!existsSync(python)) {
    console.error('Python environment missing. Create .venv and install requirements.txt as described in README.md.')
    process.exitCode = 1
    return
  }
  if (!development && !existsSync(resolve(root, 'dist', 'index.html'))) {
    console.error('Build the frontend with npm run build before starting the production server.')
    process.exitCode = 1
    return
  }
  const children = []
  let stopping = false
  function stop(code = 0) {
    if (stopping) return
    stopping = true
    for (const child of children) child.kill('SIGTERM')
    process.exitCode = code
  }
  function start(command, args) {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit' })
    children.push(child)
    child.on('error', error => { console.error(error.message); stop(1) })
    child.on('exit', code => { if (!stopping) stop(code || 1) })
    return child
  }
  process.on('SIGINT', () => stop())
  process.on('SIGTERM', () => stop())
  start(python, ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000', ...(development ? ['--reload'] : [])])
  const deadline = Date.now() + 30000
  let ready = false
  while (!stopping && Date.now() < deadline) {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/config', { signal: AbortSignal.timeout(1000) })
      if (response.ok) { ready = true; break }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  if (stopping) return
  if (!ready) { console.error('The backend did not start. See the output above.'); stop(1); return }
  if (development) {
    console.log('Briefly is available at http://127.0.0.1:5173')
    start(process.execPath, [resolve(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--config', 'frontend/vite.config.ts'])
  } else console.log('Briefly is available at http://127.0.0.1:8000')
}
