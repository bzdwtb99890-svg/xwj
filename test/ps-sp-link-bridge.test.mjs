import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import test from 'node:test'
import { WebSocket } from 'ws'

const port = 39001
const bridge = spawn(process.execPath, ['ps-sp-link/bridge/server.mjs'], {
  env: { ...process.env, PS_SP_LINK_PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe']
})

await once(bridge.stdout, 'data')

function connect() {
  return new Promise((resolve, reject) => {
    const client = new WebSocket(`ws://127.0.0.1:${port}`)
    client.once('open', () => resolve(client))
    client.once('error', reject)
  })
}

function nextMessage(client) {
  return new Promise((resolve) => client.once('message', (data) => resolve(JSON.parse(data))))
}

function send(client, message) {
  client.send(JSON.stringify(message))
}

test('enforces a single writer and broadcasts published pixels', async () => {
  const photoshop = await connect()
  const painter = await connect()
  const base = { projectId: 'helmet', source: 'photoshop' }
  send(photoshop, { ...base, type: 'hello' })
  assert.equal((await nextMessage(photoshop)).writer, null)

  send(photoshop, { ...base, type: 'lock' })
  assert.equal((await nextMessage(photoshop)).writer, 'photoshop')

  send(painter, { type: 'hello', projectId: 'helmet', source: 'painter' })
  assert.equal((await nextMessage(painter)).writer, 'photoshop')
  send(painter, { type: 'lock', projectId: 'helmet', source: 'painter' })
  assert.equal((await nextMessage(painter)).code, 'writer_locked')

  const received = nextMessage(painter)
  send(photoshop, {
    ...base,
    type: 'layer-pixels',
    channel: 'BaseColor',
    layerId: 'paint-1',
    path: '/tmp/paint-1.png',
    revision: 2
  })
  assert.equal((await received).layerId, 'paint-1')
  assert.equal((await nextMessage(photoshop)).type, 'ack')

  photoshop.close()
  painter.close()
})

test.after(() => bridge.kill())
