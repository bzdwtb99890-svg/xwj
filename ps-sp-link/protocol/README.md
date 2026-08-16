# PS–SP Link protocol

The bridge accepts WebSocket clients only on `127.0.0.1`. Every message is JSON
and has `type`, `projectId`, and `source` fields.

## Session messages

```json
{ "type": "hello", "projectId": "helmet", "source": "photoshop" }
{ "type": "lock", "projectId": "helmet", "source": "photoshop" }
{ "type": "unlock", "projectId": "helmet", "source": "photoshop" }
```

Only the lock holder may publish graph or pixel changes. The bridge rejects
simultaneous writers instead of resolving conflicts by timestamp.

## Sync messages

```json
{
  "type": "graph",
  "projectId": "helmet",
  "source": "photoshop",
  "channel": "BaseColor",
  "graphPath": "C:/work/helmet/ps-sp-link/BaseColor/graph.json"
}
```

```json
{
  "type": "layer-pixels",
  "projectId": "helmet",
  "source": "photoshop",
  "channel": "BaseColor",
  "layerId": "c4da...",
  "path": "C:/work/helmet/ps-sp-link/BaseColor/layers/c4da....png",
  "revision": 4
}
```

The files stay on the local disk; WebSocket messages only notify the other
application. This keeps 4K/8K pixels out of the bridge process.

## Supported graph nodes

`group`, `pixel`, `bitmap-fill`, and `mask` are portable nodes. `native_ps` and
`native_sp` are read-only proxies on the other side. Unsupported nodes must
remain in the originating application.
