"""PS–SP Link spike for Substance 3D Painter 10.1+.

Install this folder in Painter's Python plugins folder, restart Painter, then use
Plugins > PS–SP Link > Connect. The plugin intentionally imports only explicit
layer-pixel notifications; it never overwrites a Painter-authored layer while
Painter holds the writer lock.
"""

import json
import os
import socket
import threading
import base64
import hashlib
from pathlib import Path

import substance_painter as sp
import substance_painter.layerstack as layerstack
import substance_painter.resource as resource
import substance_painter.textureset as textureset
from PySide6 import QtCore, QtWidgets

PLUGIN_WIDGETS = []
BRIDGE_HOST = "127.0.0.1"
BRIDGE_PORT = 38991


class LinkClient(QtCore.QObject):
    received = QtCore.Signal(dict)
    disconnected = QtCore.Signal()

    def __init__(self, project_id):
        super().__init__()
        self.project_id = project_id
        self._socket = None
        self._thread = None
        self._stopped = False

    def connect(self):
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def send(self, message_type, **extra):
        if not self._socket:
            return
        message = {"type": message_type, "projectId": self.project_id, "source": "painter"}
        message.update(extra)
        try:
            self._send_frame(json.dumps(message).encode("utf-8"))
        except OSError:
            self.disconnected.emit()

    def _send_frame(self, payload):
        mask = os.urandom(4)
        size = len(payload)
        if size < 126:
            header = bytes([0x81, 0x80 | size])
        elif size < 65536:
            header = bytes([0x81, 0xFE]) + size.to_bytes(2, "big")
        else:
            header = bytes([0x81, 0xFF]) + size.to_bytes(8, "big")
        masked = bytes(value ^ mask[index % 4] for index, value in enumerate(payload))
        self._socket.sendall(header + mask + masked)

    def _receive_exact(self, size):
        output = b""
        while len(output) < size:
            chunk = self._socket.recv(size - len(output))
            if not chunk:
                raise ConnectionError("Bridge closed the connection.")
            output += chunk
        return output

    def _receive_message(self):
        first, second = self._receive_exact(2)
        opcode = first & 0x0F
        size = second & 0x7F
        if size == 126:
            size = int.from_bytes(self._receive_exact(2), "big")
        elif size == 127:
            size = int.from_bytes(self._receive_exact(8), "big")
        if second & 0x80:
            mask = self._receive_exact(4)
            payload = bytes(value ^ mask[index % 4] for index, value in enumerate(self._receive_exact(size)))
        else:
            payload = self._receive_exact(size)
        if opcode == 0x8:
            raise ConnectionError("Bridge closed the connection.")
        if opcode == 0x9:
            self._socket.sendall(bytes([0x8A, len(payload)]) + payload)
            return None
        if opcode != 0x1:
            return None
        return json.loads(payload.decode("utf-8"))

    def _run(self):
        try:
            self._socket = socket.create_connection((BRIDGE_HOST, BRIDGE_PORT), timeout=3)
            key = base64.b64encode(os.urandom(16)).decode("ascii")
            request = (
                "GET / HTTP/1.1\r\n"
                "Host: {}:{}\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                "Sec-WebSocket-Key: {}\r\n"
                "Sec-WebSocket-Version: 13\r\n\r\n"
            ).format(BRIDGE_HOST, BRIDGE_PORT, key)
            self._socket.sendall(request.encode("ascii"))
            response = self._socket.recv(4096).decode("ascii")
            expected = base64.b64encode(
                hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode("ascii")).digest()
            ).decode("ascii")
            if " 101 " not in response or "Sec-WebSocket-Accept: {}".format(expected) not in response:
                raise ConnectionError("Invalid bridge WebSocket handshake.")
            self.send("hello")
            while not self._stopped:
                message = self._receive_message()
                if message:
                    self.received.emit(message)
        except (OSError, ConnectionError, ValueError) as error:
            self.received.emit({"type": "error", "code": "bridge_connection", "detail": str(error)})
        finally:
            self._socket = None
            self.disconnected.emit()


class LinkPanel(QtWidgets.QWidget):
    def __init__(self):
        super().__init__()
        self.client = None
        self.writer = None
        self.setWindowTitle("PS–SP Link")

        layout = QtWidgets.QVBoxLayout(self)
        self.project_id = QtWidgets.QLineEdit("untitled")
        self.status = QtWidgets.QLabel("Disconnected")
        self.connect_button = QtWidgets.QPushButton("Connect")
        self.lock_button = QtWidgets.QPushButton("Edit in Painter")
        self.unlock_button = QtWidgets.QPushButton("Release writer lock")
        self.import_button = QtWidgets.QPushButton("Refresh managed asset shelf")

        layout.addWidget(QtWidgets.QLabel("Project ID"))
        layout.addWidget(self.project_id)
        layout.addWidget(self.connect_button)
        layout.addWidget(self.lock_button)
        layout.addWidget(self.unlock_button)
        layout.addWidget(self.import_button)
        layout.addWidget(self.status)

        self.connect_button.clicked.connect(self.connect_bridge)
        self.lock_button.clicked.connect(lambda: self.send("lock"))
        self.unlock_button.clicked.connect(lambda: self.send("unlock"))
        self.import_button.clicked.connect(self.refresh_shelf)
        self.update_controls()

    def update_controls(self):
        connected = self.client is not None
        is_writer = self.writer == "painter"
        self.lock_button.setEnabled(connected and (not self.writer or is_writer))
        self.unlock_button.setEnabled(is_writer)
        self.import_button.setEnabled(is_writer)

    def connect_bridge(self):
        if self.client:
            return
        self.client = LinkClient(self.project_id.text().strip())
        self.client.received.connect(self.handle_message)
        self.client.disconnected.connect(self.on_disconnected)
        self.client.connect()
        self.status.setText("Connecting to local bridge…")
        self.update_controls()

    def on_disconnected(self):
        self.client = None
        self.writer = None
        self.status.setText("Disconnected")
        self.update_controls()

    def send(self, message_type):
        if self.client:
            self.client.send(message_type)

    def handle_message(self, message):
        message_type = message.get("type")
        if message_type == "session" or message_type == "writer":
            self.writer = message.get("writer")
            self.status.setText("Writer: {}".format(self.writer or "none"))
        elif message_type == "layer-pixels":
            self.apply_managed_bitmap(message)
        elif message_type == "error":
            self.status.setText("{}: {}".format(message.get("code"), message.get("detail")))
        self.update_controls()

    def apply_managed_bitmap(self, message):
        if self.writer == "painter":
            self.status.setText("Ignored incoming pixels while Painter holds the writer lock.")
            return
        image_path = message.get("path")
        layer_id = message.get("layerId")
        if not image_path or not layer_id or not os.path.isfile(image_path):
            self.status.setText("Incoming layer-pixels is missing a readable PNG path.")
            return
        if not sp.project.is_open():
            self.status.setText("Open an SPP project before receiving layer pixels.")
            return
        stack = textureset.get_active_stack()
        if not stack:
            self.status.setText("Select a paintable texture set before receiving layer pixels.")
            return
        name = "PS-SP:{}".format(layer_id)
        nodes = layerstack.get_root_layer_nodes(stack)
        managed = next((node for node in nodes if node.get_name() == name), None)
        with layerstack.ScopedModification("Apply Photoshop managed layer"):
            if managed is None:
                position = layerstack.InsertPosition.at_end(stack)
                managed = layerstack.insert_fill(position)
                managed.set_name(name)
            imported = resource.import_project_resource(
                image_path, resource.Usage.TEXTURE, name="pssp_{}".format(layer_id)
            )
            managed.set_source(textureset.ChannelType.BaseColor, imported.identifier())
        self.status.setText("Updated {}".format(name))

    def refresh_shelf(self):
        asset_root = Path(sp.project.file_path()).parent / "ps-sp-link" / "BaseColor" / "layers"
        if not asset_root.exists():
            self.status.setText("No managed layer assets found next to the SPP project.")
            return
        resource.Shelves.refresh()
        self.status.setText("Shelf refreshed. Assign a refreshed bitmap to a managed Fill layer.")


def start_plugin():
    panel = LinkPanel()
    sp.ui.add_dock_widget(panel)
    PLUGIN_WIDGETS.append(panel)


def close_plugin():
    for widget in PLUGIN_WIDGETS:
        sp.ui.delete_ui_element(widget)
    PLUGIN_WIDGETS.clear()
