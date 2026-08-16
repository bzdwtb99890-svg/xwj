#target photoshop

var PS_SP_LINK = PS_SP_LINK || {};

PS_SP_LINK.activeLayerMetadata = function () {
    try {
        if (app.documents.length === 0) {
            return JSON.stringify({ error: "Open a document and select one layer." });
        }

        var documentRef = app.activeDocument;
        var layer = documentRef.activeLayer;
        if (!layer) {
            return JSON.stringify({ error: "Select one layer." });
        }

        return JSON.stringify({
            id: String(layer.id),
            name: layer.name,
            visible: layer.visible,
            opacity: layer.opacity,
            blendMode: String(layer.blendMode),
            documentName: documentRef.name
        });
    } catch (error) {
        return JSON.stringify({ error: String(error) });
    }
};
