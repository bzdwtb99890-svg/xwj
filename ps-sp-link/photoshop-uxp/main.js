const { app, action } = require('photoshop')

const projectInput = document.querySelector('#project-id')
const connectButton = document.querySelector('#connect')
const lockButton = document.querySelector('#lock')
const publishButton = document.querySelector('#publish')
const unlockButton = document.querySelector('#unlock')
const status = document.querySelector('#status')

let socket
let writer = null
let revision = 0

function projectId() {
  return projectInput.value.trim()
}

function setStatus(text) {
  status.textContent = text
}

function send(type, extra = {}) {
  socket.send(JSON.stringify({ type, projectId: projectId(), source: 'photoshop', ...extra }))
}

function updateButtons() {
  const connected = socket?.readyState === WebSocket.OPEN
  const isWriter = writer === 'photoshop'
  lockButton.disabled = !connected || Boolean(writer && !isWriter)
  publishButton.disabled = !isWriter
  unlockButton.disabled = !isWriter
}

function activeLayerDescriptor() {
  const document = app.activeDocument
  const layer = document?.activeLayers?.[0]
  if (!document || !layer) throw new Error('Open a document and select one layer.')
  return {
    id: String(layer.id),
    name: layer.name,
    visible: layer.visible,
    opacity: layer.opacity,
    blendMode: String(layer.blendMode),
    documentName: document.title
  }
}

function publishActiveLayer() {
  try {
    const node = activeLayerDescriptor()
    send('graph', {
      channel: 'BaseColor',
      revision: ++revision,
      graph: {
        version: 1,
        channel: 'BaseColor',
        nodes: [{ ...node, type: 'pixel', sourceApp: 'photoshop' }]
      }
    })
    setStatus(`Published metadata for ${node.name}.`)
  } catch (error) {
    setStatus(error.message)
  }
}

connectButton.addEventListener('click', () => {
  if (!projectId()) return setStatus('Project ID is required.')
  socket = new WebSocket('ws://127.0.0.1:38991')
  socket.addEventListener('open', () => {
    send('hello')
    setStatus('Connected. Acquire the Photoshop writer lock to publish.')
    updateButtons()
  })
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.type === 'session' || message.type === 'writer') {
      writer = message.writer
      setStatus(writer ? `Writer: ${writer}` : 'No active writer.')
      updateButtons()
    } else if (message.type === 'error') {
      setStatus(`${message.code}: ${message.detail}`)
    }
  })
  socket.addEventListener('close', () => {
    writer = null
    setStatus('Disconnected.')
    updateButtons()
  })
  socket.addEventListener('error', () => setStatus('Cannot reach local bridge.'))
})

lockButton.addEventListener('click', () => send('lock'))
unlockButton.addEventListener('click', () => send('unlock'))
publishButton.addEventListener('click', publishActiveLayer)

// This listener is deliberately metadata-only. Raster export is a separate,
// target-version-verified operation; publishing a PSD composite as a layer would
// silently corrupt the intended layer mapping.
action.addNotificationListener(['set', 'make', 'delete', 'move'], () => {
  if (writer === 'photoshop') setStatus('Document changed. Publish the active managed layer when ready.')
})
