"""One Dhan token for the whole account, shared by the owner's servers (My-Trade and NEW_TRADE).

Why (28 Dec 2026, proved that morning): when a server makes a new Dhan token, Dhan cancels the account's older tokens. My-Trade
and NEW_TRADE each made their own, so each new one cancelled the other's: eight new tokens in one trading day, and pages slow or
without candles each time. Now the token any server makes is saved, encrypted, in one file in the private data repository, and
a server that needs a token first takes that one when Dhan still accepts it. A new token is made only when the saved one is
refused or expired, so the servers no longer cancel each other.

The same file is in both repositories; keep them the same.

  SHARED_TOKEN_REPO      the private repository of the file (default AAB-sys/Day-Trade-data)
  SHARED_TOKEN_PATH      the file (default state/dhan_token.enc)
  the GitHub key         the first set of SHARED_TOKEN_GITHUB_TOKEN, DATA_GITHUB_TOKEN, GITHUB_DATA_TOKEN: it needs
                         Contents read and write on SHARED_TOKEN_REPO
  the encryption key     made from DHAN_TOTP_SECRET (the same account, so the same on every server); it exists only in the
                         host's settings, so the file alone cannot be read

Never raises; the token never reaches a log, a page or /health. Without the settings it is off and the server works as before.
"""
import base64
import hashlib
import hmac
import json
import logging
import os
import threading
import time

import httpx

log = logging.getLogger("tokenshare")
GITHUB_API = os.environ.get("SHARED_TOKEN_GITHUB_API", "https://api.github.com")
READ_GAP = 5.0  # the file is read at most every 5 s, however many requests ask

state = {"on": False, "repo": None, "read_at": None, "wrote_at": None, "taken_at": None, "taken_made_at": None, "problem": None}
_seen = {"at": 0.0, "sha": None, "data": None}
_lock = threading.Lock()


def _settings():
    gh = ""
    for name in ("SHARED_TOKEN_GITHUB_TOKEN", "DATA_GITHUB_TOKEN", "GITHUB_DATA_TOKEN"):
        gh = os.environ.get(name, "").strip()
        if gh:
            break
    repo = os.environ.get("SHARED_TOKEN_REPO", "AAB-sys/Day-Trade-data").strip()
    path = os.environ.get("SHARED_TOKEN_PATH", "state/dhan_token.enc").strip()
    secret = "".join(os.environ.get("DHAN_TOTP_SECRET", "").split()).upper()
    return gh, repo, path, secret


def _key(secret):
    return base64.urlsafe_b64encode(hmac.new(secret.encode(), b"Dhan shared token v1", hashlib.sha256).digest())


def on():
    gh, repo, _path, secret = _settings()
    state["on"], state["repo"] = bool(gh and repo and secret), repo or None
    return state["on"]


def report():
    """For /health: no secret."""
    on()
    return dict(state)


def _gh(method, body=None):
    gh, repo, path, _secret = _settings()
    return httpx.request(method, f"{GITHUB_API}/repos/{repo}/contents/{path}", json=body, timeout=15,
                         headers={"Authorization": f"Bearer {gh}", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})


def read(client_id):
    """The saved token as {"token", "made_at", "made_ts", "by"}, or None. Read at most every READ_GAP seconds."""
    if not on():
        return None
    from cryptography.fernet import Fernet, InvalidToken
    with _lock:
        if time.time() - _seen["at"] < READ_GAP:
            return _seen["data"]
        _seen["at"] = time.time()
        try:
            r = _gh("GET")
            if r.status_code == 404:
                # GitHub answers 404 both for a file not made yet and for a repository the key may not open (29 Dec: My-Trade's
                # key could not open Day-Trade-data and /health said nothing until a save failed). Ask for the repository itself.
                _seen.update(sha=None, data=None)
                state["problem"] = _no_access()
                return None
            if r.status_code != 200:
                state["problem"] = f"could not read the shared token: GitHub answered HTTP {r.status_code}" + (
                    " (the GitHub key needs Contents read and write on " + str(state["repo"]) + ")" if r.status_code in (401, 403, 404) else "")
                return _seen["data"]
            j = r.json()
            if j.get("sha") == _seen["sha"]:
                return _seen["data"]
            text = base64.b64decode(j.get("content") or "").decode(errors="replace").strip()
            o = json.loads(Fernet(_key(_settings()[3])).decrypt(text.encode()).decode())
            if not (isinstance(o, dict) and o.get("token") and str(o.get("client")) == str(client_id)):
                o = None
            _seen.update(sha=j.get("sha"), data=o)
            state.update(read_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), problem=None if o else "the shared token is for another account")
            return o
        except (InvalidToken, ValueError, TypeError):
            state["problem"] = "the shared token could not be read with this server's key (is DHAN_TOTP_SECRET the same on every server?)"
            return None
        except Exception as exc:  # noqa: BLE001
            state["problem"] = f"could not read the shared token ({type(exc).__name__})"
            return _seen["data"]


def _no_access():
    """None when the GitHub key can open the repository (the file is simply not made yet), else the reason in plain words."""
    gh, repo, _path, _secret = _settings()
    try:
        r = httpx.get(f"{GITHUB_API}/repos/{repo}", timeout=15,
                      headers={"Authorization": f"Bearer {gh}", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})
    except Exception as exc:  # noqa: BLE001
        return f"could not reach GitHub to read the shared token ({type(exc).__name__})"
    if r.status_code == 200:
        return None
    return (f"the GitHub key cannot open {repo} (GitHub answered HTTP {r.status_code}): give the key access to {repo} with "
            "Contents read and write; until then this server makes its own token and the servers cancel each other's")


def write(token, made_at, client_id, by):
    """Saves a token this server made. Two tries when GitHub answers 409 (the file changed in between)."""
    if not (on() and token):
        return False
    from cryptography.fernet import Fernet
    try:
        plain = json.dumps({"token": token, "made_at": made_at, "made_ts": time.time(), "client": str(client_id), "by": by})
        content = base64.b64encode(Fernet(_key(_settings()[3])).encrypt(plain.encode())).decode()
        w = None
        for _try in (1, 2, 3):
            r = _gh("GET")
            body = {"message": f"{by}: the shared Dhan token (encrypted)", "content": content}
            if r.status_code == 200:
                body["sha"] = r.json().get("sha")
            w = _gh("PUT", body)
            if w.status_code != 409:
                break
        if w is None or w.status_code not in (200, 201):
            code = getattr(w, "status_code", "?")
            state["problem"] = (_no_access() if code in (401, 403, 404) else None) or f"could not save the shared token: GitHub answered HTTP {code}"
            log.warning("tokenshare: %s", state["problem"])
            return False
        with _lock:
            _seen.update(at=time.time(), sha=(w.json().get("content") or {}).get("sha"), data=json.loads(plain))
        state.update(wrote_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), problem=None)
        return True
    except Exception as exc:  # noqa: BLE001
        state["problem"] = f"could not save the shared token ({type(exc).__name__})"
        log.warning("tokenshare: %s", state["problem"])
        return False


def write_soon(token, made_at, client_id, by):
    threading.Thread(target=write, args=(token, made_at, client_id, by), name="tokenshare-write", daemon=True).start()


def fresh():
    """Forget the last read, so the next read asks GitHub (after Dhan's "once every 2 minutes": the other server just made one)."""
    with _lock:
        _seen["at"] = 0.0


def took(made_at):
    state.update(taken_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), taken_made_at=made_at)
