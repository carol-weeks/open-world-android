#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand
# Every screen must fit a phone held upright (portrait): no sideways scrolling, nothing cut off.
# iPhone SE in WebKit (Safari) and a small Android phone in Chromium. Muted, hidden.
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
    for label, engine, dev in (("iPhone SE", p.webkit, "iPhone SE"), ("Android phone", p.chromium, "Pixel 5")):
        b = engine.launch(args=["--mute-audio"] if engine is p.chromium else [])
        ctx = b.new_context(**p.devices[dev])
        pg = ctx.new_page()
        pg.add_init_script("try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch (e) {}")
        # The Linux WebKit used for testing has no media player: loading any WAV in an <audio> element closes it.
        # (2.22.0's carols are WAV and play on the Mall screen.) Real Safari plays them; here the player is faked.
        pg.add_init_script("Object.defineProperty(HTMLMediaElement.prototype, 'src', { set() {}, get() { return ''; } });"
                           "HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };")
        pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
        js = pg.evaluate
        check(f"{label}: upright", js("innerHeight > innerWidth"), js("[innerWidth, innerHeight]"))
        pg.fill("#driver-name", "Tester")
        pg.tap("#start-game")
        pages = js("[...document.querySelectorAll('main > section')].map(s => s.id.slice(5)).filter(n => n !== 'welcome')")
        wide = []
        for n in pages:
            js(f"show('{n}', false)")
            over = js("""() => { const w = document.documentElement.clientWidth;
                const too = [...document.querySelectorAll('main > section:not([hidden]) *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > w + 1);
                return document.documentElement.scrollWidth > w + 1 ? 'page ' + document.documentElement.scrollWidth + '>' + w + ' ' + too.slice(0, 2).map(e => e.tagName + '#' + e.id + '.' + e.className).join(',') : ''; }""")
            if over:
                wide.append(f"{n}: {over}")
        check(f"{label}: all {len(pages)} screens fit upright", not wide, "; ".join(wide[:8]))
        js("show('drive', false); resizeRoad()")
        cw = js("document.querySelector('#page-drive canvas') ? document.querySelector('#page-drive canvas').getBoundingClientRect().width : 0")
        check(f"{label}: the road fits", 0 < cw <= js("document.documentElement.clientWidth"), str(cw))
        b.close()
print("FAILED: " + ", ".join(bad) if bad else "All portrait checks passed.")
sys.exit(bool(bad))
