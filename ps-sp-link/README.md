# PS–SP Link Spike

This is a local-only proof of the safe part of Photoshop ↔ Substance Painter
linking: a session writer lock, graph notifications, and imported bitmap Fill
layers. It does **not** claim complete bidirectional layer fidelity.

Photoshop and Painter use different layer models. In particular, Painter
generators/smart materials/filters and Photoshop adjustment layers/smart
filters cannot be translated to equivalent editable nodes. Painter's own
[Photoshop exporter](https://github.com/AllegorithmicSAS/painter-plugin-photoshop-export)
documents the same blend/filter limitation.

## What this spike does

- Runs one local WebSocket bridge at `ws://127.0.0.1:38991`.
- Prevents two applications from writing to a linked project simultaneously.
- Sends Photoshop selected-layer metadata to Painter.
- Accepts a `layer-pixels` event from either client and creates or updates a
  Painter BaseColor Fill layer named `PS-SP:<layer-id>`.

## What remains intentionally disabled

- Photoshop automatic raster export. Its implementation depends on the
  installed Photoshop version and a tested managed-layer export path; blindly
  exporting the document composite would overwrite a mapped layer with wrong
  pixels.
- Painter-to-Photoshop pixels. Painter's public texture export is stack/channel
  output, not a public per-paint-layer raster API.
- Simultaneous editing, unsupported node conversion, and 1:1 blend/filter
  translation.

## Run the bridge

From the repository root:

```bash
npm run ps-sp-link:bridge
```

Health check:

```bash
curl http://127.0.0.1:38991/health
```

## Install the application plugins

1. Load `photoshop-uxp/` with Adobe UXP Developer Tool. Start the bridge, enter
   the same project ID in both tools, then choose **Edit in Photoshop**.
2. Copy `substance-painter-plugin/` into Painter's Python plugins directory,
   restart Painter, and open **PS–SP Link** from the Plugins menu.
3. With Painter not holding the writer lock, publish a `layer-pixels` event
   that points at a readable local PNG. Painter imports it as a project texture
   and assigns it to a managed BaseColor Fill layer.

Both applications must run on the same machine. The bridge only accepts loopback
connections and transfers file paths, not image bytes.

## Next validation gate

Before expanding the protocol, validate this on the target Photoshop/Painter
versions with one 4K BaseColor PNG:

1. Publish a `layer-pixels` event.
2. Confirm the expected Fill layer appears in Painter and the viewport updates.
3. Measure replacement latency and memory use.
4. Verify that the same layer can be refreshed repeatedly without duplicate
   project resources.

Only after this passes should the Photoshop managed-layer rasterizer and
multi-channel graph sync be enabled.

See [protocol/README.md](protocol/README.md) for the message contract.
