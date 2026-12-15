#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand
# Opens the game the way an iPhone does (Safari's WebKit engine, iPhone screen and user agent), muted.
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

WWW = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "www")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=WWW))
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name, "" if ok else extra, flush=True)
    if not ok:
        bad.append(name)


with sync_playwright() as p:
    b = p.webkit.launch()
    ctx = b.new_context(**p.devices["iPhone 13"])
    pg = ctx.new_page()
    pg.add_init_script("try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch (e) {}")
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
    js = pg.evaluate
    check("iPhone is detected", js("IS_IOS") is True)
    check("the game's own voice starts off for VoiceOver", js("data.settings.speech") is False)
    check("skip link first", js("document.body.firstElementChild.className") == "skip")
    pg.fill("#driver-name", "Tester")
    pg.tap("#start-game")
    pg.tap('#tabs button[data-page="dealership"]')
    check("VoiceOver focus moves to the screen heading", js("document.activeElement.tagName") == "H2"
          and "Dealership" in js("document.activeElement.textContent"))
    unnamed = js("[...document.querySelectorAll('button')].filter(b => b.offsetParent && !(b.textContent.trim() || b.getAttribute('aria-label'))).length")
    check("every visible button has a name", unnamed == 0, str(unnamed))
    check("no script errors", not errs, str(errs))
    b.close()
print("FAILED: " + ", ".join(bad) if bad else "All iPhone checks passed.")
sys.exit(bool(bad))
