"""Exercise the actual HTTP handler on a temporary local port."""
import json
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from threading import Thread

from app import Handler, WEB


class QuietHandler(Handler):
    def log_message(self, *args):
        pass


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        cls.worker = Thread(target=cls.server.serve_forever, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.worker.join()

    def request(self, path, payload=None):
        client = HTTPConnection(*self.server.server_address, timeout=15)
        try:
            if payload is None:
                client.request("GET", path)
            else:
                client.request("POST", path, json.dumps(payload),
                               {"Content-Type": "application/json"})
            response = client.getresponse()
            return response.status, response.read()
        finally:
            client.close()

    def test_dashboard(self):
        status, body = self.request("/")
        self.assertEqual(status, 200)
        self.assertIn(b"FlowWatch", body)

    def test_browser_assets(self):
        for asset in WEB.iterdir():
            if asset.is_file():
                with self.subTest(asset=asset.name):
                    self.assertEqual(self.request("/" + asset.name), (200, asset.read_bytes()))

    def test_source_is_outside_web_root(self):
        self.assertEqual(self.request("/app.py")[0], 404)
