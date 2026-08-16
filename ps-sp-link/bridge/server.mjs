import http from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'

const host = process.env.PS_SP_LINK_HOST ?? '127.0.0.1'
const port = Number(process.env.PS_SP_LINK_PORT ?? 38991)
const sessions = new Map()

function sessionFor(projectId) {
  if (!sessions.has(projectId)) {
    sessions.set(projectId, { clients: new Set(), writer: null })
  }
  return sessions.get(projectId)
}

function send(client, message) {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(message))
  }
}

function broadcast(session, message, except) {
  for (const client of session.clients) {
    if (client !== except) send(client, message)
  }
}

function protocolError(client, code, detail) {
  send(client, { type: 'error', code, detail })
}

function validate(message) {
  return message && typeof message.type === 'string' &&
    typeof message.projectId === 'string' && message.projectId.length > 0 &&
    typeof message.source === 'string' && message.source.length > 0
}

const server = http.createServer((request, response) => {
  if (request.url !== '/health') {
    response.writeHead(404).end()
    return
  }
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ ok: true, sessions: sessions.size }))
})

const wss = new WebSocketServer({ server })
wss.on('connection', (client, request) => {
  if (request.socket.remoteAddress !== '127.0.0.1' && request.socket.remoteAddress !== '::1') {
    client.close(1008, 'Local connections only')
    return
  }

  let projectId = null
  let source = null

  client.on('message', (buffer) => {
    let message
    try {
      message = JSON.parse(buffer.toString())
    } catch {
      protocolError(client, 'invalid_json', 'Message must be JSON.')
      return
    }

    if (!validate(message)) {
      protocolError(client, 'invalid_message', 'type, projectId, and source are required.')
      return
    }
    if (projectId && (projectId !== message.projectId || source !== message.source)) {
      protocolError(client, 'identity_immutable', 'A connection may only use one project and source.')
      return
    }

    projectId = message.projectId
    source = message.source
    const session = sessionFor(projectId)
    session.clients.add(client)

    if (message.type === 'hello') {
      send(client, { type: 'session', projectId, writer: session.writer })
      return
    }
    if (message.type === 'lock') {
      if (session.writer && session.writer !== source) {
        protocolError(client, 'writer_locked', `Writer is ${session.writer}.`)
        return
      }
      session.writer = source
      broadcast(session, { type: 'writer', projectId, source, writer: source })
      send(client, { type: 'writer', projectId, source, writer: source })
      return
    }
    if (message.type === 'unlock') {
      if (session.writer !== source) {
        protocolError(client, 'not_writer', 'Only the current writer may unlock.')
        return
      }
      session.writer = null
      broadcast(session, { type: 'writer', projectId, source, writer: null })
      send(client, { type: 'writer', projectId, source, writer: null })
      return
    }
    if (message.type !== 'graph' && message.type !== 'layer-pixels') {
      protocolError(client, 'unknown_type', `Unsupported type: ${message.type}`)
      return
    }
    if (session.writer !== source) {
      protocolError(client, 'not_writer', 'Acquire the writer lock before publishing changes.')
      return
    }
    broadcast(session, message, client)
    send(client, { type: 'ack', projectId, source, published: message.type, revision: message.revision })
  })

  client.on('close', () => {
    if (!projectId) return
    const session = sessionFor(projectId)
    session.clients.delete(client)
    if (session.writer === source) {
      session.writer = null
      broadcast(session, { type: 'writer', projectId, source, writer: null })
    }
    if (session.clients.size === 0) sessions.delete(projectId)
  })
})

server.listen(port, host, () => {
  console.log(`PS–SP Link bridge listening at ws://${host}:${port}`)
})
