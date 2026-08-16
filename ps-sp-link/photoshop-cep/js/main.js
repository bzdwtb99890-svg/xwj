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

function send(type, extra) {
  socket.send(JSON.stringify(Object.assign(
    { type, projectId: projectId(), source: 'photoshop' },
    extra || {}
  )))
}

function updateButtons() {
  const connected = socket && socket.readyState === WebSocket.OPEN
  const isWriter = writer === 'photoshop'
  lockButton.disabled = !connected || Boolean(writer && !isWriter)
  publishButton.disabled = !isWriter
  unlockButton.disabled = !isWriter
}

function evalHost(script, callback) {
  if (!window.__adobe_cep__) {
    callback('{"error":"This panel must run inside Photoshop."}')
    return
  }
  window.__adobe_cep__.evalScript(script, callback)
}

function publishActiveLayer() {
  evalHost('PS_SP_LINK.activeLayerMetadata()', (result) => {
    let node
    try {
      node = JSON.parse(result)
    } catch {
      setStatus('Photoshop returned invalid layer metadata.')
      return
    }
    if (node.error) {
      setStatus(node.error)
      return
    }
    send('graph', {
      channel: 'BaseColor',
      revision: ++revision,
      graph: {
        version: 1,
        channel: 'BaseColor',
        nodes: [Object.assign(node, { type: 'pixel', sourceApp: 'photoshop' })]
      }
    })
    setStatus(`Published metadata for ${node.name}.`)
  })
}

connectButton.addEventListener('click', () => {
  if (!projectId()) {
    setStatus('Project ID is required.')
    return
  }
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
