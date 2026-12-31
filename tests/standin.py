"""Stands in for a language model behind an OpenAI-compatible address, and remembers everything it is told."""

import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class StandIn:
    def __init__(self):
        self.asked, self.plan, self.words, self.fault, self.wait = [], '{"operations":[]}', ["A few ", "words."], None, 0
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def reply(self, status, body, kind="application/json"):
                self.send_response(status)
                self.send_header("Content-Type", kind)
                if status == 302:
                    self.send_header("Location", "http://127.0.0.1:9/elsewhere")
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self):
                self.reply(200, json.dumps({"data": [{"id": "stand-in"}]}).encode())

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                outer.asked.append(body | {"key": self.headers.get("Authorization")})
                time.sleep(outer.wait)
                if outer.fault and outer.fault(body):
                    return self.reply(outer.fault(body), b"{}")
                if not body.get("stream"):
                    return self.reply(200, json.dumps({"choices": [{"message": {"content": outer.plan}}]}).encode())
                pieces = [f"data: {json.dumps({'choices': [{'delta': {'content': w}}]})}\n\n" for w in outer.words]
                self.reply(200, "".join([*pieces, "data: [DONE]\n\n"]).encode(), "text/event-stream")

            def log_message(self, *a):
                pass
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}/v1"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def planner(self):
        return [a for a in self.asked if not a.get("stream")]

    def speaker(self):
        return [a for a in self.asked if a.get("stream")]
