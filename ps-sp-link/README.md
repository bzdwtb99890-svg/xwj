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

Double-click `启动桥接器.bat`. On first launch it installs the small bridge
dependency using Node.js/npm, then keeps the bridge window open while you work.

For a terminal-based launch, open a terminal in this folder and run:

```bash
npm install --omit=dev
npm run bridge
```

Health check:

```bash
curl http://127.0.0.1:38991/health
```

## Install the application plugins

### Photoshop — no UXP Developer Tool

1. Close Photoshop.
2. Double-click `安装Photoshop面板.bat`. It copies the CEP panel to your
   per-user Adobe extensions folder and enables the required per-user
   `PlayerDebugMode` setting. It does not require administrator rights.
3. Restart Photoshop completely, then open **Window > Extensions (Legacy) >
   PS–SP Link**.
4. Start the bridge, enter a project ID, select a PSD layer, and click
   **Connect** then **Edit in Photoshop**.

The CEP panel is an unsigned local extension. Windows Defender or a managed
company device may block the installer; it only writes to `%APPDATA%\Adobe\CEP`
and the current-user Adobe registry keys. Review
`install-photoshop-cep.ps1` before running it if required.

### Substance Painter

1. Copy `substance-painter-plugin/` into Painter's Python plugins directory.
2. Restart Painter and enable **PS–SP Link** in Painter's plugin manager.
3. Use the same project ID as Photoshop. With Painter not holding the writer
   lock, a `layer-pixels` event pointing to a readable local PNG imports that
   image as a managed BaseColor Fill layer.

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
