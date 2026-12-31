"""The optional language model, behind any OpenAI-compatible address. Off until it is switched on in the settings.

It is only ever asked for text. Nothing here can act on the library: see librarian.py for what is done with an answer.
The key, if the service needs one, comes from the environment variable COMMON_LIBRARY_LLM_KEY and is never shown.
"""

import ipaddress
import json
import os
import re
import threading
import time
from urllib.parse import urlsplit

import requests

HERE = "http://127.0.0.1:5001/v1"          # KoboldCpp's own address
KEY = "COMMON_LIBRARY_LLM_KEY"


class Silent(RuntimeError):
    """No answer that can be used. The librarian carries on without."""


def is_local(address):
    """On this computer, so that no words leave it."""
    host = urlsplit(address).hostname or ""
    try:
        return host == "localhost" or ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def tidy(address):
    address = address.strip().rstrip("/").removesuffix("/chat/completions")
    try:
        parts = urlsplit(address)
        good = parts.scheme in ("http", "https") and parts.hostname and not parts.username and not parts.query and not parts.fragment
        parts.port
    except ValueError:
        good = False
    if not good:
        raise ValueError("That is not the address of a language model, such as " + HERE)
    return address


def spoken(pieces):
    """Leave out what a model thinks aloud between <think> marks."""
    held, thinking = "", False
    for piece in pieces:
        held += piece
        while True:
            mark = "</think>" if thinking else "<think>"
            at = held.find(mark)
            if at < 0:
                break
            if not thinking and at:
                yield held[:at]
            held, thinking = held[at + len(mark):], not thinking
        # A mark may be cut in two, so keep back whatever could be the start of one.
        keep = next((n for n in range(len(mark) - 1, 0, -1) if held.endswith(mark[:n])), 0)
        if not thinking and len(held) > keep:
            yield held[:len(held) - keep]
        held = held[len(held) - keep:]
    if held and not thinking:
        yield held


class Mind:
    def __init__(self, folder):
        self.path = folder / "librarian.json"
        self.turn = threading.Lock()                # one request at a time: there is one graphics card
        self.saving = threading.Lock()
        self.session = requests.Session()
        self.session.trust_env = False              # no proxy between the library and its own computer
        kept = json.loads(self.path.read_text("utf-8")) if self.path.exists() else {}
        self.on, self.address, self.model = bool(kept.get("on")), kept.get("address", HERE), kept.get("model", "")

    def configure(self, on, address, model):
        address = tidy(address or HERE)
        with self.saving:                           # two changes in quick succession come on two threads
            self.on, self.address, self.model = on, address, model.strip()
            part = self.path.with_suffix(".part")
            part.write_text(json.dumps({"on": self.on, "address": self.address, "model": self.model}, indent=2), "utf-8")
            part.replace(self.path)

    def status(self):
        """Whether anything answers there. Asks nothing of it unless it is switched on."""
        models, wrong = [], ""
        if self.on:
            try:
                r = self.session.get(self.address + "/models", headers=self._headers(), timeout=(2, 5), allow_redirects=False)
                r.raise_for_status()
                models = [str(m["id"])[:200] for m in r.json()["data"]][:50]
            except requests.HTTPError as e:
                wrong = f"It answered with HTTP {e.response.status_code}."
            except (requests.RequestException, ValueError, KeyError, TypeError):
                wrong = "Nothing answers there."
        return {"on": self.on, "address": self.address, "model": self.model, "local": is_local(self.address),
                "key": bool(os.environ.get(KEY)), "models": models, "wrong": wrong}

    def _headers(self):
        key = os.environ.get(KEY)
        return {"Authorization": "Bearer " + key} if key else {}

    def _post(self, messages, limit, seconds, **more):
        body = {"model": self.model or "default", "messages": messages, "max_tokens": limit, **more}
        # Servers at home ignore what they do not know. Elsewhere, an unknown field may be refused.
        extras = {"reasoning_effort": "none"} if is_local(self.address) else {}
        for attempt in (body | extras, {k: v for k, v in body.items() if k != "response_format"}):
            try:
                r = self.session.post(self.address + "/chat/completions", json=attempt, headers=self._headers(),
                                      timeout=(3, seconds), allow_redirects=False, stream=bool(more.get("stream")))
            except requests.RequestException as e:
                raise Silent(type(e).__name__) from None
            if r.status_code == 200:
                return r
            r.close()
            if r.status_code not in (400, 422):
                break
        raise Silent(f"HTTP {r.status_code}")

    def _wait(self):
        if not self.on:
            raise Silent("off")
        if not self.turn.acquire(timeout=20):
            raise Silent("busy")

    def ask(self, messages, schema, limit=300, seconds=25):
        """One whole answer, as JSON."""
        self._wait()
        try:
            r = self._post(messages, limit, seconds, temperature=0,
                           response_format={"type": "json_schema", "json_schema": {"name": "plan", "strict": True, "schema": schema}})
            text = "".join(spoken([r.json()["choices"][0]["message"]["content"] or ""]))
            return json.loads(re.search(r"\{.*\}", text, re.S)[0])
        except (ValueError, KeyError, IndexError, TypeError, AttributeError, requests.RequestException) as e:
            raise Silent(f"unusable: {type(e).__name__}") from None
        finally:
            self.turn.release()

    def say(self, messages, limit=450, seconds=90):
        """An answer, piece by piece. The first piece is waited for here, so that silence is known at once."""
        self._wait()
        started, reply = time.monotonic(), None

        def pieces():
            for line in reply.iter_lines():
                if time.monotonic() - started > seconds:
                    return
                if line.startswith(b"data:") and line[5:].strip() != b"[DONE]":
                    try:
                        yield json.loads(line[5:])["choices"][0]["delta"].get("content") or ""
                    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
                        continue

        def rest(first, more):
            try:
                yield ""                            # started here and now, so that dropping it always ends below
                yield first
                yield from more
            except requests.RequestException:
                return
            finally:
                reply.close()
                self.turn.release()
        try:
            reply = self._post(messages, limit, 60, temperature=0.6, stream=True)
            more = spoken(pieces())
            first = next((p.lstrip() for p in more if p.strip()), None)
            if first is None:
                raise Silent("empty")
        except BaseException as e:
            if reply is not None:
                reply.close()
            self.turn.release()
            if isinstance(e, requests.RequestException):
                raise Silent(type(e).__name__) from None
            raise
        out = rest(first, more)
        next(out)
        return out
